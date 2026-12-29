import { Chess } from "chess.js";

/**
 * chess.js only knows castling from the usual squares. In Chess960 the king and
 * rooks can start anywhere, as long as they finish where they always do: king on
 * the g or c file, rook beside it. This teaches it that, and leaves the rest alone.
 *
 * A Chess960 position names the files of the rooks that can still castle, as in
 * "HAha" (Shredder-FEN), where a normal one says "KQkq". Castling is written as
 * the king taking its own rook, as in "f1h1". Stockfish reads both.
 */
const KING_SIDE = 32;
const QUEEN_SIDE = 64;
type Color = "w" | "b";
type Rights = Record<Color, number>;
interface Internal {
  color: Color;
  from: number;
  to: number;
  piece: string;
  captured?: string;
  flags: number;
}
interface Undo {
  move: Internal;
  kings: Rights;
  turn: Color;
  castling: Rights;
  epSquare: number;
  halfMoves: number;
  moveNumber: number;
}

/** The private parts of chess.js 1.4 that castling touches. The version is pinned for this. */
interface Inside {
  _board: ({ type: string; color: Color } | undefined)[];
  _turn: Color;
  _kings: Rights;
  _castling: Rights;
  _epSquare: number;
  _halfMoves: number;
  _moveNumber: number;
  _hash: bigint;
  _history: Undo[];
  _moves(o?: { legal?: boolean; piece?: string; square?: string }): Internal[];
  _makeMove(m: Internal): void;
  _undoMove(): Internal | null;
  _push(m: Internal): void;
  _attacked(by: Color, square: number): boolean;
  _isKingAttacked(color: Color): boolean;
  _computeHash(): bigint;
  _castlingKey(): bigint;
  _incPositionCount(): void;
  fen(o?: { forceEnpassantSquare?: boolean }): string;
}
const Base = Chess as unknown as new (fen: string) => Inside;

const other = (c: Color): Color => (c === "w" ? "b" : "w");
const isCastle = (m: Internal) => (m.flags & (KING_SIDE | QUEEN_SIDE)) !== 0;
/** chess.js numbers squares 16 to a rank, with a8 as 0. */
const square = (color: Color, file: number) => (color === "w" ? 112 : 0) + file;
const fileOf = (letter: string) => letter.toLowerCase().charCodeAt(0) - 97;

class Chess960 extends Base {
  /** Where each side's castling rooks started. */
  private rooks: Record<Color, Record<number, number>>;

  constructor(fen: string) {
    const fields = fen.split(" ");
    const letters = fields[2];
    fields[2] = "-";
    super(fields.join(" "));
    this.rooks = { w: {}, b: {} };
    this._castling = { w: 0, b: 0 };
    for (const letter of letters) {
      const color = letter < "a" ? "w" : "b";
      const rook = square(color, fileOf(letter));
      const side = rook > this._kings[color] ? KING_SIDE : QUEEN_SIDE;
      this.rooks[color][side] = rook;
      this._castling[color] |= side;
    }
    this._hash = this._computeHash();
    this._incPositionCount();
  }

  override fen(o?: { forceEnpassantSquare?: boolean }): string {
    const fields = super.fen(o).split(" ");
    const name = (c: Color, side: number) => {
      if (!(this._castling[c] & side)) return "";
      const letter = "abcdefgh"[this.rooks[c][side] & 7];
      return c === "w" ? letter.toUpperCase() : letter;
    };
    fields[2] =
      name("w", KING_SIDE) + name("w", QUEEN_SIDE) + name("b", KING_SIDE) + name("b", QUEEN_SIDE) ||
      "-";
    return fields.join(" ");
  }

  override _moves(o: { legal?: boolean; piece?: string; square?: string } = {}): Internal[] {
    const rights = this._castling;
    this._castling = { w: 0, b: 0 };
    const moves = super._moves(o);
    this._castling = rights;
    const us = this._turn;
    const king = this._kings[us];
    if (o.piece && o.piece.toLowerCase() !== "k") return moves;
    if (o.square && square("w", fileOf(o.square)) - (Number(o.square[1]) - 1) * 16 !== king)
      return moves;
    for (const side of [KING_SIDE, QUEEN_SIDE])
      if (this.canCastle(us, side)) moves.push(this.castle(us, side));
    return moves;
  }

  private castle(color: Color, side: number): Internal {
    return {
      color,
      from: this._kings[color],
      to: this.rooks[color][side],
      piece: "k",
      flags: side,
    };
  }

