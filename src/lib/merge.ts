import { after, levelId, RETRY_DAYS, trimGone, trimHistory } from "./results";
import {
  ratingKey,
  type GameRecord,
  type RatingEvent,
  type RatingKey,
  type RetryCard,
  type State,
  type Totals,
} from "./store";

const FULL = 4000;
const DAY = 86_400_000;

export const totals = (s: State): Totals => ({ themes: s.puzzles.themes, days: s.puzzles.days });
const isUntouched = (s: State) => !s.welcomed && !s.games.length && !s.history.length;

/**
 * One save out of two devices' saves. `theirs` is the online one. Nothing played
 * on either is lost, and merging the same thing twice changes nothing.
 * `base` holds the totals both started from, or null when that isn't known.
 */
export function merge(mine: State, theirs: State, base: Totals | null): State {
  if (isUntouched(mine)) return { ...theirs, live: mine.live, sync: mine.sync };
  const gone = { ...theirs.gone };
  for (const [id, t] of Object.entries(mine.gone ?? {})) gone[id] = Math.max(t, gone[id] ?? 0);

  const { ratings, history, changes } = mergeRatings(mine, theirs, gone);
  const games = mergeGames(mine, theirs).map((g) => {
    const now = g.rated && changes.get(`${ratingKey(g)} ${g.at}`);
    return now ? { ...g, ...now } : g;
  });
  const a = mine.puzzles;
  const b = theirs.puzzles;
  const seen = new Set(b.seen);
  const prefs = (mine.prefsAt ?? 0) > (theirs.prefsAt ?? 0) ? mine : theirs;
  const daily = { ...a.daily, ...b.daily };
  for (const day of Object.keys(daily)) daily[day] = !!(a.daily[day] || b.daily[day]);
  return {
    ...theirs,
    welcomed: mine.welcomed || theirs.welcomed,
    ratings,
    history,
    games,
    live: mine.live,
    lastSetup: mine.lastSetup,
    puzzles: {
      seen: [...b.seen, ...a.seen.filter((id) => !seen.has(id))].slice(-20000),
      themes: add(a.themes, b.themes, base?.themes),
      days: add(a.days, b.days, base?.days),
      retry: mergeCards(a.retry, b.retry, gone),
      rushBest: Math.max(a.rushBest, b.rushBest),
      daily,
      run: (mine.ratings.puzzle.at > theirs.ratings.puzzle.at ? a : b).run,
      bestRun: Math.max(a.bestRun, b.bestRun),
    },
    style: prefs.style,
    settings: prefs.settings,
    prefsAt: prefs.prefsAt,
    gone: trimGone(gone),
    sync: mine.sync,
  };
}

type Counts = Record<string, [solved: number, tried: number]>;
/** Theirs, plus what this device added since. Without a base, the larger of the two. */
function add(mine: Counts, theirs: Counts, base?: Counts): Counts {
  const sum = { ...theirs };
  for (const [k, n] of Object.entries(mine)) {
    const them = theirs[k] ?? [0, 0];
    const from = base && (base[k] ?? [0, 0]);
    const one = (i: 0 | 1) =>
      from ? them[i] + Math.max(0, n[i] - from[i]) : Math.max(them[i], n[i]);
    sum[k] = [one(0), one(1)];
  }
  return sum;
}

function mergeGames(mine: State, theirs: State): GameRecord[] {
  const byId = new Map(theirs.games.map((g) => [g.id, g]));
  // A game that was picked up again ends twice. The later ending counts, then the reviewed one.
  const rank = (g: GameRecord) => [g.at, g.review ? 1 : 0, typeof g.practice === "number" ? 1 : 0];
  for (const g of mine.games) {
    const other = byId.get(g.id);
    const [x, y] = [rank(g), other ? rank(other) : [-1]];
    const i = x.findIndex((n, k) => n !== y[k]);
    if (i >= 0 && x[i] > (y[i] ?? -1)) byId.set(g.id, g);
  }
  if (mine.live) byId.delete(mine.live.id);
  return [...byId.values()].sort((a, b) => b.at - a.at).slice(0, 400);
}

