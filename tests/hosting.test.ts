import { existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import proxy from "../proxy";
import { countTry, waitFor } from "../server/guesses";
import { isSignedIn, newCookie } from "../server/session";
import { sync, type Store } from "../server/sync";
import { merge, totals } from "../src/lib/merge";
import { strong } from "../server/blob";
import {
  addCards,
  finishGame,
  bringMistakes,
  FRESH_RD,
  freshStart,
  ratingPoints,
  recordPuzzle,
  removeCard,
  reviewCard,
  setLevels,
  undoLevels,
} from "../src/lib/results";
import { initialState, NO_HELP, readSave, type LiveGame, type State } from "../src/lib/store";
import { print } from "../src/lib/sync";

const PASSWORD = "correct horse battery";
const HOME = "https://chess.example/";
beforeEach(() => void (process.env.SITE_PASSWORD = PASSWORD));

const cookie = async (now?: number) => (await newCookie(now)).split(";")[0];
const ask = (path: string, headers: Record<string, string> = {}, init: RequestInit = {}) =>
  new Request(new URL(path, HOME), { headers, ...init });
let visitor = 0;
const tryPassword = (password: string, ip = `10.0.0.${++visitor}`) =>
  proxy(
    ask(
      "/login",
      { "x-real-ip": ip, "content-type": "application/x-www-form-urlencoded" },
      { method: "POST", body: new URLSearchParams({ password }) },
    ),
  );
const letIn = (r: Response) => r.headers.get("x-middleware-next") === "1";

describe("the login", () => {
  it("shows strangers a login page and none of the app", async () => {
    const page = await proxy(ask("/"));
    expect(page.status).toBe(401);
    expect(await page.text()).toContain('name="password"');
    for (const path of ["/assets/index.js", "/sw.js", "/engine/stockfish.js", "/api/sync", "/x"]) {
      const r = await proxy(ask(path));
      expect([path, r.status, letIn(r)]).toEqual([path, 401, false]);
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
    expect(letIn(await proxy(ask("/icon-180.png")))).toBe(true);
    // Every picture on the page is there and open, and nothing beside it is.
    const html = await (await proxy(ask("/"))).text();
    const files = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(8);
    for (const f of files) {
      expect(existsSync(`public${f}`), f).toBe(true);
      expect(letIn(await proxy(ask(f))), f).toBe(true);
    }
    for (const f of ["/login/", "/login/kraken.webp", "/login/../openings.json"])
      expect(letIn(await proxy(ask(f))), f).toBe(false);
  });
  it("opens with the right password, and remembers", async () => {
    const r = await tryPassword(PASSWORD);
    expect([r.status, r.headers.get("location")]).toEqual([303, "/"]);
    const set = r.headers.get("set-cookie")!;
    for (const part of ["HttpOnly", "Secure", "SameSite=Lax"]) expect(set).toContain(part);
    expect(set).not.toContain(PASSWORD);
    expect(letIn(await proxy(ask("/", { cookie: `a=b; ${set.split(";")[0]}` })))).toBe(true);
  });
  it("stays shut for wrong passwords and made-up, old or outdated cookies", async () => {
    expect((await tryPassword("wrong")).status).toBe(401);
    const good = await cookie();
    const later = good.replace(/=\d+/, (n) => `=${Number(n.slice(1)) + 1}`);
    const old = await cookie(Date.now() - 366 * 86_400_000);
    for (const c of [later, old, good.slice(0, -2), `${good}.x`, "__Host-chesstopia="])
      expect(await isSignedIn(ask("/", { cookie: c })), c).toBe(false);
    process.env.SITE_PASSWORD = "another long password";
    expect(await isSignedIn(ask("/", { cookie: good }))).toBe(false);
  });
  it("lets nobody in without a proper password set", async () => {
    for (const weak of ["", "short"]) {
      process.env.SITE_PASSWORD = weak;
      expect((await proxy(ask("/"))).status).toBe(503);
      expect((await tryPassword(weak)).status).toBe(503);
    }
  });
  it("makes guessers wait, longer each time", async () => {
    for (let i = 0; i < 5; i++) expect((await tryPassword("wrong", "10.9.9.9")).status).toBe(401);
    expect((await tryPassword(PASSWORD, "10.9.9.9")).status).toBe(429);
    expect((await tryPassword(PASSWORD, "10.9.9.8")).status).toBe(303);
    for (let i = 0; i < 6; i++) countTry("me", 0);
    expect(waitFor("me", 0)).toBe(120_000);
    for (let i = 0; i < 20; i++) countTry("me", 0);
    expect(waitFor("me", 0)).toBe(900_000);
  });
});

function shelf(): Store & { files: Record<string, Uint8Array>; at: Date } {
  let version = 0;
  const me = {
    files: {} as Record<string, Uint8Array>,
    at: new Date(),
    read: async () =>
      me.files.save
        ? { body: me.files.save as Uint8Array<ArrayBuffer>, version: `v${version}` }
        : null,
    write: async (body: Uint8Array, from: string | null) => {
      if (from !== (version ? `v${version}` : null)) return null;
      me.files.save = body;
      return `v${++version}`;
    },
    writtenAt: async () => me.at,
    copyTo: async (name: string) => void (me.files[name] = me.files.save),
  };
  return me;
}

describe("the online save", () => {
  const save = (state: unknown = initialState()) =>
    new Uint8Array(gzipSync(JSON.stringify({ v: 1, from: {}, state })));
  const put = async (store: Store, version: string, body = save(), more = {}) =>
    sync(
      ask(
        "/api/sync",
        { cookie: await cookie(), "x-version": version, ...more },
        { method: "PUT", body },
      ),
      store,
    );

  it("has its own lock", async () => {
    const store = shelf();
    expect((await sync(ask("/api/sync"), store)).status).toBe(401);
    expect((await put(store, "none", save(), { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await sync(ask("/api/sync", { cookie: await cookie() }), null)).status).toBe(404);
  });
  it("never writes over a version the device hasn't seen", async () => {
    const store = shelf();
    expect((await put(store, "none")).headers.get("x-version")).toBe("v1");
    expect((await put(store, "none")).status).toBe(409);
    expect((await put(store, "v1")).headers.get("x-version")).toBe("v2");
    expect((await put(store, "v1")).status).toBe(409);
  });
  it("refuses anything that isn't a save", async () => {
    for (const body of [new Uint8Array([1, 2]), save({ v: 1 })])
      expect((await put(shelf(), "none", body)).status).toBe(400);
  });
  it("puts yesterday's save aside first", async () => {
    const store = shelf();
    await put(store, "none");
    const first = store.files.save;
    store.at = new Date("2026-12-28T12:00:00");
    await put(store, "v1", save({ ...initialState(), welcomed: true }));
    expect(store.files["mon.json.gz"]).toBe(first);
  });
});

// ── Two devices ──
const T0 = Date.UTC(2026, 11, 1);
const HOUR = 3_600_000;
const start = (): State => ({ ...initialState(1800, 170), welcomed: true });
const live = (id: string, bot: string, min = 10): LiveGame => ({
  ...{ id, botId: bot, color: "w", tc: { min, inc: 0 }, rated: true, shuffle: false },
  ...{ assists: NO_HELP, at: T0, moves: ["e2e4"], clocks: { w: 1, b: 1 } },
});
type Step = (s: State) => State;
const game =
  (t: number, result: "win" | "loss" | "draw", bot = "raja", min = 10): Step =>
  (s) =>
    finishGame(s, live(`g${t}`, bot, min), result, "Checkmate", T0 + t * HOUR);
const puzzle =
  (t: number, ok: boolean): Step =>
  (s) =>
    recordPuzzle(
      s,
      { id: `p${t}`, fen: "", moves: [], rating: 1700, themes: ["fork"] },
      ok,
      { rated: true, ms: 9000 },
      T0 + t * HOUR,
    ).state;
const run = (s: State, ...steps: Step[]) => steps.reduce((x, f) => f(x), s);
const online = (s: State) => {
  const { sync: _, live: __, ...rest } = s;
  return readSave(JSON.stringify(rest))!;
};
/** What matters, without the order of keys or this device's own things. */
const gist = (s: State) => print(online(s));

describe("playing on two devices", () => {
  it("ends up exactly as if it had all been played on one", () => {
    const both = run(start(), game(1, "win"), puzzle(2, true));
    const phone = run(both, game(3, "loss"), puzzle(5, false), game(8, "win", "greta", 3));
    const laptop = run(both, game(4, "win", "saffron"), puzzle(6, true), game(7, "draw"));
    const one = run(
      both,
      ...[game(3, "loss"), game(4, "win", "saffron"), puzzle(5, false)],
      ...[puzzle(6, true), game(7, "draw"), game(8, "win", "greta", 3)],
    );
    const merged = merge(phone, online(laptop), totals(both));
    expect(merged.ratings).toEqual(one.ratings);
    expect(merged.games).toEqual(one.games);
    expect(merged.history).toEqual(one.history);
    expect(merged.puzzles.days).toEqual(one.puzzles.days);
    expect(merged.puzzles.themes).toEqual(one.puzzles.themes);
    expect(new Set(merged.puzzles.seen)).toEqual(new Set(one.puzzles.seen));
  });
  it("changes nothing the second time", () => {
    const both = run(start(), game(1, "win"));
    const phone = run(both, game(3, "loss"), puzzle(5, false));
    const laptop = run(both, game(4, "win"));
    const merged = online(merge(phone, online(laptop), totals(both)));
    expect(gist(merge(merged, merged, totals(merged)))).toBe(gist(merged));
    expect(gist(merge(laptop, merged, totals(laptop)))).toBe(gist(merged));
  });
  it("gives a new phone everything", () => {
    const laptop = run(start(), game(1, "win"), puzzle(2, true));
    expect(gist(merge(initialState(), online(laptop), null))).toBe(gist(laptop));
  });
  it("matches a random week of play, however often the devices sync", () => {
    let seed = 7;
    const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let week = 0; week < 25; week++) {
      let one = start();
      let store = online(one);
      const devices = [0, 1].map(() => ({ s: structuredClone(one), base: totals(one) }));
      const meet = (d: (typeof devices)[number]) => {
        d.s = merge(d.s, store, d.base);
        store = online(d.s);
        d.base = totals(store);
      };
      for (let t = 1; t <= 40; t++) {
        const d = devices[rng() < 0.5 ? 0 : 1];
        const ok = rng() < 0.5;
        const min = rng() < 0.5 ? 10 : 3;
        const step = rng() < 0.5 ? puzzle(t, ok) : game(t, ok ? "win" : "loss", "raja", min);
        d.s = step(d.s);
        one = step(one);
        if (rng() < 0.2) meet(d);
      }
      for (const d of [...devices, ...devices]) meet(d);
      for (const d of devices) {
        expect(d.s.ratings).toEqual(one.ratings);
        expect(d.s.games).toEqual(one.games);
        expect(d.s.puzzles.days).toEqual(one.puzzles.days);
        expect(gist(d.s)).toBe(gist(store));
      }
    }
  });
  it("restores a backup over a level picked a minute ago", () => {
    const backup = run(start(), game(1, "win"));
    const fresh = { ...initialState(1000, 170), welcomed: true };
    expect(merge(backup, online(fresh), null).ratings).toEqual(backup.ratings);
  });
  it("keeps every result when the devices never had the same past", () => {
    const old = run(start(), game(1, "win"), game(2, "win"));
    // Saved before results kept their details.
    old.history = old.history.map(({ t, key, r }) => ({ t, key, r }));
    const phone = run({ ...initialState(1200, 170), welcomed: true }, game(3, "loss"));
    const merged = merge(phone, online(old), null);
    expect(merged.games.map((g) => g.id)).toEqual(["g3", "g2", "g1"]);
    const was = old.ratings.rapid.r;
    expect(merged.ratings.rapid.r).toBeLessThan(was);
    expect(merged.ratings.rapid.r).toBeGreaterThan(was - 80);
    expect(merged.ratings.rapid.games).toBe(3);
  });
  it("carries on from a save made before results kept their details", () => {
    const old = run(start(), game(1, "win"));
    old.history = old.history.map(({ t, key, r }) => ({ t, key, r }));
    const phone = run(old, game(3, "loss"));
    const laptop = run(old, game(2, "win"));
    const one = run(old, game(2, "win"), game(3, "loss"));
    expect(merge(phone, online(laptop), totals(old)).ratings).toEqual(one.ratings);
  });
  it("doesn't bring back what was removed or undone", () => {
    const card = { id: "c", fen: "", moves: [], rating: 1500, themes: [], source: "game" as const };
    const both = addCards(start(), [{ ...card, step: 0, due: 0 }]);
    const phone = removeCard(both, "c");
    expect(merge(phone, online(both), null).puzzles.retry).toEqual([]);
    expect(merge(both, online(phone), null).puzzles.retry).toEqual([]);

    const set = setLevels(both, ["rapid"], 1500, T0 + HOUR);
    const undone = undoLevels(set, ["rapid"], both);
    expect(merge(undone, online(set), null).ratings.rapid).toEqual(both.ratings.rapid);
  });
  it("starts fresh at 1500 with only the mistake puzzles", () => {
    const card = {
      id: "g1-4",
      fen: "",
      moves: [],
      rating: 1500,
      themes: [],
      source: "game" as const,
    };
    const old = addCards(run(start(), game(1, "win"), puzzle(2, true)), [
      { ...card, step: 0, due: 0 },
    ]);
    const fresh = freshStart(old, T0 + 9 * HOUR);
    for (const r of Object.values(fresh.ratings))
      expect([r.r, r.peak, r.low, r.start, r.games]).toEqual([1500, 1500, 1500, 1500, 0]);
    expect([fresh.games, fresh.puzzles.days, fresh.puzzles.themes]).toEqual([[], {}, {}]);
    expect(fresh.puzzles.retry).toEqual(old.puzzles.retry);

    const played = run(fresh, game(10, "win"));
    const gain = played.ratings.rapid.r - 1500;
    expect(gain).toBeGreaterThan(15);
    expect(gain).toBeLessThan(60);
    expect(ratingPoints(played, "rapid").map((x) => x.r)[0]).toBe(1500);
    // Old games restored later don't move the new ratings.
    const back = merge(old, online(played), null);
    expect(back.games.map((g) => g.id)).toEqual(["g10", "g1"]);
    expect(back.ratings.rapid.r).toBeCloseTo(played.ratings.rapid.r, 6);
    expect(back.ratings.rapid.peak).toBe(played.ratings.rapid.peak);
  });
  it("never resets what's online when a new device starts at 1500 too early", () => {
    const played = run(run(start(), game(1, "win")), game(2, "win"));
    // The phone picked 1500 before it had heard from the other devices.
    const phone = { ...initialState(1500, FRESH_RD), welcomed: true };
    const met = merge(phone, online(played), null);
    expect(met.ratings).toEqual(merge(played, online(played), null).ratings);
    expect(met.games.map((g) => g.id)).toEqual(["g2", "g1"]);
  });
  it("adds only the mistake puzzles of a backup", () => {
    const card = { fen: "", moves: [], rating: 1500, themes: [], source: "game" as const };
    const cards = (...ids: string[]) => ids.map((id) => ({ ...card, id, step: 0, due: 0 }));
    const old = addCards(run(start(), game(1, "loss")), cards("a", "b"));
    // One of them was already solved here, and must keep its place in the schedule.
    const mine = reviewCard(addCards(run(start(), game(2, "win")), cards("a")), "a", true);
    const both = bringMistakes(mine, old);
    expect(both.puzzles.retry.map((c) => [c.id, c.step]).sort()).toEqual([
      ["a", 1],
      ["b", 0],
    ]);
    expect({ ...both, puzzles: null }).toEqual({ ...mine, puzzles: null });
    expect(bringMistakes(both, old).puzzles.retry).toHaveLength(2);
    // Another device gets it too.
    expect(merge(mine, online(both), null).puzzles.retry).toHaveLength(2);
  });
  it("writes with the plain version of what it read", () => {
    expect([strong('W/"abc"'), strong('"abc"')]).toEqual(['"abc"', '"abc"']);
  });
  it("takes the latest answer to a card, and the latest settings", () => {
    const card = { id: "c", fen: "", moves: [], rating: 1500, themes: [], source: "game" as const };
    const both = addCards(start(), [{ ...card, step: 0, due: 0 }]);
    const later = Date.now() + HOUR;
    const phone = reviewCard(both, "c", true, later);
    expect(merge(both, online(phone), null).puzzles.retry[0].step).toBe(1);
    const quiet = { ...both, prefsAt: 5, settings: { ...both.settings, sound: false } };
    expect(merge(quiet, online(both), null).settings.sound).toBe(false);
    expect(merge(both, online(quiet), null).settings.sound).toBe(false);
  });
});
