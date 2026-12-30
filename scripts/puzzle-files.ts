import { newGame } from "../src/lib/rules";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BAND, THEME_LABELS, type PuzzleIndex, type Row } from "../src/lib/puzzles";

export interface RawPuzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

const DIR = fileURLToPath(new URL("../public/puzzles/", import.meta.url));

/** Every listed move must be legal, and mate puzzles must really end in mate. */
export function isSound(p: RawPuzzle): boolean {
  if (p.moves.length < 2 || p.moves.length % 2) return false;
  try {
    const c = newGame(p.fen);
    p.moves.forEach((m) => c.move(m));
    return !p.themes.some((t) => /^mateIn\d/.test(t)) || c.isCheckmate();
  } catch {
    return false;
  }
}

/** Write one small file per 100 rating points, so a phone only loads what it needs. */
export function writePuzzles(puzzles: RawPuzzle[], source: string) {
  mkdirSync(DIR, { recursive: true });
  readdirSync(DIR).forEach((f) => rmSync(DIR + f));
  const themes = Object.keys(THEME_LABELS);
  const bands = new Map<number, Row[]>();
  for (const p of puzzles) {
    const from = Math.floor(p.rating / BAND) * BAND;
    const tags = p.themes.map((t) => themes.indexOf(t)).filter((i) => i >= 0);
    const row: Row = [p.id, p.fen, p.moves.join(" "), p.rating, tags];
    if (!bands.has(from)) bands.set(from, []);
    bands.get(from)!.push(row);
  }
  const index: PuzzleIndex = {
    source,
    total: puzzles.length,
    themes,
    bands: [...bands]
      .sort((a, b) => a[0] - b[0])
      .map(([from, rows]) => ({ from, count: rows.length })),
  };
  bands.forEach((rows, from) => writeFileSync(`${DIR}${from}.json`, JSON.stringify(rows)));
  writeFileSync(`${DIR}index.json`, JSON.stringify(index));
  console.log(`${puzzles.length} puzzles in ${bands.size} files`);
}
