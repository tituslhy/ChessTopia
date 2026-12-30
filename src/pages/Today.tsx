import { useCallback, useEffect, useRef, useState } from "react";
import { BotFace } from "../components/BotFace";
import {
  AnalyseButton,
  PuzzleBoard,
  PuzzleHelp,
  PuzzleTimer,
  sideToMove,
} from "../components/PuzzleBoard";
import { Delta, Icon } from "../components/ui";
import { BOTS, botById, nearestBot, TEMPERAMENTS } from "../lib/bots";
import { dailyPuzzle, THEME_LABELS } from "../lib/puzzles";
import { FRESH_RD, freshStart, PICKED_RD, recordPuzzle, type PuzzleLike } from "../lib/results";
import { go } from "../lib/router";
import { restoreSave } from "../lib/sync";
import {
  getState,
  initialState,
  setState,
  streak,
  strongestPool,
  useStore,
  readSave,
} from "../lib/store";
import { dayKey, POOL_NAMES, tcLabel } from "../lib/time";

const LEVELS: { name: string; note: string; r: number; rd?: number }[] = [
  { name: "Just started", note: "I know how the pieces move", r: 600 },
  { name: "Casual", note: "I play now and then", r: 1000 },
  { name: "Club player", note: "I know some openings and tactics", r: 1400 },
  { name: "Start at 1500", note: "A clean slate in the middle", r: 1500, rd: FRESH_RD },
  { name: "Strong", note: "I win most games I play", r: 1800 },
];

function Welcome() {
  const file = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState(false);
  return (
    <section className="panel welcome">
      <h1>How strong are you right now?</h1>
      <p>
        Pick the closest one. It only sets where your ratings start. The first few games and puzzles
        will move them quickly to where they belong. If you're much stronger at some clocks than
        others, you can set each rating on its own under Progress.
      </p>
      <div className="levels">
        {LEVELS.map((l) => (
          <button
            key={l.name}
            onClick={() => {
              // The next page starts at its top, however far down this one you were.
              window.scrollTo(0, 0);
              setState((s) => ({
                ...s,
                welcomed: true,
                ratings: initialState(l.r, l.rd ?? PICKED_RD).ratings,
                lastSetup: { ...s.lastSetup, botId: nearestBot(l.r).id },
              }));
            }}
          >
            <strong>{l.name}</strong>
            <span>{l.note}</span>
            <em>{l.r}</em>
          </button>
        ))}
      </div>
      <h2>Played somewhere else before?</h2>
      <div className="levels">
        <button onClick={() => file.current?.click()}>
          <strong>Start at 1500 and bring your mistake puzzles</strong>
          <span>Asks for your backup file. Your old games and ratings stay behind.</span>
          <em>
            <Icon name="next" />
          </em>
        </button>
        <button onClick={() => go("style")}>
          <strong>Bring everything</strong>
          <span>Asks for your backup file, under Style.</span>
          <em>
            <Icon name="next" />
          </em>
        </button>
      </div>
      <p>
        To get the file, open the ChessTopia you played on before, go to Style and press Save a
        backup. You can also add the mistake puzzles later, under Style.
      </p>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          const old = f && readSave(await f.text());
          if (old) restoreSave(freshStart(old));
          else if (f) setWrong(true);
        }}
      />
      {wrong && <p role="alert">That file isn't a ChessTopia backup. Nothing was changed.</p>}
    </section>
  );
}

