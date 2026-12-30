import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  appeal,
  BOTS,
  botById,
  chooseMove,
  givesUp,
  offersDraw,
  takesDraw,
  DRAW_FROM,
  openingMove,
  think,
  TIERS,
} from "../src/lib/bots";
import { chances, MOVE_SLOTS, recentFens, slotOf, tokensOf } from "../src/lib/maia";
import { loadMaia } from "../scripts/maia-node";
import { lineFor, momentOf, SWEARERS, VOICES, type Moment } from "../src/lib/banter";
import {
  answerTo,
  features,
  gain,
  punishment,
  reasons,
  standing,
  judge,
  overScore,
} from "../src/lib/why";
import { histogram, summary } from "../src/lib/stats";
import { newGame, shuffledFen, squaresOf } from "../src/lib/rules";
import { afterBreak, newRating, stakes, updateRating, type Rating } from "../src/lib/rating";
import { paceFactor, targetMs } from "../src/lib/pace";
import {
  canResume,
  fileReview,
  finishGame,
  flagVerdict,
  ratingPoints,
  recordPuzzle,
  removeCard,
  resumeGame,
  reviewCard,
  setLevels,
  undoLevels,
  verdict,
} from "../src/lib/results";
import {
  accuracy,
  finishedReview,
  gameRating,
  gradesOf,
  isSacrifice,
  mistakesToCards,
  pickMistakes,
  canRate,
  scoreText,
  noteOf,
  positions,
} from "../src/lib/review";
import { openingOf, type Openings } from "../src/lib/openings";
import {
  initialState,
  NO_HELP,
  PRACTICE,
  readSave,
  streak,
  type GameRecord,
  type MoveNote,
  type LiveGame,
  type RatingKey,
} from "../src/lib/store";
import {
  BOARD_ROOMS,
  BOARDS,
  FINISHES,
  PIECE_SETS,
  PRESETS,
  ROOMS,
  roomTheme,
  withBoard,
} from "../src/lib/themes";
import {
  botThinkMs,
  clockText,
  hurriedMs,
  lowMs,
  poolFor,
  tcLabel,
  tempoOf,
} from "../src/lib/time";
import { parseInfo, toCp, winChance, type EngineLine, type Score } from "../src/lib/uci";

const live = (patch: Partial<LiveGame> = {}): LiveGame => ({
  id: "g1",
  at: 0,
  botId: "bruno",
  color: "w",
  tc: { min: 5, inc: 0 },
  rated: true,
  shuffle: false,
  assists: NO_HELP,
  moves: ["e2e4", "e7e5"],
  clocks: { w: 1, b: 1 },
  ...patch,
});

describe("rating", () => {
  it("matches the worked example in Glickman's paper", () => {
    // The paper rates three games at once; one at a time lands close by, so check the first alone.
    const r = updateRating({ r: 1500, rd: 200, vol: 0.06 }, { r: 1400, rd: 30 }, 1);
    expect(r.r).toBeCloseTo(1563.6, 0);
    expect(r.rd).toBeCloseTo(175.4, 0);
  });
  it("treats a win and a loss against an equal the same", () => {
    const s = stakes({ r: 1200, rd: 80, vol: 0.06 }, { r: 1200, rd: 50 });
    expect(s.win).toBe(-s.loss);
    expect(s.draw).toBe(0);
  });
  it("finds the true level of a steady player", () => {
    let me: Rating = newRating(1000);
    let seed = 7;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      const bot = BOTS[4 + (i % 6)].rating;
      me = updateRating(
        me,
        { r: bot, rd: 50 },
        rng() < 1 / (1 + 10 ** ((bot - 1450) / 400)) ? 1 : 0,
      );
    }
    expect(Math.abs(me.r - 1450)).toBeLessThan(120);
  });
  it("grows less certain after a break", () => {
    expect(afterBreak({ r: 1200, rd: 60, vol: 0.06 }, 365).rd).toBeGreaterThan(100);
  });
});

describe("time", () => {
  it("sorts clocks into the four ratings", () => {
    expect(poolFor({ min: 1, inc: 0 })).toBe("bullet");
    expect(poolFor({ min: 2, inc: 1 })).toBe("bullet");
    expect(poolFor({ min: 3, inc: 2 })).toBe("blitz");
    expect(poolFor({ min: 10, inc: 0 })).toBe("rapid");
    expect(poolFor({ min: 15, inc: 10 })).toBe("rapid");
    expect(poolFor({ min: 30, inc: 0 })).toBe("classical");
    expect(poolFor(null)).toBe("classical");
  });
  it("shows tenths only when it matters", () => {
    expect(clockText(600_000)).toBe("10:00");
    expect(clockText(9_440)).toBe("0:09.4");
    expect(clockText(-5)).toBe("0:00.0");
    expect(clockText(5_400_000)).toBe("1:30:00");
  });
  it("never lets a bot think itself out of time", () => {
    for (const ms of [200, 3000, 60_000]) {
      expect(botThinkMs({ min: 1, inc: 0 }, ms, 0, 1)).toBeLessThan(Math.max(121, ms));
    }
    // With a second back every move, even a bot that's unsure of every one of them survives.
    let left = 30_000;
    for (let move = 0; move < 200; move++) {
      left -= botThinkMs({ min: 0.5, inc: 1 }, left, 0, 1);
      expect(left).toBeGreaterThan(500);
      left += 1000;
    }
  });
  it("hurries like a person of the bot's rating", () => {
    const one = { min: 1, inc: 0 };
    const mabel = { rating: 1150, pace: 1.25, ply: 30, shuffle: false, expected: 0.4 };
    const carmen = { ...mabel, rating: 2450, pace: 0.85 };
    // A roll that gives exactly the usual time.
    const even = () => 0.25;
    const ms = (who: typeof mabel, sure = 0.5) => hurriedMs(one, 40_000, sure, who, even);
    expect(ms(mabel)).toBeGreaterThan(1.8 * ms(carmen));
    expect(ms(mabel, 1)).toBeLessThan(0.6 * ms(mabel));
    expect(ms({ ...mabel, expected: 0.01 })).toBeGreaterThan(1.1 * ms(mabel));
    expect(ms({ ...mabel, ply: 3 })).toBeLessThan(0.5 * ms(mabel));
    expect(hurriedMs(one, 3000, 0.5, mabel, even)).toBeLessThan(0.5 * ms(mabel));
  });
  it("lets Mabel run out of time in a long minute, but hardly ever Carmen", () => {
    let seed = 1;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lost = (
      rating: number,
      pace: number,
      tc: { min: number; inc: number },
      moves: number,
    ) => {
      let flags = 0;
      for (let g = 0; g < 400; g++) {
        let left = tc.min * 60_000;
        const mood = pace * tempoOf(`game-${g}`);
        for (let i = 1; i < moves && left > 0; i++) {
          const who = { rating, pace: mood, ply: 2 * i + 1, shuffle: false, expected: rng() };
          left -= hurriedMs(tc, left, 0.3 + 0.7 * rng(), who, rng);
          if (left > 0) left += tc.inc * 1000;
        }
        if (left <= 0) flags++;
      }
      return flags / 400;
    };
    const one = { min: 1, inc: 0 };
    expect(lost(1150, 1.25, one, 20)).toBeLessThan(0.1);
    expect(lost(1150, 1.25, one, 40)).toBeGreaterThan(0.4);
    expect(lost(2450, 0.85, one, 40)).toBeLessThan(0.03);
    expect(lost(1150, 1.25, { min: 0.5, inc: 1 }, 60)).toBeLessThan(0.05);
  });
});

