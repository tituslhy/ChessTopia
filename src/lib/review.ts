import { newGame } from "./rules";
import { flip, winChance, type Score } from "./uci";
import type { Engine } from "./engine";
import type { GameRecord, MoveNote, RetryCard } from "./store";

export type Grade = "best" | "good" | "inaccuracy" | "mistake" | "blunder";

/** Lichess's thresholds, on how much winning chance a move gave away. */
export function gradeOf(note: Pick<MoveNote, "drop" | "best">, played: string): Grade {
  if (played === note.best || note.drop < 0.005) return "best";
  if (note.drop >= 0.15) return "blunder";
  if (note.drop >= 0.1) return "mistake";
  if (note.drop >= 0.05) return "inaccuracy";
  return "good";
}

export const GRADE_MARK: Record<Grade, string> = {
  best: "",
  good: "",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
};

/** Lichess's per-move accuracy curve, averaged over one side's moves. */
export function accuracy(notes: MoveNote[], side: 0 | 1): number | null {
  const mine = notes.filter((_, i) => i % 2 === side);
  if (!mine.length) return null;
  const each = mine.map((n) =>
    Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * n.drop * 100) - 3.1669)),
  );
  return each.reduce((a, b) => a + b, 0) / each.length;
}

export function positions(game: Pick<GameRecord, "startFen" | "moves">): string[] {
  const c = newGame(game.startFen);
  return [c.fen(), ...game.moves.map((m) => (c.move(m), c.fen()))];
}

function terminalScore(fen: string): Score | null {
  const c = newGame(fen);
  if (c.isCheckmate()) return { type: "mate", value: -0.5 };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { type: "cp", value: 0 };
  return null;
}

export async function reviewGame(
  engine: Engine,
  game: GameRecord,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<MoveNote[]> {
  const fens = positions(game);
  const evals: { score: Score; best: string }[] = [];
  for (const fen of fens) {
    const over = terminalScore(fen);
    if (over) evals.push({ score: over, best: "" });
    else {
      const { lines, best } = await engine.search(fen, "nodes 160000", { signal });
      evals.push({ score: lines[0]?.score ?? { type: "cp", value: 0 }, best: best ?? "" });
    }
    onProgress(evals.length, fens.length);
  }
  return game.moves.map((_, i) => {
    const before = winChance(evals[i].score);
    const after = winChance(flip(evals[i + 1].score));
    const whiteToMoveAfter = fens[i + 1].split(" ")[1] === "w";
    return {
      drop: Math.max(0, before - after),
      best: evals[i].best,
      score: whiteToMoveAfter ? evals[i + 1].score : flip(evals[i + 1].score),
    };
  });
}

/** Turn the player's own mistakes and blunders into positions to practise. */
export function mistakesToCards(game: GameRecord, notes: MoveNote[], rating: number): RetryCard[] {
  const fens = positions(game);
  const mine = game.color === "w" ? 0 : 1;
  return notes.flatMap((n, i) => {
    if (i % 2 !== mine || i === 0 || n.drop < 0.1 || !n.best) return [];
    return [
      {
        id: `${game.id}-${i}`,
        fen: fens[i - 1],
        moves: [game.moves[i - 1], n.best],
        rating: Math.round(rating),
        themes: [],
        source: "game" as const,
        step: 0,
        due: Date.now(),
      },
    ];
  });
}

export const scoreText = (s: Score) => {
  if (s.type === "mate")
    return s.value === 0 ? "#" : `${s.value > 0 ? "" : "-"}M${Math.ceil(Math.abs(s.value))}`;
  const pawns = (s.value / 100).toFixed(1);
  return pawns === "-0.0" ? "0.0" : `${s.value > 0 ? "+" : ""}${pawns}`;
};
