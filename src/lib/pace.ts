import type { PuzzleLike } from "./results";

const FASTEST = 1.5;
const SLOWEST = 0.4;

/** How long a puzzle should take: longer when it's harder, and for every extra move to find. */
export function targetMs(p: Pick<PuzzleLike, "rating" | "moves">): number {
  const toFind = Math.max(1, Math.floor(p.moves.length / 2));
  const seconds = (10 + p.rating / 100) * (0.5 + toFind / 2);
  return Math.round(seconds / 5) * 5000;
}

/**
 * What a solve is worth: 1.5 times the points in the first third of the target, 1 at the
 * target, and down to 0.4 at four times the target. It never reaches nothing.
 */
export function paceFactor(ms: number, target: number): number {
  const t = ms / target;
  if (t <= 1 / 3) return FASTEST;
  if (t <= 1) return FASTEST - ((t - 1 / 3) / (2 / 3)) * (FASTEST - 1);
  return Math.max(SLOWEST, 1 - ((t - 1) / 3) * (1 - SLOWEST));
}
