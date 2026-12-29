import { newGame, squaresOf } from "../lib/rules";
import { useEffect, useMemo, useState } from "react";
import { EngineLines, EvalBar } from "../components/Analysis";
import { Board, type Arrow } from "../components/Board";
import { Icon, Toggle } from "../components/ui";
import { botById } from "../lib/bots";
import { isAbort } from "../lib/engine";
import { engineFor, resetEngine } from "../lib/engines";
import { addCards } from "../lib/results";
import {
  accuracy,
  gradeOf,
  GRADE_MARK,
  mistakesToCards,
  positions,
  reviewGame,
  scoreText,
  type Grade,
} from "../lib/review";
import { go } from "../lib/router";
import { setState, useStore, type GameRecord } from "../lib/store";
import { winChance } from "../lib/uci";
import { useArrowKeys } from "../lib/useLookBack";
import { useInsights } from "../lib/useInsights";
import { MoveList, sanList } from "./Game";

const SAY: Record<Grade, string> = {
  best: "The best move.",
  good: "A good move.",
  inaccuracy: "A little loose.",
  mistake: "A mistake.",
  blunder: "A blunder.",
};

export function Review({ id }: { id: string }) {
  const game = useStore((s) => s.games.find((g) => g.id === id));
  if (!game)
    return (
      <p className="empty">
        That game isn't on this device. <a href="#/progress">See your games</a>
      </p>
    );
  return <ReviewGame key={id} game={game} />;
}

