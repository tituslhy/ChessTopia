import { Chess, type Move } from 'chess.js'
import { tokens, moveWeights, temperature, styleBias, distance } from './maia'
import type { Format, Style } from './core'
import { Variations, searchCommand, shortlist, type Candidate } from './evaluation'

const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

// Last resort for practice if neither local engine can produce an evaluation.
function quickScore(move: Move, after: Chess) {
  if (move.san.endsWith('#')) return 100000
  const exposed = after.isAttacked(move.to, after.turn()) && !after.isAttacked(move.to, move.color)
  const center = 4 - distance(move.to, 'e4')
  return gain(move) - (exposed ? values[move.piece] : 0) + (after.isCheck() ? 24 : 0) + 9 * center
}

let engine: Worker | undefined
let human: Worker | undefined
let request = 0

// These multipliers each redistribute roughly 5% of move probability on
// average. See data/styles.mjs. Balanced samples the fitted model directly.
const emphasis = { Balanced: 0, Attacking: 0.8, Defensive: 1, Tricky: 0.8 }

function sample(weights: number[]) {
  const total = weights.reduce((sum, w) => sum + w, 0)
  if (!Number.isFinite(total) || total <= 0) throw new Error('No move probabilities')
  let target = Math.random() * total
  for (const [i, weight] of weights.entries()) {
    target -= weight
    if (target < 0) return i
  }
  return weights.indexOf(Math.max(...weights))
}

function gain(move: Move) {
  return (
    (move.captured ? values[move.captured] : 0) +
    (move.promotion ? values[move.promotion] - values.p : 0)
  )
}

// Check immediate material loss separately from the engine score. This also
// catches a hanging queen in a position where both lines are winning.
function giveaway(move: Move) {
  if (move.san.endsWith('#')) return 0
  const after = new Chess(move.after)
  let loss = 0
  for (const reply of after.moves({ verbose: true })) {
    if (reply.san.endsWith('#')) return 10000
    if (!reply.captured && !reply.promotion) continue
    const hanging = gain(reply) - gain(move)
    if (hanging <= loss) continue
    const response = new Chess(reply.after)
    const recapture = response
      .attackers(reply.to, move.color)
      .some((square) => response.moves({ square, verbose: true }).some((m) => m.to === reply.to))
    const compensation = recapture ? values[reply.promotion ?? reply.piece] : 0
    loss = Math.max(loss, hanging - compensation)
  }
  return loss
}

function predict(board: Chess, rating: number, signal: AbortSignal): Promise<Float32Array | null> {
  return new Promise((resolve, reject) => {
    const id = ++request
    const cold = !human
    const worker = (human ??= new Worker(new URL('./maia.worker.ts', import.meta.url), {
      type: 'module',
    }))
    const finish = (scores: Float32Array | null, error?: string) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      worker.onmessage = worker.onerror = worker.onmessageerror = null
      if (error) {
        worker.terminate()
        human = undefined
        reject(new Error(error))
      } else resolve(scores)
    }
    const abort = () => finish(null)
    signal.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(() => finish(null, 'Model timed out'), cold ? 10000 : 2500)
    worker.onerror = (event) => finish(null, event.message || 'Worker failed')
    worker.onmessageerror = () => finish(null, 'Unreadable reply')
    worker.onmessage = ({ data }) => {
      if (data.id !== id) return
      finish(data.scores, data.error)
    }
    try {
      worker.postMessage({ id, input: tokens(board), rating })
    } catch (error) {
      finish(null, String(error))
    }
  })
}

type Evaluation = { lines: Candidate[]; best: string }

