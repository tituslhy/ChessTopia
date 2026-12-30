import { gunzipSync } from "node:zlib";
import { isSignedIn } from "./session.js";

/** One file, whose version changes with every write. */
export interface Store {
  read(): Promise<{ body: Uint8Array<ArrayBuffer>; version: string } | null>;
  /** Replaces exactly `version`, or creates the file for null. Null back: somebody was first. */
  write(body: Uint8Array<ArrayBuffer>, version: string | null): Promise<string | null>;
  /** When it was last written. */
  writtenAt(): Promise<Date | null>;
  /** Puts a copy aside, over the previous copy of that name. */
  copyTo(name: string): Promise<void>;
}

/** Vercel accepts 4 MB. Four hundred reviewed games come to a fraction of that. */
const LARGEST = 3_800_000;
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const say = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store", ...headers } });

function isSave(body: Uint8Array): boolean {
  try {
    const doc = JSON.parse(gunzipSync(body, { maxOutputLength: 60_000_000 }).toString());
    return doc.v === 1 && doc.state?.v === 1 && Array.isArray(doc.state.games);
  } catch {
    return false;
  }
}

/**
 * Hands the save to a signed-in device, and takes a new one if it was made from
 * the latest version. Merging happens on the device. 404 means there's no store.
 */
export async function sync(request: Request, store: Store | null): Promise<Response> {
  // The login in front of the site checks this too. This door has its own lock.
  if (!(await isSignedIn(request))) return say(401);
  const from = request.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return say(403);
  if (!store) return say(404);
  if (request.method === "GET") {
    const save = await store.read();
    if (!save) return say(204, { "X-Version": "none" });
    if (request.headers.get("x-version") === save.version)
      return say(204, { "X-Version": save.version });
    return new Response(save.body, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/octet-stream",
        "X-Version": save.version,
      },
    });
  }
  if (request.method !== "PUT") return say(405);
  const version = request.headers.get("x-version");
  if (!version) return say(400);
  if (Number(request.headers.get("content-length") ?? 0) > LARGEST) return say(413);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > LARGEST) return say(413);
  if (!isSave(body)) return say(400);
  // The first write of a day keeps what was there, so there's always a week to go back to.
  const last = version === "none" ? null : await store.writtenAt();
  if (last && last.toDateString() !== new Date().toDateString())
    await store.copyTo(`${DAYS[last.getDay()]}.json.gz`);
  const written = await store.write(body, version === "none" ? null : version);
  return written ? say(204, { "X-Version": written }) : say(409);
}
