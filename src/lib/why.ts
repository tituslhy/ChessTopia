import type { Chess, Square } from "chess.js";
import { newGame } from "./rules";
import { exchange, scoreText, terminalScore, VALUE } from "./review";
import { flip, winChance, type Score } from "./uci";

/**
 * Plain reasons for a move. Each one is something the rules or the engine can
 * vouch for. When there is nothing certain to say, it says so.
 */

const NAMES: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
type Side = "w" | "b";
const sideName = (side: Side) => (side === "w" ? "White" : "Black");
const turnOf = (fen: string) => fen.split(" ")[1] as Side;

/** The same position with the other side to move, for asking what they threaten. */
function passed(fen: string): string {
  const fields = fen.split(" ");
  fields[1] = fields[1] === "w" ? "b" : "w";
  fields[3] = "-";
  return fields.join(" ");
}

/** Nobody is in check and there is nothing left to win by taking. */
function settled(g: Chess): boolean {
  if (g.isCheck()) return false;
  const targets = g.moves({ verbose: true }).filter((m) => m.captured);
  return [...new Set(targets.map((m) => m.to))].every((sq) => exchange(g, sq) === 0);
}

/** Pawns' worth of pieces that a side is ahead by. */
function ahead(g: Chess, side: Side): number {
  return g
    .board()
    .flat()
    .reduce((sum, p) => sum + (p ? (p.color === side ? 1 : -1) * VALUE[p.type] : 0), 0);
}

/** What a line of moves wins for the side that starts it, up to its last quiet moment. */
export function gain(before: string, fen: string, line: string[]): number | null {
  const side = turnOf(fen);
  const start = ahead(newGame(before), side);
  const g = newGame(fen);
  let won: number | null = null;
  for (const move of line.slice(0, 10)) {
    g.move(move);
    if (settled(g)) won = ahead(g, side) - start;
  }
  return won;
}

/** How a position looks to one side, in words. */
export function standing(score: Score, side: Side): string {
  const chance = winChance(side === "w" ? score : flip(score));
  if (chance >= 0.9) return "winning";
  if (chance >= 0.72) return "clearly better";
  if (chance >= 0.58) return "a little better";
  if (chance > 0.42) return "about equal";
  if (chance > 0.28) return "a little worse";
  if (chance > 0.1) return "clearly worse";
  return "losing";
}

/** The score of a finished game from White's point of view, or null while it goes on. */
export function overScore(fen: string): Score | null {
  const over = terminalScore(fen);
  return over && (turnOf(fen) === "w" ? over : flip(over));
}

const mates = (score: Score, side: Side) =>
  score.type === "mate" && (side === "w" ? score.value > 0 : score.value < 0);

/** The forms a reason can take: "It pins the knight" and "Bb5, pinning the knight". */
const ING = {
  gives: "giving",
  takes: "taking",
  forks: "forking",
  pins: "pinning",
  threatens: "threatening",
  attacks: "attacking",
  uncovers: "uncovering",
  moves: "moving",
  protects: "protecting",
} as const;
interface Feature {
  verb: keyof typeof ING;
  what: string;
}

const isPiece = (type: string) => type !== "p" && type !== "k";
const piecesOf = (g: Chess, side: Side) =>
  g
    .board()
    .flat()
    .flatMap((p) => (p && p.color === side ? [{ sq: p.square, type: p.type }] : []));

/** Pieces that can't leave their line without exposing their own king. */
function pinned(g: Chess, side: Side): Set<Square> {
  const by = side === "w" ? "b" : "w";
  const all = piecesOf(g, side);
  const king = all.find((p) => p.type === "k")!.sq;
  const now = g.attackers(king, by).length;
  return new Set(
    all
      .filter((p) => {
        if (!isPiece(p.type)) return false;
        const without = newGame(g.fen());
        without.remove(p.sq);
        return without.attackers(king, by).length > now;
      })
      .map((p) => p.sq),
  );
}

function mateInOne(g: Chess): string | null {
  for (const san of g.moves()) if (san.endsWith("#")) return san;
  return null;
}

/** Every square a piece could go to loses it too. */
function trapped(g: Chess, square: Square): boolean {
  return g.moves({ square, verbose: true }).every((m) => {
    g.move(m.lan);
    const lost = exchange(g, m.to) - (m.captured ? VALUE[m.captured] : 0);
    g.undo();
    return lost > 0;
  });
}

