import { Chess, type Color, type Square } from "chess.js";

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/**
 * What people notice about a move before they have worked out whether it's any
 * good, and how strongly it pulls them. Above zero draws people in, below zero
 * puts them off. Fitted to 9,036 positions from Lichess games between players
 * rated 800 to 2400: at the same cost, a move with +1 is played e times as often.
 */
export const INSTINCT = {
  recapture: 1.66,
  capture: 0.65,
  /** Taking something loose, or worth more than the piece that takes it. */
  grab: 1.03,
  check: 0.85,
  /** A knight or bishop's first move. */
  develop: 0.95,
  castle: 1.85,
  centre: 0.69,
  /** Moving a piece that could be won where it stands. */
  rescue: 1.07,
  /** Attacking something bigger. */
  threat: 0.68,
  /** Moving close to where the opponent just moved. */
  nearby: 0.62,
  /** Putting a piece where it can simply be taken. */
  enPrise: -1.32,
  /** Quietly going back to the first rank. */
  home: -0.85,
  kingWalk: -0.63,
  earlyRook: -0.43,
  earlyQueen: -0.35,
  edgePawn: -0.25,
  /** The fit has this near zero, but a bot shuffling back and forth looks broken. */
  undo: -0.6,
};
export type Habit = keyof typeof INSTINCT;

/** Which habits each legal move touches. */
export function habitsOf(game: Chess, legal = game.moves({ verbose: true })): Map<string, Habit[]> {
  // Step back two moves and forward again: much quicker than asking for the whole history.
  const theirs = game.undo();
  const mine = theirs && game.undo();
  if (mine) game.move(mine);
  if (theirs) game.move(theirs);
  const me = game.turn();
  const them: Color = me === "w" ? "b" : "w";
  const ply = 2 * (game.moveNumber() - 1) + (me === "b" ? 1 : 0);
  const queens = game.findPiece({ type: "q", color: them }).length > 0;
  const rank = (sq: string) => (me === "w" ? Number(sq[1]) : 9 - Number(sq[1]));
  const gap = (a: string, b: string) =>
    Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));
  const cheapest = (board: Chess, sq: Square, by: Color) =>
    Math.min(...board.attackers(sq, by).map((s) => VALUE[board.get(s)!.type]));
  const after = new Chess();
  const targets = game
    .board()
    .flat()
    .filter((p) => p !== null)
    .filter((p) => p.color === them && p.type !== "k");
  /** Could the other side win something by taking here? */
  const loose = new Map<string, boolean>();
  const isLoose = (sq: Square, type: string) => {
    if (!loose.has(sq)) {
      const least = cheapest(game, sq, them);
      loose.set(
        sq,
        least < VALUE[type] || (least < Infinity && game.attackers(sq, me).length === 0),
      );
    }
    return loose.get(sq)!;
  };
  const out = new Map<string, Habit[]>();
  for (const m of legal) {
    const h: Habit[] = [];
    const quiet = !m.captured;
    const piece = m.piece !== "p" && m.piece !== "k";
    if (quiet && ply < 60 && mine?.to === m.from && mine.from === m.to) h.push("undo");
    if (m.captured) {
      h.push("capture");
      if (theirs?.captured && theirs.to === m.to) h.push("recapture");
      else if (
        VALUE[m.captured] > VALUE[m.piece] ||
        game.attackers(m.to as Square, them).length === 0
      )
        h.push("grab");
    }
    if (/[+#]/.test(m.san)) h.push("check");
    if ((m.piece === "n" || m.piece === "b") && rank(m.from) === 1 && rank(m.to) > 1)
      h.push("develop");
    const castle = m.isKingsideCastle() || m.isQueensideCastle();
    if (castle) h.push("castle");
    if (piece && quiet && rank(m.to) === 1 && rank(m.from) > 1) h.push("home");
    if (m.piece === "k" && !castle && queens && !game.inCheck()) h.push("kingWalk");
    if (m.piece === "r" && quiet && ply < 20) h.push("earlyRook");
    if (m.piece === "q" && quiet && ply < 14) h.push("earlyQueen");
    if (m.piece === "p" && quiet && /[ah]/.test(m.to[0]) && ply < 30) h.push("edgePawn");
    if (m.piece === "p" && /[de]/.test(m.to[0]) && ply < 30) h.push("centre");
    if (m.piece !== "k" && isLoose(m.from, m.piece)) h.push("rescue");
    // After the move: what does it hit, and has it been put where it can be taken?
    if (m.piece !== "k") {
      after.load(m.after, { skipValidation: true });
      const to = m.to as Square;
      if (quiet && piece) {
        const least = cheapest(after, to, them);
        if (least < VALUE[m.piece] || (least < Infinity && after.attackers(to, me).length === 0))
          h.push("enPrise");
      }
      const bigger = targets.filter((t) => t.square !== to && VALUE[t.type] > VALUE[m.piece]);
      if (bigger.some((t) => after.attackers(t.square, me).includes(to))) h.push("threat");
    }
    if (theirs && gap(m.to, theirs.to) <= 1) h.push("nearby");
    out.set(m.lan, h);
  }
  return out;
}