describe("results", () => {
  it("rates only the pool that was played", () => {
    const s = { ...initialState(1000), live: live() };
    const n = finishGame(s, live(), "win", "Checkmate");
    expect(n.ratings.blitz.r).toBeGreaterThan(1000);
    expect(n.ratings.rapid.r).toBe(1000);
    expect(n.ratings.puzzle.r).toBe(1000);
    expect(n.games[0].delta).toBeGreaterThan(0);
    expect(n.live).toBeNull();
  });
  it("leaves the rating alone in practice games", () => {
    const n = finishGame(initialState(1000), live({ rated: false }), "loss", "You resigned");
    expect(n.ratings.blitz.r).toBe(1000);
    expect(n.games[0].delta).toBeUndefined();
  });
  it("gives puzzles their own rating and brings misses back", () => {
    const p = { id: "x", fen: "", moves: [], rating: 1000, themes: ["fork"] };
    const now = Date.now();
    const { state, delta } = recordPuzzle(initialState(1000), p, false, { rated: true }, now);
    expect(delta).toBeLessThan(0);
    expect(state.ratings.puzzle.games).toBe(1);
    expect(state.puzzles.themes.fork).toEqual([0, 1]);
    expect(state.puzzles.retry[0].due).toBe(now + 86_400_000);
    let s = state;
    for (let i = 0; i < 4; i++) s = reviewCard(s, "x", true, now);
    expect(s.puzzles.retry).toHaveLength(0);
  });
  it("pays more for a quick solve, less for a slow one, and always something", () => {
    const p = { id: "x", fen: "", moves: ["a", "b", "c", "d"], rating: 1000, themes: [] };
    const target = targetMs(p);
    expect(target).toBe(30_000);
    const gain = (ms: number, solved = true) =>
      recordPuzzle(initialState(1000), p, solved, { rated: true, ms }).delta;
    const plain = recordPuzzle(initialState(1000), p, true, { rated: true }).delta;
    expect(gain(target)).toBe(plain);
    expect(gain(5_000)).toBeGreaterThan(plain);
    expect(gain(60_000)).toBeLessThan(plain);
    expect(gain(3_600_000)).toBeGreaterThan(0);
    // Dawdling never makes a miss cost more or less.
    expect(gain(1_000, false)).toBe(gain(3_600_000, false));
    expect(paceFactor(0, target)).toBe(1.5);
    expect(paceFactor(3_600_000, target)).toBe(0.4);
  });
  it("sets longer targets for harder and longer puzzles", () => {
    const t = (rating: number, n: number) => targetMs({ rating, moves: Array(n).fill("") });
    expect(t(2000, 2)).toBeGreaterThan(t(800, 2));
    expect(t(1000, 6)).toBeGreaterThan(t(1000, 2));
  });
  it("knows how games end", () => {
    const mate = new Chess("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3");
    expect(verdict(mate, "w")?.result).toBe("loss");
    expect(verdict(mate, "b")?.result).toBe("win");
    expect(verdict(new Chess(), "w")).toBeNull();
  });
  it("draws on time when the other side can't mate", () => {
    const bare = new Chess("8/8/4k3/8/8/4K2Q/8/8 w - - 0 1");
    expect(flagVerdict(bare, "w", "w").result).toBe("draw");
    expect(flagVerdict(bare, "b", "w").result).toBe("win");
  });
  it("counts a streak that ended yesterday", () => {
    const s = initialState();
    s.puzzles.days = { "2026-12-27": [1, 1], "2026-12-28": [2, 3] };
    expect(streak(s, new Date(2026, 11, 29))).toBe(2);
    expect(streak(s, new Date(2026, 11, 30))).toBe(0);
  });
  it("refuses files that aren't backups", () => {
    expect(readSave("{}")).toBeNull();
    expect(readSave("nope")).toBeNull();
    expect(readSave(JSON.stringify(initialState(1234)))?.ratings.blitz.r).toBe(1234);
  });
});

