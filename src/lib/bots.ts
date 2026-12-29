import type { Chess, Move } from "chess.js";
import { bookMoves, type Book } from "./book";
import { habitsOf, INSTINCT } from "./habits";
import { toCp, type EngineLine } from "./uci";

export type Temperament = "attacker" | "turtle" | "trader" | "wildcard" | "allrounder";

/** What a bot likes, in centipawns. A bonus this size can beat a move that is that much better. */
interface Taste {
  check: number;
  capture: number;
  /** Per square closer to the enemy king. */
  hunt: number;
  /** Pawns pushed past the middle. */
  storm: number;
  castle: number;
  /** A piece crossing into enemy territory without taking anything. */
  venture: number;
  /** Taking a piece of about the same value. */
  trade: number;
}

export const TEMPERAMENTS: Record<
  Temperament,
  { label: string; blurb: string; practise: string; taste: Taste }
> = {
  attacker: {
    label: "Attacker",
    blurb: "Comes straight for your king",
    practise: "Practise defending and punishing overreach",
    taste: { check: 50, capture: 18, hunt: 15, storm: 28, castle: -25, venture: 24, trade: -30 },
  },
  turtle: {
    label: "Turtle",
    blurb: "Builds a wall and waits",
    practise: "Practise breaking down a solid position",
    taste: { check: -12, capture: -10, hunt: -8, storm: -36, castle: 95, venture: -50, trade: 5 },
  },
  trader: {
    label: "Trader",
    blurb: "Swaps everything off",
    practise: "Practise your endgames",
    taste: { check: 0, capture: 12, hunt: 0, storm: 0, castle: 25, venture: 0, trade: 110 },
  },
  wildcard: {
    label: "Trickster",
    blurb: "Odd openings, sneaky threats",
    practise: "Practise thinking for yourself early",
    taste: { check: 22, capture: 0, hunt: 8, storm: 24, castle: -20, venture: 26, trade: -20 },
  },
  allrounder: {
    label: "All-rounder",
    blurb: "No obvious weakness, no obvious plan",
    practise: "Practise a bit of everything",
    taste: { check: 0, capture: 0, hunt: 0, storm: 0, castle: 0, venture: 0, trade: 0 },
  },
};

export interface Bot {
  id: string;
  name: string;
  /** Measured by scripts/calibrate.ts, not guessed. See docs/bot-ratings.md. */
  rating: number;
  temperament: Temperament;
  /** Body and two colours for the portrait. */
  piece: "p" | "n" | "b" | "r" | "q" | "k";
  colors: [string, string];
  tagline: string;
  style: string;
  /** Nodes Stockfish may search before this bot picks a move. */
  nodes: number;
  /** How many candidate moves the bot weighs up. */
  lines: number;
  /**
   * How much a worse move puts this bot off. Fitted to real games, people run
   * from about 1.5 at 800 to 3.5 at 2200.
   */
  sharp: number;
  /** Favourite first moves in UCI form. */
  opening: { white: string[]; vsE4: string[]; vsD4: string[] };
}

