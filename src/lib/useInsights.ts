import { useEffect, useRef, useState } from "react";
import { isAbort } from "./engine";
import { engineFor, resetEngine } from "./engines";
import { flip, toCp, type EngineLine, type Score } from "./uci";

export interface Insight {
  /** White's point of view, as are the lines. */
  score: Score;
  best: string;
  lines: EngineLine[];
}
export type Insights = Record<string, Insight | undefined>;

const search = async (fen: string, go: string, multipv: number, signal: AbortSignal) => {
  const { best, lines } = await engineFor("analysis").search(fen, go, { multipv, signal });
  if (!best || !lines[0]) return null;
  const white = (s: Score) => (fen.split(" ")[1] === "w" ? s : flip(s));
  const seen = lines.map((l) => ({ ...l, score: white(l.score) }));
  return { best, score: seen[0].score, lines: seen };
};

/**
 * Stockfish's view of some positions, each worked out once. With `keep`, a search
 * runs to the end even if the game has moved on, because judging a move needs
 * the position on both sides of it.
 */
export function useInsights(fens: string[], count: number, keep = false): Insights {
  const [found, setFound] = useState<Insights>({});
  const asked = useRef(new Map<string, AbortController>());
  const wanted = count > 0 ? fens.map((f) => `${count}|${f}`) : [];
  useEffect(() => {
    const all = asked.current;
    return () => {
      all.forEach((a) => a.abort());
      all.clear();
    };
  }, []);
  useEffect(() => {
    if (!keep)
      asked.current.forEach((a, key) => {
        if (wanted.includes(key)) return;
        a.abort();
        asked.current.delete(key);
      });
    for (const key of wanted) {
      if (asked.current.has(key)) continue;
      const abort = new AbortController();
      asked.current.set(key, abort);
      const fen = key.slice(key.indexOf("|") + 1);
      search(fen, `nodes ${count > 1 ? 180_000 : 100_000}`, count, abort.signal)
        .then((insight) => insight && setFound((m) => ({ ...m, [fen]: insight })))
        .catch((e) => {
          if (asked.current.get(key) === abort) asked.current.delete(key);
          if (!isAbort(e)) resetEngine("analysis");
        });
    }
  }, [wanted.join("\n"), keep]);
  return found;
}

/** What a free move has to win before it counts as a threat, in centipawns. */
const THREAT = 150;

/**
 * What the opponent would do if you passed: the same position with the turn
 * handed over. Pass null when that makes no sense, such as when you're in check.
 */
export function useThreat(fen: string | null, now: Score | undefined): string | null {
  const [threat, setThreat] = useState<{ fen: string; move: string; score: Score } | null>(null);
  useEffect(() => {
    if (!fen) return;
    const abort = new AbortController();
    const fields = fen.split(" ");
    fields[1] = fields[1] === "w" ? "b" : "w";
    fields[3] = "-";
    search(fields.join(" "), "nodes 60000", 1, abort.signal)
      .then((r) => r && setThreat({ fen, move: r.best, score: r.score }))
      .catch((e) => !isAbort(e) && resetEngine("analysis"));
    return () => abort.abort();
  }, [fen]);
  if (!fen || !now || threat?.fen !== fen) return null;
  const swing = toCp(threat.score) - toCp(now);
  return (fen.split(" ")[1] === "w" ? -swing : swing) >= THREAT ? threat.move : null;
}
