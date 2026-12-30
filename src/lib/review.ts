import { newGame } from "./rules";
import { flip, winChance, type Score } from "./uci";
import type { Chess } from "chess.js";
import type { GameRecord, MoveNote, RetryCard } from "./store";

/** Best to worst, more or less. The same kinds chess.com uses, minus "tricky". */
export const GRADES = [
  "brilliant",
  "great",
  "book",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
] as const;
export type Grade = (typeof GRADES)[number];

export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** What the side to move wins on a square if both keep taking with their cheapest piece. */
export function exchange(g: Chess, square: string): number {
  const cheapest = g
    .moves({ verbose: true })
    .filter((m) => m.captured && m.to === square)
    .sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0];
  if (!cheapest) return 0;
  g.move(cheapest.lan);
  const won = VALUE[cheapest.captured!] - exchange(g, square);
  g.undo();
  return Math.max(0, won);
}

/** The most the side to move could win by taking a piece. Pawns don't count. */
function onOffer(g: Chess): number {
  const targets = g.moves({ verbose: true }).filter((m) => m.captured && m.captured !== "p");
  return Math.max(0, ...[...new Set(targets.map((m) => m.to))].map((sq) => exchange(g, sq)));
}

/** Did this move put a piece, or a rook for a lesser piece, up for grabs on purpose? */
export function isSacrifice(fen: string, move: string): boolean {
  const g = newGame(fen);
  const inCheck = g.isCheck();
  const made = g.move(move);
  const offered = onOffer(g) - (made.captured ? VALUE[made.captured] : 0);
  if (offered < 2) return false;
  // Something may have been lost anyway, and this move only saved the rest of it.
  if (inCheck) return false;
  const fields = fen.split(" ");
  fields[1] = fields[1] === "w" ? "b" : "w";
  fields[3] = "-";
  const passed = newGame(fields.join(" "));
  const attacked = passed.moves({ verbose: true }).some((m) => m.to === made.from && m.captured);
  return !(attacked && onOffer(passed) >= offered);
}

/** Taking back, or taking something for free, is right but not hard to find. */
function isObvious(fen: string, move: string, previous?: string): boolean {
  const g = newGame(fen);
  const made = g.move(move);
  if (!made.captured) return g.moves().length === 0;
  if (previous?.slice(2, 4) === made.to) return true;
  g.undo();
  return exchange(g, made.to) > 0;
}

/**
 * Name every move that has been worked out. The cut-offs for inaccuracy, mistake
 * and blunder are Lichess's, on how much winning chance a move gave away. The
 * rest follow chess.com's descriptions.
 */
export function gradesOf(
  fens: string[],
  moves: string[],
  notes: (MoveNote | undefined)[],
  bookPlies = 0,
): (Grade | undefined)[] {
  return notes.map((note, i) => {
    if (!note) return;
    const { drop, best } = note;
    if (i < bookPlies && drop < 0.1) return "book";
    const mover = fens[i].split(" ")[1];
    const chance = (n: MoveNote) => winChance(mover === "w" ? n.score : flip(n.score));
    const after = chance(note);
    if (drop >= 0.1) {
      // The other side slipped, and this handed it straight back without falling behind.
      const theirs = notes[i - 1];
      const earlier = theirs && chance(theirs) - theirs.drop;
      if (theirs && theirs.drop >= 0.1 && after >= earlier! - 0.05) return "miss";
      return drop >= 0.15 ? "blunder" : "mistake";
    }
    if (drop >= 0.05) return "inaccuracy";
    if (drop >= 0.02) return "good";
    const isBest = moves[i] === best || drop < 0.005;
    if (note.gap != null) {
      const without = after + drop - note.gap;
      if (after >= 0.5 && without < 0.9 && isSacrifice(fens[i], moves[i])) return "brilliant";
      if (moves[i] === best && note.gap >= 0.1 && !isObvious(fens[i], moves[i], moves[i - 1]))
        return "great";
    }
    return isBest ? "best" : "excellent";
  });
}

/** Lichess's per-move accuracy curve, averaged over one side's moves. */
export function accuracy(notes: MoveNote[], side: 0 | 1): number | null {
  const mine = notes.filter((_, i) => i % 2 === side);
  if (!mine.length) return null;
  const each = mine.map((n) =>
    Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * n.drop * 100) - 3.1669)),
  );
  return each.reduce((a, b) => a + b, 0) / each.length;
}

/**
 * What accuracy players of a rating usually manage in one game, and how much that varies.
 * Fitted to 671 rated Lichess games between players rated 600 to 2400.
 */
const TYPICAL = { at: 1500, accuracy: 86.2, perPoint: 0.0044, spread: 6.1 };
/** How far one good or bad day can stray from a player's rating. */
const FORM = 600;
const DOUBT = TYPICAL.spread / TYPICAL.perPoint;
/** How much of a game rating comes from the game. The rest is the player's usual rating. */
export const FROM_THE_GAME = FORM ** 2 / (FORM ** 2 + DOUBT ** 2);
/** Fewer moves than this say nothing about anybody's level. */
const ENOUGH_MOVES = 10;

/**
 * Roughly the rating someone played at. One game says little, so this starts
 * from their usual rating and lets the accuracy pull it up or down.
 */
