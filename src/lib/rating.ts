/**
 * Glicko-2 (Mark Glickman, http://www.glicko.net/glicko/glicko2.pdf), one game per period.
 *
 * Why this and not plain Elo: every rating carries an uncertainty (`rd`). While the
 * app knows little about you, results move you a lot in both directions. As it
 * learns, swings shrink. Wins and losses against an equal opponent always move you
 * by about the same amount.
 */
export interface Rating {
  r: number;
  rd: number;
  vol: number;
}

const SCALE = 173.7178;
const TAU = 0.5;
export const MIN_RD = 45;
export const MAX_RD = 350;
export const MIN_RATING = 100;
/** Below this uncertainty a rating counts as settled. */
export const SETTLED_RD = 110;

export const newRating = (r: number, rd = MAX_RD): Rating => ({ r, rd, vol: 0.06 });

/** Uncertainty creeps back up while you are away: roughly 60 to 110 over a year. */
export function afterBreak(rating: Rating, days: number): Rating {
  const rd = Math.sqrt(rating.rd ** 2 + 23.3 * Math.max(0, days));
  return { ...rating, rd: Math.min(MAX_RD, rd) };
}

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / Math.PI ** 2);

export function expectedScore(me: Rating, them: { r: number; rd: number }): number {
  return 1 / (1 + Math.exp((-g(them.rd / SCALE) * (me.r - them.r)) / SCALE));
}

/** `score` is 1 for a win, 0.5 for a draw, 0 for a loss. */
export function updateRating(me: Rating, them: { r: number; rd: number }, score: number): Rating {
  const phi = me.rd / SCALE;
  const gj = g(them.rd / SCALE);
  const e = expectedScore(me, them);
  const v = 1 / (gj * gj * e * (1 - e));
  const delta = v * gj * (score - e);

  const a = Math.log(me.vol ** 2);
  const f = (x: number) => {
    const ex = Math.exp(x);
    return (
      (ex * (delta ** 2 - phi ** 2 - v - ex)) / (2 * (phi ** 2 + v + ex) ** 2) - (x - a) / TAU ** 2
    );
  };
  let A = a;
  let B: number;
  if (delta ** 2 > phi ** 2 + v) B = Math.log(delta ** 2 - phi ** 2 - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  while (Math.abs(B - A) > 1e-6) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else fA /= 2;
    B = C;
    fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi ** 2 + vol ** 2);
  const phiNew = 1 / Math.sqrt(1 / phiStar ** 2 + 1 / v);
  return {
    r: Math.max(MIN_RATING, me.r + SCALE * phiNew ** 2 * gj * (score - e)),
    rd: Math.min(MAX_RD, Math.max(MIN_RD, phiNew * SCALE)),
    vol,
  };
}

/** What a win, draw or loss would do, shown before you commit to a game. */
export function stakes(me: Rating, them: { r: number; rd: number }) {
  const change = (s: number) => Math.round(updateRating(me, them, s).r) - Math.round(me.r);
  return { win: change(1), draw: change(0.5), loss: change(0) };
}
