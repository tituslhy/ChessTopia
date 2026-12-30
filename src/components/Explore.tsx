import { useMemo, useState, type ReactNode } from "react";
import { newGame, squaresOf } from "../lib/rules";
import { playMove } from "../lib/sound";
import { useInsights } from "../lib/useInsights";
import { useArrowKeys } from "../lib/useLookBack";
import { scoreText } from "../lib/review";
import { answerTo, deed, overScore, judge } from "../lib/why";
import { EngineLines, EvalBar, numbered } from "./Analysis";
import { Board } from "./Board";
import { Icon } from "./ui";

/** As much of an engine line as is worth believing, and as fits. */
const LENGTH = 10;

export interface Line {
  moves: string[];
  /** How many of them are on the board. */
  at: number;
}

export function Stepper({
  at,
  end,
  onGo,
}: {
  at: number;
  end: number;
  onGo: (ply: number) => void;
}) {
  return (
    <div className="stepper">
      <button aria-label="Start" disabled={at === 0} onClick={() => onGo(0)}>
        <Icon name="first" />
      </button>
      <button aria-label="Back one move" disabled={at === 0} onClick={() => onGo(at - 1)}>
        <Icon name="back" />
      </button>
      <span>
        {at} / {end}
      </span>
      <button aria-label="Forward one move" disabled={at === end} onClick={() => onGo(at + 1)}>
        <Icon name="next" />
      </button>
      <button aria-label="End" disabled={at === end} onClick={() => onGo(end)}>
        <Icon name="last" />
      </button>
    </div>
  );
}

/**
 * A board to try things on, for either side, with the engine looking over your
 * shoulder. It fills a two-column layout: the board, then the panel.
 */
export function Explore({
  fen: root,
  lastMove,
  flipped,
  start = { moves: [], at: 0 },
  header,
  title = "Analyse",
  back,
  onBack,
  footer,
  children,
}: {
  fen: string;
  lastMove?: [string, string] | null;
  flipped: boolean;
  start?: Line;
  header?: ReactNode;
  title?: string;
  back: string;
  onBack: () => void;
  footer?: ReactNode;
  children?: (show: (moves: string[]) => void) => ReactNode;
}) {
  const [{ moves, at }, setLine] = useState<Line>(start);
  const { fens, sans } = useMemo(() => {
    const g = newGame(root);
    const fens = [g.fen()];
    const sans = moves.map((m) => {
      const { san } = g.move(m);
      fens.push(g.fen());
      return san;
    });
    return { fens, sans };
  }, [root, moves]);
  const names = useMemo(() => numbered(root, moves), [root, moves]);
  const fen = fens[at];
  const game = useMemo(() => newGame(fen), [fen]);
  const over = game.isGameOver();
  // The position before the last move too, to say how good that move was.
  const from = at > 0 ? fens[at - 1] : null;
  const seen = useInsights([...(over ? [] : [fen]), ...(from ? [from] : [])], 3);
  const insight = over ? undefined : seen[fen];
  const score = over ? (overScore(fen) ?? { type: "cp" as const, value: 0 }) : insight?.score;
  const best =
    insight && !over ? game.moves({ verbose: true }).find((m) => m.lan === insight.best) : null;
  const bestSquares = best && squaresOf(insight!.best, best.san);

  const was = from ? seen[from] : undefined;
  const said = useMemo(() => {
    if (!from || !was || !score) return null;
    const move = moves[at - 1];
    const v = judge(from, move, was.best, was.score, score);
    const what = deed(from, move, flipped ? "b" : "w");
    return {
      text: v.text,
      more: [
        what,
        v.better && `${v.better} was better.`,
        v.better && insight && answerTo(fen, insight.best, flipped ? "b" : "w"),
      ]
        .filter(Boolean)
        .join(" "),
    };
  }, [from, was, score, insight, moves, at, fen, flipped]);

  const goTo = (n: number) => {
    const to = Math.max(0, Math.min(moves.length, n));
    if (to === at + 1) playMove(sans[at]);
    setLine({ moves, at: to });
  };
  /** Carry on from here. Whatever came after is replaced. */
  const carryOn = (next: string[], n = 1) => {
    playMove(newGame(fen).move(next[0]).san);
    // Following the line you're already in keeps the rest of it.
    if (next.length === 1 && moves[at] === next[0]) setLine({ moves, at: at + 1 });
    else setLine({ moves: [...moves.slice(0, at), ...next.slice(0, LENGTH)], at: at + n });
  };
  const show = (line: string[]) => {
    playMove(newGame(root).move(line[0]).san);
    setLine({ moves: line.slice(0, LENGTH), at: 1 });
  };
  useArrowKeys((by) => goTo(at + by));

  const whose = game.turn() === "w" ? "White" : "Black";
  return (
    <>
      <div className="stage exploring">
        {header}
        <div className="position">
          <EvalBar score={score} flipped={flipped} />
          <Board
            fen={fen}
            flipped={flipped}
            movable={over ? null : game.turn()}
            onMove={(m) => carryOn([m])}
            lastMove={at ? squaresOf(moves[at - 1], sans[at - 1]) : lastMove}
            arrows={bestSquares ? [{ from: bestSquares[0], to: bestSquares[1], kind: "best" }] : []}
            label="Analysis board"
          />
        </div>
        <Stepper at={at} end={moves.length} onGo={goTo} />
      </div>
      <div className="panel training explore">
        <div className="training-title">
          <Icon name="review" />
          {title}
        </div>
        {children?.(show)}
        {at > 0 && (
          <p className="say" role="status">
            <span>
              <strong>{sans[at - 1]}</strong>{" "}
              {said ? `${said.text} ${said.more}` : "Stockfish is having a look."}
            </span>
            <b>{score && scoreText(score)}</b>
          </p>
        )}
        {over ? (
          <p className="status" role="status">
            {game.isCheckmate() ? "Checkmate." : "The game is drawn here."}
          </p>
        ) : (
          <>
            {(at > 0 || !children) && (
              <button
                className="quiet"
                disabled={!best}
                onClick={() => insight && carryOn([insight.best])}
              >
                {best ? `Play ${whose}'s best move, ${best.san}` : "Thinking"}
              </button>
            )}
            <EngineLines fen={fen} insight={insight} onPick={carryOn} />
          </>
        )}
        {at === 0 && (
          <p className="fine">
            Move either side's pieces, or tap any move in a line to see it on the board.
          </p>
        )}
        {moves.length > 0 && (
          <ol className="moves tried" aria-label="The line on the board">
            {names.map((name, i) => (
              <li key={i}>
                <button
                  aria-current={at === i + 1 ? "step" : undefined}
                  onClick={() => goTo(i + 1)}
                >
                  {name}
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="answers">
          <button
            className="quiet"
            disabled={!moves.length}
            onClick={() => setLine({ moves: [], at: 0 })}
          >
            <Icon name="undo" /> Start over
          </button>
          <button className="primary" onClick={onBack}>
            {back}
          </button>
        </div>
        {footer}
      </div>
    </>
  );
}
