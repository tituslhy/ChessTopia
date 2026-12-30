import { newGame, squaresOf } from "../lib/rules";
import { useEffect, useMemo, useState } from "react";
import { EngineLines, EvalBar } from "../components/Analysis";
import { Board, type Arrow } from "../components/Board";
import { Chips, Icon, Toggle } from "../components/ui";
import { botById } from "../lib/bots";
import { isAbort } from "../lib/engine";
import { engineFor, resetEngine } from "../lib/engines";
import { addCards } from "../lib/results";
import {
  accuracy,
  finishedReview,
  gameRating,
  GRADES,
  gradesOf,
  mistakesToCards,
  positions,
  reviewGame,
  scoreText,
  type Grade,
} from "../lib/review";
import { BotFace } from "../components/BotFace";
import { GRADE_NAMES, GradeIcon } from "../components/Grade";
import { openingOf, useOpenings } from "../lib/openings";
import { go } from "../lib/router";
import { ratingKey, setState, useStore, type GameRecord, type MoveNote } from "../lib/store";
import { winChance } from "../lib/uci";
import { useArrowKeys } from "../lib/useLookBack";
import { useInsights } from "../lib/useInsights";
import { MoveList, sanList } from "./Game";

const SAY: Record<Grade, string> = {
  brilliant: "Brilliant! You gave something up, and it works.",
  great: "A great find. Nothing else came close.",
  book: "A known opening move.",
  best: "The best move.",
  excellent: "Excellent, nearly the best.",
  good: "A good move.",
  inaccuracy: "A little loose.",
  mistake: "A mistake.",
  miss: "A miss. There was a slip to punish here.",
  blunder: "A blunder.",
};
/** Worth a dot on the graph and a tint on the board. */
const NOTABLE = new Set<Grade>(["brilliant", "great", "mistake", "miss", "blunder"]);
const SLIPS = new Set<Grade>(["mistake", "miss", "blunder"]);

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
  const [tab, setTab] = useState<"overview" | "moves">("overview");
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(false);
  const rating = useStore((s) => s.ratings.puzzle.r);
  const have = useStore((s) => s.puzzles.retry);
  const fens = useMemo(() => positions(game), [game]);
  const sans = useMemo(() => sanList(game.startFen, game.moves), [game]);
  const notes = finishedReview(game);
  const openings = useOpenings(!game.shuffle);
  const opening = useMemo(() => openings && openingOf(openings, fens), [openings, fens]);
  const bot = botById(game.botId);

  useEffect(() => {
    if (notes || !game.moves.length) return;
    const abort = new AbortController();
    const search = (fen: string, go: string, multipv: number) =>
      engineFor("analysis").search(fen, go, { multipv, signal: abort.signal });
    reviewGame(search, game, (a, b) => setProgress(a / b))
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

  /** Going to a move is a wish to look at it, so show what there is to say. */
  const visit = (n: number) => {
    setPly(Math.max(0, Math.min(game.moves.length, n)));
    setTab("moves");
  };
  useArrowKeys((by) => visit(ply + by));

  const grades = useMemo(
    () => notes && (gradesOf(fens, game.moves, notes, opening?.plies) as Grade[]),
    [notes, fens, game.moves, opening],
  );
  const mySide = game.color === "w" ? 0 : 1;
  /** The next move after this one that fits, starting over from the top if need be. */
  const nextWhere = (fits: (grade: Grade, i: number) => boolean): number | null => {
    const hits = (grades ?? []).flatMap((g, i) => (fits(g, i) ? [i + 1] : []));
    return hits.find((n) => n > ply) ?? hits[0] ?? null;
  };
  const nextSlip = nextWhere((g, i) => i % 2 === mySide && SLIPS.has(g));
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
    note && note.best && last !== note.best && note.drop >= 0.05
      ? newGame(fens[ply - 1]).move(note.best).san
      : null;
  const arrows: Arrow[] =
    note && better
      ? [{ from: note.best.slice(0, 2), to: note.best.slice(2, 4), kind: "best" }]
      : [];

  return (
    <div className="match review">
      <div className="stage">
        <div className="seat review-title">
          <Icon name="review" />
          Game review <small>{game.reason}</small>
        </div>
        <div className="position">
          <EvalBar score={note?.score ?? insight?.score} flipped={game.color === "b"} />
          <Board
            fen={fens[ply]}
            flipped={game.color === "b"}
            movable={null}
            lastMove={last ? squaresOf(last, sans[ply - 1]) : null}
            arrows={arrows}
            marks={last && grade ? { [squaresOf(last, sans[ply - 1])[1]]: grade } : {}}
          />
        </div>
        <div className="stepper">
          <button aria-label="Start" disabled={ply === 0} onClick={() => visit(0)}>
            <Icon name="first" />
          </button>
          <button aria-label="Back one move" disabled={ply === 0} onClick={() => visit(ply - 1)}>
            <Icon name="back" />
          </button>
          <span>
            {ply} / {game.moves.length}
          </span>
          <button
            aria-label="Forward one move"
            disabled={ply === game.moves.length}
            onClick={() => visit(ply + 1)}
          >
            <Icon name="next" />
          </button>
          <button
            aria-label="End"
            disabled={ply === game.moves.length}
            onClick={() => visit(game.moves.length)}
          >
            <Icon name="last" />
          </button>
        </div>
      </div>
      <section className="panel">
        <div className="review-heading">
          <BotFace bot={bot} size={48} />
          <div>
            <h1>
              {game.result === "win" ? "Win" : game.result === "loss" ? "Loss" : "Draw"} against{" "}
              {bot.name}
            </h1>
            {opening?.name && <p className="fine">{opening.name}</p>}
          </div>
        </div>
        {!game.moves.length && <p>No moves to analyse.</p>}
        {game.moves.length > 0 && !notes && !failed && (
          <div className="goal">
            <span>Stockfish is going through the moves</span>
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
        {notes && grades && (
          <>
            <div className="accuracy">
              <span>Accuracy</span>
              <span>
                You <strong>{accuracy(notes, mySide)?.toFixed(1) ?? "–"}</strong>
              </span>
              <span>
                {bot.name}{" "}
                <strong>{accuracy(notes, mySide === 0 ? 1 : 0)?.toFixed(1) ?? "–"}</strong>
              </span>
            </div>
            {notes.length > 1 && (
              <EvalGraph
                values={notes.map((n) => winChance(n.score))}
                grades={grades}
                at={ply}
                onPick={visit}
              />
            )}
            {cards.length > 0 && (
              <section className="save-puzzles">
                <div role="status">
                  <Icon name="puzzles" />
                  <strong>
                    {allSaved
                      ? `${cards.length} saved in Puzzles · Missed`
                      : `${cards.length} ${cards.length === 1 ? "mistake" : "mistakes"} to practise`}
                  </strong>
                </div>
                {allSaved ? (
                  <button className="quiet" onClick={() => go("puzzles/retry")}>
                    Open missed puzzles <Icon name="next" />
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() => (setState((s) => addCards(s, cards)), setSaved(true))}
                  >
                    {cards.length === 1 ? "Save as a puzzle" : "Save as puzzles"}
                  </button>
                )}
              </section>
            )}
            <Chips<"overview" | "moves">
              label="Review"
              value={tab}
              onChange={setTab}
              options={[
                { id: "overview", name: "Overview" },
                { id: "moves", name: "Move by move" },
              ]}
            />
          </>
        )}
        {tab === "moves" && note && grade && (
          <p className="say" role="status">
            <GradeIcon grade={grade} />
            <span>
              <strong>{sans[ply - 1]}</strong> {SAY[grade]} {better && <>{better} was better.</>}
            </span>
            <b>{scoreText(note.score)}</b>
          </p>
        )}
        {notes && nextSlip !== null && (
          <button
            className={cards.length && !allSaved ? "quiet" : "primary"}
            onClick={() => visit(nextSlip)}
          >
            {tab === "overview"
              ? "Show my mistakes"
              : nextSlip > ply
                ? "Next mistake"
                : "Back to the first mistake"}
          </button>
        )}
        {notes && grades && tab === "overview" && (
          <Overview
            game={game}
            notes={notes}
            grades={grades}
            onFind={(g, side) => visit(nextWhere((x, i) => x === g && i % 2 === side)!)}
          />
        )}
        {(tab === "moves" || !notes) && (
          <>
            {notes && linesOn && !ended && <EngineLines fen={fens[ply]} insight={insight} />}
            <MoveList sans={sans} at={ply} onPick={visit} marks={grades} />
            <Toggle
              label="Engine lines"
              hint="Stockfish's top three from any position"
              on={linesOn}
              onChange={(engineLines) =>
                setState((s) => ({ ...s, settings: { ...s.settings, engineLines } }))
              }
            />
          </>
        )}
        <button className="quiet" onClick={() => go("play")}>
          Play again
        </button>
      </section>
    </div>
  );
}

/** Move counts and estimated playing strength for both sides. */
function Overview({
  game,
  notes,
  grades,
  onFind,
}: {
  game: GameRecord;
  notes: MoveNote[];
  grades: Grade[];
  onFind: (grade: Grade, side: 0 | 1) => void;
}) {
  const bot = botById(game.botId);
  const mine = game.color === "w" ? 0 : 1;
  const usual = useStore((s) => s.ratings[ratingKey(game)].r);
  const helped = !game.rated && Object.values(game.assists).some(Boolean);
  const sides = [
    {
      side: mine as 0 | 1,
      name: "You",
      rating: helped ? null : gameRating(notes, mine, game.ratingAfter ?? usual),
    },
    {
      side: (1 - mine) as 0 | 1,
      name: bot.name,
      rating: gameRating(notes, (1 - mine) as 0 | 1, game.botRating),
    },
  ];
  const [me, them] = sides;
  const count = (g: Grade, side: number) =>
    grades.filter((x, i) => x === g && i % 2 === side).length;
  const cell = (g: Grade, s: (typeof sides)[number]) => {
    const n = count(g, s.side);
    return (
      <td>
        {n ? (
          <button
            onClick={() => onFind(g, s.side)}
            aria-label={`${s.name}: ${n} ${GRADE_NAMES[g]}. Show the next one`}
          >
            {n}
          </button>
        ) : (
          <span className="none">0</span>
        )}
      </td>
    );
  };
  return (
    <>
      <table className="overview">
        <thead>
          <tr>
            <td />
            <th scope="col">You</th>
            <td />
            <th scope="col">{bot.name}</th>
          </tr>
        </thead>
        <tbody>
          {GRADES.filter((g) => g !== "book" || !game.shuffle).map((g) => (
            <tr key={g}>
              <th scope="row">{GRADE_NAMES[g]}</th>
              {cell(g, me)}
              <td>
                <GradeIcon grade={g} />
              </td>
              {cell(g, them)}
            </tr>
          ))}
          <tr className="score">
            <th scope="row">Game rating</th>
            <td>
              <b>{me.rating ?? "–"}</b>
            </td>
            <td />
            <td>
              <b>{them.rating ?? "–"}</b>
            </td>
          </tr>
        </tbody>
      </table>
      <p className="fine">
        {helped
          ? "You had helpers on, so there's no game rating for you."
          : sides.some((s) => s.rating === null)
            ? "A game rating needs at least 10 moves each."
            : "Game rating is a rough guess at the level you each played at, from the accuracy and your usual ratings. It doesn't change your rating."}
      </p>
    </>
  );
}

/** Winning chances for White after every move. */
function EvalGraph({
  values,
  grades,
  at,
  onPick,
}: {
  values: number[];
  grades: Grade[];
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
      {grades.map(
        (g, i) =>
          NOTABLE.has(g) && (
            <i
              key={i}
              className={`g-${g}`}
              style={{
                left: `${x(i) / 3}%`,
                top: `calc(var(--graph-height) * ${y(values[i]) / 60})`,
              }}
            />
          ),
      )}
      <figcaption>White's chances. Tap to jump.</figcaption>
    </figure>
  );
}