describe("bots", () => {
  const line = (move: string, cp: number): EngineLine => ({
    multipv: 1,
    depth: 1,
    pv: [move],
    score: { type: "cp", value: cp },
  });
  it("only ever opens with legal moves", () => {
    for (const b of BOTS) {
      b.opening.white.forEach((m) => expect(() => new Chess().move(m)).not.toThrow());
      for (const [first, replies] of [
        ["e2e4", b.opening.vsE4],
        ["d2d4", b.opening.vsD4],
      ] as const)
        replies.forEach((m) => {
          const c = new Chess();
          c.move(first);
          expect(() => c.move(m)).not.toThrow();
        });
    }
    expect(openingMove(botById("pip"), ["g1f3"], Math.random)).toBeNull();
  });
  it("are listed from weakest to strongest", () => {
    const r = BOTS.map((b) => b.rating);
    expect(r).toEqual([...r].sort((a, b) => a - b));
  });
  it("come in several styles at every level", () => {
    for (const tier in TIERS) {
      const bots = BOTS.filter((b) => b.tier === tier);
      // Few people get that far, so the very top is allowed to be thin.
      if (tier === "deep" || tier === "grandmasters") continue;
      const styles = new Set(bots.map((b) => b.temperament));
      expect(styles.size, tier).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(BOTS.map((b) => b.id)).size).toBe(BOTS.length);
  });
  it("listen to Stockfish as much as they are told to, and never play rare moves", () => {
    const people = new Map([
      ["a2a3", 0.5],
      ["h2h3", 0.499],
      ["g1h3", 0.001],
    ]);
    const lines = [line("a2a3", 0), line("h2h3", -300)];
    const count = (id: string, move: string) => {
      let n = 0;
      for (let i = 0; i < 300; i++)
        if (chooseMove(botById(id), new Chess(), people, lines, () => (i * 0.618034) % 1) === move)
          n++;
      return n;
    };
    expect(count("olive", "h2h3")).toBeGreaterThan(count("quill", "h2h3"));
    expect(count("olive", "g1h3")).toBe(0);
  });
  it("lets attackers want a check only when it's sound", () => {
    const c = new Chess("r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3");
    const people = new Map([
      ["d2d3", 0.5],
      ["c4f7", 0.1],
    ]);
    const dex = { ...botById("dex"), focus: 1 };
    const share = (cp: number) => {
      const lines = [line("d2d3", 0), line("c4f7", cp)];
      const rolls = Array.from({ length: 300 }, (_, i) => (i * 0.618034) % 1);
      const played = rolls.map((r) => chooseMove(dex, c, people, lines, () => r));
      return played.filter((m) => m === "c4f7").length / 300;
    };
    expect(share(0)).toBeGreaterThan(0.4);
    expect(share(-300)).toBeLessThan(0.17);
  });
  it("give up when it's hopeless, but not when a piece is coming back or mate is near", async () => {
    // Black is a queen down with nothing to show for it.
    const moves = "e2e4 e7e5 g1f3 d8h4 f3h4 a7a6 b1c3 b7b6 d2d4 c7c6 d4e5 h7h6 a2a3".split(" ");
    const game = () => {
      const g = new Chess();
      moves.forEach((m) => g.move(m));
      return g;
    };
    const says = (now: Score, before: Score) => {
      const answers = [now, before];
      const search = async () => ({
        best: null,
        lines: [{ multipv: 1, depth: 9, score: answers.shift()!, pv: ["a2a3"] }],
      });
      return givesUp(botById("dex"), game(), search);
    };
    const cp = (value: number) => ({ type: "cp" as const, value });
    expect(await says(cp(-1100), cp(-1050))).toBe(true);
    expect(await says(cp(-1100), cp(-200))).toBe(false);
    expect(await says({ type: "mate", value: -1 }, cp(-1100))).toBe(false);
    expect(await says(cp(-500), cp(-500))).toBe(false);
    const g = game();
    await givesUp(botById("dex"), g, async () => ({
      best: null,
      lines: [{ multipv: 1, depth: 9, score: cp(-2000), pv: ["a2a3"] }],
    }));
    expect(g.fen()).toBe(game().fen());
  });
  it("play on against somebody short of time until only king and pawns are left", async () => {
    const lost = async () => ({
      best: null,
      lines: [{ multipv: 1, depth: 9, score: { type: "cp" as const, value: -2000 }, pv: ["a2a3"] }],
    });
    const after = (fen: string) => {
      const g = new Chess(fen);
      for (const m of "g1h1 g8h8 h1g1 h8g8 g1h1 g8h8 h1g1 h8g8 g1h1 g8h8 h1g1 h8g8 g1h1".split(" "))
        g.move(m);
      return g;
    };
    const bare = () => after("6k1/6pp/8/8/8/QR6/8/6K1 w - - 0 1");
    const knight = () => after("6k1/n5pp/8/8/8/QR6/8/6K1 w - - 0 1");
    expect(await givesUp(botById("raja"), bare(), lost, true)).toBe(true);
    expect(await givesUp(botById("raja"), knight(), lost, true)).toBe(false);
    expect(await givesUp(botById("raja"), knight(), lost)).toBe(true);
  });
  it("have different tastes: attackers want the check, turtles want to castle", () => {
    const c = new Chess("r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3");
    const a = appeal(c, "attacker");
    const t = appeal(c, "turtle");
    expect(a.get("c4f7")!).toBeGreaterThan(t.get("c4f7")!);
    expect(t.get("e1g1")!).toBeGreaterThan(a.get("e1g1")!);
  });
});

