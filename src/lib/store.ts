import { useSyncExternalStore } from "react";
import { newRating, type Rating } from "./rating";
import { dayKey, poolFor, POOL_NAMES, POOLS, type Pool, type TimeControl } from "./time";
import { DEFAULT_STYLE, roomFor, type Style, type Mode } from "./themes";
import type { Score } from "./uci";

export type RatingKey = Pool | "chess960" | "puzzle";
export type Side = "w" | "b";

export interface Assists {
  takebacks: boolean;
  hints: boolean;
  evalBar: boolean;
  threats: boolean;
  suggest: boolean;
  /** Marks on your moves, and a word when you slip. */
  coach: boolean;
  /** The engine's favourite lines, written out. */
  engine: boolean;
}

export interface GameSetup {
  botId: string;
  color: Side;
  tc: TimeControl;
  rated: boolean;
  /** Chess960: a shuffled back rank. */
  shuffle: boolean;
  assists: Assists;
}

export interface MoveNote {
  /** Win-chance the mover threw away, 0 to 1. */
  drop: number;
  best: string;
  /** White's point of view, after the move. */
  score: Score;
  /** How much worse the second-best move was, in win-chance. Null if there was no other move. */
  gap?: number | null;
}

export interface GameRecord extends GameSetup {
  id: string;
  at: number;
  startFen?: string;
  moves: string[];
  result: "win" | "loss" | "draw";
  reason: string;
  botRating: number;
  ratingAfter?: number;
  delta?: number;
  /** What was left at the end. Older rated games don't have it. */
  clocks?: LiveGame["clocks"];
  review?: MoveNote[];
  /** Turning mistakes into puzzles: waiting to be done, or how many came out. Older games have neither. */
  practice?: "due" | number;
}

export interface LiveGame extends GameSetup {
  id: string;
  at: number;
  startFen?: string;
  moves: string[];
  /** Time left at the start of the current turn, in milliseconds. */
  clocks: { w: number; b: number };
  /** Clocks stopped and board hidden until the player comes back to it. */
  paused?: boolean;
  /** When a page reload stopped the clocks, so the game can carry on by itself afterwards. */
  interrupted?: number;
  /** The bot gave up and was asked to carry on, so it won't give up again. */
  playOn?: boolean;
  /** How many moves had been played when the bot last turned down a draw. */
  drawRefused?: number;
  /** The bot's latest draw offer: after how many moves, which one it was, and whether it still stands. */
  botOffer?: { at: number; count: number; open: boolean };
}

/** A position to come back to, on a widening schedule. */
export interface RetryCard {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
  source: "puzzle" | "game";
  step: number;
  due: number;
  /** When it was added or last answered. Older cards don't have it. */
  at?: number;
}

export interface Settings {
  sound: boolean;
  chat: boolean;
  /** Bots may offer a draw. */
  drawOffers: boolean;
  coordinates: boolean;
  legalDots: boolean;
  animate: boolean;
  autoQueen: boolean;
  autoNext: boolean;
  /** Turn the clearest mistakes of every game into puzzles. */
  saveMistakes: boolean;
  engineLines: boolean;
  dailyGoal: number;
  /** Light or dark, for everything around the board. */
  mode: Mode;
}

export interface RatingEntry extends Rating {
  at: number;
  games: number;
  /** Where it began, and the highest and lowest it has been, that beginning included. */
  start: number;
  peak: number;
  low: number;
  /** When the player last set it by hand. The peak, low and chart count from here. */
  since?: number;
}

/**
 * One result, or a level picked by hand. The details let two devices that both
 * played work their results out again, in order. Old and long-gone ones have only `r`.
 */
export interface RatingEvent {
  t: number;
  key: RatingKey;
  r: number;
  /** The opponent's rating and its uncertainty. */
  vs?: [r: number, rd: number];
  score?: number;
  pace?: number;
  /** Picked by hand, and how unsure it is if not the usual. */
  set?: true;
  rd?: number;
  /** The whole rating just before. */
  was?: RatingEntry;
}

