import { newGame } from "./rules";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { think, type Bot } from "./bots";
import { Engine } from "./engine";
import { MAIA_MODEL, type Maia } from "./maia";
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
): Promise<string | null> {
  const game = newGame(startFen);
  moves.forEach((m) => game.move(m));
  return think(
    bot,
    game,
    (question) => (made.maia ??= startMaia()).ask(question),
    (fen, go, multipv) => engineFor("bot").search(fen, go, { multipv, signal }),
    undefined,
    budgetMs,
  );
}

/** Fetch what the bots need ahead of time, so a first game can start without signal. */
export async function saveForOffline() {
  for (const url of [maiaScript, wasm, MAIA_MODEL])
    if (!(await caches.match(url))) await fetch(url);
}
