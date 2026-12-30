export type Pool = "hyperbullet" | "bullet" | "blitz" | "rapid" | "classical";
export const POOLS: Pool[] = ["hyperbullet", "bullet", "blitz", "rapid", "classical"];
export const POOL_NAMES: Record<Pool, string> = {
  hyperbullet: "Hyperbullet",
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapid",
  classical: "Classical",
};

/** Minutes and seconds of increment. `null` means no timer. */
export type TimeControl = { min: number; inc: number } | null;

export const PRESETS: { min: number; inc: number }[] = [
  { min: 0.25, inc: 0 },
  { min: 0.5, inc: 0 },
  { min: 0.5, inc: 1 },
  { min: 1, inc: 0 },
  { min: 1, inc: 1 },
  { min: 2, inc: 1 },
  { min: 3, inc: 0 },
  { min: 3, inc: 2 },
  { min: 5, inc: 0 },
  { min: 5, inc: 3 },
  { min: 10, inc: 0 },
  { min: 10, inc: 5 },
  { min: 15, inc: 10 },
  { min: 30, inc: 0 },
  { min: 30, inc: 20 },
];

/**
 * The time you'd have for a 40-move game, in the same buckets Lichess uses. Starting with less
 * than a minute is always hyperbullet, even with a second back every move.
 */
export function poolFor(tc: TimeControl): Pool {
  if (!tc) return "classical";
  if (tc.min < 1) return "hyperbullet";
  const seconds = tc.min * 60 + tc.inc * 40;
  if (seconds < 180) return "bullet";
  if (seconds < 480) return "blitz";
  if (seconds < 1500) return "rapid";
  return "classical";
}

export const tcLabel = (tc: TimeControl) => {
  if (!tc) return "No timer";
  if (tc.min < 1) return `${tc.min * 60} sec${tc.inc ? ` + ${tc.inc}` : ""}`;
  return `${tc.min}+${tc.inc}`;
};

export function clockText(ms: number): string {
  const left = Math.max(0, ms);
  if (left < 10_000) return `0:0${(Math.floor(left / 100) / 10).toFixed(1)}`;
  const s = Math.ceil(left / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Time counting up, such as 0:07. */
export function watchText(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** When the clock turns red: 20 seconds, or a third of a very short game. */
export const lowMs = (tc: TimeControl) => Math.min(20_000, (tc?.min ?? 60) * 20_000);

/** The most of its clock a bot may spend on one move, so an increment always saves it. */
export const mostMs = (leftMs: number) => Math.max(120, leftMs * 0.4);

/** What decides how long somebody takes over a move when there's no time to waste. */
export interface Hurry {
  rating: number;
  /** 1 is usual for the rating, higher is slower. */
  pace: number;
  /** Moves made so far, by both sides. */
  ply: number;
  /** Nobody has the opening ready in Chess960. */
  shuffle: boolean;
  /** How likely the last move was, from 0, out of the blue, to 1, the only one anybody plays. */
  expected: number;
}

/**
 * How long a person of this rating takes in bullet and hyperbullet. It follows 2,417 Lichess
 * games of 15 seconds to 3 minutes: see docs/bot-speed.md. People run out of time, so bots do too.
 */
export function hurriedMs(
  tc: { min: number; inc: number },
  leftMs: number,
  sure: number,
  { rating, pace, ply, shuffle, expected }: Hurry,
  rng: () => number = Math.random,
): number {
  const weaker = Math.max(0, Math.min(1.2, (2500 - rating) / 1400));
  // A typical move in the middle of a one-minute game, and how that changes with the clock.
  const usual = (1100 + 850 * weaker ** 1.5) * ((tc.min * 60 + tc.inc * 12) / 60) ** 0.9;
  const opening = shuffle ? 1 : Math.min(1, 0.25 + 0.03 * ply);
  const obvious = 1.15 - 0.6 * sure ** 3;
  const surprise = 1.35 - 0.45 * Math.sqrt(expected);
  const scramble = Math.min(1, 0.2 + (2 * leftMs) / (tc.min * 60_000));
  // Mostly near the usual, with a long think now and then. Weaker players are less even.
  const bell = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const uneven = Math.exp(Math.min(2, bell) * (0.45 + 0.15 * weaker));
  const ms = usual * pace * opening * obvious * surprise * scramble * uneven;
  return Math.max(120, Math.min(ms, 8000, 700 + leftMs * 0.35));
}

/** Some games go quicker than others. The same game always gets the same answer. */
export function tempoOf(gameId: string): number {
  let hash = 2166136261;
  for (const c of gameId) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return Math.exp((((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32 - 0.5) * 0.9);
}

/** How long a bot pretends to think, so it feels like an opponent and not a vending machine. */
export function botThinkMs(
  tc: TimeControl,
  leftMs: number,
  /** From 0, nobody would agree on a move, to 1, everyone would play the same one. */
  sure: number,
  roll: number,
): number {
  // Long games don't make for long waits: past a few seconds it stops being fun.
  const usual = tc ? Math.min(3500, leftMs / 45 + tc.inc * 600) : 1500;
  const hard = 0.2 + 1.6 * (1 - sure);
  return Math.min(mostMs(leftMs), Math.max(120, usual * hard * (0.6 + roll * 0.8)));
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
