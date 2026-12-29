import { useMemo } from "react";
import { newGame } from "../lib/rules";
import { scoreText } from "../lib/review";
import { toCp, type Score } from "../lib/uci";
import type { Insight } from "../lib/useInsights";

/** Who's winning. It stands beside the board on a wide screen and lies above it on a phone. */
export function EvalBar({ score, flipped }: { score?: Score; flipped: boolean }) {
  const cp = score ? toCp(score, 1200) : 0;
  const white = score?.type === "mate" ? (score.value > 0 ? 1 : 0) : 1 / (1 + Math.exp(-cp / 300));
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
function spell(fen: string, pv: string[]): string {
  const g = newGame(fen);
  const [, turn, , , , number] = fen.split(" ");
  return pv
    .slice(0, LENGTH)
    .map((uci, i) => {
      const san = g.move(uci).san;
      const ply = i + (turn === "w" ? 0 : 1);
      const n = Number(number) + Math.floor(ply / 2);
      return ply % 2 === 0 ? `${n}. ${san}` : i === 0 ? `${n}… ${san}` : san;
    })
    .join(" ");
}

/** The engine's three favourite ways to go on. */
export function EngineLines({ fen, insight }: { fen: string; insight?: Insight }) {
  const lines = useMemo(
    () => insight?.lines.map((l) => ({ score: scoreText(l.score), text: spell(fen, l.pv) })),
    [fen, insight],
  );
  return (
    <ol className="lines" aria-label="Engine lines">
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i}>
          {lines?.[i] ? (
            <>
              <b>{lines[i].score}</b> <span>{lines[i].text}</span>
            </>
          ) : (
            <span>{!lines && i === 0 ? "Thinking" : "\u00a0"}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