/**
 * What a move does, as far as the board alone can prove. The most important comes
 * first. `reader` is the side being spoken to, so that their pieces are "your" pieces.
 */
export function features(fen: string, move: string, reader: Side): Feature[] {
  const me = turnOf(fen);
  const them = me === "w" ? "b" : "w";
  const g = newGame(fen);
  const wasInCheck = g.isCheck();
  const made = g.move(move);
  if (g.isCheckmate()) return [{ verb: "gives", what: "checkmate" }];
  const mine = me === reader ? "your" : "their";
  const theirs = them === reader ? "your" : "the";
  const name = (p: { sq: string; type: string }) => `${NAMES[p.type]} on ${p.sq}`;
  const out: Feature[] = [];
  // A king that castled isn't on the square the engine writes down.
  const to = made.san.startsWith("O-O")
    ? piecesOf(g, me).find((p) => p.type === "k")!.sq
    : (made.to as Square);
  const type = made.promotion ?? made.piece;
  const safe = exchange(g, to) === 0;
  if (made.captured) out.push({ verb: "takes", what: `${theirs} ${NAMES[made.captured]}` });

  const enemies = piecesOf(g, them);
  const hit = enemies.filter((p) => p.type !== "p" && g.attackers(p.sq, me).includes(to));
  const real = hit.filter(
    (p) => p.type === "k" || VALUE[p.type] > VALUE[type] || g.attackers(p.sq, them).length === 0,
  );
  const fork = safe && type !== "k" && real.length > 1;
  if (fork) {
    const names = real.sort((a, b) => VALUE[b.type] - VALUE[a.type]).map((p) => NAMES[p.type]);
    const what = names[0] === names[1] ? `two ${names[0]}s` : names.slice(0, 2).join(" and ");
    out.push({ verb: "forks", what: `${theirs} ${what}` });
  }

  const before = pinned(newGame(fen), them);
  for (const sq of pinned(g, them))
    if (!before.has(sq))
      out.push({
        verb: "pins",
        what: `${theirs} ${name(enemies.find((p) => p.sq === sq)!)} to the king`,
      });

  // What would be won if they did nothing. That can't be asked while they're in check.
  if (!g.isCheck()) {
    const next = newGame(passed(g.fen()));
    const mate = mateInOne(next);
    if (mate) out.push({ verb: "threatens", what: `checkmate with ${mate}` });
    const old = newGame(fen);
    const loose = enemies
      .filter((p) => isPiece(p.type) && exchange(next, p.sq) > Math.max(0, exchange(old, p.sq)))
      .sort((a, b) => VALUE[b.type] - VALUE[a.type]);
    if (loose[0] && !fork) {
      const stuck = trapped(g, loose[0].sq) ? ", which has no safe square" : "";
      const direct = g.attackers(loose[0].sq, me).includes(to);
      out.push(
        direct
          ? { verb: "attacks", what: `${theirs} ${name(loose[0])}${stuck}` }
          : { verb: "uncovers", what: `an attack on ${theirs} ${name(loose[0])}${stuck}` },
      );
    }
  }

  if (!wasInCheck && !made.captured) {
    const old = newGame(passed(fen));
    if (isPiece(made.piece) && safe && exchange(old, made.from) > 0)
      out.push({ verb: "moves", what: `${mine} ${NAMES[made.piece]} out of danger` });
    const saved = piecesOf(g, me).find(
      (p) => p.sq !== to && isPiece(p.type) && exchange(old, p.sq) > 0 && exchange(g, p.sq) === 0,
    );
    if (saved) out.push({ verb: "protects", what: `${mine} ${name(saved)}` });
  }
  return out;
}

const listed = (parts: string[]) => parts.slice(0, 2).join(" and ");
/** ", forking your king and queen", or nothing when nothing is certain. */
const aside = (f: Feature[]) =>
  f.length ? `, ${listed(f.map((x) => `${ING[x.verb]} ${x.what}`))}` : "";

export interface Case {
  /** The position before the opponent's last move, and that move. */
  before: string;
  last: string;
  /** The position the question is about, and the answer. */
  fen: string;
  best: string;
  /** How it goes on after the answer. */
  line: string[];
  /** After the answer, from White's point of view. */
  score: Score;
  /** What the opponent was threatening, if the engine found something. */
  danger: string | null;
  /** The score if they try it anyway after the answer. Null if it's no longer possible. */
  dodged?: Score | null;
}

