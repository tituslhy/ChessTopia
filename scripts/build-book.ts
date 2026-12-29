/**
 * Builds public/book.json: the openings people really play, at four levels.
 *
 *   zstd -dc lichess_db_standard_rated_YYYY-MM.pgn.zst | head -c 1000000000 |
 *     npx tsx scripts/build-book.ts
 *
 * The games come from https://database.lichess.org (CC0). A month holds tens of
 * millions of them, so the first gigabyte or so is plenty.
 */
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { BOOK_LEVELS, positionKey, type Book } from "../src/lib/book";

const PLIES = 16;
/** A position needs this many games, and a move this share of them, to get in. */
const MIN_GAMES = 25;
const MIN_SHARE = 0.04;
/** Lines seen fewer times than this can't add up to much, so skip working them out. */
const MIN_LINE = 3;

/** The first moves of every blitz or slower game between people of similar strength. */
async function* games(): AsyncGenerator<{ rating: number; moves: string[] }> {
  let tags: Record<string, string> = {};
  for await (const line of createInterface({ input: process.stdin })) {
    const tag = /^\[(\w+) "(.*)"\]$/.exec(line);
    if (tag) {
      tags[tag[1]] = tag[2];
      continue;
    }
    if (!line) continue;
    const { WhiteElo, BlackElo, TimeControl = "", WhiteTitle, BlackTitle } = tags;
    tags = {};
    const [white, black] = [Number(WhiteElo), Number(BlackElo)];
    if (!white || !black || Math.abs(white - black) > 200) continue;
    if (!(Number(TimeControl.split("+")[0]) >= 180)) continue;
    if (WhiteTitle === "BOT" || BlackTitle === "BOT") continue;
    const moves = line
      .replace(/\{[^}]*\}/g, "")
      .replace(/\d+\.+|[?!]+|(1-0|0-1|1\/2-1\/2|\*)\s*$/g, " ")
      .trim()
      .split(/\s+/);
    if (moves.length >= PLIES) yield { rating: (white + black) / 2, moves: moves.slice(0, PLIES) };
  }
}

async function main() {
  const lines = BOOK_LEVELS.map(() => new Map<string, number>());
  let total = 0;
  for await (const { rating, moves } of games()) {
    const level = lines[BOOK_LEVELS.findLastIndex((from) => rating >= from)];
    total++;
    let line = "";
    for (const move of moves) {
      line += (line && " ") + move;
      level.set(line, (level.get(line) ?? 0) + 1);
    }
  }
  const game = new Chess();
  const book: Book = lines.map((level) => {
    // The same position can come from different move orders, so add those up.
    const positions = new Map<string, Map<string, number>>();
    for (const [line, n] of level) {
      if (n < MIN_LINE) continue;
      const moves = line.split(" ");
      const last = moves.pop()!;
      game.reset();
      moves.forEach((m) => game.move(m));
      const key = positionKey(game.fen());
      const { lan } = game.move(last);
      const replies = positions.get(key) ?? new Map<string, number>();
      positions.set(key, replies.set(lan, (replies.get(lan) ?? 0) + n));
    }
    const out: Book[number] = {};
    for (const [key, replies] of positions) {
      const played = [...replies.values()].reduce((a, b) => a + b, 0);
      if (played < MIN_GAMES) continue;
      const kept = [...replies]
        .filter(([, n]) => n / played >= MIN_SHARE)
        .sort((a, b) => b[1] - a[1]);
      if (kept.length)
        out[key] = kept.map(([m, n]) => m + Math.round((100 * n) / played)).join(" ");
    }
    return out;
  });
  writeFileSync("public/book.json", JSON.stringify(book) + "\n");
  console.log(`${total} games`);
  book.forEach((b, i) => console.log(`from ${BOOK_LEVELS[i]}: ${Object.keys(b).length} positions`));
}

void main();
