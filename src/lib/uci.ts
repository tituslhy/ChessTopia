/** Pure helpers for reading Stockfish's UCI output. Shared by the browser and the scripts. */

export interface Score {
  type: "cp" | "mate";
  value: number;
}

export interface EngineLine {
  multipv: number;
  depth: number;
  /** From the point of view of the side to move. */
  score: Score;
  /** Moves in UCI form, best first. */
  pv: string[];
}

export function parseInfo(line: string): EngineLine | null {
  if (!line.startsWith("info ") || /(upper|lower)bound/.test(line)) return null;
  const score = line.match(/ score (cp|mate) (-?\d+)/);
  const pv = line.match(/ pv (.+)$/);
  if (!score || !pv) return null;
  return {
    multipv: Number(line.match(/ multipv (\d+)/)?.[1] ?? 1),
    depth: Number(line.match(/ depth (\d+)/)?.[1] ?? 0),
    score: { type: score[1] as Score["type"], value: Number(score[2]) },
    pv: pv[1].trim().split(/\s+/),
  };
}

/** One number for any score. Mates sit just outside the clamp, nearer mates further out. */
export function toCp(score: Score, clamp = 1500): number {
  if (score.type === "cp") return Math.max(-clamp, Math.min(clamp, score.value));
  const distance = Math.min(Math.abs(score.value), 40);
  const value = clamp + 500 - distance * 10;
  return score.value > 0 ? value : -value;
}

/** Chance of winning (0 to 1) for the side the score belongs to. Lichess's published curve. */
export function winChance(score: Score): number {
  if (score.type === "mate") return score.value > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-0.00368208 * score.value));
}

export function flip(score: Score): Score {
  return { type: score.type, value: score.value === 0 ? 0 : -score.value };
}

export interface SearchResult {
  best: string | null;
  lines: EngineLine[];
}
