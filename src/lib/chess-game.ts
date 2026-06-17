// ChessTopia — chess.js v1.4.0 wrapper layer (pure logic, no React/Zustand)
// Exported functions are importable from both client components and the Zustand store.

import { Chess } from "chess.js";
import type { BoardSquare, GameStatus, Move, PieceType } from "./types";
import { MoveQuality } from "./types";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Internal types for chess.js verbose move introspection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ChessVerboseMove {
  san: string;
  lan?: string;
  from: string;
  to: string;
  piece: string;
  color: "w" | "b";
  captured?: string;
  flags?: string;
  promotion?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Helpers
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Map a lowercase chess.js piece type to an uppercase PieceType letter. */
function mapPieceToLetter(piece: string): PieceType {
  const mapping: Record<string, PieceType> = {
    p: "P",
    n: "N",
    b: "B",
    r: "R",
    q: "Q",
    k: "K",
  };
  return (mapping[piece] ?? "P") as PieceType;
}

/** Determine the project piece letter from a single verbose move. */
function resolvePieceLetter(mv: ChessVerboseMove): PieceType {
  // For captures / en passant, use the captured piece type.
  if (mv.captured) return mapPieceToLetter(mv.captured);
  // Otherwise fall back to the moving piece.
  return mapPieceToLetter(mv.piece);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 1) createBoard(fen?: string): Chess
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Create a new Chess instance. Defaults to starting position when fen is omitted or invalid.
 */
export function createBoard(fen?: string): Chess {
  if (fen === undefined || fen === null) return new Chess();
  try {
    return new Chess(fen);
  } catch {
    return new Chess();
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 2) getLegalMoves(fen: string): string[]
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Return a list of SAN legal moves for the given FEN position.
 * Returns [] on invalid FEN (no throw to the caller).
 */
export function getLegalMoves(fen: string): string[] {
  try {
    const chess = new Chess(fen);
    return chess.moves();
  } catch {
    return [];
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 3) isValidMove(game: Chess, moveSan: string): boolean
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Check whether a SAN move is legal in the current position WITHOUT mutating game.
 */
export function isValidMove(game: Chess, moveSan: string): boolean {
  const moves = game.moves({ verbose: false });
  return moves.indexOf(moveSan) !== -1;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 4) executeMove(game: Chess, moveSan: string): { game: Chess; move: Move } | null
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Apply a SAN move on the current side of play. Returns the new board + Move shape
 * or null when the move is illegal. Does NOT mutate the input Chess instance.
 */
export function executeMove(
  game: Chess,
  moveSan: string,
): { game: Chess; move: Move } | null {
  const fen = game.fen();

  if (!isValidMove(game, moveSan)) return null;

  const cloned = new Chess(fen);
  const verboseMovesBeforeLen = cloned.history({
    verbose: true,
  }).length;

  cloned.move(moveSan);

  // Re-read the full history after the move to get the last verbose entry.
  const allVerbose = cloned.history({ verbose: true }) as unknown as ChessVerboseMove[];
  if (allVerbose.length === 0) return null;

  const mv: ChessVerboseMove = allVerbose[allVerbose.length - 1];
  const pieceLetter = resolvePieceLetter(mv);

  return {
    game: cloned,
    move: {
      san: mv.san,
      lan: (mv.lan ?? `${mv.from}${mv.to}`) as BoardSquare,
      from: mv.from as BoardSquare,
      to: mv.to as BoardSquare,
      piece: pieceLetter,
      capture: mv.captured !== undefined || mv.flags === "k" || mv.flags === "n",
    },
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 5) checkStatus(game: Chess): GameStatus
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Return the current GameStatus based on chess.js game flags.
 */
export function checkStatus(game: Chess): GameStatus {
  if (game.isCheckmate()) return "checkmate";
  if (game.isStalemate()) return "stalemate";

  // isDraw() covers 50-move rule, insufficient material, threefold repetition in v1.
  if (game.isDraw()) return "draw";

  if (game.isCheck()) return "check";

  return "playing";
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 6) getBoardFen(game: Chess): string
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Return the FEN string of the current position. */
export function getBoardFen(game: Chess): string {
  return game.fen();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 7) getPieceAtSquare(game: Chess, square: string): PieceType | null
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Return the uppercase piece letter at a square (e.g. "P", "N"), or null when empty.
 */
export function getPieceAtSquare(
  game: Chess,
  square: string,
): PieceType | null {
  // chess.js Square is a branded string; cast through unknown to accept the
  // loose BoardSquare type from the project without losing the runtime check.
  const obj = game.get(square as unknown as Parameters<Chess["get"]>[0]);
  if (!obj) return null;
  return mapPieceToLetter(obj.type);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 8) getCapturedPieces(game: Chess): { white, black }
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Compute captured pieces from the game history.
 * white → pieces captured BY white (black-typed pieces taken by white).
 * black → pieces captured BY black (white-typed pieces taken by black).
 */
export function getCapturedPieces(
  game: Chess,
): {
  white: Partial<Record<PieceType, number>>;
  black: Partial<Record<PieceType, number>>;
} {
  const allVerbose = game.history({
    verbose: true,
  }) as unknown as (ChessVerboseMove | null)[];

  const white: Partial<Record<PieceType, number>> = {};
  const black: Partial<Record<PieceType, number>> = {};

  allVerbose.forEach((mv) => {
    if (!mv || !mv.captured) return;
    const capturedPiece = mapPieceToLetter(mv.captured);
    // chess.js v1 verbose moves carry `color: 'w' | 'b'` for the side that moved.
    // That side is the one who captured, so credit its bucket.
    if (mv.color === "w") {
      white[capturedPiece] =
        ((typeof white[capturedPiece] === "number"
          ? (white[capturedPiece] as number)
          : 0) +
          1) as Partial<Record<PieceType, number>>[PieceType];
    } else if (mv.color === "b") {
      black[capturedPiece] =
        ((typeof black[capturedPiece] === "number"
          ? (black[capturedPiece] as number)
          : 0) +
          1) as Partial<Record<PieceType, number>>[PieceType];
    }
  });

  return { white, black };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 9) calculateMoveQuality(actualSAN: string, bestSAN: string, cpDiff: number): MoveQuality
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Evaluate the quality of a move against the best available line.
 * "Best" when SAN matches; otherwise use centipawn-loss thresholds.
 */
export function calculateMoveQuality(
  actualSAN: string,
  bestSAN: string,
  cpDiff: number,
): MoveQuality {
  const diff =
    typeof cpDiff === "number" && !Number.isNaN(cpDiff)
      ? Math.max(0, cpDiff)
      : 0;

  if (lower(actualSAN) === lower(bestSAN)) return MoveQuality.BEST;
  if (diff < 20) return MoveQuality.GOOD;
  if (diff < 50) return MoveQuality.INACCURACY;
  if (diff < 100) return MoveQuality.MISTAKE;

  return MoveQuality.BLUNDER;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Internal helpers
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function lower(s: string): string {
  return typeof s === "string" ? s.toLowerCase() : "";
}
