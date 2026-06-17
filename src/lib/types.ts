// ChessTopia — shared TypeScript types
// Single source of truth for interfaces used across lib/, hooks/, components/.
// Strict-mode clean: no `any`, no `@ts-ignore`.

// ───────────────────────────────────────────────────────────────────────────
// Piece & board primitives
// ───────────────────────────────────────────────────────────────────────────

/** Standard chess piece letter. Uppercase = white, lowercase = black. */
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

/** A square name in algebraic notation, e.g. 'e4', 'a1'. */
export type BoardSquare = string;

// ───────────────────────────────────────────────────────────────────────────
// Move history
// ───────────────────────────────────────────────────────────────────────────

/** A single chess move. `lan` = long algebraic (e.g. 'e2e4'), `san` = standard (e.g. 'e4'). */
export interface Move {
  san: string;
  lan: string;
  from: BoardSquare;
  to: BoardSquare;
  piece: PieceType;
  capture?: boolean;
}

// ───────────────────────────────────────────────────────────────────────────
// Game state
// ───────────────────────────────────────────────────────────────────────────

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw';

export interface GameState {
  fen: string;
  history: string[];
  moveList: Move[];
  status: GameStatus;
}

// ───────────────────────────────────────────────────────────────────────────
// Engine evaluation
// ───────────────────────────────────────────────────────────────────────────

export interface EvaluationResult {
  /** Centipawn score from the side-to-move's perspective. null when mate. */
  cp: number | null;
  /** Mate-in-N. Positive = engine's side mates, negative = opponent mates. null when no mate. */
  mateIn: number | null;
  /** Principal variations. Each variation is an array of SAN moves. */
  pv: string[][];
  /** Best move in SAN from the current position. */
  bestMove: string;
}

// ───────────────────────────────────────────────────────────────────────────
// Move quality (practice mode feedback)
// ───────────────────────────────────────────────────────────────────────────

export enum MoveQuality {
  BEST = 'Best',
  GOOD = 'Good',
  INACCURACY = 'Inaccuracy',
  MISTAKE = 'Mistake',
  BLUNDER = 'Blunder',
}

// ───────────────────────────────────────────────────────────────────────────
// Puzzles
// ───────────────────────────────────────────────────────────────────────────

export interface Puzzle {
  id: number;
  fen: string;
  /**
   * Full solution interleaved: even indices = player moves, odd = opponent responses.
   * Use this to advance the board state between player inputs.
   */
  moves: string[];
  rating?: number;
  theme?: string;
  themes?: string[];
}

// ───────────────────────────────────────────────────────────────────────────
// Zustand global store
// ───────────────────────────────────────────────────────────────────────────

export type GameMode = 'practice' | 'game' | 'puzzle';

/** The persistent/state-only shape of the store. */
export interface StoreState {
  // Mode
  mode: GameMode;

  // Game state
  fen: string;
  history: string[];
  moveList: Move[];
  status: GameStatus;

  // Engine
  skillLevel: number;
  isThinking: boolean;
  evaluation: number;
  mateIn: number | null;
  engineLines: string[][];

  // UI
  selectedSquare: BoardSquare | null;
  legalMoves: string[];
  lastMove: { from: BoardSquare; to: BoardSquare } | null;
  showEvalBar: boolean;

  // Puzzle-specific
  currentPuzzleId: number | null;
  puzzleStep: number;
  puzzleStatus: 'idle' | 'playing' | 'solved' | 'failed' | 'revealed';
  streak: number;

  // Captured material — keyed by side, then piece letter → count.
  // Read by T-15F CapturedPieces; updated by store from makeMove().
  capturedPieces: {
    white: Partial<Record<PieceType, number>>;
    black: Partial<Record<PieceType, number>>;
  };
}

/** Action signatures for the Zustand store. */
export interface StoreActions {
  // Mode
  setMode: (mode: GameMode) => void;

  // Moves
  makeMove: (moveSan: string) => void;
  undoTakeBack: () => void;
  resetBoard: () => void;

  // Selection
  selectSquare: (square: BoardSquare | null) => void;
  setLegalMoves: (moves: string[]) => void;
  highlightLastMove: (from: BoardSquare, to: BoardSquare) => void;
  clearLastMove: () => void;

  // Engine
  updateEvaluation: (cp: number, mateIn: number | null) => void;
  setEngineLines: (lines: string[][]) => void;
  setSkillLevel: (level: number) => void;
  toggleThinking: (isThinking: boolean) => void;

  // UI
  setShowEvalBar: (show: boolean) => void;

  // Puzzle
  setCurrentPuzzle: (id: number | null) => void;
  advancePuzzleStep: () => void;
  setPuzzleStatus: (status: StoreState['puzzleStatus']) => void;
  incrementStreak: () => void;
  resetStreak: () => void;

  // Captured pieces — called from makeMove() after every executed move.
  updateCapturedPieces: (
    next: {
      white: Partial<Record<PieceType, number>>;
      black: Partial<Record<PieceType, number>>;
    },
  ) => void;
}

/** Full store type passed to `create<Store>()`. */
export type Store = StoreState & StoreActions;

// ───────────────────────────────────────────────────────────────────────────
// Constants
// ───────────────────────────────────────────────────────────────────────────

export const STARTING_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const DEFAULT_SKILL_LEVEL = 5;