/** Why the answer is the answer, for the player who had to find it. */
export function reasons(c: Case): string[] {
  const side = turnOf(c.fen);
  const them = sideName(side === "w" ? "b" : "w");
  const g = newGame(c.fen);
  const made = g.move(c.best);
  if (g.isCheckmate()) return ["It's checkmate."];
  const out: string[] = [];
  let found = features(c.fen, c.best, side);
  if (made.captured && made.to === c.last.slice(2, 4)) {
    out.push(`It takes back the ${NAMES[made.captured]}.`);
    found = found.filter((f) => f.verb !== "takes");
  }
  if (found.length) out.push(`It ${listed(found.map((f) => `${f.verb} ${f.what}`))}.`);
  if (mates(c.score, side)) return [...out, "It leads to a forced checkmate."];
  if (c.danger) {
    const threat = newGame(passed(c.fen)).move(c.danger).san;
    const how = aside(features(passed(c.fen), c.danger, side));
    const chance = (s: Score) => winChance(side === "w" ? s : flip(s));
    const fixed =
      c.dodged === null
        ? ` ${made.san} stops that.`
        : c.dodged && chance(c.dodged) >= chance(c.score) - 0.05
          ? ` After ${made.san}, that no longer hurts you.`
          : "";
    out.push(`${them} was threatening ${threat}${how}.${fixed}`);
  }
  const won = gain(c.before, c.fen, [c.best, ...c.line]);
  if (won && won > 0)
    out.push(
      `With the best moves from both sides, you win material worth about ${won} ${won === 1 ? "pawn" : "pawns"}.`,
    );
  if (!out.length)
    out.push(
      `There's no simple trick to point at here. Play through the line to see where ${made.san} leads.`,
    );
  out.push(`You're ${standing(c.score, side)} after it.`);
  return out;
}

export interface Slip {
  fen: string;
  played: string;
  /** The opponent's best answer. */
  reply?: string;
  /** From White's point of view, with the best move and with the one that was played. */
  best: Score;
  score: Score;
  /** How it really went: what the opponent played, and whether the game was still won. */
  answered?: string;
  won?: boolean;
  bot?: string;
}

/** What the move that was played cost, and how it could have been punished. */
export function punishment(s: Slip): string[] {
  const side = turnOf(s.fen);
  const them = sideName(side === "w" ? "b" : "w");
  const g = newGame(s.fen);
  const san = g.move(s.played).san;
  const out = [
    `You played ${san}. The score goes from ${scoreText(s.best)} to ${scoreText(s.score)}.`,
  ];
  if (s.reply) out.push(answerTo(g.fen(), s.reply, side));
  out.push(
    mates(s.score, side === "w" ? "b" : "w")
      ? `${them} can then force checkmate.`
      : `That leaves you ${standing(s.score, side)}.`,
  );
  if (s.won) {
    const missed = s.answered && s.reply && s.answered !== s.reply;
    out.push(
      missed
        ? `It worked, though: ${s.bot} played ${newGame(g.fen()).move(s.answered!).san} instead, and you won.`
        : "You still won the game.",
    );
  }
  return out;
}

/** What a move does, as a sentence, or nothing when nothing is certain. */
export function deed(fen: string, move: string, reader: Side): string {
  const found = features(fen, move, reader);
  return found.length ? `It ${listed(found.map((f) => `${f.verb} ${f.what}`))}.` : "";
}

/** The other side's best answer to a move, and what it does. */
export function answerTo(fen: string, reply: string, reader: Side): string {
  const { san } = newGame(fen).move(reply);
  return `${sideName(turnOf(fen))}'s best answer is ${san}${aside(features(fen, reply, reader))}.`;
}

/** A word on a move somebody is trying out. Scores are from White's point of view. */
export function judge(
  fen: string,
  move: string,
  best: string,
  before: Score,
  after: Score,
): { text: string; better: string | null } {
  if (move === best) return { text: "The best move.", better: null };
  const chance = (s: Score) => winChance(turnOf(fen) === "w" ? s : flip(s));
  const drop = chance(before) - chance(after);
  const better = newGame(fen).move(best).san;
  if (drop < 0.02) return { text: "As good as the best move.", better: null };
  if (drop < 0.05) return { text: "A good move.", better: null };
  if (drop < 0.1) return { text: "A little loose.", better };
  return { text: drop < 0.15 ? "A mistake." : "A blunder.", better };
}