/** Totals that two devices both add to. */
export type Totals = Pick<State["puzzles"], "themes" | "days">;

export interface SyncMemory {
  device: string;
  /** The online save this device last saw, and what every device last sent to it. */
  version?: string;
  from: Record<string, string>;
  /** The totals in that save. Null: unknown, so nothing may be counted twice. */
  base: Totals | null;
  /** Something sent without hearing back. It may have arrived. */
  sent?: { id: string; base: Totals };
  /** A short print of that save, to see if there's anything to send. */
  print?: string;
  at?: number;
}

export interface State {
  v: 1;
  welcomed: boolean;
  ratings: Record<RatingKey, RatingEntry>;
  history: RatingEvent[];
  games: GameRecord[];
  live: LiveGame | null;
  lastSetup: GameSetup;
  puzzles: {
    seen: string[];
    themes: Record<string, [solved: number, tried: number]>;
    days: Record<string, [solved: number, tried: number]>;
    retry: RetryCard[];
    rushBest: number;
    daily: Record<string, boolean>;
    run: number;
    bestRun: number;
  };
  style: Style;
  settings: Settings;
  /** Set once a save has started matching its board. After that the room is the player's choice. */
  look: 3;
  /** When settings or style last changed on any device. */
  prefsAt?: number;
  /** Removed cards and undone levels, and when, so another device doesn't bring them back. */
  gone?: Record<string, number>;
  /** This device only. Never leaves it. */
  sync?: SyncMemory;
}

const KEY = "chesstopia.v1";

export const NO_HELP: Assists = {
  takebacks: false,
  hints: false,
  evalBar: false,
  threats: false,
  suggest: false,
  coach: false,
  engine: false,
};
export const PRACTICE: Assists = {
  ...NO_HELP,
  takebacks: true,
  hints: true,
  evalBar: true,
  coach: true,
};

/** Which rating a game counts towards. */
export const ratingKey = (g: Pick<GameSetup, "tc" | "shuffle">): Exclude<RatingKey, "puzzle"> =>
  g.shuffle ? "chess960" : poolFor(g.tc);
export const RATING_NAMES: Record<RatingKey, string> = {
  ...POOL_NAMES,
  chess960: "Chess960",
  puzzle: "Puzzles",
};

export function initialState(start = 1000, rd = 350): State {
  const entry = (): RatingEntry => ({
    ...newRating(start, rd),
    at: Date.now(),
    games: 0,
    ...{ start, peak: start, low: start },
  });
  return {
    v: 1,
    welcomed: false,
    ratings: {
      hyperbullet: entry(),
      bullet: entry(),
      blitz: entry(),
      rapid: entry(),
      classical: entry(),
      chess960: entry(),
      puzzle: entry(),
    },
    history: [],
    games: [],
    live: null,
    lastSetup: {
      botId: "bruno",
      color: "w",
      tc: { min: 10, inc: 0 },
      rated: true,
      shuffle: false,
      assists: PRACTICE,
    },
    puzzles: {
      seen: [],
      themes: {},
      days: {},
      retry: [],
      rushBest: 0,
      daily: {},
      run: 0,
      bestRun: 0,
    },
    style: DEFAULT_STYLE,
    settings: {
      sound: true,
      chat: true,
      drawOffers: true,
      coordinates: true,
      legalDots: true,
      animate: true,
      autoQueen: false,
      autoNext: false,
      saveMistakes: true,
      engineLines: true,
      dailyGoal: 10,
      mode: "dark",
    },
    look: 3,
  };
}