export function gameRating(notes: MoveNote[], side: 0 | 1, usual: number): number | null {
  const got = accuracy(notes, side);
  const moves = notes.filter((_, i) => i % 2 === side).length;
  if (got === null || moves < ENOUGH_MOVES) return null;
  const { at, accuracy: typical, perPoint } = TYPICAL;
  const shown = Math.max(100, Math.min(3200, at + (got - typical) / perPoint));
  return Math.round((usual + (shown - usual) * FROM_THE_GAME) / 50) * 50;
}

/** Whether the player's side of a game can get a rating: long enough, and played without help. */
export function canRate(game: GameRecord): boolean {
  const helped = !game.rated && Object.values(game.assists ?? {}).some(Boolean);
  const mine = Math.ceil((game.moves.length - (game.color === "w" ? 0 : 1)) / 2);
  return !helped && mine >= ENOUGH_MOVES;
}

export function myGameRating(game: GameRecord, notes: MoveNote[], usual: number): number | null {
  if (!canRate(game)) return null;
  return gameRating(notes, game.color === "w" ? 0 : 1, game.ratingAfter ?? usual);
}

export function positions(game: Pick<GameRecord, "startFen" | "moves">): string[] {
  const c = newGame(game.startFen);
  return [c.fen(), ...game.moves.map((m) => (c.move(m), c.fen()))];
}

export function terminalScore(fen: string): Score | null {
  const c = newGame(fen);
  if (c.isCheckmate()) return { type: "mate", value: -0.5 };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { type: "cp", value: 0 };
  return null;
}

interface Look {
  /** White's point of view. */
  score: Score;
  best: string;
  /** The runner-up, or nothing if there was only one legal move. */
  second?: Score;
}

/** Judge a move from the engine's look at the position before it and the score after. */
export function noteOf(before: Look, move: string, after: Score, mover: "w" | "b"): MoveNote {
  const chance = (s: Score) => winChance(mover === "w" ? s : flip(s));
  const had = chance(before.score);
  return {
    // The engine can think less of its own choice a move later. That isn't the player's fault.
    drop: move === before.best ? 0 : Math.max(0, had - chance(after)),
    best: before.best,
    score: after,
    gap: before.second ? Math.max(0, had - chance(before.second)) : null,
  };
}

/** A review from before moves were compared with the runner-up has to be done again. */
export const finishedReview = (g: GameRecord): MoveNote[] | undefined =>
  g.review?.every((n) => n.gap !== undefined) ? g.review : undefined;

type Search = (
  fen: string,
  go: string,
  multipv: number,
) => Promise<{ best: string | null; lines: { score: Score }[] }>;

export async function reviewGame(
  search: Search,
  game: Pick<GameRecord, "startFen" | "moves">,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<MoveNote[]> {
  const fens = positions(game);
  const looks: Look[] = [];
  for (const fen of fens) {
    const white = (s: Score) => (fen.split(" ")[1] === "w" ? s : flip(s));
    const over = terminalScore(fen);
    if (over) looks.push({ score: white(over), best: "" });
    else {
      const { lines, best } = await search(fen, "nodes 200000", 2);
      looks.push({
        score: white(lines[0]?.score ?? { type: "cp", value: 0 }),
        best: best ?? "",
        second: lines[1] && white(lines[1].score),
      });
    }
    onProgress(looks.length, fens.length);
  }
  return game.moves.map((move, i) =>
    noteOf(looks[i], move, looks[i + 1].score, fens[i].split(" ")[1] as "w" | "b"),
  );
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
        // Ready to try now. Solving it once brings it back tomorrow, not in three days.
        step: -1,
        due: Date.now(),
      },
    ];
  });
}

/** A game leaves at most this many puzzles, so the pile stays small enough to do. */
const PER_GAME = 3;
/** Every other move has to be an inaccuracy at least, or the puzzle would have two right answers. */
const CLEAR = 0.05;

/** Still this likely to win after it, about 1.7 pawns up, and it isn't worth calling a mistake. */
const STILL_GOOD = 0.65;

/** The worst mistakes that had one clearly best answer, in the order they happened. */
export function pickMistakes(game: GameRecord, notes: MoveNote[], rating: number): RetryCard[] {
  const ply = (c: RetryCard) => Number(c.id.slice(c.id.lastIndexOf("-") + 1));
  return mistakesToCards(game, notes, rating)
    .filter((c) => (notes[ply(c)].gap ?? 0) >= CLEAR)
    .filter((c) => {
      const { score } = notes[ply(c)];
      return winChance(game.color === "w" ? score : flip(score)) < STILL_GOOD;
    })
    .sort((a, b) => notes[ply(b)].drop - notes[ply(a)].drop)
    .slice(0, PER_GAME)
    .sort((a, b) => ply(a) - ply(b));
}

export const scoreText = (s: Score) => {
  // Half a move from mate means it is on the board.
  if (s.type === "mate" && Math.abs(s.value) === 0.5) return s.value > 0 ? "1–0" : "0–1";
  if (s.type === "mate")
    return s.value === 0 ? "#" : `${s.value > 0 ? "" : "-"}M${Math.ceil(Math.abs(s.value))}`;
  const pawns = (s.value / 100).toFixed(1);
  return pawns === "-0.0" ? "0.0" : `${s.value > 0 ? "+" : ""}${pawns}`;
};
