import { useState, useEffect } from 'react'
import { Chess, type Color } from 'chess.js'

export type Style = 'Attacking' | 'Defensive' | 'Balanced' | 'Tricky'
export type Bot = { name: string; rating: number; style: Style; bio: string }
export const bots: Bot[] = [
  {
    name: 'Finn',
    rating: 1200,
    style: 'Attacking',
    bio: 'I’ll race your king to the corner. Can you survive my attack?',
  },
  {
    name: 'Moss',
    rating: 900,
    style: 'Defensive',
    bio: 'I tuck my king away, build a wall, and wait for a loose piece.',
  },
  {
    name: 'Pip',
    rating: 400,
    style: 'Balanced',
    bio: 'I’m learning too. Take your time and watch what I leave hanging.',
  },
  {
    name: 'Bram',
    rating: 700,
    style: 'Attacking',
    bio: 'I rush forward with everything. Watch my pawns!',
  },
  {
    name: 'Nyx',
    rating: 1450,
    style: 'Tricky',
    bio: 'I love forks and sneaky checks. Count your defenders.',
  },
  {
    name: 'Ash',
    rating: 1850,
    style: 'Attacking',
    bio: 'Give me an open file and I’ll bring the rooks.',
  },
  {
    name: 'Sage',
    rating: 2050,
    style: 'Defensive',
    bio: 'I’d happily trade down into a quiet endgame.',
  },
  {
    name: 'Flint',
    rating: 2400,
    style: 'Balanced',
    bio: 'I’ll switch from defense to attack the moment you slip.',
  },
  { name: 'Rook', rating: 1650, style: 'Tricky', bio: 'I look for trouble in the middle of the board.' },
]
export const boards = [
  ['Wisteria', '#e9e5f6', '#9181bf'],
  ['Meadow', '#eff1d8', '#769665'],
  ['Walnut', '#f2dcbd', '#b7825e'],
  ['Fjord', '#e1eef5', '#668dab'],
  ['Rose', '#fbe4e6', '#be808d'],
  ['Graphite', '#e1e3ea', '#838997'],
  ['Lagoon', '#daf3e9', '#52978c'],
  ['Honey', '#fff0ce', '#d5a557'],
]
export const defaults = {
  name: 'You',
  avatar: 8,
  set: 0,
  board: 0,
  coords: true,
  legal: true,
  last: true,
  sound: true,
}
export type Prefs = typeof defaults
export type Time = [number, number]
export const formats = ['Bullet', 'Blitz', 'Rapid', 'Classical', 'Untimed', 'Puzzles'] as const
export type Format = (typeof formats)[number]
export const times: Time[] = [
  [1, 0],
  [1, 1],
  [2, 1],
  [3, 0],
  [3, 2],
  [5, 0],
  [5, 3],
  [10, 0],
  [10, 5],
  [15, 10],
  [20, 0],
  [30, 0],
  [30, 20],
  [60, 0],
  [0, 0],
]
export function format([min, inc]: Time): Format {
  const seconds = min * 60 + inc * 40
  return !min
    ? 'Untimed'
    : seconds < 180
      ? 'Bullet'
      : seconds < 600
        ? 'Blitz'
        : seconds < 1800
          ? 'Rapid'
          : 'Classical'
}
export const control = ([min, inc]: Time) =>
  !min ? 'Unlimited' : inc ? min + ' + ' + inc : min + ' min'
export const clock = (ms: number) => {
  const sec = Math.ceil(ms / 1000)
  return (
    Math.floor(sec / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    String(sec % 60).padStart(2, '0')
  )
}
export type Settings = {
  bot: number
  rating: number
  time: Time
  side: Color | 'random'
  rated: boolean
  takebacks: boolean
  hints: boolean
}
export const initial: Settings = {
  bot: 0,
  rating: 1200,
  time: [10, 0],
  side: 'w',
  rated: true,
  takebacks: false,
  hints: false,
}
export function position(moves: string[], fen?: string) {
  const game = new Chess(fen)
  for (const m of moves) game.move(m)
  return game
}
export function delta(player: number, opponent: number, score: number) {
  const expected = 1 / (1 + 10 ** ((opponent - player) / 400))
  const diff = Math.round(32 * (score - expected))
  return score === 1 ? Math.max(1, diff) : score === 0 ? Math.min(-1, diff) : diff
}
export type PuzzleTime = { elapsed: number; target: number }
export function puzzleGain(base: number, { elapsed, target }: PuzzleTime) {
  // Full Elo at target, up to 25% extra when fast, half credit after twice the target.
  const multiplier = Math.min(1.25, Math.max(0.5, 1.5 - elapsed / (2 * target)))
  return Math.max(1, Math.round(base * multiplier))
}
export const signed = (n: number) => (n > 0 ? '+' + n : String(n).replace('-', '−'))
export type Result = {
  when: number
  pool: Format
  before: number
  change: number
  score: number
  rated: boolean
  opponent: number
  bot?: number
  moves?: string[]
  side?: Color
  time?: Time
  reason?: string
  puzzle?: string
  puzzleTime?: PuzzleTime
}
export type RecordBook = {
  ratings: Record<Format, number>
  history: Result[]
  seen: string[]
  missed: string[]
  totals?: Partial<Record<Format, { count: number; wins: number; peak: number }>>
}
export const emptyBook: RecordBook = {
  ratings: { Bullet: 1200, Blitz: 1200, Rapid: 1200, Classical: 1200, Untimed: 1200, Puzzles: 1200 },
  history: [],
  seen: [],
  missed: [],
}
export type Log = (data: Omit<Result, 'before' | 'change' | 'when'>) => number
export function useStored<T>(key: string, init: T) {
  const path = 'chesstopia:' + key
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(path) ?? 'null') ?? init
    } catch {
      return init
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(path, JSON.stringify(value))
    } catch {
      window.dispatchEvent(new Event('storage-failed'))
    }
  }, [value, path])
  return [value, set] as const
}
let ctx: AudioContext | undefined
export function unlock() {
  if (!window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}
export function sound(on: boolean, type: 'move' | 'capture' | 'win' | 'miss' | 'check' = 'move') {
  if (!on || !ctx) return
  const audio = ctx
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  const hz = { move: 480, capture: 260, win: 740, miss: 155, check: 590 }[type]
  const duration = type === 'move' ? 0.075 : type === 'capture' ? 0.13 : 0.26
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(type === 'win' ? 1080 : hz * 0.36, t + duration)
  gain.gain.setValueAtTime(0.16, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(t + duration)
}