describe("Maia", () => {
  it("sees the board from the side to move", () => {
    const c = new Chess();
    const start = tokensOf([c.fen()]);
    c.move("e4");
    const reply = tokensOf(recentFens(c));
    // Eight copies of the first position, each with 32 pieces on it.
    expect(start.reduce((a, b) => a + b, 0)).toBe(32 * 8);
    // In the latest position Black's own e-pawn sits where White's did.
    const own = (sq: number) => sq * 96 + 7 * 12;
    expect(reply[own(12)]).toBe(1);
    expect(slotOf("e7e5", "b")).toBe(slotOf("e2e4", "w"));
    expect(slotOf("h2h1n", "b")).toBe(MOVE_SLOTS - 1);
    expect(c.history()).toEqual(["e4"]);
  });
  it("plays like a person: takes back, and doesn't undevelop", async () => {
    const maia = await loadMaia();
    const c = new Chess();
    ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4"].forEach((m) => c.move(m));
    const legal = c.moves({ verbose: true }).map((m) => m.lan);
    const p = chances(await maia({ tokens: tokensOf(recentFens(c)), level: 1500 }), legal, "b");
    expect([...p.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(p.get("g8f6")! + p.get("e7e5")! + p.get("g7g6")!).toBeGreaterThan(0.4);
    expect(p.get("c6b8")!).toBeLessThan(0.005);
    const none = () => Promise.reject(new Error("not needed"));
    for (let i = 0; i < 20; i++)
      expect(legal).toContain((await think(botById("penny"), c, maia, none)).move);
  });
});

describe("engine output and review", () => {
  it("reads scores and skips bounds", () => {
    expect(parseInfo("info depth 9 multipv 2 score mate -3 nodes 1 pv e2e4 e7e5")).toMatchObject({
      multipv: 2,
      score: { type: "mate", value: -3 },
      pv: ["e2e4", "e7e5"],
    });
    expect(parseInfo("info depth 9 score cp 15 upperbound nodes 1 pv d2d4")).toBeNull();
    expect(toCp({ type: "mate", value: 1 })).toBeGreaterThan(toCp({ type: "mate", value: 5 }));
    expect(winChance({ type: "cp", value: 0 })).toBe(0.5);
  });
  it("turns my blunders into puzzles", () => {
    const note = (drop: number, best: string) => ({
      drop,
      best,
      score: { type: "cp" as const, value: 0 },
    });
    const game = { id: "g", color: "b", moves: ["f2f3", "a7a6", "g2g4", "a6a5"] } as GameRecord;
    const notes = [note(0.3, "e2e4"), note(0, "a7a6"), note(0.4, "e2e4"), note(0.5, "e7e5")];
    const cards = mistakesToCards(game, notes, 1100);
    expect(cards).toHaveLength(1);
    expect(cards[0].moves).toEqual(["g2g4", "e7e5"]);
    expect(accuracy(notes, 1)!).toBeLessThan(100);
  });
});

describe("puzzles from my games", () => {
  const moves = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 f6d5 g5f7 e8f7".split(" ");
  const note = (drop: number, gap: number | null = 0.3) => ({
    drop,
    gap,
    best: "a2a3",
    score: { type: "cp" as const, value: 0 },
  });
  const flat = moves.map(() => note(0));
  const notes = (at: Record<number, ReturnType<typeof note>>) => flat.map((n, i) => at[i] ?? n);
  const over = (result: "win" | "loss", s = initialState()) =>
    finishGame(s, live({ moves, color: "w" }), result, "Checkmate");

  it("keeps the three worst with one clear answer, in order, and never the bot's", () => {
    const s = over("win");
    expect(s.games[0].practice).toBe("due");
    const review = notes({
      2: note(0.2),
      3: note(0.9),
      4: note(0.12),
      6: note(0.5, 0.02),
      8: note(0.3),
      10: note(0.4),
    });
    const filed = fileReview(s, s.games[0], review);
    expect(filed.puzzles.retry.map((c) => c.id)).toEqual(
      [2, 8, 10].map((i) => `${s.games[0].id}-${i}`),
    );
    expect(filed.games[0].practice).toBe(3);
    expect(filed.games[0].review).toHaveLength(moves.length);
  });
  it("brings a solved one back tomorrow, and never refiles one I removed", () => {
    const s = over("loss");
    const review = notes({ 4: note(0.4) });
    const filed = fileReview(s, s.games[0], review);
    const id = filed.puzzles.retry[0].id;
    expect(filed.puzzles.retry[0].due).toBeLessThanOrEqual(Date.now());
    expect(reviewCard(filed, id, true, 0).puzzles.retry[0].due).toBe(864e5);
    const removed = removeCard(filed, id);
    expect(fileReview(removed, removed.games[0], review).puzzles.retry).toEqual([]);
  });
  it("leaves games alone when switched off, and forgets a game that was played on", () => {
    const off = initialState();
    off.settings.saveMistakes = false;
    const s = over("loss", off);
    expect(s.games[0].practice).toBeUndefined();
    expect(fileReview(s, s.games[0], notes({ 4: note(0.4) })).puzzles.retry).toEqual([]);
    const on = over("loss");
    const filed = fileReview(on, on.games[0], notes({ 4: note(0.4) }));
    const back = resumeGame(filed, { ...filed.games[0], clocks: { w: 1, b: 1 } });
    expect(back.puzzles.retry).toEqual([]);
    expect(fileReview(back, on.games[0], flat)).toBe(back);
  });
});

describe("move grades", () => {
  const cp = (value: number) => ({ type: "cp" as const, value });
  const play = (sans: string) => {
    const g = newGame();
    return sans.split(" ").map((san) => g.move(san).lan);
  };
  /** Grade the last move, given the engine's best, its score, the runner-up's, and the score after. */
  const last = (sans: string, best: string, had: number, second: number, after: number) => {
    const moves = play(sans);
    const i = moves.length - 1;
    const notes = moves.map((m, n) => {
      if (n < i) return undefined;
      const mover = n % 2 ? "b" : "w";
      return noteOf({ score: cp(had), best, second: cp(second) }, m, cp(after), mover);
    });
    return gradesOf(positions({ moves }), moves, notes)[i];
  };
  const legal = "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5";

  it("calls a sound queen sacrifice brilliant, and an unsound one a blunder", () => {
    expect(last(legal, "f3e5", 250, 60, 250)).toBe("brilliant");
    expect(last(legal, "d2d4", 60, 40, -600)).toBe("blunder");
  });
  it("doesn't call it brilliant when everything wins, or when it's an even trade", () => {
    expect(last(legal, "f3e5", 1500, 1200, 1500)).toBe("best");
    const trade = "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4";
    const moves = play(trade);
    expect(isSacrifice(positions({ moves })[7], moves[7])).toBe(false);
  });
  it("calls the only good move great, unless it just takes back", () => {
    expect(last("e4 e5 Nf3 Nc6 Bb5", "f1b5", 50, -200, 50)).toBe("great");
    expect(last("e4 e5 Nf3 Nc6 d4 exd4 Nxd4", "f3d4", 50, -200, 50)).toBe("best");
  });
  it("goes down the scale as a move gives more away", () => {
    const grade = (after: number) => last("e4 e5 Nf3 Nc6 Bc4", "f1b5", 50, 40, after);
    expect([50, 40, 20, -20, -80, -150].map(grade)).toEqual([
      "best",
      "excellent",
      "good",
      "inaccuracy",
      "mistake",
      "blunder",
    ]);
  });
  it("calls it a miss when a gift is handed straight back", () => {
    const moves = play("e4 e5 Nf3 f6 a3");
    const notes = [
      ...[undefined, undefined, undefined],
      noteOf({ score: cp(30), best: "b8c6" }, moves[3], cp(300), "b"),
      noteOf({ score: cp(300), best: "f3e5" }, moves[4], cp(30), "w"),
    ];
    expect(gradesOf(positions({ moves }), moves, notes).at(-1)).toBe("miss");
  });
  it("knows opening moves by name", () => {
    const table: Openings = JSON.parse(readFileSync("public/openings.json", "utf8"));
    const fens = positions({ moves: play("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 h4 h5") });
    const { plies, name } = openingOf(table, fens);
    expect(name).toBe("Sicilian Defense: Najdorf Variation");
    expect(plies).toBeGreaterThanOrEqual(10);
    expect(plies).toBeLessThan(12);
  });
  it("guesses a higher level for a more accurate game, starting from the usual one", () => {
    const game = (drop: number) =>
      Array.from({ length: 60 }, () => ({ drop, best: "", score: cp(0), gap: 0 }));
    const [good, bad] = [game(0.005), game(0.08)].map((n) => gameRating(n, 0, 1500)!);
    expect(good).toBeGreaterThan(1500);
    expect(bad).toBeLessThan(1500);
    expect(gameRating(game(0.02), 0, 2200)!).toBeGreaterThan(gameRating(game(0.02), 0, 1200)!);
    expect(gameRating(game(0.02).slice(0, 12), 0, 1500)).toBeNull();
  });
  it("redoes reviews saved before these grades existed", () => {
    const old = { review: [{ drop: 0, best: "e2e4", score: cp(0) }] } as GameRecord;
    expect(finishedReview(old)).toBeUndefined();
  });
});

describe("Chess960", () => {
  const count = (g: Chess, depth: number): number =>
    depth === 0
      ? 1
      : g.moves({ verbose: true }).reduce((n, m) => {
          g.move(m.lan);
          const under = count(g, depth - 1);
          g.undo();
          return n + under;
        }, 0);
  // How many ways the next two moves can go. Stockfish counts the same.
  it.each([
    ["bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9", 21, 528],
    ["2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9", 21, 807],
    ["b1q1rrkb/pppppppp/3nn3/8/P7/1PPP4/4PPPP/BQNNRKRB w GE - 1 9", 20, 479],
  ])("knows every move in %s", (fen, one, two) => {
    const g = newGame(fen);
    expect([count(g, 1), count(g, 2)]).toEqual([one, two]);
    expect(g.fen()).toBe(fen);
  });
  it("castles by taking your own rook, and puts both pieces where they belong", () => {
    const g = newGame("4k3/8/8/8/8/8/8/1RK4R w HB - 0 1");
    const move = g.move("c1b1");
    expect(move.san).toBe("O-O-O");
    expect(squaresOf(move.lan, move.san)).toEqual(["c1", "c1"]);
    expect(g.fen()).toBe("4k3/8/8/8/8/8/8/2KR3R b - - 1 1");
    g.undo();
    expect(g.move("O-O").lan).toBe("c1h1");
    expect(g.fen()).toBe("4k3/8/8/8/8/8/8/1R3RK1 b - - 1 1");
  });
  it("won't castle when the rook was shielding the king", () => {
    const lans = newGame("4k3/8/8/8/8/8/8/qRK4R w HB - 0 1").moves({ verbose: true });
    expect(lans.map((m) => m.san)).toContain("O-O");
    expect(lans.map((m) => m.san)).not.toContain("O-O-O");
  });
  it("lets bots castle", async () => {
    const g = newGame("4k3/8/8/8/8/5PPP/8/5KR1 w G - 0 1");
    const even = async () => new Float32Array(MOVE_SLOTS);
    const none = async () => ({ best: null, lines: [] });
    const picks = new Set<string | null>();
    for (let i = 0; i < 40; i++)
      picks.add((await think({ ...botById("bruno"), care: 0 }, g, even, none, () => i / 40)).move);
    expect(picks).toContain("f1g1");
  });
});

describe("shuffled start and themes", () => {
  it("follows the Chess960 rules", () => {
    for (let i = 0; i < 200; i++) {
      const fen = shuffledFen();
      const row = fen.split("/")[0];
      const bishops = [row.indexOf("b"), row.lastIndexOf("b")];
      expect((bishops[0] + bishops[1]) % 2).toBe(1);
      expect(row.indexOf("r")).toBeLessThan(row.indexOf("k"));
      expect(row.indexOf("k")).toBeLessThan(row.lastIndexOf("r"));
      expect(newGame(fen).fen()).toBe(fen);
      expect(newGame(fen).moves().length).toBeGreaterThan(0);
    }
  });
  it("has presets that only use real parts", () => {
    for (const { style } of PRESETS) {
      expect(BOARDS.some((b) => b.id === style.board)).toBe(true);
      expect(FINISHES.some((b) => b.id === style.finish)).toBe(true);
      expect(PIECE_SETS.some((b) => b.id === style.pieces)).toBe(true);
      expect(ROOMS.some((b) => b.id === style.room)).toBe(true);
    }
  });
});

describe("banter", () => {
  it("gives every bot something to say at every moment", () => {
    const moments: Moment[] = [
      "hello",
      "idle",
      "takes",
      "loses",
      "checks",
      "checked",
      "slow",
      "won",
      "lost",
      "drew",
      "offers",
    ];
    for (const b of BOTS)
      for (const m of moments)
        // The Kraken doesn't do draws.
        if (b.level || m !== "offers")
          expect(lineFor(b, m, new Set()), `${b.id} ${m}`).toBeTruthy();
  });
  it("leaves the swearing to the few it suits, and mostly clean even then", () => {
    const rude =
      /fuck|shit|bitch|bastard|damn|bugger|bollocks|bloody|\bsod\b|\bhell\b|piss|\bass\b|asshole/i;
    for (const [id, voice] of Object.entries(VOICES)) {
      const all = Object.values(voice).flat();
      const hits = Object.entries(voice).flatMap(([moment, lines]) =>
        lines.filter((l) => rude.test(l)).map(() => moment),
      );
      expect(hits, id).not.toContain("hello");
      if (SWEARERS.includes(id)) {
        expect(hits.length, id).toBeGreaterThan(2);
        expect(hits.length / all.length, id).toBeLessThan(0.3);
        continue;
      }
      expect(hits.length, id).toBeLessThanOrEqual(1);
      for (const often of ["takes", "loses", "checks", "checked"])
        expect(hits, id).not.toContain(often);
    }
  });
  it("never repeats itself in a game", () => {
    const said = new Set<string>();
    for (let l = lineFor(BOTS[0], "idle", said); l; l = lineFor(BOTS[0], "idle", said)) {
      expect(said.has(l)).toBe(false);
      said.add(l);
    }
    expect(said.size).toBe(6);
  });
  it("reacts to what happened, from its own side", () => {
    expect(momentOf({ san: "Nxe5", captured: "n" }, true)).toBe("takes");
    expect(momentOf({ san: "Nxe5+", captured: "q" }, false)).toBe("loses");
    expect(momentOf({ san: "Qh5+" }, false)).toBe("checked");
    expect(momentOf({ san: "exd5", captured: "p" }, true)).toBe("idle");
  });
});

describe("starting ratings over", () => {
  const all = Object.keys(initialState().ratings) as RatingKey[];
  const played = () => {
    let s = initialState(1800, 170);
    for (const result of ["win", "loss"] as const) s = finishGame(s, live(), result, "Checkmate");
    return s;
  };
  it("sets everything but blitz to 1500, and keeps blitz and the games", () => {
    const s = played();
    const next = setLevels(
      s,
      all.filter((k) => k !== "blitz"),
      1500,
    );
    expect(next.ratings.blitz).toEqual(s.ratings.blitz);
    expect(next.games).toEqual(s.games);
    for (const k of all)
      if (k !== "blitz")
        expect(next.ratings[k]).toMatchObject({ r: 1500, start: 1500, peak: 1500, low: 1500 });
    expect(readSave(JSON.stringify(next))!.ratings).toEqual(next.ratings);
  });
  it("can be undone", () => {
    const s = played();
    const next = undoLevels(
      setLevels(s, ["blitz", "rapid"], 1500, Date.now() + 1000),
      ["blitz", "rapid"],
      s,
    );
    expect(next.ratings).toEqual(s.ratings);
    expect(next.history).toEqual(s.history);
  });
  it("makes an even game worth the same both ways again", () => {
    const { bullet } = setLevels(initialState(1950), ["bullet"], 1500).ratings;
    const even = stakes(bullet, { r: 1500, rd: 50 });
    expect(even.win).toBe(-even.loss);
    expect(stakes(bullet, { r: 1300, rd: 50 }).win).toBeGreaterThan(20);
  });
  it("stays between the lowest and highest rating there is", () => {
    expect(setLevels(initialState(), ["bullet"], -5).ratings.bullet.r).toBe(100);
    expect(setLevels(initialState(), ["bullet"], 9999).ratings.bullet.r).toBe(3200);
  });
});

describe("light and dark", () => {
  it("matches an old save to its board once, and keeps its board and pieces", () => {
    const { look: _, ...old } = initialState();
    old.style = { board: "walnut", pieces: "neon", finish: "volt", room: "study" };
    const seen = readSave(JSON.stringify(old))!;
    expect(seen.style).toEqual({ ...old.style, room: "board:walnut" });
    const back = { ...seen, style: { ...seen.style, room: "study" } };
    expect(readSave(JSON.stringify(back))!.style.room).toBe("study");
  });
  it("keeps a room picked by hand when matching arrives", () => {
    const roomOf = (room: string) => {
      const s = JSON.parse(JSON.stringify(initialState()));
      Object.assign(s, { look: 2, style: { ...s.style, board: "harbour", room } });
      return readSave(JSON.stringify(s))!.style.room;
    };
    expect(roomOf("ember")).toBe("ember");
    expect(roomOf("violet")).toBe("board:harbour");
  });
  it("colours the site after the board, until a room is picked by hand", () => {
    const start = initialState().style;
    expect(withBoard(start, "tournament").room).toBe("board:tournament");
    expect(withBoard({ ...start, room: "ember", match: false }, "tournament").room).toBe("ember");
    for (const b of BOARDS) expect(roomTheme(`board:${b.id}`).id).toBe(`board:${b.id}`);
  });
  it("keeps text readable beside every board, in light and dark", () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const room of BOARD_ROOMS)
      for (const vars of [room.dark, room.light]) {
        const check = (text: string, on: string) =>
          expect(contrast(vars[text], vars[on]), `${room.id} ${text} ${on}`).toBeGreaterThan(4.5);
        for (const on of ["--bg", "--wash", "--surface", "--raised"])
          for (const text of ["--ink", "--soft", "--accent", "--good", "--bad"]) check(text, on);
        check("--on-accent", "--accent");
      }
  });
  it("has every colour of every room in both", () => {
    for (const room of [...ROOMS, ...BOARD_ROOMS])
      for (const vars of [room.dark, room.light]) {
        expect(Object.keys(vars)).toHaveLength(11);
        for (const c of Object.values(vars)) expect(c).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
      }
  });
  it("keeps older saves looking the way they did", () => {
    const old = (room: string) => {
      const s = JSON.parse(JSON.stringify(initialState()));
      delete s.settings.mode;
      s.style.room = room;
      return readSave(JSON.stringify(s))!.settings.mode;
    };
    expect(["study", "daylight", "garden", "ember"].map(old)).toEqual([
      ...["dark", "light", "light", "dark"],
    ]);
  });
});

