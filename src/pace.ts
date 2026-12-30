import type { Chess, Move } from 'chess.js'
import type { Time } from './core'

// Approximate median seconds per move in the November 2025 Lichess clock sample.
// Rows use starting seconds + 40 increments, then opening, middle and late play.
const pace = [
  [60, 0.65, 1.1, 0.9],
  [160, 1, 3, 2],
  [180, 1, 3, 2],
  [300, 2, 4, 3],
  [600, 2, 6, 4],
  [1300, 5, 14, 8],
  [1800, 5, 11, 7],
]

export function replyDelay(
  chess: Chess,
  last: Move | undefined,
  reply: string,
  [minutes, increment]: Time,
  remainingMs: number,
) {
  const duration = minutes ? minutes * 60 + 40 * increment : 600
  const upper = pace.findIndex(([seconds]) => seconds >= duration)
  const hi = pace[upper < 0 ? pace.length - 1 : upper]
  const lo = pace[Math.max(0, upper - 1)]
  const mix = upper <= 0 ? 1 : (duration - lo[0]) / (hi[0] - lo[0])
  const phase = chess.moveNumber() <= 5 ? 1 : chess.moveNumber() <= 25 ? 2 : 3
  const median = lo[phase] + (hi[phase] - lo[phase]) * mix
  const forced = chess.moves().length === 1
  const recapture = last?.captured && last.to === reply.slice(2, 4)
  const factor = forced ? 0.32 : recapture ? 0.55 : 1
  // Keep the long tail short for practice. Charge the wait to the bot's clock.
  const seconds = median * factor * (0.55 + 1.8 * Math.random() ** 2)
  const cap = minutes ? Math.min(12, duration / 55) : 7
  const normal = Math.max(duration < 180 ? 0.32 : 0.9, Math.min(seconds, cap))
  if (!minutes) return normal * 1000
  const pressure = Math.min(1, remainingMs / (minutes * 60_000 * 0.2))
  const budget = Math.max(0, Math.min(remainingMs * 0.25, remainingMs / 12 + increment * 750))
  return Math.round(Math.min(budget, normal * 1000 * (0.2 + 0.8 * pressure)))
}
