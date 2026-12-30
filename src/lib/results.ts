import { paceFactor, targetMs } from "./pace";
import { Chess } from "chess.js";
import { botById } from "./bots";
import { afterBreak, MIN_RATING, newRating, updateRating } from "./rating";
import { dayKey } from "./time";
import { pickMistakes } from "./review";
import {
  ratingKey,
  type GameRecord,
  type LiveGame,
  type MoveNote,
  type RatingKey,
  type RetryCard,
  type State,
} from "./store";

/** Bots don't have good and bad days, so their ratings carry little uncertainty. */
export const BOT_RD = 50;
const DAY = 86_400_000;
export const RETRY_DAYS = [1, 3, 7, 21];

export function currentRating(s: State, key: RatingKey, now = Date.now()) {
  const entry = s.ratings[key];
  return { ...entry, ...afterBreak(entry, (now - entry.at) / DAY) };
}

function rate(
  s: State,
  key: RatingKey,
  them: { r: number; rd: number },
  score: number,
  now: number,
  /** Stretches or shrinks a gain. Losses are never scaled, and a gain is always at least 1. */
  pace = 1,
) {
  const before = currentRating(s, key, now);
  const after = updateRating(before, them, score);
  if (pace !== 1 && after.r > before.r)
    after.r = before.r + Math.max(1, (after.r - before.r) * pace);
  const shown = Math.round(after.r);
  const entry = {
    ...after,
    at: now,
    games: before.games + 1,
    start: before.start,
    peak: Math.max(before.peak, shown),
    low: Math.min(before.low, shown),
    since: before.since,
  };
  return {
    delta: shown - Math.round(before.r),
    after: shown,
    state: {
      ...s,
      ratings: { ...s.ratings, [key]: entry },
      history: [...s.history, { t: now, key, r: shown }].slice(-4000),
    } satisfies State,
  };
}

const SCORE = { win: 1, draw: 0.5, loss: 0 } as const;

export function finishGame(
  s: State,
  live: LiveGame,
  result: GameRecord["result"],
  reason: string,
  now = Date.now(),
): State {
  const bot = botById(live.botId);
  const record: GameRecord = {
    id: live.id,
    botId: live.botId,
    color: live.color,
    tc: live.tc,
    rated: live.rated,
    shuffle: live.shuffle,
    assists: live.assists,
    startFen: live.startFen,
    moves: live.moves,
    at: now,
    result,
    reason,
    botRating: bot.rating,
    clocks: live.clocks,
    ...(s.settings.saveMistakes && live.moves.length > 0 && { practice: "due" as const }),
  };
  let next = s;
  if (live.rated) {
    const rated = rate(s, ratingKey(live), { r: bot.rating, rd: BOT_RD }, SCORE[result], now);
    next = rated.state;
    record.delta = rated.delta;
    record.ratingAfter = rated.after;
  }
  return { ...next, live: null, games: [record, ...next.games].slice(0, 400) };
}

/** How unsure a rating is when the player says what it should be. */
export const PICKED_RD = 170;

/** Start the chosen ratings over from a level the player names. Games and other ratings stay. */
export function setLevels(s: State, keys: RatingKey[], level: number, now = Date.now()): State {
  const r = Math.round(Math.max(MIN_RATING, Math.min(3200, level)));
  const ratings = { ...s.ratings };
  for (const key of keys)
    ratings[key] = {
      ...newRating(r, PICKED_RD),
      ...{ at: now, since: now, games: s.ratings[key].games, start: r, peak: r, low: r },
    };
  const marks = keys.map((key) => ({ t: now, key, r }));
  return { ...s, ratings, history: [...s.history, ...marks].slice(-4000) };
}

/** One rating's chart: where it began, then every result. Only the latest `most` are kept. */
export function ratingPoints(s: State, key: RatingKey, most = 200): { t: number; r: number }[] {
  const { since, start } = s.ratings[key];
  const all = s.history.filter((h) => h.key === key && h.t >= (since ?? 0));
  const [first] = all;
  // A rating that was started over has its beginning on file already. A full history has lost it.
  const whole = first && first.t !== since && s.history.length < 4000;
  const points = whole ? [{ t: first.t, r: Math.round(start) }, ...all] : all;
  return points.slice(-most).map(({ t, r }) => ({ t, r }));
}

/** Take that back: the ratings and their charts return to how they were in `before`. */
export function undoLevels(s: State, keys: RatingKey[], before: State): State {
  const ratings = { ...s.ratings };
  for (const key of keys) ratings[key] = before.ratings[key];
  const set = (h: State["history"][number]) =>
    keys.includes(h.key) && h.t === s.ratings[h.key].since;
  return { ...s, ratings, history: s.history.filter((h) => !set(h)) };
}

/** A practice game with take backs can go on after it ends, unless the clock ended it. */
export const canResume = (g: GameRecord) =>
  !g.rated && g.assists.takebacks && g.clocks !== undefined && !g.reason.startsWith("Time");

/** Un-end a practice game: your last move comes back, and the bot's answer with it. */
const isFrom = (c: RetryCard, gameId: string) =>
  c.source === "game" && c.id.slice(0, c.id.lastIndexOf("-")) === gameId;

export const resigned = (g: GameRecord) => g.reason.endsWith("resigned");
export const AGREED = "Draw agreed";
/** Ended by a word, not by the board, so it can carry on from the very same position. */
export const calledOff = (g: GameRecord) => resigned(g) || g.reason === AGREED;

