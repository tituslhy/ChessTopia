import { is960 } from "./rules";
import type { Chess, Move } from "chess.js";
import { chances, recentFens, tokensOf, type Maia } from "./maia";
import { toCp, type EngineLine, type SearchResult } from "./uci";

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

/** Bots in a tier are about equally strong, so you can pick on style alone. */
export const TIERS = {
  beginners: "Just starting",
  casual: "Casual",
  improvers: "Improving",
  club: "Club players",
  experts: "Experts",
  masters: "Masters",
  deep: "The deep end",
};
export type Tier = keyof typeof TIERS;

export interface Bot {
  id: string;
  name: string;
  /** Measured by scripts/calibrate.ts, not guessed. See docs/bot-ratings.md. */
  rating: number;
  tier: Tier;
  temperament: Temperament;
  /** Body and two colours for the portrait. */
  piece: "p" | "n" | "b" | "r" | "q" | "k";
  colors: [string, string];
  tagline: string;
  style: string;
  /** The rating Maia is asked to imitate. Zero means this bot doesn't use Maia. */
  level: number;
  /**
   * 1 plays every move as often as people do. Higher sticks to the popular
   * ones, which is stronger too: a crowd's favourite beats most of the crowd.
   */
  focus: number;
  /** How much the bot listens when Stockfish says a move gives something away. */
  care: number;
  /** Favourite first moves in UCI form. */
  opening: { white: string[]; vsE4: string[]; vsD4: string[] };
}

