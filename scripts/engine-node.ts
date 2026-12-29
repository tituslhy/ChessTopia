import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { is960 } from "../src/lib/rules";
import { parseInfo, type EngineLine } from "../src/lib/uci";

/** The same Stockfish build the browser uses, driven over stdin for the scripts. */
export class NodeEngine {
  private proc: ChildProcessWithoutNullStreams;
  private onLine: (line: string) => void = () => {};

  constructor() {
    const file = fileURLToPath(
      new URL("../public/engine/stockfish-19-lite-single.js", import.meta.url),
    );
    this.proc = spawn(process.execPath, [file], { cwd: path.dirname(file) });
    createInterface({ input: this.proc.stdout }).on("line", (l) => this.onLine(l));
  }

  send(cmd: string) {
    this.proc.stdin.write(cmd + "\n");
  }

  private until(cmd: string, done: (line: string) => boolean): Promise<void> {
    return new Promise((resolve) => {
      this.onLine = (line) => done(line) && resolve();
      this.send(cmd);
    });
  }

  ready() {
    return this.until("isready", (l) => l === "readyok");
  }

  async newGame() {
    this.send("ucinewgame");
    await this.ready();
  }

  async search(
    fen: string,
    go: string,
    multipv = 1,
  ): Promise<{ best: string | null; lines: EngineLine[] }> {
    const byRank = new Map<number, EngineLine>();
    this.send(`setoption name MultiPV value ${multipv}`);
    this.send(`setoption name UCI_Chess960 value ${is960(fen)}`);
    this.send(`position fen ${fen}`);
    let best: string | null = null;
    await this.until(`go ${go}`, (line) => {
      const info = parseInfo(line);
      if (info) byRank.set(info.multipv, info);
      if (!line.startsWith("bestmove")) return false;
      best = line.split(" ")[1];
      if (best === "(none)") best = null;
      return true;
    });
    return { best, lines: [...byRank.values()].sort((a, b) => a.multipv - b.multipv) };
  }

  quit() {
    this.proc.kill();
  }
}
