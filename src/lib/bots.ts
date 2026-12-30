import { is960 } from "./rules";
import type { Chess, Move } from "chess.js";
import { chances, recentFens, tokensOf, type Maia } from "./maia";
import { toCp, winChance, type EngineLine, type SearchResult } from "./uci";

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
  strong: "Strong club players",
  experts: "Experts",
  candidates: "Nearly masters",
  masters: "Masters",
  grandmasters: "Grandmasters",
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
  /** Shown until the portrait has loaded. */
  color: string;
  /** What they do all day. */
  job: string;
  /** How fast they play bullet for their rating. 1 is usual, higher is slower. */
  pace?: number;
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
    color: "#e8772e",
    job: "Intern, first week",
    tagline: "Knows how the horsey moves. Has asked twice.",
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
    color: "#a3223f",
    job: "Delivery rider",
    pace: 0.8,
    tagline: "Sees a check, gives the check. Always double parked.",
    style: "Throws everything at your king by move six",
    level: 600,
    focus: 0.75,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["e7e5", "d7d5"], vsD4: ["e7e5", "f7f5"] },
  },
  {
    id: "shelly",
    name: "Shelly",
    rating: 1050,
    tier: "beginners",
    temperament: "turtle",
    color: "#3f7d3a",
    job: "Librarian",
    pace: 1.2,
    tagline: "Moves one square at a time. On purpose. Quietly.",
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
    color: "#a4508b",
    job: "Grandmother who knits",
    pace: 1.25,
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
    color: "#5b2a86",
    job: "Copier salesman",
    tagline: "Weekend magician. Has a trap for that, and a leasing plan.",
    style: "Strange openings, sneaky threats",
    level: 1000,
    focus: 0.9,
    care: 0,
    opening: { white: ["b2b4", "f2f4"], vsE4: ["d7d5", "b8c6"], vsD4: ["e7e5", "b7b5"] },
  },
  {
    id: "bruno",
    name: "Bruno",
    rating: 1350,
    tier: "casual",
    temperament: "turtle",
    color: "#6b3d1f",
    job: "Bricklayer",
    tagline: "Builds walls all day. Doesn't stop at five.",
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
    color: "#c62828",
    job: "HR manager",
    tagline: "Only wants a quick chat. With your king.",
    style: "Pawn storms, sacrifices, no regrets",
    level: 1000,
    focus: 0.98,
    care: 0,
    opening: { white: ["e2e4", "f2f4"], vsE4: ["c7c5"], vsD4: ["f7f5"] },
  },
  {
    id: "olive",
    name: "Olive",
    rating: 1350,
    tier: "casual",
    temperament: "allrounder",
    color: "#4f6b1f",
    job: "University student",
    tagline: "Read one opening book. Will tell you about it.",
    style: "Tidy openings, wobbly middlegames",
    level: 1000,
    focus: 1,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "gus",
    name: "Uncle Heng",
    rating: 1400,
    tier: "casual",
    temperament: "trader",
    color: "#2c5d4f",
    job: "Kopitiam regular",
    pace: 1.1,
    tagline: "Same table, same kopi, thirty years. Swaps first, talks later.",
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
    color: "#1c4f8a",
    job: "IT support, night shift",
    tagline: "Has tried turning your king off and on again.",
    style: "Sharp tactics, zero patience",
    level: 1400,
    focus: 0.88,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "penny",
    name: "Penny",
    rating: 1500,
    tier: "improvers",
    temperament: "trader",
    color: "#6b3a4a",
    job: "Data scientist",
    tagline: "Swaps everything off, because the numbers said so.",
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
    color: "#37474f",
    job: "Software engineer",
    pace: 1.1,
    tagline: "Won't touch anything that works. It works.",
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
    color: "#8a2f7a",
    job: "Kindergarten teacher",
    pace: 0.9,
    tagline: "Read half a book on gambits. It had pictures.",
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
    color: "#b3411e",
    job: "Dentist",
    tagline: "Smiles warmly. Says it won't hurt.",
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
    color: "#8c1c13",
    job: "Coach of the under-nines",
    tagline: "Sends everybody forward, including the goalkeeper.",
    style: "Brings every piece to your king's front door",
    level: 1900,
    focus: 0.95,
    care: 0,
    opening: { white: ["e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6", "f7f5"] },
  },
  {
    id: "greta",
    name: "Greta",
    rating: 1750,
    tier: "club",
    temperament: "turtle",
    color: "#2f4a45",
    job: "Building caretaker",
    pace: 1.1,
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
    color: "#1f3f66",
    job: "Washing machine repairman",
    tagline: "Removes parts until it works.",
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
    color: "#3a1f5c",
    job: "Baker",
    tagline: "Offers you a bun. Watches you bite it.",
    style: "Side-step openings with something hidden in them",
    level: 1900,
    focus: 1.22,
    care: 0,
    opening: { white: ["b2b3", "g2g3", "f2f4"], vsE4: ["d7d5", "b8c6"], vsD4: ["c7c5", "b7b5"] },
  },
  {
    id: "farah",
    name: "Farah",
    rating: 1850,
    tier: "strong",
    temperament: "attacker",
    color: "#1d4f5c",
    job: "Emergency nurse",
    pace: 0.85,
    tagline: "Deals with the most urgent thing first. That's your king.",
    style: "Fast, direct, and calm about it",
    level: 1900,
    focus: 1.2,
    care: 0.1,
    opening: { white: ["e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6"] },
  },
  {
    id: "desmond",
    name: "Desmond",
    rating: 1850,
    tier: "strong",
    temperament: "turtle",
    color: "#4d4a3e",
    job: "Civil servant",
    pace: 1.2,
    tagline: "Your attack will be processed in six to eight weeks.",
    style: "Everything protected, in triplicate",
    level: 1900,
    focus: 1.5,
    care: 0.1,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["e7e6", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "siew",
    name: "Auntie Siew",
    rating: 1850,
    tier: "strong",
    temperament: "trader",
    color: "#7a2e3a",
    job: "Wet market fishmonger",
    pace: 0.9,
    tagline: "One for one, very fair. Ask anybody.",
    style: "Swaps hard and always gets the better cut",
    level: 1900,
    focus: 1.45,
    care: 0.1,
    opening: { white: ["e2e4", "d2d4"], vsE4: ["e7e5"], vsD4: ["d7d5"] },
  },
  {
    id: "theo",
    name: "Theo",
    rating: 1850,
    tier: "strong",
    temperament: "wildcard",
    color: "#5a3b22",
    job: "Escape room host",
    tagline: "The door locked behind you a few moves ago.",
    style: "Odd openings with a trapdoor somewhere",
    level: 1900,
    focus: 1.4,
    care: 0.1,
    opening: { white: ["b2b3", "f2f4", "g2g3"], vsE4: ["d7d5", "g8f6"], vsD4: ["c7c5", "f7f5"] },
  },
  {
    id: "nix",
    name: "Nix",
    rating: 1950,
    tier: "experts",
    temperament: "wildcard",
    color: "#1b5e57",
    job: "Property agent",
    tagline: "Says it's a lovely square. Doesn't say why it's empty.",
    style: "Offers gifts you should not open",
    level: 2200,
    focus: 1.0,
    care: 0.2,
    opening: { white: ["b2b3", "f2f4"], vsE4: ["d7d5", "g8f6"], vsD4: ["c7c5", "e7e5"] },
  },
  {
    id: "nadia",
    name: "Nadia",
    rating: 2000,
    tier: "experts",
    temperament: "attacker",
    color: "#4d1468",
    job: "Busy mother of three",
    pace: 0.85,
    tagline: "Has eyes in the back of her head and ten minutes to beat you.",
    style: "Opens lines to your king and moves in",
    level: 2200,
    focus: 1.2,
    care: 0.2,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "viktor",
    name: "Viktor",
    rating: 2000,
    tier: "experts",
    temperament: "trader",
    color: "#3b4663",
    job: "Watch repairer",
    tagline: "Takes your position apart, one small piece at a time.",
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
    color: "#35557a",
    job: "Air traffic controller",
    tagline: "Has never once raised her voice.",
    style: "No weaknesses, no hurry, no mercy later on",
    level: 2200,
    focus: 1.4,
    care: 0.2,
    opening: { white: ["g1f3", "d2d4"], vsE4: ["e7e6", "c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "marcus",
    name: "Marcus",
    rating: 2200,
    tier: "candidates",
    temperament: "attacker",
    color: "#5c1f2e",
    job: "Personal trainer",
    tagline: "Every day is attack day.",
    style: "Relentless pressure, no rest between sets",
    level: 2200,
    focus: 1.3,
    care: 0.27,
    opening: { white: ["e2e4"], vsE4: ["c7c5"], vsD4: ["g8f6"] },
  },
  {
    id: "rosa",
    name: "Rosa",
    rating: 2200,
    tier: "candidates",
    temperament: "turtle",
    color: "#3e5c34",
    job: "Gardener",
    pace: 1.1,
    tagline: "Planted this position in March. Can wait until autumn.",
    style: "Deep roots, slow growth, nothing to grab",
    level: 2200,
    focus: 1.3,
    care: 0.45,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["c7c6", "e7e6"], vsD4: ["d7d5", "g8f6"] },
  },
  {
    id: "idris",
    name: "Idris",
    rating: 2200,
    tier: "candidates",
    temperament: "trader",
    color: "#2c3e58",
    job: "Barber",
    tagline: "Just a little off the sides. Then the queens.",
    style: "Trims the position until only the endgame is left",
    level: 2200,
    focus: 1.25,
    care: 0.45,
    opening: { white: ["d2d4", "c2c4"], vsE4: ["e7e5", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "bea",
    name: "Bea",
    rating: 2200,
    tier: "candidates",
    temperament: "wildcard",
    color: "#4b2d66",
    job: "Crossword setter",
    tagline: "Every move means two things. You've spotted one.",
    style: "Quiet moves with a second meaning",
    level: 2200,
    focus: 1.25,
    care: 0.3,
    opening: { white: ["b2b3", "c2c4", "g2g3"], vsE4: ["d7d5", "g8f6"], vsD4: ["c7c5", "g8f6"] },
  },
  {
    id: "quill",
    name: "Professor Quill",
    rating: 2350,
    tier: "masters",
    temperament: "allrounder",
    color: "#12403a",
    job: "Retired teacher",
    pace: 1.15,
    tagline: "Your blunder will be on the exam.",
    style: "Punishes every loose move",
    level: 2600,
    focus: 1,
    care: 0.65,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["e7e5", "c7c6"], vsD4: ["g8f6"] },
  },
  {
    id: "carmen",
    name: "Carmen",
    rating: 2450,
    tier: "masters",
    temperament: "attacker",
    color: "#6e1f1c",
    job: "Head chef",
    pace: 0.85,
    tagline: "Your king is on the menu and it's nearly eight o'clock.",
    style: "Turns up the heat and never lets it drop",
    level: 2600,
    focus: 1,
    care: 0.72,
    opening: { white: ["e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6"] },
  },
  {
    id: "henrik",
    name: "Henrik",
    rating: 2450,
    tier: "masters",
    temperament: "turtle",
    color: "#2f3b47",
    job: "Museum guard",
    tagline: "Please don't touch the pawns.",
    style: "Watches everything and lets nothing out of the building",
    level: 2600,
    focus: 1,
    care: 1.1,
    opening: { white: ["d2d4", "g1f3"], vsE4: ["e7e6", "c7c6"], vsD4: ["d7d5"] },
  },
  {
    id: "sunita",
    name: "Sunita",
    rating: 2450,
    tier: "masters",
    temperament: "trader",
    color: "#5b3a55",
    job: "Tax auditor",
    tagline: "Has found something interesting on your queenside.",
    style: "Goes through your position line by line",
    level: 2600,
    focus: 1,
    care: 1.1,
    opening: { white: ["d2d4", "c2c4"], vsE4: ["e7e5", "c7c6"], vsD4: ["d7d5", "g8f6"] },
  },
  {
    id: "aldous",
    name: "Sir Aldous",
    rating: 2650,
    tier: "grandmasters",
    temperament: "turtle",
    color: "#4b3a2b",
    job: "Hotel doorman",
    pace: 1.1,
    tagline: "Very sorry, but your attack isn't on the list.",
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
    tier: "grandmasters",
    temperament: "attacker",
    color: "#2a0f24",
    job: "Divorce lawyer",
    tagline: "Takes half. Then the other half.",
    style: "Elegant, cold, almost flawless",
    level: 2600,
    focus: 1,
    care: 5,
    opening: { white: ["d2d4", "e2e4"], vsE4: ["c7c5", "e7e5"], vsD4: ["g8f6"] },
  },
  {
    id: "kraken",
    name: "The Kraken",
    rating: 3200,
    tier: "deep",
    temperament: "allrounder",
    color: "#141c5c",
    job: "Sea monster",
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
/** Giving away this much winning chance is what a review calls an inaccuracy. */
const LOOSE = 0.05;
/** Styles that go looking for trouble. They need to know when it's their own. */
const BOLD = new Set<Temperament>(["attacker", "wildcard"]);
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
 * what Stockfish says they lose. Attackers and tricksters only get to favour
 * moves that are sound. They still go wrong as often as people do.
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
  const chance = new Map(checked.map((l) => [l.pv[0], winChance(l.score)]));
  const most = Math.max(...chance.values());
  const leaning = (move: string) => {
    const t = taste.get(move)!;
    const loose = BOLD.has(bot.temperament) && most - (chance.get(move) ?? most) >= LOOSE;
    return loose ? Math.min(0, t) : t;
  };
  const pulls = options.map((move) => {
    const lost = scores.has(move) ? best - scores.get(move)! : 0;
    return (
      bot.focus * Math.log(chances.get(move)!) +
      leaning(move) * TASTE -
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

export interface Thought {
  move: string | null;
  /** How obvious the position was, from 0 to 1: the share of people who'd play the likeliest move. */
  sure: number;
}

/** Everything a bot does on its turn. The caller supplies the two engines. */
export async function think(
  bot: Bot,
  game: Chess,
  maia: Maia,
  search: Search,
  rng: () => number = Math.random,
  /** The longest it may think. Only the full-strength bot ever needs reining in. */
  budgetMs = 5000,
): Promise<Thought> {
  if (bot.level === 0) {
    const go = `nodes 400000 movetime ${Math.round(budgetMs)}`;
    return { move: (await search(game.fen(), go, 1)).best, sure: 0.5 };
  }
  const moves = game.moves({ verbose: true });
  const legal = moves.map((m) => m.lan);
  const castles = is960(game.fen())
    ? moves.filter((m) => m.isKingsideCastle() || m.isQueensideCastle()).map((m) => m.lan)
    : [];
  if (game.history().length < 2) {
    const history = game.history({ verbose: true }).map((m) => m.lan);
    const favourite = openingMove(bot, history, rng);
    // In Chess960 the favourite may not exist.
    if (favourite && legal.includes(favourite)) return { move: favourite, sure: 1 };
  }
  const scores = await maia({ tokens: tokensOf(recentFens(game)), level: bot.level });
  const likely = chances(scores, legal, game.turn(), castles);
  const sure = Math.max(...likely.values());
  const options = candidates(bot, likely);
  const checks = bot.care > 0 || BOLD.has(bot.temperament);
  if (!checks || options.length < 2) return { move: chooseMove(bot, game, likely, [], rng), sure };
  const { lines } = await search(
    game.fen(),
    `nodes ${CHECK_NODES} searchmoves ${options.join(" ")}`,
    options.length,
  );
  return { move: chooseMove(bot, game, likely, lines, rng), sure };
}

/** What a side is down in pieces before it even thinks about giving up. */
const DOWN = 4;
/** Below this chance of winning a game is over in all but name. Stronger players see it sooner. */
const hopeless = (rating: number) => (rating < 1400 ? 0.04 : rating < 1900 ? 0.06 : 0.09);

/**
 * Whether the bot has had enough: far behind on pieces, and lost both now and a
 * move ago, so a piece about to be won back doesn't count. With mate a move or
 * two away it plays on, so you get to give it. Against somebody short of time it
 * plays on too, like anyone would, until it has nothing left but its king and pawns.
 */
export async function givesUp(
  bot: Bot,
  game: Chess,
  search: Search,
  shortOfTime = false,
): Promise<boolean> {
  const me = game.turn();
  const down = game
    .board()
    .flat()
    .reduce(
      (n, p) => n + (!p || p.type === "k" ? 0 : VALUE[p.type] * (p.color === me ? -1 : 1)),
      0,
    );
  if (down < DOWN || game.history().length < 12) return false;
  const fights = game
    .board()
    .flat()
    .some((p) => p?.color === me && p.type !== "p" && p.type !== "k");
  if (shortOfTime && fights) return false;
  const lost = async () => {
    const { lines } = await search(game.fen(), "nodes 40000", 1);
    const score = lines[0]?.score;
    if (!score || (score.type === "mate" && score.value >= -2)) return false;
    return winChance(score) < hopeless(bot.rating);
  };
  if (!(await lost())) return false;
  const undone = [game.undo()!, game.undo()!];
  const before = await lost();
  undone.reverse().forEach((m) => game.move(m.lan));
  return before;
}

/** What both sides' pieces are worth together, without pawns. A full board has 62. */
const pieceValue = (game: Chess) =>
  game
    .board()
    .flat()
    .reduce((n, p) => n + (!p || p.type === "k" || p.type === "p" ? 0 : VALUE[p.type]), 0);

/** Nobody agrees to a draw before the game has got going. In half-moves. */
export const DRAW_FROM = 30;
/** After a refusal, this many half-moves pass before the next offer. */
export const DRAW_WAIT = 20;

/**
 * Whether the bot agrees to a draw, offered on the player's turn: yes when it
 * stands about equal or worse. Attackers and tricksters want a bit more proof
 * that there's nothing left. A bot that outranks you plays on in an equal
 * middlegame, expecting to win it. Weaker bots sometimes misjudge the position.
 */
export async function takesDraw(
  bot: Bot,
  game: Chess,
  search: Search,
  opponent: { rating: number; shortOfTime: boolean },
  rng: () => number = Math.random,
): Promise<boolean> {
  if (game.history().length < DRAW_FROM) return false;
  const { lines } = await search(game.fen(), "nodes 60000", 1);
  const score = lines[0]?.score;
  if (!score) return false;
  const misjudged = bot.rating < 1400 ? 0.1 : bot.rating < 1900 ? 0.05 : 0.02;
  const chance = 1 - winChance(score) + (rng() * 2 - 1) * misjudged;
  if (opponent.shortOfTime) return chance < 0.2;
  const pieces = pieceValue(game);
  const edge = Math.max(-400, Math.min(400, bot.rating - opponent.rating)) / 400;
  // With few pieces left there's little to outplay anybody with.
  const ambition = pieces <= 12 ? 0 : edge * (edge > 0 ? 0.15 : 0.08);
  return chance <= (BOLD.has(bot.temperament) ? 0.51 : 0.55) - ambition;
}

/** The most draws a bot offers in one game. */
export const MOST_OFFERS = 3;
/** Bots wait a little longer than you may before they bring it up. In half-moves. */
const OFFER_FROM = 40;
/** How likely each character is to ask, each time a draw would make sense. */
const SOCIABLE: Record<Temperament, number> = {
  trader: 0.4,
  turtle: 0.3,
  allrounder: 0.25,
  wildcard: 0.12,
  attacker: 0.1,
};

/**
 * Whether the bot offers a draw, having just moved. People do it in a level
 * endgame, or when they're somewhat worse and hoping to get away with it. Never
 * in the middle of an exchange, nor to somebody who's running out of time.
 */
export async function offersDraw(
  bot: Bot,
  game: Chess,
  search: Search,
  opponent: { rating: number; shortOfTime: boolean },
  rng: () => number = Math.random,
): Promise<boolean> {
  const history = game.history({ verbose: true });
  if (bot.level === 0 || history.length < OFFER_FROM || opponent.shortOfTime) return false;
  if (game.isGameOver() || game.isCheck() || history.slice(-2).some((m) => m.captured))
    return false;
  const pieces = pieceValue(game);
  if (pieces > 26 || rng() > SOCIABLE[bot.temperament]) return false;
  const { lines } = await search(game.fen(), "nodes 60000", 1);
  const score = lines[0]?.score;
  if (!score || score.type === "mate") return false;
  const chance = 1 - winChance(score);
  const level = pieces <= 14 && Math.abs(chance - 0.5) < 0.05;
  // Against somebody much weaker it would rather keep trying.
  const worse = chance > 0.2 && chance < 0.42 && bot.rating < opponent.rating + 300;
  return level || (worse && rng() < 0.5);
}