describe("rating highs and lows", () => {
  it("remembers the start, the peak and the low", () => {
    let s = initialState(1800);
    for (const result of ["win", "win", "loss", "loss", "loss", "loss"] as const)
      s = finishGame(s, live(), result, "Checkmate");
    const seen = s.history.map((h) => h.r);
    const { start, peak, low } = s.ratings.blitz;
    expect(start).toBe(1800);
    expect(peak).toBe(Math.max(...seen));
    expect(low).toBe(Math.min(...seen));
    expect(low).toBeLessThan(1800);
  });
  it("works them out for a save that never kept them", () => {
    let s = initialState(1400);
    for (const result of ["win", "loss", "loss", "loss"] as const)
      s = finishGame(s, live(), result, "Checkmate");
    const old = JSON.parse(JSON.stringify(s));
    for (const r of Object.values<Record<string, unknown>>(old.ratings)) {
      delete r.start;
      delete r.peak;
      delete r.low;
    }
    expect(readSave(JSON.stringify(old))!.ratings).toEqual(s.ratings);
  });
});

describe("clocks and options", () => {
  it("keeps very fast games in a rating of their own", () => {
    expect(poolFor({ min: 0.25, inc: 0 })).toBe("hyperbullet");
    expect(poolFor({ min: 0.5, inc: 0 })).toBe("hyperbullet");
    expect(poolFor({ min: 0.5, inc: 1 })).toBe("hyperbullet");
    expect(poolFor({ min: 1, inc: 1 })).toBe("bullet");
    expect(tcLabel({ min: 0.5, inc: 1 })).toBe("30 sec + 1");
    expect(poolFor({ min: 1, inc: 0 })).toBe("bullet");
    expect(tcLabel({ min: 0.5, inc: 0 })).toBe("30 sec");
    expect(tcLabel(null)).toBe("No timer");
    expect(lowMs({ min: 0.25, inc: 0 })).toBe(5000);
    expect(lowMs({ min: 10, inc: 0 })).toBe(20_000);
  });
  it("rates Chess960 apart from everything else", () => {
    const before = initialState();
    const after = finishGame(before, live({ shuffle: true }), "win", "Checkmate");
    expect(after.ratings.chess960.r).toBeGreaterThan(before.ratings.chess960.r);
    expect(after.ratings.blitz).toEqual(before.ratings.blitz);
  });
  it("opens a save from before these options existed", () => {
    const old = JSON.parse(JSON.stringify(initialState(1000)));
    old.ratings.rapid.r = 1700;
    delete old.ratings.hyperbullet;
    delete old.ratings.chess960;
    old.live = live({ assists: { takebacks: true } as never });
    old.lastSetup.assists = { takebacks: true, hints: true, evalBar: true, coach: true };
    const s = readSave(JSON.stringify(old))!;
    expect(s.ratings.hyperbullet.r).toBe(1700);
    expect(s.ratings.blitz.r).toBe(1000);
    expect(s.live!.assists).toEqual({ ...NO_HELP, takebacks: true });
    expect(s.lastSetup.assists).toEqual(PRACTICE);
  });
  it("lets a finished practice game go on, but never a rated one", () => {
    const mated = ["f2f3", "e7e5", "g2g4", "d8h4"];
    const practice = live({ rated: false, assists: PRACTICE, moves: mated });
    const ended = finishGame(initialState(), practice, "loss", "Checkmate");
    expect(canResume(ended.games[0])).toBe(true);
    const back = resumeGame(ended, ended.games[0]);
    expect(back.live!.moves).toEqual(["f2f3", "e7e5"]);
    expect(back.games).toHaveLength(0);
    const rated = finishGame(initialState(), live({ moves: mated }), "loss", "Checkmate");
    expect(canResume(rated.games[0])).toBe(false);
  });
});

