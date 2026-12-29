import { loadBook } from "./book";
import { bookMove, chooseMove, openingMove, type Bot } from "./bots";
import { Engine } from "./engine";
import { Chess } from "chess.js";

/** One engine plays, the other analyses, so neither waits for the other. */
const made: { bot?: Engine; analysis?: Engine } = {};
export const engineFor = (job: "bot" | "analysis"): Engine => (made[job] ??= new Engine());

/** After a failed load, throw the engine away so the next attempt starts clean. */
export function resetEngine(job: "bot" | "analysis") {
  made[job]?.dispose();
  delete made[job];
}

export async function botMove(
  bot: Bot,
  startFen: string | undefined,
  moves: string[],
  signal: AbortSignal,
): Promise<string | null> {
  const game = new Chess(startFen);
  moves.forEach((m) => game.move(m));
  if (!startFen) {
    const known =
      openingMove(bot, moves, Math.random) ?? bookMove(bot, await loadBook(), game, Math.random);
    if (known) return known;
  }
  const { lines, best } = await engineFor("bot").search(game.fen(), `nodes ${bot.nodes}`, {
    multipv: bot.lines,
    signal,
  });
  return chooseMove(bot, lines, game, Math.random) ?? best;
}