export const BOTS: Bot[] = [
  {
    id: "pip",
    name: "Pip",
    rating: 850,
    tier: "beginners",
    temperament: "wildcard",
    piece: "p",
    colors: ["#ffd65c", "#e8772e"],
    tagline: "Hatched yesterday. Knows how the horsey moves.",
    style: "Leaves pieces lying around like socks",
    level: 600,
    focus: 0.45,
    care: 0,
    opening: { white: ["e2e4", "a2a4", "h2h4"], vsE4: ["e7e5", "a7a5"], vsD4: ["d7d5", "h7h5"] },
  },
  {
    id: "rocket",
    name: "Rocket",
    rating: 1000,
    tier: "beginners",
    temperament: "attacker",
    piece: "n",
    colors: ["#ff6b4a", "#a3223f"],
    tagline: "Sees a check, gives the check. Asks questions never.",
    style: "Throws everything at your king by move six",
    level: 600,
    focus: 1.1,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["e7e5", "d7d5"], vsD4: ["e7e5", "f7f5"] },
  },
  {
    id: "shelly",
    name: "Shelly",
    rating: 1050,
    tier: "beginners",
    temperament: "turtle",
    piece: "p",
    colors: ["#9ccc65", "#3f7d3a"],
    tagline: "Moves one square at a time. On purpose.",
    style: "Tucks in behind her pawns and waits",
    level: 600,
    focus: 0.95,
    care: 0,
    opening: { white: ["e2e3", "d2d3"], vsE4: ["e7e6", "d7d6"], vsD4: ["e7e6", "d7d6"] },
  },
  {
    id: "mabel",
    name: "Mabel",
    rating: 1150,
    tier: "beginners",
    temperament: "trader",
    piece: "b",
    colors: ["#f7a8c4", "#a4508b"],
    tagline: "Plays between knitting rows. Do not mention her queen.",
    style: "Swaps pieces off politely until it's just kings",
    level: 700,
    focus: 0.9,
    care: 0,
    opening: { white: ["d2d4", "e2e4"], vsE4: ["e7e5"], vsD4: ["d7d5"] },
  },
  {
    id: "ziggy",
    name: "Ziggy",
    rating: 1300,
    tier: "casual",
    temperament: "wildcard",
    piece: "n",
    colors: ["#c792ea", "#5b2a86"],
    tagline: "Has a trap for that. Has a trap for everything.",
    style: "Strange openings, sneaky threats",
    level: 1000,
    focus: 1.05,
    care: 0,
    opening: { white: ["b2b4", "f2f4"], vsE4: ["d7d5", "b8c6"], vsD4: ["e7e5", "b7b5"] },
  },
  {
    id: "bruno",
    name: "Bruno",
    rating: 1350,
    tier: "casual",
    temperament: "turtle",
    piece: "r",
    colors: ["#c98f5a", "#6b3d1f"],
    tagline: "Built like a rook. Thinks like one too.",
    style: "A wall with a name tag",
    level: 1000,
    focus: 1,
    care: 0,
    opening: { white: ["d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "blaze",
    name: "Blaze",
    rating: 1350,
    tier: "casual",
    temperament: "attacker",
    piece: "q",
    colors: ["#ffa726", "#c62828"],
    tagline: "Castling is for people with something to lose.",
    style: "Pawn storms, sacrifices, no regrets",
    level: 1000,
    focus: 1.12,
    care: 0,
    opening: { white: ["e2e4", "f2f4"], vsE4: ["c7c5"], vsD4: ["f7f5"] },
  },
  {
    id: "olive",
    name: "Olive",
    rating: 1350,
    tier: "casual",
    temperament: "allrounder",
    piece: "b",
    colors: ["#c0ca4a", "#4f6b1f"],
    tagline: "Read one opening book. Will tell you about it.",
    style: "Tidy openings, wobbly middlegames",
    level: 1000,
    focus: 1,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "gus",
    name: "Gus",
    rating: 1400,
    tier: "casual",
    temperament: "trader",
    piece: "k",
    colors: ["#f0c75e", "#2c5d4f"],
    tagline: "Runs a pawn shop. Yes, that kind too.",
    style: "Swaps anything for anything, then counts the change",
    level: 1000,
    focus: 1,
    care: 0,
    opening: { white: ["e2e4", "d2d4"], vsE4: ["e7e5", "d7d5"], vsD4: ["d7d5"] },
  },
  {
    id: "dex",
    name: "Dex",
    rating: 1500,
    tier: "improvers",
    temperament: "attacker",
    piece: "n",
    colors: ["#38c6d9", "#1c4f8a"],
    tagline: "Plays 400 blitz games a week. Sleeps for none of them.",
    style: "Sharp tactics, zero patience",
    level: 1400,
    focus: 1.15,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "penny",
    name: "Penny",
    rating: 1500,
    tier: "improvers",
    temperament: "trader",
    piece: "p",
    colors: ["#d9a066", "#6b3a4a"],
    tagline: "Keeps receipts for every exchange.",
    style: "Clears the board and plays on with an extra pawn",
    level: 1400,
    focus: 1.12,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["e7e5", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "mortimer",
    name: "Mortimer",
    rating: 1550,
    tier: "improvers",
    temperament: "turtle",
    piece: "k",
    colors: ["#90a4ae", "#37474f"],
    tagline: "Has not left his castle since the last eclipse.",
    style: "Locks the position and dares you to break it",
    level: 1400,
    focus: 1.12,
    care: 0,
    opening: { white: ["d2d4"], vsE4: ["e7e6"], vsD4: ["d7d5"] },
  },
  {
    id: "juno",
    name: "Juno",
    rating: 1600,
    tier: "improvers",
    temperament: "wildcard",
    piece: "n",
    colors: ["#ffd1e8", "#8a2f7a"],
    tagline: "Read half a book on gambits. The exciting half.",
    style: "Odd openings and threats from strange angles",
    level: 1400,
    focus: 1.2,
    care: 0,
    opening: {
      white: ["b1c3", "f2f4", "b2b4"],
      vsE4: ["g8f6", "b7b6", "d7d5"],
      vsD4: ["e7e5", "f7f5"],
    },
  },
  {
    id: "saffron",
    name: "Saffron",
    rating: 1700,
    tier: "club",
    temperament: "allrounder",
    piece: "q",
    colors: ["#f5b82e", "#b3411e"],
    tagline: "Smiles warmly while taking your bishop pair.",
    style: "Squeezes a little more every move",
    level: 1900,
    focus: 1.3,
    care: 0,
    opening: { white: ["c2c4", "g1f3"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "raja",
    name: "Raja",
    rating: 1700,
    tier: "club",
    temperament: "attacker",
    piece: "k",
    colors: ["#ffb347", "#8c1c13"],
    tagline: "Leads the charge personally. Against all advice.",
    style: "Brings every piece to your king's front door",
    level: 1900,
    focus: 1.5,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6", "f7f5"] },
  },
  {
    id: "greta",
    name: "Greta",
    rating: 1750,
    tier: "club",
    temperament: "turtle",
    piece: "r",
    colors: ["#9fb8ad", "#2f4a45"],
    tagline: "Has a spare lock for every lock.",
    style: "Solid as anything, and happy to wait for your mistake",
    level: 1900,
    focus: 1.3,
    care: 0,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["c7c6", "e7e6"], vsD4: ["d7d5"] },
  },
  {
    id: "otto",
    name: "Otto",
    rating: 1750,
    tier: "club",
    temperament: "trader",
    piece: "b",
    colors: ["#8ec5e8", "#1f3f66"],
    tagline: "An engineer. Removes parts until it works.",
    style: "Simplifies into endgames and knows them well",
    level: 1900,
    focus: 1.33,
    care: 0,
    opening: { white: ["d2d4", "c2c4"], vsE4: ["e7e5", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "fig",
    name: "Fig",
    rating: 1750,
    tier: "club",
    temperament: "wildcard",
    piece: "q",
    colors: ["#b98be0", "#3a1f5c"],
    tagline: "Offers you a sweet. Watches you unwrap it.",
    style: "Side-step openings with something hidden in them",
    level: 1900,
    focus: 1.22,
    care: 0,
    opening: { white: ["b2b3", "g2g3", "f2f4"], vsE4: ["d7d5", "b8c6"], vsD4: ["c7c5", "b7b5"] },
  },
  {
    id: "nix",
    name: "Nix",
    rating: 1950,
    tier: "experts",
    temperament: "wildcard",
    piece: "b",
    colors: ["#66d9a8", "#1b5e57"],
    tagline: "Is that a mistake or bait? Yes.",
    style: "Offers gifts you should not open",
    level: 2200,
    focus: 1.45,
    care: 0.2,
    opening: { white: ["b2b3", "f2f4"], vsE4: ["d7d5", "g8f6"], vsD4: ["c7c5", "e7e5"] },
  },
  {
    id: "nadia",
    name: "Nadia",
    rating: 2000,
    tier: "experts",
    temperament: "attacker",
    piece: "q",
    colors: ["#e0559a", "#4d1468"],
    tagline: "Sacrifices first, apologises never.",
    style: "Opens lines to your king and moves in",
    level: 2200,
    focus: 1.4,
    care: 0.2,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "viktor",
    name: "Viktor",
    rating: 2000,
    tier: "experts",
    temperament: "trader",
    piece: "r",
    colors: ["#a8b2c8", "#3b4663"],
    tagline: "Has been staring at move 14 since 1987.",
    style: "Trades down, then grinds the endgame",
    level: 2200,
    focus: 1.3,
    care: 0.2,
    opening: { white: ["d2d4"], vsE4: ["e7e5"], vsD4: ["d7d5"] },
  },
  {
    id: "ingrid",
    name: "Ingrid",
    rating: 2000,
    tier: "experts",
    temperament: "turtle",
    piece: "n",
    colors: ["#c9dcf0", "#35557a"],
    tagline: "Calm as a frozen lake, and about as easy to dent.",
    style: "No weaknesses, no hurry, no mercy later on",
    level: 2200,
    focus: 1.4,
    care: 0.2,
    opening: { white: ["g1f3", "d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "quill",
    name: "Professor Quill",
    rating: 2350,
    tier: "masters",
    temperament: "allrounder",
    piece: "b",
    colors: ["#6fb98f", "#12403a"],
    tagline: "Your blunder will be on the exam.",
    style: "Punishes every loose move",
    level: 2600,
    focus: 1,
    care: 1.1,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["e7e5", "c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "aldous",
    name: "Sir Aldous",
    rating: 2650,
    tier: "masters",
    temperament: "turtle",
    piece: "r",
    colors: ["#b7a58a", "#4b3a2b"],
    tagline: "The drawbridge is up. It has always been up.",
    style: "Gives you nothing, then takes one pawn",
    level: 2600,
    focus: 1,
    care: 2.5,
    opening: { white: ["d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["e7e6"] },
  },
  {
    id: "baroness",
    name: "The Baroness",
    rating: 2750,
    tier: "masters",
    temperament: "attacker",
    piece: "q",
    colors: ["#c23b52", "#2a0f24"],
    tagline: "You were invited to dinner. You are dinner.",
    style: "Elegant, cold, almost flawless",
    level: 2600,
    focus: 1,
    care: 4,
    opening: { white: ["d2d4", "e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6"] },
  },
  {
    id: "kraken",
    name: "The Kraken",
    rating: 3200,
    tier: "deep",
    temperament: "allrounder",
    piece: "k",
    colors: ["#6f8cff", "#141c5c"],
    tagline: "Stockfish with the leash off. Bring snacks and a therapist.",
    style: "No mercy whatsoever",
    level: 0,
    focus: 1,
    care: 0,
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
const TASTE = 0.028;
/** Moves this much rarer than the favourite are slips of the hand. Leave them out. */
const RARE = 0.02;
/** Bots that check their work look at this many positions of Stockfish thinking. */
export const CHECK_NODES = 12_000;

/**
 * The moves a bot would consider: anything people play now and then, and for a
 * careful bot also what Stockfish found, as long as somebody might see it.
 */
export function candidates(bot: Bot, chances: ReadonlyMap<string, number>): string[] {
  const top = Math.max(...chances.values());
  const floor = top * (bot.care > 2 ? RARE / 10 : RARE);
  return [...chances].filter(([, p]) => p >= floor).map(([m]) => m);
}

/**
 * Pick a move the way a person would. Maia says how likely people are to play
 * each one, the bot's taste leans on that, and careful bots mark moves down for
 * what Stockfish says they lose.
 */
export function chooseMove(
  bot: Bot,
  game: Chess,
  chances: ReadonlyMap<string, number>,
  checked: EngineLine[],
  rng: () => number,
): string | null {
  const options = candidates(bot, chances);
  if (options.length === 0) return null;
  const taste = appeal(game, bot.temperament);
  const scores = new Map(checked.map((l) => [l.pv[0], toCp(l.score)]));
  const best = Math.max(...scores.values());
  const pulls = options.map((move) => {
    const lost = scores.has(move) ? best - scores.get(move)! : 0;
    return (
      bot.focus * Math.log(chances.get(move)!) +
      taste.get(move)! * TASTE -
      bot.care * Math.log1p(lost / 50)
    );
  });
  const top = Math.max(...pulls);
  const weights = pulls.map((p) => Math.exp(p - top));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  const i = weights.findIndex((w) => (roll -= w) <= 0);
  return options.at(i)!;
}

type Search = (fen: string, go: string, multipv: number) => Promise<SearchResult>;

/** Everything a bot does on its turn. The caller supplies the two engines. */
export async function think(
  bot: Bot,
  game: Chess,
  maia: Maia,
  search: Search,
  rng: () => number = Math.random,
  /** The longest it may think. Only the full-strength bot ever needs reining in. */
  budgetMs = 5000,
): Promise<string | null> {
  if (bot.level === 0)
    return (await search(game.fen(), `nodes 400000 movetime ${Math.round(budgetMs)}`, 1)).best;
  const moves = game.moves({ verbose: true });
  const legal = moves.map((m) => m.lan);
  const castles = is960(game.fen())
    ? moves.filter((m) => m.isKingsideCastle() || m.isQueensideCastle()).map((m) => m.lan)
    : [];
  if (game.history().length < 2) {
    const history = game.history({ verbose: true }).map((m) => m.lan);
    const favourite = openingMove(bot, history, rng);
    // In Chess960 the favourite may not exist.
    if (favourite && legal.includes(favourite)) return favourite;
  }
  const scores = await maia({ tokens: tokensOf(recentFens(game)), level: bot.level });
  const likely = chances(scores, legal, game.turn(), castles);
  const options = candidates(bot, likely);
  if (bot.care === 0 || options.length < 2) return chooseMove(bot, game, likely, [], rng);
  const { lines } = await search(
    game.fen(),
    `nodes ${CHECK_NODES} searchmoves ${options.join(" ")}`,
    options.length,
  );
  return chooseMove(bot, game, likely, lines, rng);
}
