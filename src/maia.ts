import { Chess, type Move, type Square } from 'chess.js'
import type { Format, Style } from './core'

// Maia's board starts at a1. The side to move always plays up the board.
function squareIndex(s: Square, black: boolean) {
  const rank = Number(s[1])
  return (black ? 8 - rank : rank - 1) * 8 + s.charCodeAt(0) - 97
}

export function tokens(board: Chess) {
  const input = new Float32Array(64 * 12)
  for (const piece of board.board().flat()) {
    if (!piece) continue
    const index = squareIndex(piece.square, board.turn() === 'b')
    const channel = 'pnbrqk'.indexOf(piece.type) + (piece.color === board.turn() ? 0 : 6)
    input[index * 12 + channel] = 1
  }
  return input
}

export function policyIndex(move: Move) {
  const from = squareIndex(move.from, move.color === 'b')
  const to = squareIndex(move.to, move.color === 'b')
  if (!move.promotion) return from * 64 + to
  return 4096 + ((from % 8) * 8 + (to % 8)) * 4 + 'qrbn'.indexOf(move.promotion)
}

// Keep the probability of an unusual human move separate from personality.
// Within each group of comparably popular moves we redistribute its existing
// mass, so an aggressive opponent can't turn an unlikely blunder into a favorite.
export function moveWeights(
  moves: Move[],
  logits: Float32Array,
  temperature: number,
  preference: (m: Move) => number,
) {
  const scores = moves.map((m) => logits[policyIndex(m)])
  const top = Math.max(...scores)
  const groups = new Map<number, { sum: number; styled: number }>()
  const weighted = scores.map((score, i) => {
    const gap = (top - score) / temperature
    const key = Math.floor(gap / 1.65)
    const group = groups.get(key) ?? { sum: 0, styled: 0 }
    const probability = Math.exp(-gap)
    const tilt = gap > 7 ? 0 : preference(moves[i])
    const weight = probability * Math.exp(tilt)
    group.sum += probability
    group.styled += weight
    groups.set(key, group)
    return { weight, group }
  })
  return weighted.map(({ weight, group }) => (group.styled ? (weight * group.sum) / group.styled : 0))
}

export function distance(a: Square, b: Square) {
  return Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(+a[1] - +b[1]))
}

// Style cues for each legal move. Use the board after
// the move so forks, captures and defenders reflect the actual position.
function preference(move: Move, style: Style, after: Chess) {
  if (style === 'Balanced') return 0
  const us = move.color
  const them = after.turn()
  const king = after.findPiece({ type: 'k', color: them })[0]
  const advance = (+move.to[1] - +move.from[1]) * (us === 'w' ? 1 : -1)
  const check = after.isCheck()
  if (style === 'Attacking') {
    const closing = distance(move.from, king) - distance(move.to, king)
    return (check ? 38 : 0) + (move.captured ? 19 : 0) + 7 * closing + 5 * advance
  }

  const pieces = after.board().flat()
  if (style === 'Defensive') {
    if (move.isKingsideCastle() || move.isQueensideCastle()) return 60
    const home = after.findPiece({ type: 'k', color: us })[0]
    const shelter = pieces.filter(
      (p) => p?.color === us && p.type === 'p' && distance(home, p.square) === 1,
    )
    const protectedPiece = after.isAttacked(move.to, us)
    const trade = move.captured && after.isAttacked(move.to, them)
    return 14 * shelter.length + (protectedPiece ? 12 : 0) + (trade ? 24 : 0) - 5 * advance
  }

  const targets = pieces.filter(
    (p) => p?.color === them && p.type !== 'p' && after.attackers(p.square, us).includes(move.to),
  )
  return (
    (move.piece === 'n' ? 24 : 0) +
    16 * targets.length +
    (targets.length >= 2 ? 55 : 0) +
    (check ? 12 : 0)
  )
}

export function styleBias(move: Move, style: Style, after?: Chess) {
  if (style === 'Balanced') return 0
  return Math.max(-1, Math.min(1, preference(move, style, after ?? new Chess(move.after)) / 55))
}

// Each pair in sampling.json is [sample size, fitted softmax temperature],
// from 400 to 2400 in steps of 200. Smooth small samples with adjacent bands.
import samples from '../data/sampling.json' with { type: 'json' }

function smooth(rows: number[][]) {
  return rows.map((_, i) => {
    let total = 0,
      count = 0
    for (let j = Math.max(0, i - 1); j <= Math.min(rows.length - 1, i + 1); ++j) {
      const [n, temp] = rows[j]
      const weight = n * (i === j ? 2 : 1)
      total += weight * temp
      count += weight
    }
    return total / count
  })
}

const curves = {
  Bullet: smooth(samples.Bullet),
  Blitz: smooth(samples.Blitz),
  Rapid: smooth(samples.Rapid),
}
export function temperature(rating: number, pool: Format) {
  const curve = curves[pool === 'Bullet' || pool === 'Blitz' ? pool : 'Rapid']
  const x = Math.min(10, Math.max(0, (rating - 400) / 200))
  const lower = Math.floor(x)
  return curve[lower] + (x - lower) * (curve[Math.ceil(x)] - curve[lower])
}