const touched = (c: RetryCard) => c.at ?? c.due - DAY * RETRY_DAYS[c.step];
function mergeCards(mine: RetryCard[], theirs: RetryCard[], gone: Record<string, number>) {
  const byId = new Map(theirs.map((c) => [c.id, c]));
  for (const c of mine) {
    const other = byId.get(c.id);
    if (!other || touched(c) > touched(other)) byId.set(c.id, c);
  }
  return [...byId.values()].filter((c) => !(gone[c.id] >= touched(c))).slice(-500);
}

type Change = Pick<GameRecord, "delta" | "ratingAfter">;

/**
 * Ratings depend on the order of results. Where the two saves part ways, both
 * sides' results are played through again in the order they happened.
 */
function mergeRatings(mine: State, theirs: State, gone: Record<string, number>) {
  const ratings = { ...theirs.ratings };
  const changes = new Map<string, Change>();
  let history: RatingEvent[] = [];
  // A full history has dropped its oldest results. That isn't a difference.
  const floor = Math.max(
    ...[mine, theirs].map((s) => (s.history.length >= FULL ? s.history[0].t : 0)),
  );
  for (const key of Object.keys(ratings) as RatingKey[]) {
    const of = (s: State) =>
      new Map(s.history.filter((e) => e.key === key && e.t >= floor).map((e) => [e.t, e]));
    const a = of(mine);
    const b = of(theirs);
    const all = [...new Map([...a, ...b]).values()].sort((x, y) => x.t - y.t);
    // Never used on either. A device that has played knows better than one that hasn't.
    if (!all.length && mine.history.length && !theirs.history.length)
      ratings[key] = mine.ratings[key];
    const undone = (e: RatingEvent) => gone[levelId(e)] !== undefined;
    const kept = all.filter((e) => !undone(e));
    if (kept.length === all.length && all.every((e) => a.has(e.t))) {
      // Theirs has nothing new. If mine has, it was played on top of theirs.
      if (a.size > b.size) ratings[key] = mine.ratings[key];
      history = history.concat(a.size > b.size ? [...a.values()] : [...b.values()]);
      continue;
    }
    if (kept.length === all.length && all.every((e) => b.has(e.t))) {
      history = history.concat([...b.values()]);
      continue;
    }
    const odd = all.findIndex((e) => undone(e) || !a.has(e.t) || !b.has(e.t));
    const known = (e: RatingEvent) => e.set || e.vs !== undefined;
    // Both sides must have stood at the same rating there.
    const [p, q] = [a, b].map((m) => all.slice(odd).find((e) => m.has(e.t)));
    const [x, y] = [p && a.get(p.t)!.was, q && b.get(q.t)!.was];
    const together = !p || !q || (x && y && x.r === y.r && x.rd === y.rd);
    const exact = all[odd].was !== undefined && together && all.slice(odd).every(known);
    // Too far apart, or never the same to begin with: add this device's results to theirs.
    // Unless the level was picked by hand since. Nothing from before that counts any more.
    const reset = all.findLastIndex((e) => e.set && !undone(e));
    const anew = !exact && reset >= odd && all.slice(reset).every(known);
    const again = exact
      ? all.slice(odd)
      : anew
        ? all.slice(reset)
        : all.filter((e) => !b.has(e.t) && known(e));
    let now = exact ? all[odd].was! : (anew && all[reset].was) || theirs.ratings[key];
    const redone = new Map<number, RatingEvent>();
    for (const e of again.filter((e) => !undone(e))) {
      const next = after(now, e);
      const r = Math.round(next.r);
      redone.set(e.t, { ...e, r, was: now });
      changes.set(`${key} ${e.t}`, { delta: r - Math.round(now.r), ratingAfter: r });
      now = next;
    }
    ratings[key] = now;
    history = history.concat(kept.map((e) => redone.get(e.t) ?? e));
  }
  return {
    ratings,
    changes,
    history: trimHistory(history.sort((x, y) => x.t - y.t || (x.key < y.key ? -1 : 1))),
  };
}