export const BOTS: Bot[] = [
  {
    id: "pip",
    name: "Pip",
    rating: 500,
    temperament: "wildcard",
    piece: "p",
    colors: ["#ffd65c", "#e8772e"],
    tagline: "Hatched yesterday. Knows how the horsey moves.",
    style: "Leaves pieces lying around like socks",
    nodes: 3000,
    lines: 60,
    sharp: 0.12,
    opening: { white: ["e2e4", "a2a4", "h2h4"], vsE4: ["e7e5", "a7a5"], vsD4: ["d7d5", "h7h5"] },
  },
  {
    id: "shelly",
    name: "Shelly",
    rating: 500,
    temperament: "turtle",
    piece: "p",
    colors: ["#9ccc65", "#3f7d3a"],
    tagline: "Moves one square at a time. On purpose.",
    style: "Tucks in behind her pawns and waits",
    nodes: 3000,
    lines: 60,
    sharp: 0.35,
    opening: { white: ["e2e3", "d2d3"], vsE4: ["e7e6", "d7d6"], vsD4: ["e7e6", "d7d6"] },
  },
  {
    id: "rocket",
    name: "Rocket",
    rating: 750,
    temperament: "attacker",
    piece: "n",
    colors: ["#ff6b4a", "#a3223f"],
    tagline: "Sees a check, gives the check. Asks questions never.",
    style: "Throws everything at your king by move six",
    nodes: 3000,
    lines: 60,
    sharp: 0.75,
    opening: { white: ["e2e4"], vsE4: ["e7e5", "d7d5"], vsD4: ["e7e5", "f7f5"] },
  },
  {
    id: "mabel",
    name: "Mabel",
    rating: 950,
    temperament: "trader",
    piece: "b",
    colors: ["#f7a8c4", "#a4508b"],
    tagline: "Plays between knitting rows. Do not mention her queen.",
    style: "Swaps pieces off politely until it's just kings",
    nodes: 3000,
    lines: 60,
    sharp: 1.25,
    opening: { white: ["d2d4", "e2e4"], vsE4: ["e7e5"], vsD4: ["d7d5"] },
  },
  {
    id: "bruno",
    name: "Bruno",
    rating: 1050,
    temperament: "turtle",
    piece: "r",
    colors: ["#c98f5a", "#6b3d1f"],
    tagline: "Built like a rook. Thinks like one too.",
    style: "A wall with a name tag",
    nodes: 3500,
    lines: 60,
    sharp: 1.55,
    opening: { white: ["d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "ziggy",
    name: "Ziggy",
    rating: 1100,
    temperament: "wildcard",
    piece: "n",
    colors: ["#c792ea", "#5b2a86"],
    tagline: "Has a trap for that. Has a trap for everything.",
    style: "Strange openings, sneaky threats",
    nodes: 3500,
    lines: 60,
    sharp: 1.7,
    opening: { white: ["b2b4", "f2f4"], vsE4: ["d7d5", "b8c6"], vsD4: ["e7e5", "b7b5"] },
  },
  {
    id: "blaze",
    name: "Blaze",
    rating: 1250,
    temperament: "attacker",
    piece: "q",
    colors: ["#ffa726", "#c62828"],
    tagline: "Castling is for people with something to lose.",
    style: "Pawn storms, sacrifices, no regrets",
    nodes: 4000,
    lines: 40,
    sharp: 2.35,
    opening: { white: ["e2e4", "f2f4"], vsE4: ["c7c5"], vsD4: ["f7f5"] },
  },
  {
    id: "olive",
    name: "Olive",
    rating: 1300,
    temperament: "allrounder",
    piece: "b",
    colors: ["#c0ca4a", "#4f6b1f"],
    tagline: "Read one opening book. Will tell you about it.",
    style: "Tidy openings, wobbly middlegames",
    nodes: 4000,
    lines: 40,
    sharp: 2.2,
    opening: { white: ["e2e4"], vsE4: ["c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "mortimer",
    name: "Mortimer",
    rating: 1400,
    temperament: "turtle",
    piece: "k",
    colors: ["#90a4ae", "#37474f"],
    tagline: "Has not left his castle since the last eclipse.",
    style: "Locks the position and dares you to break it",
    nodes: 4000,
    lines: 40,
    sharp: 2.4,
    opening: { white: ["d2d4"], vsE4: ["e7e6"], vsD4: ["d7d5"] },
  },
  {
    id: "dex",
    name: "Dex",
    rating: 1400,
    temperament: "attacker",
    piece: "n",
    colors: ["#38c6d9", "#1c4f8a"],
    tagline: "Plays 400 blitz games a week. Sleeps for none of them.",
    style: "Sharp tactics, zero patience",
    nodes: 5000,
    lines: 40,
    sharp: 2.8,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "saffron",
    name: "Saffron",
    rating: 1750,
    temperament: "allrounder",
    piece: "q",
    colors: ["#f5b82e", "#b3411e"],
    tagline: "Smiles warmly while taking your bishop pair.",
    style: "Squeezes a little more every move",
    nodes: 6000,
    lines: 30,
    sharp: 3.9,
    opening: { white: ["c2c4", "g1f3"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "viktor",
    name: "Viktor",
    rating: 2000,
    temperament: "trader",
    piece: "r",
    colors: ["#a8b2c8", "#3b4663"],
    tagline: "Has been staring at move 14 since 1987.",
    style: "Trades down, then grinds the endgame",
    nodes: 7000,
    lines: 24,
    sharp: 5,
    opening: { white: ["d2d4"], vsE4: ["e7e5"], vsD4: ["d7d5"] },
  },
  {
    id: "nix",
    name: "Nix",
    rating: 2050,
    temperament: "wildcard",
    piece: "b",
    colors: ["#66d9a8", "#1b5e57"],
    tagline: "Is that a mistake or bait? Yes.",
    style: "Offers gifts you should not open",
    nodes: 8000,
    lines: 20,
    sharp: 5.5,
    opening: { white: ["b2b3", "f2f4"], vsE4: ["d7d5", "g8f6"], vsD4: ["c7c5", "e7e5"] },
  },
  {
    id: "nadia",
    name: "Nadia",
    rating: 2100,
    temperament: "attacker",
    piece: "q",
    colors: ["#e0559a", "#4d1468"],
    tagline: "Sacrifices first, apologises never.",
    style: "Opens lines to your king and moves in",
    nodes: 9000,
    lines: 20,
    sharp: 6,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "quill",
    name: "Professor Quill",
    rating: 2500,
    temperament: "allrounder",
    piece: "b",
    colors: ["#6fb98f", "#12403a"],
    tagline: "Your blunder will be on the exam.",
    style: "Punishes every loose move",
    nodes: 14000,
    lines: 10,
    sharp: 6.8,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["e7e5", "c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "aldous",
    name: "Sir Aldous",
    rating: 2700,
    temperament: "turtle",
    piece: "r",
    colors: ["#b7a58a", "#4b3a2b"],
    tagline: "The drawbridge is up. It has always been up.",
    style: "Gives you nothing, then takes one pawn",
    nodes: 18000,
    lines: 8,
    sharp: 8.6,
    opening: { white: ["d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["e7e6"] },
  },
  {
    id: "baroness",
    name: "The Baroness",
    rating: 2850,
    temperament: "attacker",
    piece: "q",
    colors: ["#c23b52", "#2a0f24"],
    tagline: "You were invited to dinner. You are dinner.",
    style: "Elegant, cold, almost flawless",
    nodes: 24000,
    lines: 6,
    sharp: 9.2,
    opening: { white: ["d2d4", "e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6"] },
  },
  {
    id: "kraken",
    name: "The Kraken",
    rating: 3200,
    temperament: "allrounder",
    piece: "k",
    colors: ["#6f8cff", "#141c5c"],
    tagline: "Stockfish with the leash off. Bring snacks and a therapist.",
    style: "No mercy whatsoever",
    nodes: 400000,
    lines: 1,
    sharp: 15,
    opening: { white: [], vsE4: [], vsD4: [] },
  },
];

/** The closest match for a rating, so the first game you're offered is a fair one. */
export const nearestBot = (rating: number) =>
  BOTS.reduce((a, b) => (Math.abs(b.rating - rating) < Math.abs(a.rating - rating) ? b : a));

export const botById = (id: string): Bot => BOTS.find((b) => b.id === id) ?? BOTS[4];

/** A book move for the first turn, or null when the bot should think for itself. */
export function openingMove(bot: Bot, history: string[], rng: () => number): string | null {
  const pick = (moves: string[]) => (moves.length ? moves[Math.floor(rng() * moves.length)] : null);
  if (history.length === 0) return pick(bot.opening.white);
  if (history.length === 1 && history[0] === "e2e4") return pick(bot.opening.vsE4);
  if (history.length === 1 && history[0] === "d2d4") return pick(bot.opening.vsD4);
  return null;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const distance = (a: string, b: string) =>
  Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));

/** How much each legal move appeals to a temperament, in centipawns. */
export function appeal(
  game: Chess,
  temperament: Temperament,
  moves = game.moves({ verbose: true }),
): Map<string, number> {
  const t = TEMPERAMENTS[temperament].taste;
  const them = game.turn() === "w" ? "b" : "w";
  const king = game.findPiece({ type: "k", color: them })[0];
  const depth = (sq: string) => (them === "b" ? Number(sq[1]) : 9 - Number(sq[1]));
  const score = (m: Move) => {
    let s = 0;
    if (/[+#]/.test(m.san)) s += t.check;
    if (m.captured) {
      s += t.capture;
      if (m.piece !== "p" && VALUE[m.captured] === VALUE[m.piece]) s += t.trade;
    } else if (m.piece !== "p" && m.piece !== "k" && depth(m.to) > 4) s += t.venture;
    if (m.piece === "p" && depth(m.to) > 4) s += t.storm;
    if (m.piece !== "p" && m.piece !== "k")
      s += t.hunt * (distance(m.from, king) - distance(m.to, king));
    if (m.isKingsideCastle() || m.isQueensideCastle()) s += t.castle;
    return s;
  };
  return new Map(moves.map((m) => [m.lan, score(m)]));
}

/** Style bonuses are in centipawns. This turns them into the units the choice is made in. */
const TASTE = 0.02;

function draw(options: { move: string; pull: number }[], rng: () => number): string | null {
  if (options.length === 0) return null;
  const top = Math.max(...options.map((o) => o.pull));
  const weights = options.map((o) => Math.exp(o.pull - top));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  const i = weights.findIndex((w) => (roll -= w) <= 0);
  return options.at(i)!.move;
}

/** Follow the openings people of this level play, leaning towards what suits the bot's style. */
export function bookMove(bot: Bot, book: Book, game: Chess, rng: () => number): string | null {
  const known = bookMoves(book, bot.rating, game.fen());
  if (known.length === 0) return null;
  const taste = appeal(game, bot.temperament);
  return draw(
    known
      .filter(([move]) => taste.has(move))
      .map(([move, share]) => ({ move, pull: Math.log(share) + taste.get(move)! * TASTE })),
    rng,
  );
}

/**
 * Pick a move the way a person might. Three things pull on every candidate: how
 * much it gives away, the instincts people share (take back, get your pieces
 * out, don't undo what you just did) and the bot's own taste. Weaker bots mind
 * giving things away less, so they go wrong where people do.
 */
export function chooseMove(
  bot: Bot,
  lines: EngineLine[],
  game: Chess,
  rng: () => number,
): string | null {
  if (lines.length === 0) return null;
  if (lines.length === 1) return lines[0].pv[0];
  const best = Math.max(...lines.map((l) => toCp(l.score)));
  const legal = game.moves({ verbose: true });
  const taste = appeal(game, bot.temperament, legal);
  const habits = habitsOf(game, legal);
  // Absolute beginners haven't picked up the instincts yet either.
  const sense = Math.min(1, bot.sharp);
  return draw(
    lines.map((l) => {
      const move = l.pv[0];
      const instinct = (habits.get(move) ?? []).reduce((sum, h) => sum + INSTINCT[h], 0);
      return {
        move,
        pull:
          -bot.sharp * Math.log1p((best - toCp(l.score)) / 150) +
          instinct * sense +
          (taste.get(move) ?? 0) * TASTE,
      };
    }),
    rng,
  );
}
