import type { Chess } from "chess.js";

/**
 * Maia-3 is a small neural network trained on millions of Lichess games to
 * guess what a person of a given rating would play. This file turns a game into
 * the numbers it reads, and its answer back into moves. Running it is left to
 * the caller, because the browser and the scripts load it differently.
 *
 * Input: 64 squares, each with the last 8 positions, each with 12 yes/no flags
 * (one per kind of piece). The side to move always sits at the bottom.
 */
const HISTORY = 8;
const KINDS = 12;
const PER_SQUARE = HISTORY * KINDS;
/** Every from-to pair, then promotions by file, file and piece. */
export const MOVE_SLOTS = 64 * 64 + 8 * 8 * 4;
export const MAIA_LEVELS = { min: 600, max: 2600 };
export const MAIA_MODEL = "/maia/maia3-5m-int8.onnx";

export interface MaiaQuestion {
  tokens: Float32Array;
  level: number;
}
/** Runs the network: one raw score per move slot. */
export type Maia = (question: MaiaQuestion) => Promise<Float32Array>;

function flags(fen: string): Uint8Array {
  const [board, turn] = fen.split(" ");
  const out = new Uint8Array(64 * KINDS);
  board.split("/").forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") {
        file += Number(ch);
        continue;
      }
      const white = ch < "a";
      const rank = turn === "w" ? 7 - i : i;
      const mine = white === (turn === "w");
      out[(rank * 8 + file) * KINDS + "pnbrqk".indexOf(ch.toLowerCase()) + (mine ? 0 : 6)] = 1;
      file++;
    }
  });
  return out;
}

/** The positions leading up to now, oldest first, with the current one last. */
export function tokensOf(fens: string[]): Float32Array {
  const last = fens.slice(-HISTORY).map(flags);
  while (last.length < HISTORY) last.unshift(last[0]);
  const out = new Float32Array(64 * PER_SQUARE);
  last.forEach((f, slot) => {
    for (let i = 0; i < f.length; i++)
      if (f[i]) out[Math.floor(i / KINDS) * PER_SQUARE + slot * KINDS + (i % KINDS)] = 1;
  });
  return out;
}

export function slotOf(move: string, turn: "w" | "b"): number {
  const file = (i: number) => move.charCodeAt(i) - 97;
  const rank = (i: number) => (turn === "w" ? Number(move[i]) - 1 : 8 - Number(move[i]));
  if (move.length === 5) return 64 * 64 + file(0) * 32 + file(2) * 4 + "qrbn".indexOf(move[4]);
  return (rank(1) * 8 + file(0)) * 64 + rank(3) * 8 + file(2);
}

/** About how often people castle on a move where they can. */
const CASTLING_960 = 0.2;

/** How likely a person is to play each legal move. */
export function chances(
  scores: Float32Array,
  legal: string[],
  turn: "w" | "b",
  /** Chess960 castling, which Maia has never seen, so it needs a chance of its own. */
  castles: string[] = [],
) {
  const raw = legal.map((m) => scores[slotOf(m, turn)]);
  const top = Math.max(...raw);
  const weights = raw.map((r) => Math.exp(r - top));
  const sum = weights.reduce((a, b) => a + b, 0);
  const out = new Map(legal.map((m, i) => [m, weights[i] / sum]));
  castles.forEach((m) => out.set(m, CASTLING_960));
  return out;
}

/** Up to the last 8 positions of a game, without disturbing it. */
export function recentFens(game: Chess): string[] {
  const fens = [game.fen()];
  const undone = [];
  while (fens.length < HISTORY) {
    const move = game.undo();
    if (!move) break;
    undone.push(move);
    fens.unshift(game.fen());
  }
  undone.reverse().forEach((m) => game.move(m));
  return fens;
}
