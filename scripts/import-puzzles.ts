/**
 * Builds public/puzzles from the Lichess puzzle database (CC0, database.lichess.org).
 *
 *   zstd -dc lichess_db_puzzle.csv.zst | npx tsx scripts/import-puzzles.ts [perBand]
 *
 * Reads the CSV from stdin and keeps the best-liked puzzles, evenly across
 * ratings, with extra room for themes that would otherwise be rare.
 */
import { createInterface } from "node:readline";
import { BAND, THEME_LABELS } from "../src/lib/puzzles";
import { isSound, writePuzzles, type RawPuzzle } from "./puzzle-files";

const perBand = Number(process.argv[2] ?? 2000);
/** Kept in reserve per theme and band, so every theme has plenty at every level. */
const THEME_RESERVE = 60;

async function main() {
  const pools = new Map<number, { p: RawPuzzle; score: number }[]>();
  let read = 0;
  for await (const line of createInterface({ input: process.stdin })) {
    const [id, fen, moves, rating, rd, popularity, plays, themes] = line.split(",");
    if (id === "PuzzleId" || !themes) continue;
    read++;
    const r = Number(rating);
    // Settled rating, well liked, and tried by enough people to trust both.
    if (Number(rd) > 90 || Number(popularity) < 88 || Number(plays) < 400) continue;
    if (r < 400 || r >= 2900) continue;
    const band = Math.floor(r / BAND) * BAND;
    if (!pools.has(band)) pools.set(band, []);
    pools.get(band)!.push({
      p: {
        id,
        fen,
        moves: moves.split(" "),
        rating: r,
        themes: themes.split(" ").filter((t) => t in THEME_LABELS),
      },
      score: Number(popularity) + Math.log10(Number(plays)),
    });
  }
  const out: RawPuzzle[] = [];
  for (const [, pool] of [...pools].sort((a, b) => a[0] - b[0])) {
    pool.sort((a, b) => b.score - a.score);
    const chosen = new Set<RawPuzzle>();
    for (const theme of Object.keys(THEME_LABELS)) {
      let n = 0;
      for (const { p } of pool) {
        if (n >= THEME_RESERVE) break;
        if (p.themes.includes(theme) && isSound(p)) (chosen.add(p), n++);
      }
    }
    for (const { p } of pool) {
      if (chosen.size >= perBand) break;
      if (!chosen.has(p) && isSound(p)) chosen.add(p);
    }
    out.push(...chosen);
  }
  console.log(`read ${read}`);
  writePuzzles(out, "Lichess puzzle database, CC0, https://database.lichess.org");
}

void main();
