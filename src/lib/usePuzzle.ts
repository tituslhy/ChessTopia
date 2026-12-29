import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PuzzleLike } from "./results";
import { play, playMove } from "./sound";

export type Phase = "intro" | "solve" | "reply" | "solved" | "shown";

/**
 * Walks one puzzle: the opponent's move plays first, then you find the answers.
 * `onVerdict` fires once, on the first wrong move or on solving it clean.
 */
export function usePuzzle(p: PuzzleLike, onVerdict: (solved: boolean, ms: number) => void) {
  const [ply, setPly] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [missed, setMissed] = useState(false);
  /** A wrong move, left on the board until you take it back. */
  const [wrong, setWrong] = useState<{ fen: string; move: string } | null>(null);
  const [mateFen, setMateFen] = useState<{ fen: string; move: string } | null>(null);
  const judged = useRef(false);
  const verdictRef = useRef(onVerdict);
  useEffect(() => {
    verdictRef.current = onVerdict;
  }, [onVerdict]);

  const fens = useMemo(() => {
    const c = new Chess(p.fen);
    return [c.fen(), ...p.moves.map((m) => (c.move(m), c.fen()))];
  }, [p]);
  const me = fens[1].split(" ")[1] as "w" | "b";

  // Your thinking time: from the opponent's first move to your verdict, but only while
  // the app is on screen, so a train change or a phone call doesn't cost you.
  const watch = useRef({ total: 0, since: null as number | null });
  const [verdict, setVerdict] = useState<{ solved: boolean; ms: number } | null>(null);
  const started = phase !== "intro";
  const elapsed = useCallback(() => {
    const { total, since } = watch.current;
    return total + (since === null ? 0 : performance.now() - since);
  }, []);
  useEffect(() => {
    if (!started || verdict) return;
    const w = watch.current;
    const pause = () => {
      w.total = elapsed();
      w.since = null;
    };
    const sync = () => {
      pause();
      if (!document.hidden) w.since = performance.now();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      pause();
    };
  }, [started, verdict, elapsed]);

  const judge = useCallback(
    (solved: boolean) => {
      if (judged.current) return;
      judged.current = true;
      const ms = elapsed();
      setVerdict({ solved, ms });
      verdictRef.current(solved, ms);
    },
    [elapsed],
  );

  const advance = useCallback(
    (to: number) => {
      playMove(new Chess(fens[to - 1]).move(p.moves[to - 1]).san);
      setPly(to);
    },
    [fens, p],
  );

  useEffect(() => {
    if (phase === "intro") {
      const t = setTimeout(() => {
        advance(1);
        setPhase("solve");
      }, 550);
      return () => clearTimeout(t);
    }
    if (phase === "reply") {
      const t = setTimeout(() => {
        advance(ply + 1);
        setPhase("solve");
      }, 500);
      return () => clearTimeout(t);
    }
    if (phase === "shown" && ply < p.moves.length) {
      const t = setTimeout(() => advance(ply + 1), 650);
      return () => clearTimeout(t);
    }
  }, [phase, ply, advance, p]);

  const move = useCallback(
    (uci: string) => {
      if (phase !== "solve" || wrong) return;
      const c = new Chess(fens[ply]);
      const made = c.move(uci);
      const right = uci === p.moves[ply];
      // Any checkmate wins, even if it isn't the one in the book.
      if (!right && !c.isCheckmate()) {
        play("wrong");
        setWrong({ fen: c.fen(), move: uci });
        setMissed(true);
        judge(false);
        return;
      }
      setMissed(false);
      if (right) advance(ply + 1);
      else {
        playMove(made.san);
        setMateFen({ fen: c.fen(), move: uci });
      }
      if (!right || ply + 1 >= p.moves.length) {
        setPhase("solved");
        play("right");
        judge(true);
      } else setPhase("reply");
    },
    [phase, wrong, fens, ply, p, judge, advance],
  );

  const reveal = useCallback(() => {
    judge(false);
    setWrong(null);
    setMissed(false);
    setPhase("shown");
  }, [judge]);
  const retry = useCallback(() => setWrong(null), []);

  const played = p.moves.slice(0, ply);
  const seen = fens.slice(0, ply + 1);
  const extra = wrong ?? mateFen;
  if (extra) {
    played.push(extra.move);
    seen.push(extra.fen);
  }
  return {
    /** Every position so far, and the moves between them. The last one is the live board. */
    seen,
    played,
    me,
    phase,
    /** Your last try was wrong, whether or not it's still on the board. */
    missed,
    wrong: wrong !== null,
    /** You've found at least one move, and there are more to come. */
    onTrack: ply > 1 && !missed && (phase === "solve" || phase === "reply"),
    finished: phase === "solved" || (phase === "shown" && ply >= p.moves.length),
    elapsed,
    started,
    verdict,
    move,
    reveal,
    retry,
  };
}
