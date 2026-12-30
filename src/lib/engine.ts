import { is960 } from "./rules";
import { parseInfo, type EngineLine, type SearchResult } from "./uci";

/**
 * Stockfish in a Web Worker. Searches run strictly one after another, so an
 * answer can never be mistaken for the answer to a different position.
 */
export class Engine {
  private worker: Worker;
  private queue: Promise<unknown> = Promise.resolve();
  private listener: (line: string) => void = () => {};
  private fail: (e: Error) => void = () => {};
  private broken: Error | null = null;

  constructor() {
    this.worker = new Worker("/engine/stockfish-19-lite-single.js");
    this.worker.onmessage = (e: MessageEvent<unknown>) => {
      if (typeof e.data === "string") e.data.split("\n").forEach((l) => this.listener(l));
    };
    this.worker.onerror = () => {
      this.broken = new Error("The chess engine failed to load.");
      this.fail(this.broken);
    };
    this.worker.postMessage("uci");
  }

  search(
    fen: string,
    go: string,
    opts: { multipv?: number; signal?: AbortSignal; onLine?: (l: EngineLine) => void } = {},
  ): Promise<SearchResult> {
    const run = () =>
      new Promise<SearchResult>((resolve, reject) => {
        if (this.broken) return reject(this.broken);
        if (opts.signal?.aborted) return reject(new DOMException("Cancelled", "AbortError"));
        const byRank = new Map<number, EngineLine>();
        const stop = () => this.worker.postMessage("stop");
        opts.signal?.addEventListener("abort", stop);
        this.fail = reject;
        this.listener = (line) => {
          const info = parseInfo(line);
          if (info) {
            byRank.set(info.multipv, info);
            if (info.multipv === 1 && !opts.signal?.aborted) opts.onLine?.(info);
          }
          if (!line.startsWith("bestmove")) return;
          opts.signal?.removeEventListener("abort", stop);
          this.listener = () => {};
          this.fail = () => {};
          if (opts.signal?.aborted) return reject(new DOMException("Cancelled", "AbortError"));
          const best = line.split(" ")[1];
          resolve({
            best: best === "(none)" ? null : best,
            lines: [...byRank.values()].sort((a, b) => a.multipv - b.multipv),
          });
        };
        this.worker.postMessage(`setoption name MultiPV value ${opts.multipv ?? 1}`);
        this.worker.postMessage(`setoption name UCI_Chess960 value ${is960(fen)}`);
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go ${go}`);
      });
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  dispose() {
    this.worker.terminate();
    this.broken = new Error("Engine closed.");
    this.fail(this.broken);
  }
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