describe("a rating's chart", () => {
  it("begins where the rating began, and only once", () => {
    const s = initialState(1800);
    expect(ratingPoints(s, "blitz")).toEqual([]);
    const played = { ...s, history: [{ t: 5, key: "blitz" as const, r: 1670 }] };
    expect(ratingPoints(played, "blitz").map((p) => p.r)).toEqual([1800, 1670]);
    const again = setLevels(played, ["blitz"], 1500, 9);
    expect(ratingPoints(again, "blitz").map((p) => p.r)).toEqual([1500]);
  });
  it("leaves the beginning out once older results are gone", () => {
    const history = Array.from({ length: 250 }, (_, t) => ({ t, key: "blitz" as const, r: t }));
    const points = ratingPoints({ ...initialState(1800), history }, "blitz");
    expect(points).toHaveLength(200);
    expect(points[0].r).toBe(50);
  });
});

describe("offering a draw", () => {
  /** Kings and a rook each, or a middlegame, after enough quiet moves to be allowed to ask. */
  const after = (fen: string, plies = DRAW_FROM) => {
    const g = newGame(fen);
    const there = g.moves({ verbose: true }).find((m) => m.piece === "k")!;
    const [a, b] = [`${there.from}${there.to}`, `${there.to}${there.from}`];
    for (let i = 0; i < plies; i++) {
      if (i % 2 === 0) g.move(i % 4 === 0 ? a : b);
      else {
        const k = g.moves({ verbose: true }).filter((m) => m.piece === "k");
        g.move(
          i % 4 === 1
            ? k[0]
            : (k.find((m) => m.to === g.history({ verbose: true })[i - 2].from) ?? k[0]),
        );
      }
    }
    return g;
  };
  const rooks = "4k2r/8/8/8/8/8/8/R3K3 w - - 0 1";
  const full = "3qk2r/pppr1ppp/2n2n2/8/8/2N2N2/PPPR1PPP/3QK2R w - - 0 1";
  /** The score is the player's, who is to move. */
  const says = (cp: number) => async () => ({
    best: null,
    lines: [{ pv: [], score: { type: "cp" as const, value: cp } }],
  });
  const ask = (
    id: string,
    fen: string,
    cp: number,
    rating = 1700,
    shortOfTime = false,
    plies?: number,
  ) =>
    takesDraw(
      botById(id),
      after(fen, plies) as never,
      says(cp) as never,
      { rating, shortOfTime },
      () => 0.5,
    );

  it("agrees when it's level or worse, and not when it's better", async () => {
    expect(await ask("saffron", rooks, 0)).toBe(true);
    expect(await ask("saffron", rooks, 300)).toBe(true);
    expect(await ask("saffron", rooks, -200)).toBe(false);
  });
  it("never agrees early", async () => {
    expect(await ask("saffron", rooks, 300, 1700, false, DRAW_FROM - 2)).toBe(false);
  });
  it("plays on in a level middlegame against a much weaker player", async () => {
    expect(await ask("saffron", full, 0, 1700)).toBe(true);
    expect(await ask("saffron", full, 0, 1300)).toBe(false);
    expect(await ask("saffron", rooks, 0, 1300)).toBe(true);
  });
  it("doesn't let somebody nearly out of time off the hook", async () => {
    expect(await ask("saffron", rooks, 0, 1700, true)).toBe(false);
  });
});

