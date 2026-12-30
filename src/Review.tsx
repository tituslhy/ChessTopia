import { useEffect, useState } from 'react'
import { Chess, type Color, type Move } from 'chess.js'
import { ArrowRight } from 'lucide-react'
import { reviewPosition } from './engine'
import type { Candidate } from './evaluation'

export type Note = {
  ply: number
  played: Move
  best: Candidate
  reply?: Candidate
  score: number
  grade: number
}

const grades = ['Good', 'Inaccuracy', 'Mistake', 'Blunder']
export const symbols = ['', '?!', '?', '??']

// Compress scores in already decisive positions. Losing a pawn when up a
// queen is less consequential than losing the same pawn in an equal game.
export function severity(best: number, played: number) {
  if (played < -90000 && best > -90000) return 3
  if (best > 90000 && played < 90000 && played < 300) return 3
  const loss = Math.tanh(best / 500) - Math.tanh(played / 500)
  return loss >= 0.48 ? 3 : loss >= 0.24 ? 2 : loss >= 0.12 ? 1 : 0
}

async function assess(
  played: Move,
  ply: number,
  drawn: boolean,
  signal: AbortSignal,
): Promise<Note | undefined> {
  const best = await reviewPosition(played.before, signal)
  if (!best || signal.aborted) return
  let score = best.score
  let reply: Candidate | undefined
  if (drawn) score = 0
  else if (played.san.endsWith('#')) score = 99900
  else if (played.lan !== best.move.lan) {
    reply = await reviewPosition(played.after, signal)
    if (!reply || signal.aborted) return
    // Both evaluations must be from the player's perspective.
    score = -reply.score
  }
  const grade = played.lan === best.move.lan ? 0 : severity(best.score, score)
  return { ply, played, best, reply, score, grade }
}

// Keep the most recent analysis when switching between review and practice.
let recent: { key: string; notes: Note[] } | undefined

export function useReview(history: Move[], side: Color, enabled: boolean, drawn: boolean) {
  const [notes, update] = useState<Note[]>([])
  const [error, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    fail(false)
    if (!enabled) {
      update((old) => (old.length ? [] : old))
      return
    }
    const key = [side, drawn, ...history.map((m) => m.lan)].join(' ')
    if (recent?.key === key) {
      update(recent.notes)
      return
    }
    update([])
    const controller = new AbortController()
    async function analyze() {
      const complete: Note[] = []
      for (const [i, move] of history.entries()) {
        if (move.color !== side) continue
        const note = await assess(move, i + 1, drawn && i === history.length - 1, controller.signal)
        if (controller.signal.aborted || !note) return
        complete.push(note)
        update(complete.slice())
      }
      recent = { key, notes: complete }
    }
    analyze().catch(() => {
      if (!controller.signal.aborted) fail(true)
    })
    return () => controller.abort()
  }, [history, side, enabled, drawn, attempt])
  const total = history.filter((m) => m.color === side).length
  return { notes, total, error, retry: () => retry(attempt + 1) }
}

function evaluation(score: number) {
  const sign = score < 0 ? '−' : score > 0 ? '+' : ''
  return (
    sign +
    (Math.abs(score) > 90000
      ? 'M' + (100000 - Math.abs(score)) / 100
      : (Math.abs(score) / 100).toFixed(2))
  )
}

function variation(line: Candidate) {
  const board = new Chess(line.move.after)
  const moves = [line.move.san]
  for (const lan of line.continuation ?? []) {
    const next = board.moves({ verbose: true }).find((m) => m.lan === lan)
    if (!next) break
    moves.push(next.san)
    board.move(next)
  }
  return moves.join(' ')
}

const pieces = { p: 'pawn', b: 'bishop', n: 'knight', r: 'rook', q: 'queen', k: 'king' }

export function lesson({ best, score, reply }: Note) {
  if (score < -90000 && best.score > -90000) return 'Your move allows a forced mate.'
  if (best.score > 90000 && score < 90000) return 'You missed a forced mate.'
  if (!reply) return 'This move ended the game in a draw.'
  const m = reply.move
  if (m.captured)
    return m.san + ' takes your ' + pieces[m.captured] + (m.san.endsWith('+') ? ' with check.' : '.')
  if (m.san.endsWith('+')) return 'Watch for the check on ' + m.to + '.'
  if (best.move.captured) return 'Look for the capture on ' + best.move.to + '.'
  if (best.move.san.endsWith('+')) return 'Check first with ' + best.move.san + '.'
  return 'Compare the position after ' + m.san + ' with the stronger line.'
}

export function Coach({
  analysis,
  at,
  jump,
}: {
  analysis: ReturnType<typeof useReview>
  at: number
  jump: (ply: number) => void
}) {
  const { notes, total, error, retry } = analysis
  const issues = notes.filter((n) => n.grade)
  const next = issues.find((n) => n.ply > at + 1) ?? issues[0]
  const note = notes.find((n) => n.ply === at || n.ply === at + 1)
  const done = notes.length === total
  const before = note && at < note.ply
  return (
    <section className="coach">
      <div className="row between">
        <b>
          {done
            ? issues.length
              ? issues.length + (issues.length === 1 ? ' move to revisit' : ' moves to revisit')
              : 'No major slips found'
            : error
              ? 'Analysis interrupted'
              : 'Analyzing ' + notes.length + ' / ' + total}
        </b>
        {error ? (
          <button onClick={retry}>Retry</button>
        ) : (
          next &&
          next.ply !== at + 1 && (
            <button onClick={() => jump(next.ply - 1)}>
              {issues.length === 1 ? 'See move' : 'Next issue'} <ArrowRight size={15} />
            </button>
          )
        )}
      </div>
      {!done && <progress value={notes.length} max={total} aria-label="Game analysis progress" />}
      {note ? (
        <>
          <div className="row between">
            <b className={'grade' + note.grade}>
              {Math.ceil(note.ply / 2)}
              {note.played.color === 'w' ? '. ' : '… '}
              {note.played.san} · {note.best.move.lan === note.played.lan ? 'Best' : grades[note.grade]}
            </b>
            <small title="Stockfish evaluation from your side">
              {evaluation(note.best.score)} → {evaluation(note.score)}
            </small>
          </div>
          {note.grade > 0 && <p>{lesson(note)}</p>}
          {note.grade > 0 && note.reply && <small>Possible reply · {variation(note.reply)}</small>}
          <small>
            {note.best.move.lan === note.played.lan ? 'Best line' : 'Engine line'} ·{' '}
            {variation(note.best)}
          </small>
          <button className="compare" onClick={() => jump(before ? note.ply : note.ply - 1)}>
            {before ? 'Show your move · ' + note.played.san : 'Before your move · ' + note.best.move.san}
          </button>
        </>
      ) : (
        <small>
          {done
            ? 'Select one of your moves to compare it with the engine line.'
            : 'Stockfish checks your moves on this device.'}
        </small>
      )}
    </section>
  )
}
