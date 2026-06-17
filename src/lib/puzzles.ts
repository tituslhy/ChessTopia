// ChessTopia — puzzle helpers
// Fetches, maps, validates, and formats chess puzzles from the static JSON manifest.

import { Puzzle } from './types';

const PUZZLES_URL = '/puzzles.json';

/** Raw JSON entry shape before mapping to the Puzzle interface. */
interface RawPuzzleEntry {
  id: number;
  puzzleId: string;
  fen: string;
  moves: string[];
  rating?: number;
  themes?: string[];
}

/**
 * Fetches puzzles from /puzzles.json, maps each raw entry to the Puzzle interface,
 * and returns them as a typed array.
 *
 * Mapping rules:
 *   id       → uses the numeric `id` field from the raw JSON (e.g. 1, 2, …)
 *   fen      → copied directly
 *   moves    → copied directly (interleaved SAN array)
 *   rating   → copied directly
 *   themes   → copied directly
 *   theme    → left undefined
 *   puzzleId → dropped from the output
 */
export async function fetchPuzzles(): Promise<Puzzle[]> {
  const response = await fetch(PUZZLES_URL);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch puzzles: ${response.status} ${response.statusText}`,
    );
  }
  const rawEntries = (await response.json()) as RawPuzzleEntry[];
  return rawEntries.map((entry) => ({
    id: entry.id,
    fen: entry.fen,
    moves: entry.moves,
    rating: entry.rating,
    themes: entry.themes,
    theme: undefined,
  }));
}

/**
 * Returns the expected move at a given step index.
 *
 * @param puzzle - The Puzzle object containing the interleaved SAN array.
 * @param stepIndex - Zero-based index into puzzle.moves.
 * @returns The expected SAN string at that position.
 * @throws {Error} When stepIndex is out of range.
 */
export function getExpectedMove(puzzle: Puzzle, stepIndex: number): string {
  if (stepIndex < 0 || stepIndex >= puzzle.moves.length) {
    throw new Error(
      `Step index ${stepIndex} out of range for puzzle with ${puzzle.moves.length} moves`,
    );
  }
  return puzzle.moves[stepIndex];
}

/**
 * Validates whether a player's input SAN matches the expected move at stepIndex.
 * Case-sensitive comparison. Returns false (with console.warn) if stepIndex is out of range.
 *
 * @param playerSAN - The SAN string entered by the player.
 * @param puzzle - The Puzzle object to validate against.
 * @param stepIndex - Zero-based index into puzzle.moves.
 * @returns `true` if the SAN matches, `false` otherwise or on out-of-range.
 */
export function validatePlayerMove(
  playerSAN: string,
  puzzle: Puzzle,
  stepIndex: number,
): boolean {
  if (stepIndex < 0 || stepIndex >= puzzle.moves.length) {
    console.warn(
      `Step index ${stepIndex} is out of range (${puzzle.moves.length}) for puzzle id=${puzzle.id}`,
    );
    return false;
  }
  return playerSAN === puzzle.moves[stepIndex];
}

/**
 * Returns the next puzzle index with wrap-around.
 *
 * @param currentIndex - The current puzzle's zero-based index.
 * @param totalCount   - Total number of puzzles available.
 * @returns `(currentIndex + 1) % totalCount`, or `0` when totalCount is 0.
 */
export function getNextPuzzleIndex(
  currentIndex: number,
  totalCount: number,
): number {
  if (totalCount === 0) {
    return 0;
  }
  return (currentIndex + 1) % totalCount;
}

/**
 * Formats the full solution display for a puzzle.
 *
 * Player moves (even-indexed) get prefix `N. <move>`.
 * Opponent responses (odd-indexed) get prefix `N... <move>`.
 *
 * @example moves=['e4','e5','Nf3'] → ['1. e4', '1... e5', '2. Nf3']
 */
export function getFullSolutionDisplay(puzzle: Puzzle): string[] {
  return puzzle.moves.map((move, index) => {
    const moveNumber = Math.floor(index / 2) + 1;
    if (index % 2 === 0) {
      // Even index — player's own-move side.
      return `${moveNumber}. ${move}`;
    }
    // Odd index — opponent's response.
    return `${moveNumber}... ${move}`;
  });
}