  private canCastle(us: Color, side: number): boolean {
    if (!(this._castling[us] & side)) return false;
    const king = this._kings[us];
    const rook = this.rooks[us][side];
    const [kingTo, rookTo] = landing(us, side);
    const [from, to] = [Math.min(king, rook, kingTo, rookTo), Math.max(king, rook, kingTo, rookTo)];
    for (let sq = from; sq <= to; sq++)
      if (sq !== king && sq !== rook && this._board[sq]) return false;
    for (let sq = Math.min(king, kingTo); sq <= Math.max(king, kingTo); sq++)
      if (this._attacked(other(us), sq)) return false;
    // The rook may have been the only thing between the king and an attacker.
    this._makeMove(this.castle(us, side));
    const safe = !this._isKingAttacked(us);
    this._undoMove();
    return safe;
  }

  override _makeMove(move: Internal) {
    const us = this._turn;
    const them = other(us);
    const rights = { ...this._castling };
    if (isCastle(move)) {
      this._push(move);
      const [kingTo, rookTo] = landing(us, move.flags);
      this.swap([move.from, move.to], [kingTo, rookTo]);
      this._kings[us] = kingTo;
      this._castling[us] = 0;
      this._epSquare = -1;
      this._halfMoves++;
      if (us === "b") this._moveNumber++;
      this._turn = them;
      this._hash = this._computeHash();
      return;
    }
    super._makeMove(move);
    // chess.js drops rights when something leaves a1 or h1, so work them out again.
    if (move.piece === "k") rights[us] = 0;
    for (const side of [KING_SIDE, QUEEN_SIDE]) {
      if (move.from === this.rooks[us][side]) rights[us] &= ~side;
      if (move.to === this.rooks[them][side]) rights[them] &= ~side;
    }
    this._hash ^= this._castlingKey();
    this._castling = rights;
    this._hash ^= this._castlingKey();
  }

  override _undoMove(): Internal | null {
    const last = this._history.at(-1);
    if (!last || !isCastle(last.move)) return super._undoMove();
    this._history.pop();
    const { move } = last;
    this._kings = last.kings;
    this._turn = last.turn;
    this._castling = last.castling;
    this._epSquare = last.epSquare;
    this._halfMoves = last.halfMoves;
    this._moveNumber = last.moveNumber;
    this.swap(landing(this._turn, move.flags), [move.from, move.to]);
    this._hash = this._computeHash();
    return move;
  }

  /** Lift king and rook together, because either may land where the other stood. */
  private swap(from: [number, number], to: [number, number]) {
    const lifted = from.map((sq) => this._board[sq]);
    from.forEach((sq) => delete this._board[sq]);
    to.forEach((sq, i) => (this._board[sq] = lifted[i]));
  }
}

/** Where the king and the rook finish. */
const landing = (color: Color, side: number): [number, number] =>
  side === KING_SIDE ? [square(color, 6), square(color, 5)] : [square(color, 2), square(color, 3)];

/** Does this position still have Chess960 castling in it? */
export const is960 = (fen: string) => /^[A-Ha-h]+$/.test(fen.split(" ")[2] ?? "");

/** The rules for any position, normal or Chess960. Use this instead of `new Chess()`. */
export const newGame = (fen?: string): Chess =>
  fen && is960(fen) ? (new Chess960(fen) as unknown as Chess) : new Chess(fen);

/** The two squares a move left and reached, given what the move is called. */
export function squaresOf(uci: string, san: string): [string, string] {
  const [from, to] = [uci.slice(0, 2), uci.slice(2, 4)];
  if (!san.startsWith("O-O")) return [from, to];
  return [from, (san.startsWith("O-O-O") ? "c" : "g") + from[1]];
}

/**
 * One of the 960 starting positions: bishops on opposite colours, king between
 * the rooks, and Black mirroring White.
 */
export function shuffledFen(rng: () => number = Math.random): string {
  const rank: string[] = Array(8).fill("");
  const free = () => rank.flatMap((p, i) => (p ? [] : [i]));
  const pick = (xs: number[]) => xs[Math.floor(rng() * xs.length)];
  rank[pick([0, 2, 4, 6])] = "b";
  rank[pick([1, 3, 5, 7])] = "b";
  rank[pick(free())] = "q";
  rank[pick(free())] = "n";
  rank[pick(free())] = "n";
  const [a, b, c] = free();
  rank[a] = "r";
  rank[b] = "k";
  rank[c] = "r";
  const row = rank.join("");
  const rooks = "abcdefgh"[c] + "abcdefgh"[a];
  return `${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w ${rooks.toUpperCase()}${rooks} - 0 1`;
}
