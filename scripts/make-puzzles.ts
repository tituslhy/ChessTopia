/**
 * Makes puzzles from bot games: finds moves that let the other side win by
 * force, where exactly one reply works. Used for the starter set.
 *
 *   npx tsx scripts/make-puzzles.ts <gamesFile> <howMany> <minutes>
 */
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { toCp, winChance } from "../src/lib/uci";
import { NodeEngine } from "./engine-node";
import { isSound, writePuzzles, type RawPuzzle } from "./puzzle-files";

const [file, want, minutes] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const games = readFileSync(file, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => (JSON.parse(l) as { moves: string }).moves.split(" "))
  .sort(() => Math.random() - 0.5);

/** The best move, if nothing else comes close. */
async function onlyMove(engine: NodeEngine, fen: string, nodes: number) {
  const { lines } = await engine.search(fen, `nodes ${nodes}`, 2);
  if (!lines[0]) return null;
  const top = winChance(lines[0].score);
  const next = lines[1] ? winChance(lines[1].score) : 0;
  return {
    move: lines[0].pv[0],
    score: lines[0].score,
    only: lines.length > 1 && top - next > 0.28,
    top,
  };
}

function describe(
  fens: string[],
  moves: string[],
  mate: boolean,
): Pick<RawPuzzle, "rating" | "themes"> {
  const mine = moves.length / 2;
  const c = new Chess(fens[1]);
  const first = c.move(moves[1]);
  const heavy = (fens[1].split(" ")[0].match(/[nbrq]/gi) ?? []).length;
  const themes = [
    heavy <= 5 ? "endgame" : Number(fens[1].split(" ")[5]) <= 10 ? "opening" : "middlegame",
  ];
  if (mate && mine <= 3) themes.push(`mateIn${mine}`);
  if (moves.some((m) => m.length === 5)) themes.push("promotion");
  const quiet = !first.captured && !/[+#]/.test(first.san);
  if (quiet) themes.push("quietMove");
  const recapture = moves[0].slice(2, 4) === moves[1].slice(2, 4);
  // A rough guess until people have played them: longer and quieter is harder.
  const rating =
    650 + (mine - 1) * 380 + (quiet ? 320 : 0) - (recapture ? 150 : 0) + (mate ? -50 : 100);
  return { rating: Math.round(rating + (heavy - 7) * 18 + Math.random() * 90), themes };
}

async function main() {
  const end = Date.now() + minutes * 60_000;
  const found = new Map<string, RawPuzzle>();
  const lane = async () => {
    const engine = new NodeEngine();
    while (Date.now() < end && found.size < want && games.length) {
      const moves = games.pop()!;
      const c = new Chess();
      let before = 0;
      for (let i = 0; i < moves.length && found.size < want; i++) {
        const start = c.fen();
        c.move(moves[i]);
        if (c.isGameOver()) break;
        const fen = c.fen();
        const quick = await engine.search(fen, "nodes 2500");
        const now = quick.lines[0] ? toCp(quick.lines[0].score) : 0;
        const swing = now + before;
        before = now;
        if (i < 6 || now < 180 || swing < 230) continue;
        const line: string[] = [moves[i]];
        const fens = [start, fen];
        const walk = new Chess(fen);
        let mate = false;
        while (line.length < 10) {
          const mineNow = await onlyMove(engine, walk.fen(), 90_000);
          if (!mineNow?.only || mineNow.top < 0.72) break;
          line.push(mineNow.move);
          walk.move(mineNow.move);
          if (walk.isCheckmate()) mate = true;
          if (walk.isGameOver()) break;
          const reply = await engine.search(walk.fen(), "nodes 60000");
          if (!reply.best) break;
          line.push(reply.best);
          walk.move(reply.best);
          fens.push(walk.fen());
        }
        if (line.length % 2) line.pop();
        if (line.length < 2) continue;
        const p = { id: `ct${found.size}`, fen: start, moves: line, ...describe(fens, line, mate) };
        if (isSound(p)) found.set(fen, { ...p, id: `ct${found.size}` });
      }
    }
    engine.quit();
  };
  await Promise.all([lane(), lane(), lane(), lane()]);
  writePuzzles([...found.values()], "Made from ChessTopia bot games");
}

void main();