describe("a bot offering a draw", () => {
  /** A long quiet game: kings step to and fro, and the bot (Black) has just moved. */
  const game = (fen: string, plies = 40) => {
    const g = newGame(fen);
    const steps = ["e1e2", "e8e7", "e2e1", "e7e8"];
    // Repeating is how it gets long, so the history is what counts here, not the board.
    for (let i = 0; i < plies; i++) g.move(steps[i % 4]);
    (g as { isGameOver: () => boolean }).isGameOver = () => false;
    return g;
  };
  const rooks = "r3k3/8/8/8/8/8/8/R3K3 w - - 0 1";
  const pawns = "4k3/pp5p/8/8/8/8/PP5P/4K3 w - - 0 1";
  const ask = (
    id: string,
    fen: string,
    cp: number,
    o: Partial<{ plies: number; rating: number; shortOfTime: boolean; luck: number }> = {},
  ) =>
    offersDraw(
      botById(id),
      game(fen, o.plies) as never,
      (async () => ({
        best: null,
        lines: [{ pv: [], score: { type: "cp", value: cp } }],
      })) as never,
      { rating: o.rating ?? 1700, shortOfTime: o.shortOfTime ?? false },
      () => o.luck ?? 0,
    );
  it("does it in a level endgame, or when a bit worse", async () => {
    expect(await ask("greta", pawns, 0)).toBe(true);
    expect(await ask("greta", rooks, 150)).toBe(true);
  });
  it("doesn't when it's better, or already lost", async () => {
    expect(await ask("greta", pawns, -150)).toBe(false);
    expect(await ask("greta", pawns, 900)).toBe(false);
  });
  it("leaves you alone early on and in time trouble", async () => {
    expect(await ask("greta", pawns, 0, { plies: 36 })).toBe(false);
    expect(await ask("greta", pawns, 0, { shortOfTime: true })).toBe(false);
  });
  it("asks more readily as a trader than as an attacker", async () => {
    expect(await ask("otto", pawns, 0, { luck: 0.3 })).toBe(true);
    expect(await ask("raja", pawns, 0, { luck: 0.3 })).toBe(false);
  });
});