// Use a single Stockfish worker. A hint searches the whole position, whereas
// a bot search scores every shortlisted move, including the less popular ones.
function evaluate(
  fen: string,
  moves: Move[],
  count: number,
  depth: number,
  time: number,
  signal: AbortSignal,
  restricted: boolean,
): Promise<Evaluation> {
  return new Promise((resolve) => {
    const cold = !engine
    const pv = new Variations(moves, count)
    let worker: Worker | undefined
    const finish = (best = '', discard = false) => {
      signal.removeEventListener('abort', abort)
      clearTimeout(timer)
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null
        if (discard) {
          worker.terminate()
          if (engine === worker) engine = undefined
        }
      }
      resolve({ lines: pv.lines, best: best || pv.lines[0]?.move.lan || '' })
    }
    const abort = () => finish('', true)
    signal.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(abort, time + (cold ? 1800 : 250))
    try {
      worker = engine ??= new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`)
      worker.onerror = worker.onmessageerror = abort
      worker.onmessage = ({ data }) => {
        if (typeof data !== 'string') return
        if (data.startsWith('bestmove ')) {
          finish(moves.find((move) => move.lan === data.split(' ')[1])?.lan)
        } else if (data.startsWith('info depth')) pv.read(data)
      }
      if (cold) worker.postMessage('uci')
      worker.postMessage('setoption name MultiPV value ' + count)
      worker.postMessage('position fen ' + fen)
      worker.postMessage(searchCommand(depth, time, restricted ? moves : undefined))
    } catch {
      abort()
    }
  })
}

// Data from data/hybrid.mjs. This is the residual adjustment per pawn of
// evaluation lost *after* Maia has already accounted for the player's rating.
function penalty(rating: number) {
  const bands = [
    [700, 0.12],
    [1300, 0.19],
    [1800, 0.15],
    [2200, 0.06],
  ]
  for (let i = 1; i < bands.length; i++) {
    const [end, right] = bands[i]
    const [start, left] = bands[i - 1]
    if (rating <= end) return left + (right - left) * Math.max(0, (rating - start) / (end - start))
  }
  return bands[bands.length - 1][1]
}

export async function humanMove(
  board: Chess,
  rating: number,
  style: Style,
  pool: Format,
  signal: AbortSignal,
  remainingMs: number,
): Promise<string> {
  if (signal.aborted) return ''
  const moves = board.moves({ verbose: true })
  if (moves.length <= 1) return moves[0]?.lan ?? ''
  const mate = moves.find((m) => m.san.endsWith('#'))
  if (mate) return mate.lan

  const started = performance.now()
  const scores = await predict(board, rating, signal)
  if (signal.aborted || !scores) return ''
  const weights = moveWeights(
    moves,
    scores,
    temperature(rating, pool),
    (move) => emphasis[style] * styleBias(move, style),
  )
  const choices = shortlist(moves, weights)
  const danger = new Map<string, number>()
  function risk(move: Move) {
    if (!danger.has(move.lan)) danger.set(move.lan, giveaway(move))
    return danger.get(move.lan)!
  }
  // If even the popular moves all drop material, include a less common
  // defense. Let the engine distinguish sacrifices from outright losses.
  if (choices.every(({ move }) => risk(move) >= 275)) {
    const defense = moves
      .map((move, i) => ({ move, weight: weights[i] }))
      .sort((a, b) => b.weight - a.weight)
      .find(({ move }) => risk(move) < 275)
    if (defense) choices[choices.length - 1] = defense
  }

  const candidates = choices.map((c) => c.move)
  const left = pool === 'Untimed' ? Infinity : remainingMs - (performance.now() - started)
  const time = Math.floor(Math.min(pool === 'Bullet' ? 90 : 250, left / 10))
  const { lines } =
    time >= 15
      ? await evaluate(board.fen(), candidates, candidates.length, 6, time, signal, true)
      : { lines: [] }
  if (signal.aborted) return ''

  // Never rank a partial iteration against unevaluated moves. On a worker
  // failure or in extreme clock trouble use immediate tactical safety only.
  if (!lines.length) {
    const losses = candidates.map(risk)
    const safest = Math.min(...losses)
    return candidates[
      sample(choices.map((c, i) => (losses[i] < 275 || losses[i] === safest ? c.weight : 0)))
    ].lan
  }
  const byMove = new Map(lines.map(({ move, score }) => [move.lan, score]))
  const best = Math.max(...lines.map((l) => l.score))
  const skill = Math.max(0, Math.min(1, (rating - 400) / 2000))
  const limit = 250 - skill * 110
  const adjusted = choices.map(({ move, weight }) => {
    const score = byMove.get(move.lan)!
    // A mating line outranks a centipawn result. Don't require a human
    // player to see a long forced mate if a winning continuation is available.
    const winningMate = best > 90000
    if (score < -90000 && best >= -90000) return 0
    const loss = winningMate ? (score > 90000 ? 0 : Math.max(0, 350 - score)) : best - score
    if (loss >= limit) return 0
    // Keep a sacrifice when the search sees adequate compensation.
    if (risk(move) >= 275 && loss > 60) return 0
    return weight * Math.exp((-penalty(rating) * loss) / 100)
  })
  return candidates[sample(adjusted)].lan
}

// Keep reviews sequential. The same worker also serves live games and hints.
export async function reviewPosition(fen: string, signal: AbortSignal) {
  const moves = new Chess(fen).moves({ verbose: true })
  for (const budget of [160, 500]) {
    if (signal.aborted) return
    const { lines } = await evaluate(fen, moves, 1, 12, budget, signal, false)
    if (lines.length) return lines[0]
  }
  if (!signal.aborted) throw new Error('Stockfish could not evaluate this position')
}

// Stockfish alone provides hints and the explicit unrated practice fallback.
export async function chooseMove(
  fen: string,
  rating: number,
  style: Style,
  budgetMs: number,
  signal: AbortSignal,
): Promise<string> {
  if (signal.aborted) return ''
  const moves = new Chess(fen).moves({ verbose: true })
  if (moves.length <= 1) return moves[0]?.lan ?? ''
  const hint = rating >= 3000
  const count = hint ? 1 : Math.min(moves.length, Math.max(3, 13 - Math.round(rating / 220)))
  const depth = hint ? 40 : Math.max(2, Math.round(2 + 14 * (rating / 2400) ** 2))
  const { lines, best } = await evaluate(fen, moves, count, depth, budgetMs, signal, false)
  if (signal.aborted) return ''
  if (hint && best) return best
  const candidates = lines.length
    ? lines
    : moves.map((move) => ({
        move,
        score: quickScore(move, new Chess(move.after)) - giveaway(move),
      }))
  const peak = Math.max(...candidates.map((c) => c.score))
  if (hint) return candidates.find((c) => c.score === peak)!.move.lan

  // In explicit Stockfish practice, vary the tolerance for weaker moves.
  // No random lapse bypasses the material check.
  const spread = 18 + 110 * Math.max(0, (2400 - rating) / 2000)
  const weights = candidates.map(({ move, score }) => {
    const loss = peak - score
    if (loss > 250 || (loss > 60 && giveaway(move) >= 275)) return 0
    return Math.exp(-loss / spread + emphasis[style] * styleBias(move, style))
  })
  return candidates[sample(weights)].move.lan
}