export function Today() {
  const s = useStore((x) => x);
  const today = dayKey();
  const [puzzle, setPuzzle] = useState<PuzzleLike | null>(null);
  const [error, setError] = useState(false);
  const [delta, setDelta] = useState<number | null>(null);
  useEffect(() => {
    dailyPuzzle(today).then(setPuzzle, () => setError(true));
  }, [today]);

  const verdict = useCallback(
    (ok: boolean, ms: number) => {
      if (!puzzle || getState().puzzles.daily[today] !== undefined) return;
      const r = recordPuzzle(getState(), puzzle, ok, { rated: true, ms });
      setDelta(r.delta);
      setState(() => ({
        ...r.state,
        puzzles: { ...r.state.puzzles, daily: { ...r.state.puzzles.daily, [today]: ok } },
      }));
    },
    [puzzle, today],
  );

  if (!s.welcomed) return <Welcome />;

  const solved = s.puzzles.days[today]?.[0] ?? 0;
  const goal = s.settings.dailyGoal;
  const pool = strongestPool(s);
  const mine = s.ratings[pool].r;
  const rival = BOTS.find((b) => b.rating > mine) ?? BOTS[BOTS.length - 1];
  const due = s.puzzles.retry.filter((c) => c.due <= Date.now()).length;
  const days = streak(s);
  const done = s.puzzles.daily[today];

  return (
    <div className="split">
      {puzzle ? (
        <PuzzleBoard key={puzzle.id} puzzle={puzzle} onVerdict={verdict}>
          {(p) => (
            <>
              <section className="panel lead">
                <h1>Puzzle of the day</h1>
                {p.finished ? (
                  <>
                    <p>
                      {p.phase === "solved" ? "Got it. " : "That's the idea. "}
                      {puzzle.themes
                        .map((t) => THEME_LABELS[t])
                        .filter(Boolean)
                        .slice(0, 3)
                        .join(", ")}
                      {delta !== null && (
                        <>
                          {" "}
                          <Delta n={delta} />
                        </>
                      )}
                    </p>
                    <div className="answers">
                      <AnalyseButton p={p} />
                      <button className="primary" onClick={() => go("puzzles")}>
                        Keep going
                      </button>
                    </div>
                  </>
                ) : p.missed ? (
                  <>
                    <p>Not that one. Look for checks, captures and threats, then try again.</p>
                    <PuzzleHelp p={p} />
                  </>
                ) : p.onTrack ? (
                  <p>Good move! There's more. Find the next one.</p>
                ) : (
                  <p>
                    {done !== undefined && "You've done today's already, so this one's for fun. "}
                    {sideToMove(p.me)} to move. Find the best line.
                  </p>
                )}
                {(done === undefined || delta !== null) && <PuzzleTimer p={p} puzzle={puzzle} />}
              </section>
              {rest()}
            </>
          )}
        </PuzzleBoard>
      ) : (
        <>
          <div className="stage">
            <div className="board-frame skeleton">
              {error && (
                <p>Today's puzzle didn't load. Check your connection and reopen the app.</p>
              )}
            </div>
          </div>
          <div className="side">{rest()}</div>
        </>
      )}
    </div>
  );

  function rest() {
    return (
      <>
        {s.live && (
          <button className="panel resume" onClick={() => go("play")}>
            <BotFace bot={botById(s.live.botId)} size={48} />
            <span>
              <strong>Your game with {botById(s.live.botId).name} is waiting</strong>
              <small>
                {tcLabel(s.live.tc)}, move {Math.floor(s.live.moves.length / 2) + 1}. The clock is
                paused.
              </small>
            </span>
          </button>
        )}
        <section className="panel goals">
          <div className="goal">
            <span>
              <strong>
                {solved} of {goal}
              </strong>{" "}
              puzzles solved today
            </span>
            <progress max={goal} value={Math.min(goal, solved)} aria-label="Daily puzzle goal" />
          </div>
          <p>
            {days > 0 ? (
              <>
                <strong>{days}</strong> {days === 1 ? "day" : "days"} in a row
              </>
            ) : (
              "Solve one puzzle to start a streak"
            )}
          </p>
          {due > 0 && (
            <button className="quiet" onClick={() => go("puzzles/retry")}>
              Practise {due} {due === 1 ? "mistake" : "mistakes"}
            </button>
          )}
        </section>
        {!s.live && (
          <button
            className="panel rival"
            onClick={() => {
              setState((x) => ({ ...x, lastSetup: { ...x.lastSetup, botId: rival.id } }));
              go("play");
            }}
          >
            <BotFace bot={rival} size={72} />
            <span>
              <small>
                Next up in {POOL_NAMES[pool].toLowerCase()} ·{" "}
                {TEMPERAMENTS[rival.temperament].label}
              </small>
              <strong>
                {rival.name} <em>{rival.rating}</em>
              </strong>
              <small>{rival.tagline}</small>
            </span>
          </button>
        )}
      </>
    );
  }
}
