import { merge, totals } from "./merge";
import {
  getState,
  readSave,
  replaceState,
  setState,
  subscribe,
  uid,
  type State,
  type SyncMemory,
} from "./store";

export type SyncPhase = "off" | "busy" | "done" | "offline" | "signedout" | "problem";

/** What's kept online: the save without the game in progress, and each device's last delivery. */
interface Doc {
  v: 1;
  from: Record<string, string>;
  state: Omit<State, "live" | "sync">;
}

const URL = "/api/sync";
/**
 * How long a change waits before it's sent, and the least time between two rounds
 * while playing. Vercel's free plan allows 2,000 writes a month, and going over
 * locks the store for 30 days. Leaving the app sends what's waiting straight away.
 */
const CALM = 12_000;
const APART = 240_000;

const squeeze = (text: string) =>
  new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
const unpack = (body: Blob) =>
  new Response(body.stream().pipeThrough(new DecompressionStream("gzip"))).text();

/** A short print of everything worth sending. Key order doesn't matter, list order does. */
export function print(s: State | Doc["state"]): string {
  const { live: _, sync: __, lastSetup: ___, ...rest } = s as State;
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const eat = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
  };
  const walk = (x: unknown) => {
    if (x === null || typeof x !== "object") return eat(`${JSON.stringify(x)},`);
    if (Array.isArray(x)) {
      eat("[");
      x.forEach(walk);
      return eat("]");
    }
    eat("{");
    for (const [k, v] of Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)))
      if (v !== undefined) {
        eat(`${k}:`);
        walk(v);
      }
    eat("}");
  };
  walk(rest);
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const memory = (s: State): SyncMemory => s.sync ?? { device: uid(), from: {}, base: null };
const remember = (change: (m: SyncMemory) => SyncMemory) => {
  const s = getState();
  replaceState({ ...s, sync: change(memory(s)) });
};

/** Take in the online save. What was played here meanwhile stays. */
function pull(doc: Doc, version: string) {
  const s = getState();
  const mine = memory(s);
  const theirs = readSave(JSON.stringify(doc.state));
  if (!theirs) throw new Error("The online save can't be read");
  // The last delivery got there after all, only its answer was lost.
  const base = mine.sent && doc.from[mine.device] === mine.sent.id ? mine.sent.base : mine.base;
  const sync: SyncMemory = {
    device: mine.device,
    version,
    from: doc.from,
    base: totals(theirs),
    print: print(theirs),
    at: mine.at,
  };
  replaceState({ ...merge(s, theirs, base), sync });
}

/** One round: fetch, merge, send if there's anything new. */
async function round(): Promise<SyncPhase> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const known = getState().sync?.version;
    const answer = await fetch(URL, {
      cache: "no-store",
      headers: known ? { "X-Version": known } : {},
    });
    if (answer.status === 401) return "signedout";
    if (answer.status === 404) return "off";
    const version = answer.headers.get("x-version");
    if (!answer.ok || !version) return "problem";
    if (answer.status === 200) pull(JSON.parse(await unpack(await answer.blob())), version);

    const now = getState();
    const mine = memory(now);
    const mark = print(now);
    // A new device has nothing to say until its player has started.
    if (!now.welcomed || (version !== "none" && mark === mine.print)) {
      remember((m) => ({ ...m, at: Date.now() }));
      return "done";
    }
    const id = uid();
    const from = { ...(version === "none" ? {} : mine.from), [mine.device]: id };
    const { live: _, sync: __, ...state } = now;
    const body = await squeeze(JSON.stringify({ v: 1, from, state } satisfies Doc));
    const base = totals(now);
    remember(() => ({ ...mine, sent: { id, base } }));
    const sent = await fetch(URL, { method: "PUT", headers: { "X-Version": version }, body });
    if (sent.status === 401) return "signedout";
    const next = sent.headers.get("x-version");
    if (sent.ok && next) {
      remember(({ device }) => ({
        ...{ device, version: next, from, base, print: mark, at: Date.now() },
      }));
      return "done";
    }
    if (sent.status !== 409) return "problem";
    // Another device was quicker. Fetch what it sent and try again.
  }
  return "problem";
}

let phase: SyncPhase = "off";
const watchers = new Set<() => void>();
export const syncPhase = () => phase;
export const watchSync = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
const show = (next: SyncPhase) => {
  phase = next;
  watchers.forEach((f) => f());
};

let running: Promise<void> | null = null;
let timer = 0;
let last = 0;
const soon = () => {
  timer ||= window.setTimeout(() => void syncNow(), Math.max(CALM, last + APART - Date.now()));
};

export function syncNow(): Promise<void> {
  return (running ??= (async () => {
    clearTimeout(timer);
    timer = 0;
    last = Date.now();
    if (phase !== "off") show("busy");
    try {
      show(await round());
    } catch {
      show(navigator.onLine ? "problem" : "offline");
    }
    running = null;
    // Something may have been played while this was on its way.
    const now = getState();
    if (phase === "done" && now.welcomed && print(now) !== now.sync?.print) {
      if (document.visibilityState === "hidden") void syncNow();
      else soon();
    }
  })());
}

/** Only on a host with a store: sync at the start, after results, and when coming back. */
export function startSyncing() {
  let before = getState();
  const parts = (s: State) => [s.games, s.history, s.puzzles, s.settings, s.style, s.gone];
  subscribe(() => {
    const now = getState();
    const old = parts(before);
    const changed = parts(now).some((p, i) => p !== old[i]);
    before = now;
    if (changed && !running && phase !== "off" && phase !== "signedout") soon();
  });
  const back = () => Date.now() - last > 5000 && void syncNow();
  window.addEventListener("online", back);
  // Leaving is the moment another device is about to be picked up.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") back();
    else if (timer) void syncNow();
  });
  void syncNow();
}

/** After restoring a backup, nobody knows any more which results were already counted. */
export function restoreSave(next: State) {
  setState((s) => ({
    ...next,
    sync: s.sync && { device: s.sync.device, from: {}, base: null },
  }));
  if (phase !== "off") void syncNow();
}
