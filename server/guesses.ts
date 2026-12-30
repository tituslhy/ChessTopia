/**
 * Slows down guessing: five wrong tries, then a wait that doubles each time.
 * Every server copy counts for itself, so Vercel's firewall should have a limit too.
 */
const FREE = 5;
const MINUTE = 60_000;
const LONGEST = 15 * MINUTE;
const wrong = new Map<string, { count: number; until: number }>();

/** Milliseconds this visitor still has to wait. */
export const waitFor = (who: string, now = Date.now()) =>
  Math.max(0, (wrong.get(who)?.until ?? 0) - now);

/** Counted before the password is checked, so many tries at once don't slip through. */
export function countTry(who: string, now = Date.now()) {
  const count = (wrong.get(who)?.count ?? 0) + 1;
  const wait = count < FREE ? 0 : Math.min(LONGEST, MINUTE * 2 ** (count - FREE));
  wrong.delete(who);
  wrong.set(who, { count, until: now + wait });
  if (wrong.size > 1000) wrong.delete(wrong.keys().next().value!);
}

export const forgive = (who: string) => void wrong.delete(who);
