/**
 * Measures how strong each bot really is.
 *
 * Bots play each other and Stockfish's own strength-limited levels, whose Elo
 * is published by the Stockfish team. A maximum-likelihood fit over every
 * result then puts all the bots on that one scale.
 *
 *   npx tsx scripts/calibrate.ts <minutes> [gamesFile]
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { Chess } from "chess.js";
import type { Book } from "../src/lib/book";
import { bookMove, BOTS, chooseMove, openingMove, type Bot } from "../src/lib/bots";
import { NodeEngine } from "./engine-node";

type Player = { key: string; bot?: Bot; elo?: number };
type Result = { w: string; b: string; s: number; moves?: string };

const minutes = Number(process.argv[2] ?? 10);
const file = process.argv[3] ?? "/tmp/calibration.jsonl";
const ANCHORS = [1320, 1500, 1700, 1900, 2100, 2300, 2500, 2800];
const LANES = 4;
const BOOK: Book = JSON.parse(readFileSync("public/book.json", "utf8"));

const players: Player[] = [
  ...BOTS.map((bot) => ({ key: bot.id, bot })),
  ...ANCHORS.map((elo) => ({ key: `sf${elo}`, elo })),
];

/** Stockfish picks its limited move at depth 1 + level, so searching deeper changes nothing. */
function anchorDepth(elo: number) {
  const e = (elo - 1320) / (3190 - 1320);
  const level = ((37.2473 * e - 40.8525) * e + 22.2943) * e - 0.311438;
  return Math.max(2, Math.floor(Math.max(0, level)) + 2);
}

async function pickMove(engine: NodeEngine, p: Player, game: Chess, history: string[]) {
  if (p.elo) return (await engine.search(game.fen(), `depth ${anchorDepth(p.elo)}`)).best;
  const bot = p.bot!;
  const known = openingMove(bot, history, Math.random) ?? bookMove(bot, BOOK, game, Math.random);
  if (known) return known;
  const { lines, best } = await engine.search(game.fen(), `nodes ${bot.nodes}`, bot.lines);
  return chooseMove(bot, lines, game, Math.random) ?? best;
}

async function play(engines: NodeEngine[], white: Player, black: Player): Promise<Result> {
  const sides = [white, black];
  for (const [i, p] of sides.entries()) {
    engines[i].send(`setoption name UCI_LimitStrength value ${p.elo ? "true" : "false"}`);
    if (p.elo) engines[i].send(`setoption name UCI_Elo value ${p.elo}`);
    await engines[i].newGame();
  }
  const game = new Chess();
  const history: string[] = [];
  while (!game.isGameOver() && history.length < 300) {
    const turn = history.length % 2;
    const move = await pickMove(engines[turn], sides[turn], game, history);
    if (!move) break;
    history.push(move);
    game.move(move);
  }
  const s = game.isCheckmate() ? (game.turn() === "w" ? 0 : 1) : 0.5;
  return { w: white.key, b: black.key, s, moves: history.join(" ") };
}

function load(): Result[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

function fit(results: Result[]) {
  const elo = new Map(players.map((p) => [p.key, p.elo ?? p.bot!.rating]));
  const info = new Map<string, number>();
  for (let iter = 0; iter < 3000; iter++) {
    const grad = new Map<string, number>();
    info.clear();
    // Half a drawn game between neighbours keeps early, lopsided results from running away.
    for (let i = 1; i < BOTS.length; i++) {
      const [x, y] = [BOTS[i - 1].id, BOTS[i].id];
      const e = 1 / (1 + 10 ** ((elo.get(y)! - elo.get(x)!) / 400));
      for (const [k, g] of [
        [x, 0.5 - e],
        [y, e - 0.5],
      ] as const) {
        grad.set(k, (grad.get(k) ?? 0) + g * 0.5);
        info.set(k, (info.get(k) ?? 0) + e * (1 - e) * 0.5);
      }
    }
    for (const r of results) {
      const a = elo.get(r.w),
        b = elo.get(r.b);
      if (a === undefined || b === undefined) continue;
      const e = 1 / (1 + 10 ** ((b - a) / 400));
      for (const [k, g] of [
        [r.w, r.s - e],
        [r.b, e - r.s],
      ] as const) {
        grad.set(k, (grad.get(k) ?? 0) + g);
        info.set(k, (info.get(k) ?? 0) + e * (1 - e));
      }
    }
    for (const p of players) {
      if (p.elo || !info.get(p.key)) continue;
      const step = (grad.get(p.key)! / info.get(p.key)!) * 173.7;
      elo.set(p.key, elo.get(p.key)! + Math.max(-40, Math.min(40, step)) * 0.5);
    }
  }
  return { elo, info };
}

function report() {
  const results = load();
  const { elo, info } = fit(results);
  console.log(`${results.length} games`);
  for (const b of BOTS) {
    const games = results.filter((r) => r.w === b.id || r.b === b.id).length;
    const err = (1.96 * 173.7) / Math.sqrt(info.get(b.id) ?? 1e-9);
    console.log(
      `${b.id.padEnd(10)} listed ${b.rating}  measured ${Math.round(elo.get(b.id)!)} ±${Math.round(err)}  (${games} games)`,
    );
  }
}

async function main() {
  const end = Date.now() + minutes * 60_000;
  const lane = async () => {
    const engines = [new NodeEngine(), new NodeEngine()];
    let elo = fit(load()).elo;
    for (let n = 1; Date.now() < end; n++) {
      if (n % 5 === 0) elo = fit(load()).elo;
      // The Kraken searches far longer than the rest, so it gets fewer games.
      const slow = Math.random() < 0.02 ? 0 : 1;
      const a = players[Math.floor(Math.random() * (BOTS.length - slow))];
      const near = players
        .filter((p) => p !== a && (!slow || p.key !== "kraken"))
        .sort(
          (x, y) =>
            Math.abs(elo.get(x.key)! - elo.get(a.key)!) -
            Math.abs(elo.get(y.key)! - elo.get(a.key)!),
        )
        .slice(0, 5);
      const b = near[Math.floor(Math.random() * near.length)];
      const [w, bl] = Math.random() < 0.5 ? [a, b] : [b, a];
      appendFileSync(file, JSON.stringify(await play(engines, w, bl)) + "\n");
    }
    engines.forEach((e) => e.quit());
  };
  if (minutes > 0) await Promise.all(Array.from({ length: LANES }, lane));
  report();
}

main();
