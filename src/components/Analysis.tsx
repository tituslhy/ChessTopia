import { useEffect, useMemo, useRef } from "react";
import { newGame } from "../lib/rules";
import { scoreText } from "../lib/review";
import { toCp, type Score } from "../lib/uci";
import type { Insight } from "../lib/useInsights";

/** Who's winning. It stands beside the board on a wide screen and lies above it on a phone. */
export function EvalBar({ score, flipped }: { score?: Score; flipped: boolean }) {
  // While the engine thinks, the bar rests where it was instead of jumping to the middle.
  const rest = useRef(0.5);
  const white = !score
    ? rest.current
    : score.type === "mate"
      ? Number(score.value > 0)
      : 1 / (1 + Math.exp(-toCp(score, 1200) / 300));
  useEffect(() => void (rest.current = white), [white]);
  const text = score ? scoreText(score) : "…";
  return (
    <div
      className={`evalbar${flipped ? " flipped" : ""}${white >= 0.5 ? " white-up" : ""}`}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white * 100)}
      aria-valuetext={score ? `${text} for White` : "Thinking"}
      style={{ "--white": white } as React.CSSProperties}
    >
      <i />
      <span>{text}</span>
    </div>
  );
}

const LENGTH = 7;
/** Moves as they're written down, with numbers where they're needed. */
export function numbered(fen: string, moves: string[]): string[] {
  const g = newGame(fen);
  const [, turn, , , , number] = fen.split(" ");
  return moves.map((uci, i) => {
    const san = g.move(uci).san;
    const ply = i + (turn === "w" ? 0 : 1);
    const n = Number(number) + Math.floor(ply / 2);
    return ply % 2 === 0 ? `${n}. ${san}` : i === 0 ? `${n}… ${san}` : san;
  });
}

/** The engine's three favourite ways to go on. */
export function EngineLines({
  fen,
  insight,
  onPick,
}: {
  fen: string;
  insight?: Insight;
  /** Tapping a move hands over the whole line, and how far into it that move is. */
  onPick?: (moves: string[], at: number) => void;
}) {
  const lines = useMemo(
    () =>
      insight?.lines.map((l) => ({
        score: scoreText(l.score),
        names: numbered(fen, l.pv.slice(0, LENGTH)),
        pv: l.pv,
      })),
    [fen, insight],
  );
  return (
    <ol className="lines" aria-label="Engine lines">
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i}>
          {lines?.[i] ? (
            <>
              <b>{lines[i].score}</b>{" "}
              {onPick ? (
                <span>
                  {lines[i].names.map((name, n) => (
                    <button key={n} onClick={() => onPick(lines[i].pv, n + 1)}>
                      {name}
                    </button>
                  ))}
                </span>
              ) : (
                <span>{lines[i].names.join(" ")}</span>
              )}
            </>
          ) : (
            <span>{!lines && i === 0 ? "Thinking" : "\u00a0"}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
