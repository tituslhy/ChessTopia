import { usePuzzle } from "../lib/usePuzzle";
import type { PuzzleLike } from "../lib/results";
import { Board } from "./Board";

export type PuzzleState = ReturnType<typeof usePuzzle>;

/** Mount with `key={puzzle.id}` so each puzzle starts fresh. */
export function PuzzleBoard({
  puzzle,
  onVerdict,
  children,
}: {
  puzzle: PuzzleLike;
  onVerdict: (solved: boolean) => void;
  children: (state: PuzzleState) => React.ReactNode;
}) {
  const s = usePuzzle(puzzle, onVerdict);
  const target = s.last?.[1];
  return (
    <>
      <div className={`stage${s.miss ? ` shake-${s.miss.n % 2}` : ""}`}>
        <Board
          fen={s.fen}
          flipped={s.me === "b"}
          movable={s.phase === "solve" || s.phase === "reply" ? s.me : null}
          onMove={s.move}
          lastMove={s.last}
          marks={
            s.miss
              ? { [s.miss.sq]: "bad" }
              : s.phase === "solved" && target
                ? { [target]: "good" }
                : {}
          }
          label="Puzzle board"
        />
      </div>
      <div className="side">{children(s)}</div>
    </>
  );
}

export const sideToMove = (me: "w" | "b") => (me === "w" ? "White" : "Black");
