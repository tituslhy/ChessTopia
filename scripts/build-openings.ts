/**
 * Builds public/openings.json: every position in the Lichess openings table.
 *
 *   npx tsx scripts/build-openings.ts openings.json
 *
 * The input is data/openings.json from the npm package chess-opening-info: a list
 * of { name, moves }, with moves like "e2e4 e7e5". The names and lines come from
 * https://github.com/lichess-org/chess-openings (CC0).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { openingKey, type Openings } from "../src/lib/openings";
import { newGame } from "../src/lib/rules";

const lines: { name: string; moves: string }[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const names = [...new Set(lines.map((l) => l.name))];
const index = new Map(names.map((n, i) => [n, i]));
const at: Openings["at"] = {};
// Shortest lines first, so a position reached two ways keeps its simplest name.
lines.sort((a, b) => a.moves.length - b.moves.length);
for (const { name, moves } of lines) {
  const g = newGame();
  const uci = moves.split(" ");
  uci.forEach((m, i) => {
    g.move(m);
    const key = openingKey(g.fen());
    if (i < uci.length - 1) at[key] ??= -1;
    else if ((at[key] ?? -1) < 0) at[key] = index.get(name)!;
  });
}
writeFileSync("public/openings.json", JSON.stringify({ names, at } satisfies Openings));
console.log(`${names.length} openings, ${Object.keys(at).length} positions`);
