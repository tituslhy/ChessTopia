import { useEffect, useState } from "react";
import { paceFactor, targetMs } from "../lib/pace";
import { watchText } from "../lib/time";
import { useLookBack } from "../lib/useLookBack";
import { usePuzzle } from "../lib/usePuzzle";
import type { PuzzleLike } from "../lib/results";
import { Board, isRightClick } from "./Board";
import { ExplorePuzzle } from "./ExplorePuzzle";
import { Icon } from "./ui";

export type PuzzleState = ReturnType<typeof usePuzzle> & {
  /** Open the finished puzzle on an analysis board. */
  analyse: () => void;
  /** It has been open there, so the player isn't in a hurry to move on. */
  analysed: boolean;
};

/** Mount with `key={puzzle.id}` so each puzzle starts fresh. */
export function PuzzleBoard({
  puzzle,
  onVerdict,
  header,
  footer,
  children,
}: {
  puzzle: PuzzleLike;
  onVerdict: (solved: boolean, ms: number) => void;
  header?: React.ReactNode;
  footer?: (state: PuzzleState) => React.ReactNode;
  children: (state: PuzzleState) => React.ReactNode;
}) {
  const [analysis, setAnalysis] = useState<"no" | "open" | "closed">("no");
  const open = analysis === "open";
  const s = {
    ...usePuzzle(puzzle, onVerdict),
    analyse: () => setAnalysis("open"),
    analysed: analysis !== "no",
  };
  const { at, goTo, browsing } = useLookBack(s.played.length, s.wrong ? s.retry : undefined, !open);
  const last = s.played[at - 1];
  const mark = browsing
    ? null
    : s.wrong
      ? "wrong"
      : s.phase === "solved" || s.phase === "reply"
        ? "right"
        : null;
  // Touching the board gets you back to where you can move.
  const home = s.wrong ? s.retry : browsing ? () => goTo(s.played.length) : undefined;
  if (open)
    return <ExplorePuzzle puzzle={puzzle} header={header} onBack={() => setAnalysis("closed")} />;
  return (
    <>
      <div className="stage">
        {header}
        <div onPointerDown={home && ((e) => !isRightClick(e) && home())}>
          <Board
            fen={s.seen[at]}
            flipped={s.me === "b"}
            movable={!home && (s.phase === "solve" || s.phase === "reply") ? s.me : null}
            onMove={s.move}
            lastMove={last ? [last.slice(0, 2), last.slice(2, 4)] : null}
            marks={mark && last ? { [last.slice(2, 4)]: mark } : {}}
            label="Puzzle board"
          />
        </div>
        {footer?.(s)}
      </div>
      <div className={header ? "panel training" : "side"}>{children(s)}</div>
    </>
  );
}

export const sideToMove = (me: "w" | "b") => (me === "w" ? "White" : "Black");

/** The way out of a wrong move, and the way out of the puzzle. */
export function PuzzleHelp({ p }: { p: PuzzleState }) {
  return (
    <div className="row">
      {p.wrong && (
        <button className="primary" onClick={p.retry}>
          <Icon name="undo" /> Try again
        </button>
      )}
      <button className="quiet" onClick={p.reveal} disabled={p.phase === "shown"}>
        <Icon name="bulb" /> Show me
      </button>
    </div>
  );
}

/** Only once it's over, so it never gives the answer away. */
export function AnalyseButton({ p }: { p: PuzzleState }) {
  if (!p.finished) return null;
  return (
    <button className="quiet" onClick={p.analyse}>
      <Icon name="review" /> Analyse
    </button>
  );
}

const factorText = (f: number) => `×${f.toFixed(1)}`;

/** The clock on a rated puzzle. Beating the target earns extra points, and going over earns fewer. */
export function PuzzleTimer({ p, puzzle }: { p: PuzzleState; puzzle: PuzzleLike }) {
  const [, tick] = useState(0);
  const running = p.started && !p.verdict;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, [running]);
  if (p.verdict && !p.verdict.solved) return null;

  const target = targetMs(puzzle);
  const ms = p.verdict?.ms ?? (p.started ? p.elapsed() : 0);
  const factor = paceFactor(ms, target);
  const over = ms > target;
  return (
    <div className={`pace${over ? " over" : ""}`}>
      <strong role="timer">{watchText(ms)}</strong>
      <span>
        {p.verdict
          ? over
            ? `Slow and steady, ${factorText(factor)} points`
            : `Speed boost, ${factorText(factor)} points`
          : over
            ? `Still counts, ${factorText(factor)} points`
            : `Beat ${watchText(target)} for a boost, ${factorText(factor)} now`}
      </span>
      {!p.verdict && (
        <i aria-hidden="true">
          <b style={{ transform: `scaleX(${Math.max(0, 1 - ms / target)})` }} />
        </i>
      )}
    </div>
  );
}
