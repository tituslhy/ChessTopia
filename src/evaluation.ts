import type { Move } from 'chess.js'

export type Candidate = { move: Move; score: number; continuation?: string[] }

export function shortlist(moves: Move[], weights: number[]) {
  return moves
    .map((move, i) => ({ move, weight: weights[i] }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8)
}

// Compare the same completed search depth for every move. Stockfish can send
// partial updates with a mix of old and new depths just before its deadline.
export class Variations {
  private depth = 0
  private pending: Candidate[] = []
  private allowed: Map<string, Move>
  private count: number
  lines: Candidate[] = []

  constructor(moves: Move[], count: number) {
    this.allowed = new Map(moves.map((m) => [m.lan, m]))
    this.count = count
  }

  read(message: string) {
    const fields = message.match(
      /^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*?\bpv (\w+)/,
    )
    if (!fields) return
    const [, depth, index, kind, value, uci] = fields
    const move = this.allowed.get(uci)
    if (!move) return
    if (+index === 1) {
      this.depth = +depth
      this.pending = []
    }
    if (
      +depth !== this.depth ||
      +index !== this.pending.length + 1 ||
      this.pending.some((line) => line.move.lan === uci)
    )
      return
    const score = kind === 'cp' ? +value : Math.sign(+value) * (100000 - Math.abs(+value) * 100)
    const continuation =
      this.count === 1 ? message.split(' pv ')[1]?.trim().split(/\s+/).slice(1, 4) : undefined
    this.pending.push({ move, score, continuation })
    if (this.pending.length === this.count) this.lines = this.pending.slice()
  }
}

export function searchCommand(depth: number, ms: number, moves?: Move[]) {
  return (
    'go depth ' +
    depth +
    ' movetime ' +
    ms +
    (moves ? ' searchmoves ' + moves.map((m) => m.lan).join(' ') : '')
  )
}