function ReviewGame({ game }: { game: GameRecord }) {
  const [ply, setPly] = useState(game.moves.length);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(false);
  const rating = useStore((s) => s.ratings.puzzle.r);
  const have = useStore((s) => s.puzzles.retry);
  const fens = useMemo(() => positions(game), [game]);
  const sans = useMemo(() => sanList(game.startFen, game.moves), [game]);
  const notes = game.review;

  useEffect(() => {
    if (notes || !game.moves.length) return;
    const abort = new AbortController();
    reviewGame(engineFor("analysis"), game, (a, b) => setProgress(a / b), abort.signal)
      .then((review) =>
        setState((s) => ({
          ...s,
          games: s.games.map((g) => (g.id === game.id ? { ...g, review } : g)),
        })),
      )
      .catch((e) => {
        if (isAbort(e)) return;
        resetEngine("analysis");
        setFailed(true);
      });
    return () => abort.abort();
  }, [game.id, notes === undefined, attempt]);

  useArrowKeys((by) => setPly((p) => Math.max(0, Math.min(game.moves.length, p + by))));

  const grades = notes?.map((n, i) => gradeOf(n, game.moves[i]));
  const mySide = game.color === "w" ? 0 : 1;
  const mineAt = (from: number, dir: 1 | -1) => {
    for (let i = from; grades && i >= 0 && i < grades.length; i += dir)
      if (i % 2 === mySide && (grades[i] === "blunder" || grades[i] === "mistake")) return i + 1;
    return null;
  };
  const nextSlip = mineAt(ply, 1);
  const cards = notes ? mistakesToCards(game, notes, rating) : [];
  const allSaved =
    saved || (cards.length > 0 && cards.every((c) => have.some((h) => h.id === c.id)));
  const note = notes?.[ply - 1];
  const linesOn = useStore((s) => s.settings.engineLines);
  const ended = ply === game.moves.length && newGame(fens[ply]).isGameOver();
  // The review itself comes first; the lines wait until the engine is free.
  const insight = useInsights([fens[ply]], notes && !ended ? (linesOn ? 3 : 1) : 0)[fens[ply]];
  const grade = grades?.[ply - 1];
  const last = game.moves[ply - 1];
  const better =
    note && grade !== "best" && note.best ? newGame(fens[ply - 1]).move(note.best).san : null;
  const arrows: Arrow[] =
    note && better && grade !== "good"
      ? [{ from: note.best.slice(0, 2), to: note.best.slice(2, 4), kind: "best" }]
      : [];
  const mine = notes && accuracy(notes, mySide as 0 | 1);
  const theirs = notes && accuracy(notes, (1 - mySide) as 0 | 1);
  const count = (g: Grade) => grades?.filter((x, i) => i % 2 === mySide && x === g).length ?? 0;

  return (
    <div className="split">
      <div className="stage">
        <div className="board-row">
          <EvalBar score={note?.score ?? insight?.score} flipped={game.color === "b"} />
          <Board
            fen={fens[ply]}
            flipped={game.color === "b"}
            movable={null}
            lastMove={last ? squaresOf(last, sans[ply - 1]) : null}
            arrows={arrows}
            marks={
              last && grade && grade !== "good"
                ? { [squaresOf(last, sans[ply - 1])[1]]: grade }
                : {}
            }
          />
        </div>
        <div className="stepper">
          <button aria-label="Start" onClick={() => setPly(0)}>
            <Icon name="first" />
          </button>
          <button aria-label="Back one move" onClick={() => setPly(Math.max(0, ply - 1))}>
            <Icon name="back" />
          </button>
          <button
            aria-label="Forward one move"
            onClick={() => setPly(Math.min(game.moves.length, ply + 1))}
          >
            <Icon name="next" />
          </button>
          <button aria-label="End" onClick={() => setPly(game.moves.length)}>
            <Icon name="last" />
          </button>
        </div>
      </div>
      <div className="side">
        <section className="panel">
          <h1>
            {game.result === "win" ? "Win" : game.result === "loss" ? "Loss" : "Draw"} against{" "}
            {botById(game.botId).name}
          </h1>
          {!notes && !failed && (
            <div className="goal">
              <span>Stockfish is going through your moves</span>
              <progress value={progress} max={1} aria-label="Review progress" />
            </div>
          )}
          {failed && (
            <div className="note bad" role="alert">
              <p>The engine stopped before it finished.</p>
              <button className="quiet" onClick={() => (setFailed(false), setAttempt(attempt + 1))}>
                Try again
              </button>
            </div>
          )}
          {notes && (
            <div className="stats">
              <div>
                <strong>{mine?.toFixed(0) ?? "–"}%</strong>
                <span>Your accuracy</span>
              </div>
              <div>
                <strong>{theirs?.toFixed(0) ?? "–"}%</strong>
                <span>{botById(game.botId).name}</span>
              </div>
              <div>
                <strong>
                  {count("blunder")} / {count("mistake")}
                </strong>
                <span>Blunders / mistakes</span>
              </div>
            </div>
          )}
          {notes && notes.length > 1 && (
            <EvalGraph values={notes.map((n) => winChance(n.score))} at={ply} onPick={setPly} />
          )}
          {note && (
            <p className={`say ${grade}`}>
              <strong>
                {sans[ply - 1]}
                {GRADE_MARK[grade!]}
              </strong>{" "}
              {SAY[grade!]} {better && grade !== "good" && <>{better} was better.</>}{" "}
              <span>{scoreText(note.score)}</span>
            </p>
          )}
          {notes && (
            <div className="row">
              {(count("blunder") > 0 || count("mistake") > 0) && (
                <button className="primary" onClick={() => setPly(nextSlip ?? mineAt(0, 1)!)}>
                  {nextSlip ? "Next mistake" : "Back to the first mistake"}
                </button>
              )}
              {cards.length > 0 && (
                <button
                  className="quiet"
                  disabled={allSaved}
                  onClick={() => (setState((s) => addCards(s, cards)), setSaved(true))}
                >
                  {allSaved
                    ? "Saved to your missed puzzles"
                    : `Save ${cards.length === 1 ? "it as a puzzle" : `${cards.length} as puzzles`}`}
                </button>
              )}
            </div>
          )}
          {notes && linesOn && !ended && <EngineLines fen={fens[ply]} insight={insight} />}
          <MoveList
            sans={sans}
            at={ply}
            onPick={setPly}
            marks={grades?.map((g) => ({ text: GRADE_MARK[g], grade: g }))}
          />
          <Toggle
            label="Engine lines"
            hint="Stockfish's top three from any position"
            on={linesOn}
            onChange={(engineLines) =>
              setState((s) => ({ ...s, settings: { ...s.settings, engineLines } }))
            }
          />
          <button className="quiet" onClick={() => go("play")}>
            Play again
          </button>
        </section>
      </div>
    </div>
  );
}

/** Winning chances for White after every move. */
function EvalGraph({
  values,
  at,
  onPick,
}: {
  values: number[];
  at: number;
  onPick: (ply: number) => void;
}) {
  const x = (i: number) => (i / (values.length - 1)) * 300;
  const y = (v: number) => 2 + (1 - v) * 56;
  const line = values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - b.left) / b.width) * (values.length - 1));
    onPick(Math.max(0, Math.min(values.length - 1, i)) + 1);
  };
  return (
    <figure className="evalgraph">
      <svg
        viewBox="0 0 300 60"
        preserveAspectRatio="none"
        role="img"
        aria-label="White's winning chances through the game"
        onPointerDown={pick}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        <path className="fill" d={`M0 60L${line}L300 60Z`} />
        <line x1="0" x2="300" y1="30" y2="30" className="mid" />
        {at > 0 && <line x1={x(at - 1)} x2={x(at - 1)} y1="0" y2="60" className="now" />}
      </svg>
      <figcaption>White's chances. Tap to jump.</figcaption>
    </figure>
  );
}
