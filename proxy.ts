import { ipAddress, next } from "@vercel/functions";
import { countTry, forgive, waitFor } from "./server/guesses.js";
import { LOGIN_FILES, loginPage } from "./server/page.js";
import { isPassword, isSetUp, isSignedIn, newCookie, SHORTEST } from "./server/session.js";

/** The icon, the name and the login page's own pictures are all that's open to strangers. Phones fetch these without the cookie. */
const OPEN = new Set([
  "/icon.svg",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
  ...LOGIN_FILES,
]);

/** Runs on Vercel before anything is served, files included. Not used by `npm run dev`. */
export default async function proxy(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (OPEN.has(pathname)) return next();
  if (!isSetUp())
    return loginPage(503, `SITE_PASSWORD needs at least ${SHORTEST} characters.`, false);
  if (pathname === "/login" && request.method === "POST") return signIn(request);
  if (await isSignedIn(request)) {
    if (pathname === "/login") return goHome();
    return next({ headers: { "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY" } });
  }
  // The offline worker asks for "/" on the page's behalf, without saying it wants a page.
  const page = pathname === "/" || request.headers.get("accept")?.includes("text/html");
  if (page) return loginPage(401);
  return new Response("Sign in first", { status: 401, headers: { "Cache-Control": "no-store" } });
}

const goHome = (headers: Record<string, string> = {}) =>
  new Response(null, {
    status: 303,
    headers: { Location: "/", "Cache-Control": "no-store", ...headers },
  });

async function signIn(request: Request): Promise<Response> {
  const who = ipAddress(request) ?? "somebody";
  const wait = waitFor(who);
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60_000);
    return loginPage(
      429,
      `Too many tries. Wait ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`,
    );
  }
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return loginPage(413);
  countTry(who);
  const form = await request.formData().catch(() => null);
  const guess = form?.get("password");
  if (typeof guess !== "string" || !(await isPassword(guess)))
    return loginPage(401, "That's not it. Try again.");
  forgive(who);
  return goHome({ "Set-Cookie": await newCookie() });
}
