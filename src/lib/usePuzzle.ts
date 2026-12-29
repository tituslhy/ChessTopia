import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PuzzleLike } from "./results";
import { play, playMove } from "./sound";

export type Phase = "intro" | "solve" | "reply" | "solved" | "shown";

/**
 * Walks one puzzle: the opponent's move plays first, then you find the answers.
 * `onVerdict` fires once, on the first wrong move or on solving it clean.
 */
export function usePuzzle(p: PuzzleLike, onVerdict: (solved: boolean) => void) {
  const [ply, setPly] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [miss, setMiss] = useState<{ sq: string; n: number } | null>(null);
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

  const judge = useCallback((ok: boolean) => {
    if (judged.current) return;
    judged.current = true;
    verdictRef.current(ok);
  }, []);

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
      }, 380);
      return () => clearTimeout(t);
    }
    if (phase === "shown" && ply < p.moves.length) {
      const t = setTimeout(() => advance(ply + 1), 650);
      return () => clearTimeout(t);
    }
  }, [phase, ply, advance, p]);

  const move = useCallback(
    (uci: string) => {
      if (phase !== "solve") return;
      const c = new Chess(fens[ply]);
      const made = c.move(uci);
      const right = uci === p.moves[ply];
      // Any checkmate wins, even if it isn't the one in the book.
      if (!right && !c.isCheckmate()) {
        play("wrong");
        setMiss((m) => ({ sq: made.to, n: (m?.n ?? 0) + 1 }));
        judge(false);
        return;
      }
      setMiss(null);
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
    [phase, fens, ply, p, judge, advance],
  );

  const reveal = useCallback(() => {
    judge(false);
    setMiss(null);
    setPhase("shown");
  }, [judge]);

  const last = mateFen?.move ?? (ply > 0 ? p.moves[ply - 1] : null);
  return {
    fen: mateFen?.fen ?? fens[ply],
    me,
    phase,
    miss,
    finished: phase === "solved" || (phase === "shown" && ply >= p.moves.length),
    last: last ? ([last.slice(0, 2), last.slice(2, 4)] as [string, string]) : null,
    move,
    reveal,
  };
}