describe("summing up game ratings", () => {
  it("finds the middle, the average and the spread", () => {
    expect(summary([])).toBeNull();
    expect(summary([1500])).toMatchObject({ n: 1, median: 1500, sd: null });
    const s = summary([1600, 1500, 1700, 2000])!;
    expect(s).toMatchObject({ n: 4, min: 1500, max: 2000, mean: 1700, median: 1650 });
    expect(s.sd).toBeCloseTo(216.02, 1);
  });
  it("keeps the empty steps in a histogram", () => {
    expect(histogram([1500, 1500, 1600], 50)).toEqual([
      { at: 1500, n: 2 },
      { at: 1550, n: 0 },
      { at: 1600, n: 1 },
    ]);
  });
  it("only counts games that are long enough and were played without help", () => {
    const game = (n: number, over = {}) =>
      ({
        moves: Array(n).fill("e2e4"),
        color: "w",
        rated: true,
        assists: {},
        ...over,
      }) as unknown as GameRecord;
    expect(canRate(game(19))).toBe(true);
    expect(canRate(game(18))).toBe(false);
    expect(canRate(game(19, { color: "b" }))).toBe(false);
    expect(canRate(game(40, { rated: false, assists: { hints: true } }))).toBe(false);
  });
});

describe("which mistakes become puzzles", () => {
  it("leaves out a move that kept you well ahead", () => {
    const moves = ["e2e4", "e7e5", "g1f3", "b8c6"];
    const note = (value: number) => ({
      score: { type: "cp" as const, value },
      drop: 0.2,
      best: "b1c3",
      gap: 0.2,
    });
    const game = { id: "g", color: "w", moves } as GameRecord;
    const notes = [note(0), note(0), note(400), note(0)] as MoveNote[];
    expect(pickMistakes(game, notes, 1500)).toHaveLength(0);
    notes[2] = note(-100) as MoveNote;
    expect(pickMistakes(game, notes, 1500).map((c) => c.id)).toEqual(["g-2"]);
  });
});

describe("saying why a move is best", () => {
  const before = "6k1/2p2p1p/3p4/2pP3p/p1P1P3/Prb1NN2/6PP/1R5K b - - 0 30";
  const fen = "6k1/2p2p1p/3p4/2pP3p/p1P1P3/Pr2NN2/1b4PP/1R5K w - - 1 31";
  const cp = (value: number) => ({ type: "cp" as const, value });
  const about = { before, last: "c3b2", fen, best: "e3d1", line: [], danger: null };
  const does = (f: string, move: string, reader: "w" | "b" = "w") =>
    features(f, move, reader).map((x) => `${x.verb} ${x.what}`);
  it("explains a quiet retreat that attacks something", () => {
    const said = reasons({ ...about, score: cp(300) }).join(" ");
    expect(said).toContain("attacks the bishop on b2");
    expect(said).toContain("your knight out of danger");
    expect(said).toContain("clearly better");
  });
  it("sees forks, pins and mate threats", () => {
    expect(does("4k3/8/8/3q4/8/2N5/8/4K3 b - - 0 1", "d5d2")).not.toContain("forks");
    expect(does("r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7")).toContain("forks the king and rook");
    expect(does("4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1", "f1b5")).toContain(
      "pins the knight on c6 to the king",
    );
    expect(does("6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1", "d1c1")).not.toContain("gives checkmate");
    expect(does("6k1/5ppp/8/8/8/8/3R4/K7 w - - 0 1", "d2c2")).toContain(
      "threatens checkmate with Rc8#",
    );
  });
  it("doesn't call it a fork when the forking piece can just be taken", () => {
    expect(does("r2qk3/8/8/3N4/8/8/8/4K3 w - - 0 1", "d5c7").join()).not.toContain("forks");
  });
  const tal = "r3k2r/2q1bppp/p2pb3/1pn1p1PP/4P3/1PN1BP2/1PPQ4/2KR1B1R w kq - 0 18";
  it("tells a player what their gamble risked, and that it worked", () => {
    const said = punishment({
      fen: tal,
      played: "g5g6",
      reply: "b5b4",
      best: cp(306),
      score: cp(-108),
      answered: "h7g6",
      won: true,
      bot: "Rocket",
    }).join(" ");
    expect(said).toBe(
      "You played g6. The score goes from +3.1 to -1.1. Black's best answer is b4, attacking your knight on c3. That leaves you a little worse. It worked, though: Rocket played hxg6 instead, and you won.",
    );
  });
  it("says what a quiet king move was for", () => {
    const quiet = { ...about, before: tal, last: "c8e6", fen: tal, best: "c1b1", score: cp(306) };
    const said = reasons({ ...quiet, danger: "b5b4", dodged: cp(300) }).join(" ");
    expect(said).toContain("Black was threatening b4, attacking your knight on c3.");
    expect(said).toContain("After Kb1, that no longer hurts you.");
    expect(reasons({ ...quiet, danger: null })[0]).toContain("no simple trick");
  });
  it("only counts material once the taking has stopped", () => {
    const g = newGame("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1").fen();
    expect(gain(g, g, ["e4d5"])).toBe(1);
    const guarded = "3rk3/8/8/3p4/8/8/8/3RK3 w - - 0 1";
    expect(gain(guarded, guarded, ["d1d5", "d8d5"])).toBe(-4);
    expect(gain(guarded, guarded, ["d1d5"])).toBeNull();
  });
  it("doesn't call taking back a win", () => {
    const g = newGame("4k3/3r4/8/8/3N4/8/8/3RK3 b - - 0 1");
    const from = g.fen();
    g.move("d7d4");
    expect(gain(from, g.fen(), ["d1d4"])).toBe(2);
  });
  it("judges a move somebody is trying, for either side", () => {
    expect(judge(tal, "c1b1", "c1b1", cp(306), cp(311)).text).toBe("The best move.");
    expect(judge(tal, "g5g6", "c1b1", cp(306), cp(-108))).toEqual({
      text: "A blunder.",
      better: "Kb1",
    });
    const black = tal.replace(" w ", " b ");
    expect(judge(black, "a6a5", "b5b4", cp(-300), cp(-295)).better).toBeNull();
    expect(answerTo(black, "b5b4", "w")).toBe(
      "Black's best answer is b4, attacking your knight on c3.",
    );
  });
  it("shows the result once it's checkmate, and a count before that", () => {
    const mated = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(scoreText(overScore(mated)!)).toBe("0–1");
    expect(scoreText({ type: "mate", value: 1 })).toBe("M1");
  });
  it("puts a score into words for either side", () => {
    expect(standing(cp(-900), "b")).toBe("winning");
    expect(standing(cp(10), "w")).toBe("about equal");
  });
});