/** Work out the start, peak and low of a rating saved before they were kept. */
function withRange(raw: Partial<State>, key: RatingKey, entry: RatingEntry): RatingEntry {
  if (entry.start !== undefined) return entry;
  const past = (raw.history ?? []).filter((h) => h.key === key).map((h) => h.r);
  const first = raw.games!.findLast(
    (g) => g.rated && g.ratingAfter !== undefined && ratingKey(g) === key,
  );
  // Every rating began at the level picked on day one, so one that's never been used still shows it.
  const unused = Object.values(raw.ratings ?? {}).find((r) => r.games === 0);
  const start = Math.round(
    entry.games === 0
      ? entry.r
      : first && first.ratingAfter === past[0]
        ? first.ratingAfter! - first.delta!
        : (unused?.r ?? past[0] ?? entry.r),
  );
  const all = [start, ...past, Math.round(entry.r)];
  return { ...entry, start, peak: Math.max(...all), low: Math.min(...all) };
}

/** Two rooms used to be the only light ones. Whoever picked one keeps it light. */
const oldMode = (raw: Partial<State>): Mode =>
  ["daylight", "garden"].includes(raw.style?.room ?? "") ? "light" : "dark";

/** Saves from before sites matched their board start matching, unless a room was picked since. */
function styleOf(raw: Partial<State>, base: Style): Style {
  const style = { ...base, ...raw.style };
  const look = raw.look as number | undefined;
  const picked = look === 3 || (look === 2 && style.room !== "violet");
  return picked ? style : { ...style, room: roomFor(style.board) };
}

/** Fill in anything an older or partial save is missing, and refuse things that aren't saves. */
export function readSave(text: string | null): State | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as Partial<State>;
    if (raw?.v !== 1 || typeof raw.ratings !== "object" || !Array.isArray(raw.games)) return null;
    // A rating this save has never heard of starts from the closest one it has.
    const near = raw.ratings?.rapid?.r ?? 1000;
    const base = initialState(Math.round(near), 250);
    const assists = (a?: Partial<Assists>) => ({ ...NO_HELP, ...a });
    const setup = { ...base.lastSetup, ...raw.lastSetup };
    const ratings = { ...base.ratings, ...raw.ratings };
    for (const key of Object.keys(ratings) as RatingKey[])
      ratings[key] = withRange(raw, key, ratings[key]);
    return {
      ...base,
      ...raw,
      ratings,
      puzzles: { ...base.puzzles, ...raw.puzzles },
      settings: { ...base.settings, mode: oldMode(raw), ...raw.settings },
      style: styleOf(raw, base.style),
      look: 3,
      lastSetup: { ...setup, assists: assists(setup.assists) },
      live: raw.live ? { ...raw.live, assists: assists(raw.live.assists) } : null,
    };
  } catch {
    return null;
  }
}

let state: State =
  (typeof localStorage === "undefined" ? null : readSave(localStorage.getItem(KEY))) ??
  initialState();
const listeners = new Set<() => void>();
let saveFailed = false;

const emit = () => listeners.forEach((l) => l());

export function getState(): State {
  return state;
}

export function setState(change: (s: State) => State) {
  const before = state;
  const next = change(before);
  const picked = next.settings !== before.settings || next.style !== before.style;
  replaceState(picked ? { ...next, prefsAt: Date.now() } : next);
}

/** Like setState, for a state that brings its own times with it. */
export function replaceState(next: State) {
  state = next;
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      saveFailed = false;
    } catch {
      saveFailed = true;
    }
  }
  emit();
}

export const didSaveFail = () => saveFailed;

if (typeof window !== "undefined") {
  // Another tab saved: take its version so two tabs never overwrite each other's results.
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    const next = readSave(e.newValue);
    if (next) {
      state = next;
      emit();
    }
  });
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Days in a row, ending today or yesterday, with at least one puzzle or game. */
export function streak(s: State, today = new Date()): number {
  const active = new Set(Object.keys(s.puzzles.days));
  s.games.forEach((g) => active.add(dayKey(new Date(g.at))));
  const d = new Date(today);
  if (!active.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (active.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const strongestPool = (s: State): Pool =>
  POOLS.reduce((a, b) => (s.ratings[b].games > s.ratings[a].games ? b : a), "rapid" as Pool);
