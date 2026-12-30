import { createHmac, scrypt, timingSafeEqual } from "node:crypto";

/**
 * One password, one player. The password lives only in the SITE_PASSWORD
 * environment variable on the server. Signing in sets a signed cookie, and the
 * signature depends on the password, so changing it signs every device out.
 */
export const COOKIE = "__Host-chesstopia";
export const SHORTEST = 12;
const YEAR = 365 * 86_400;

const password = () => process.env.SITE_PASSWORD ?? "";
/** Without a proper password nobody gets in, rather than everybody. */
export const isSetUp = () => password().length >= SHORTEST;

/** Slow on purpose, so guessing is slow as well. */
const stretch = (text: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(text, "chesstopia", 32, (e, key) => (e ? reject(e) : resolve(key))),
  );
let known: { password: string; key: Promise<Buffer> } | undefined;
function secret(): Promise<Buffer> {
  const now = password();
  if (known?.password !== now) known = { password: now, key: stretch(now) };
  return known.key;
}

const sign = async (until: string) =>
  createHmac("sha256", await secret())
    .update(`until ${until}`)
    .digest("base64url");
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && timingSafeEqual(a, b);

export async function isPassword(guess: string): Promise<boolean> {
  if (!isSetUp() || guess.length > 200) return false;
  return same(await stretch(guess), await secret());
}

export async function newCookie(now = Date.now()): Promise<string> {
  const until = String(Math.floor(now / 1000) + YEAR);
  const value = `${until}.${await sign(until)}`;
  return `${COOKIE}=${value}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`;
}

export async function isSignedIn(request: Request, now = Date.now()): Promise<boolean> {
  if (!isSetUp()) return false;
  const cookies = (request.headers.get("cookie") ?? "").split(/;\s*/);
  const value = cookies.find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [until, signature, ...rest] = value?.split(".") ?? [];
  if (!until || !signature || rest.length || !/^\d+$/.test(until)) return false;
  if (Number(until) * 1000 <= now) return false;
  return same(Buffer.from(signature), Buffer.from(await sign(until)));
}
