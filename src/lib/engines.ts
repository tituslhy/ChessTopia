import { newGame } from "./rules";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { givesUp, offersDraw, takesDraw, think, type Bot, type Thought } from "./bots";
import { Engine } from "./engine";
import { chances, MAIA_LEVELS, MAIA_MODEL, recentFens, tokensOf, type Maia } from "./maia";
import { PORTRAITS } from "./portraits";
import maiaScript from "./maia.worker?worker&url";

/** One engine plays, the other analyses, so neither waits for the other. */
const made: { bot?: Engine; analysis?: Engine; maia?: { ask: Maia; close: () => void } } = {};
export const engineFor = (job: "bot" | "analysis"): Engine => (made[job] ??= new Engine());

function startMaia() {
  const worker = new Worker(maiaScript, { type: "module" });
  const waiting = new Map<number, (r: { scores?: Float32Array; error?: string }) => void>();
  const settle = (error: string) => {
    waiting.forEach((done) => done({ error }));
    waiting.clear();
  };
  let asked = 0;
  worker.onmessage = ({ data }) => {
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
  };
  worker.onerror = () => settle("Maia failed to load.");
  const ask: Maia = (question) =>
    new Promise((resolve, reject) => {
      const id = asked++;
      waiting.set(id, ({ scores, error }) => (scores ? resolve(scores) : reject(new Error(error))));
      worker.postMessage({ ...question, id });
    });
  return {
    ask,
    close: () => {
      worker.terminate();
      settle("Maia was closed.");
    },
  };
}

/** After a failed load, throw the engine away so the next attempt starts clean. */
export function resetEngine(job: "bot" | "analysis") {
  made[job]?.dispose();
  delete made[job];
  if (job === "analysis") return;
  made.maia?.close();
  delete made.maia;
}

export async function botMove(
  bot: Bot,
  startFen: string | undefined,
  moves: string[],
  signal: AbortSignal,
  budgetMs?: number,
): Promise<Thought> {
  const game = newGame(startFen);
  moves.forEach((m) => game.move(m));
  const search = (fen: string, go: string, multipv: number) =>
    engineFor("bot").search(fen, go, { multipv, signal });
  const thought = await think(
    bot,
    game,
    (question) => (made.maia ??= startMaia()).ask(question),
    search,
    undefined,
    budgetMs,
  );
  // One legal move, or taking straight back, needs no thought at all.
  const last = moves.at(-1);
  const legal = game.moves({ verbose: true });
  const back = legal.find(
    (m) => m.lan === thought.move && m.captured && m.to === last?.slice(2, 4),
  );
  return {
    ...thought,
    sure: legal.length === 1 ? 1 : back ? Math.max(0.9, thought.sure) : thought.sure,
  };
}

/** How likely the bot thought your last move was, from 0 to 1. */
export async function botExpected(
  bot: Bot,
  startFen: string | undefined,
  moves: string[],
): Promise<number> {
  const last = moves.at(-1);
  if (!last || !made.maia) return 0.5;
  const game = newGame(startFen);
  moves.slice(0, -1).forEach((m) => game.move(m));
  const legal = game.moves({ verbose: true }).map((m) => m.lan);
  const level = bot.level || MAIA_LEVELS.max;
  const scores = await made.maia.ask({ tokens: tokensOf(recentFens(game)), level });
  return chances(scores, legal, game.turn(), []).get(last) ?? 0.5;
}

/** Whether the bot resigns instead of making its move. */
export function botGivesUp(
  bot: Bot,
  startFen: string | undefined,
  moves: string[],
  shortOfTime: boolean,
  signal: AbortSignal,
): Promise<boolean> {
  const game = newGame(startFen);
  moves.forEach((m) => game.move(m));
  return givesUp(
    bot,
    game,
    (fen, go, multipv) => engineFor("bot").search(fen, go, { multipv, signal }),
    shortOfTime,
  );
}

/** Draws: whether the bot agrees to yours, or offers one of its own. */
export async function botOnDraw(
  what: "takes" | "offers",
  bot: Bot,
  startFen: string | undefined,
  moves: string[],
  opponent: { rating: number; shortOfTime: boolean },
  signal: AbortSignal,
): Promise<boolean> {
  const game = newGame(startFen);
  moves.forEach((m) => game.move(m));
  return (what === "takes" ? takesDraw : offersDraw)(
    bot,
    game,
    (fen, go, multipv) => engineFor("bot").search(fen, go, { multipv, signal }),
    opponent,
  );
}

/** Fetch what the bots need ahead of time, so a first game can start without signal. */
export async function saveForOffline() {
  for (const url of [maiaScript, wasm, MAIA_MODEL, ...Object.values(PORTRAITS)])
    if (!(await caches.match(url))) await fetch(url);
}