export function resumeGame(s: State, g: GameRecord): State {
  const myTurn = (g.moves.length % 2 === 0) === (g.color === "w");
  const drop = calledOff(g) ? 0 : myTurn ? 2 : 1;
  const { id, botId, color, tc, rated, shuffle, assists, startFen } = g;
  const moves = drop ? g.moves.slice(0, -drop) : g.moves;
  const live: LiveGame = {
    ...{ id, botId, color, tc, rated, shuffle, assists, startFen, moves },
    at: Date.now(),
    clocks: g.clocks!,
    ...(resigned(g) && g.result === "win" && { playOn: true }),
    // Changed your mind about a draw: the bot doesn't bring it up again straight away.
    ...(g.reason === AGREED && { botOffer: { at: moves.length, count: 1, open: false } }),
  };
  // The game isn't over after all, so its mistakes aren't settled yet either.
  const retry = s.puzzles.retry.filter((c) => !isFrom(c, id));
  return {
    ...s,
    live,
    games: s.games.filter((x) => x.id !== id),
    puzzles: { ...s.puzzles, retry },
  };
}

export interface PuzzleLike {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

export function recordPuzzle(
  s: State,
  p: PuzzleLike,
  solved: boolean,
  /** `ms` is the thinking time, which changes what a solve is worth. */
  opts: { rated: boolean; ms?: number },
  now = Date.now(),
): { state: State; delta: number } {
  let next = s;
  let delta = 0;
  if (opts.rated) {
    const pace = opts.ms === undefined ? 1 : paceFactor(opts.ms, targetMs(p));
    const r = rate(s, "puzzle", { r: p.rating, rd: 80 }, solved ? 1 : 0, now, pace);
    next = r.state;
    delta = r.delta;
  }
  const bump = (e?: [number, number]): [number, number] => [
    (e?.[0] ?? 0) + (solved ? 1 : 0),
    (e?.[1] ?? 0) + 1,
  ];
  const z = next.puzzles;
  const day = dayKey(new Date(now));
  const themes = { ...z.themes };
  p.themes.forEach((t) => (themes[t] = bump(themes[t])));
  const run = solved ? z.run + 1 : 0;
  const hasCard = z.retry.some((c) => c.id === p.id);
  const retry =
    solved || hasCard
      ? z.retry
      : [...z.retry, { ...p, source: "puzzle" as const, step: 0, due: now + DAY * RETRY_DAYS[0] }];
  return {
    delta,
    state: {
      ...next,
      puzzles: {
        ...z,
        seen: z.seen.includes(p.id) ? z.seen : [...z.seen, p.id].slice(-20000),
        themes,
        days: { ...z.days, [day]: bump(z.days[day]) },
        retry: retry.slice(-500),
        run,
        bestRun: Math.max(z.bestRun, run),
      },
    },
  };
}

/** Right answer: see it again later, further out each time. Wrong answer: back to tomorrow. */
export function reviewCard(s: State, id: string, solved: boolean, now = Date.now()): State {
  const retry = s.puzzles.retry.flatMap((c) => {
    if (c.id !== id) return [c];
    const step = solved ? c.step + 1 : 0;
    if (step >= RETRY_DAYS.length) return [];
    return [{ ...c, step, due: now + DAY * RETRY_DAYS[step] }];
  });
  return { ...s, puzzles: { ...s.puzzles, retry } };
}

export function addCards(s: State, cards: RetryCard[]): State {
  const have = new Set(s.puzzles.retry.map((c) => c.id));
  const fresh = cards.filter((c) => !have.has(c.id));
  return { ...s, puzzles: { ...s.puzzles, retry: [...s.puzzles.retry, ...fresh].slice(-500) } };
}

export function removeCard(s: State, id: string): State {
  const retry = s.puzzles.retry.filter((c) => c.id !== id);
  return { ...s, puzzles: { ...s.puzzles, retry } };
}

/** File a finished review and, if the game is waiting for it, the puzzles that come out of it. */
export function fileReview(s: State, game: GameRecord, review: MoveNote[]): State {
  const now = s.games.find((g) => g.id === game.id);
  // It may have been picked up again and played on while the engine was busy.
  if (!now || now.moves.length !== game.moves.length) return s;
  const cards = now.practice === "due" ? pickMistakes(now, review, s.ratings.puzzle.r) : [];
  const done = { ...now, review, ...(now.practice === "due" && { practice: cards.length }) };
  return addCards({ ...s, games: s.games.map((g) => (g === now ? done : g)) }, cards);
}

/** How a finished board ended, from the player's side. */
export function verdict(
  game: Chess,
  me: "w" | "b",
): { result: GameRecord["result"]; reason: string } | null {
  if (!game.isGameOver()) return null;
  if (game.isCheckmate()) {
    return game.turn() === me
      ? { result: "loss", reason: "Checkmate" }
      : { result: "win", reason: "Checkmate" };
  }
  const reason = game.isStalemate()
    ? "Stalemate"
    : game.isThreefoldRepetition()
      ? "Threefold repetition"
      : game.isInsufficientMaterial()
        ? "Not enough pieces to mate"
        : "Fifty-move rule";
  return { result: "draw", reason };
}

/** Running out of time is only a loss if the other side could still give mate. */
export function flagVerdict(game: Chess, loser: "w" | "b", me: "w" | "b") {
  const winner = loser === "w" ? "b" : "w";
  const army = game
    .board()
    .flat()
    .filter((p) => p && p.color === winner && p.type !== "k")
    .map((p) => p!.type);
  const canMate = army.length > 1 || army.some((t) => t === "p" || t === "r" || t === "q");
  if (!canMate) return { result: "draw" as const, reason: "Time ran out, but no mating material" };
  return { result: loser === me ? ("loss" as const) : ("win" as const), reason: "Time ran out" };
}
