import { useCallback, useEffect, useRef, useState } from "react";
import { PuzzleBoard, PuzzleHelp, PuzzleTimer, sideToMove } from "../components/PuzzleBoard";
import { Chips, Delta, Toggle } from "../components/ui";
import { loadBand, loadIndex, pickPuzzle, THEME_GROUPS, THEME_LABELS } from "../lib/puzzles";
import { recordPuzzle, reviewCard, type PuzzleLike } from "../lib/results";
import { go } from "../lib/router";
import { play } from "../lib/sound";
import { getState, setState, useStore, type RetryCard } from "../lib/store";
import { clockText, dayKey } from "../lib/time";

type Mode = "climb" | "themes" | "rush" | "retry";
const MODES: { id: Mode; name: string }[] = [
  { id: "climb", name: "Rated" },
  { id: "themes", name: "By theme" },
  { id: "rush", name: "Rush" },
  { id: "retry", name: "Missed" },
];

const themeText = (p: PuzzleLike) =>
  p.themes
    .map((t) => THEME_LABELS[t])
    .filter(Boolean)
    .join(", ");

export function Puzzles({ path }: { path: string[] }) {
  const mode = (MODES.find((m) => m.id === path[0])?.id ?? "climb") as Mode;
  const theme = path[1];
  const due = useStore((s) => s.puzzles.retry.filter((c) => c.due <= Date.now()).length);
  return (
    <>
      <div className="tabs">
        <Chips<Mode>
          label="Puzzle mode"
          value={mode}
          onChange={(m) => go(`puzzles/${m}`)}
          options={MODES.map((m) => ({
            id: m.id,
            name:
              m.id === "retry" && due ? (
                <>
                  Missed <b className="badge">{due}</b>
                </>
              ) : (
                m.name
              ),
          }))}
        />
      </div>
      {mode === "climb" && <Trainer key="climb" />}
      {mode === "themes" && (theme ? <Trainer key={theme} theme={theme} /> : <Themes />)}
      {mode === "rush" && <Rush />}
      {mode === "retry" && <Retry />}
    </>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="panel note bad" role="alert">
      <p>These puzzles didn't load. You may be offline. Puzzles you've opened before still work.</p>
      <button className="quiet" onClick={onRetry}>
        Try again
      </button>
    </section>
  );
}

/** Endless puzzles near your level. Themed ones don't count, since knowing the theme is a hint. */
function Trainer({ theme }: { theme?: string }) {
  const [puzzle, setPuzzle] = useState<PuzzleLike | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [delta, setDelta] = useState<number | null>(null);
  const rating = useStore((s) => Math.round(s.ratings.puzzle.r));
  const run = useStore((s) => s.puzzles.run);
  const autoNext = useStore((s) => s.settings.autoNext);
  const seenNow = useRef(new Set<string>());

  const next = useCallback(async () => {
    setDelta(null);
    try {
      const s = getState();
      const seen = new Set([...s.puzzles.seen, ...seenNow.current]);
      const p = await pickPuzzle(s.ratings.puzzle.r + (Math.random() - 0.5) * 160, seen, { theme });
      if (p) seenNow.current.add(p.id);
      setPuzzle(p);
      setStatus(p ? "ready" : "empty");
    } catch {
      setStatus("error");
    }
  }, [theme]);
  useEffect(() => void next(), [next]);

  // Fetch the neighbouring levels quietly, so the next stretch works underground.
  useEffect(() => {
    if (status !== "ready") return;
    void loadIndex().then(({ bands }) =>
      bands
        .filter((b) => Math.abs(b.from + 50 - getState().ratings.puzzle.r) < 260)
        .forEach((b) => void loadBand(b.from).catch(() => {})),
    );
  }, [status]);

  const verdict = useCallback(
    (ok: boolean, ms: number) => {
      if (!puzzle) return;
      const r = recordPuzzle(getState(), puzzle, ok, { rated: !theme, ms });
      setState(() => r.state);
      if (!theme) setDelta(r.delta);
    },
    [puzzle, theme],
  );

  if (status === "error") return <LoadError onRetry={() => void next()} />;
  if (status === "empty")
    return <p className="empty">No puzzles on this theme yet. Pick another one.</p>;

  return (
    <div className="split">
      {puzzle && status === "ready" ? (
        <PuzzleBoard key={puzzle.id} puzzle={puzzle} onVerdict={verdict}>
          {(p) => (
            <>
              <section className="panel lead">
                <h1>
                  {p.phase === "solved"
                    ? delta !== null && delta < 0
                      ? "There it is"
                      : "Solved"
                    : p.phase === "shown"
                      ? "Here's the idea"
                      : p.missed
                        ? "Not that one"
                        : p.onTrack
                          ? "Good move!"
                          : `${sideToMove(p.me)} to move`}
                </h1>
                <p>
                  {p.finished
                    ? themeText(puzzle) || "Nicely spotted."
                    : p.missed
                      ? "What does your opponent want to do next?"
                      : p.onTrack
                        ? "There's more. Find the next one."
                        : theme
                          ? `Theme: ${THEME_LABELS[theme] ?? theme}`
                          : "Find the best line."}
                </p>
                {!theme && <PuzzleTimer p={p} puzzle={puzzle} />}
                {p.finished ? (
                  <NextButton auto={autoNext && p.phase === "solved"} onNext={() => void next()} />
                ) : (
                  <PuzzleHelp p={p} />
                )}
              </section>
              <section className="panel stats">
                <div>
                  <strong>
                    {rating} {delta !== null && <Delta n={delta} />}
                  </strong>
                  <span>Puzzle rating</span>
                </div>
                <div>
                  <strong>{run}</strong>
                  <span>In a row</span>
                </div>
                <div>
                  <strong>{p.finished ? puzzle.rating : "?"}</strong>
                  <span>This puzzle</span>
                </div>
              </section>
              <Toggle
                label="Next puzzle by itself"
                on={autoNext}
                onChange={(v) =>
                  setState((s) => ({ ...s, settings: { ...s.settings, autoNext: v } }))
                }
              />
            </>
          )}
        </PuzzleBoard>
      ) : (
        <div className="stage">
          <div className="board-frame skeleton" />
        </div>
      )}
    </div>
  );
}

function NextButton({ auto, onNext }: { auto: boolean; onNext: () => void }) {
  const nextRef = useRef(onNext);
  useEffect(() => {
    nextRef.current = onNext;
  }, [onNext]);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => nextRef.current(), 1100);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button className="primary big" onClick={onNext} autoFocus>
      Next puzzle
    </button>
  );
}

function Themes() {
  const stats = useStore((s) => s.puzzles.themes);
  return (
    <div className="themes">
      <h1>Drill one idea</h1>
      <p>These don't touch your rating, because knowing the theme is half the answer.</p>
      {THEME_GROUPS.map((g) => (
        <section key={g.name}>
          <h2>{g.name}</h2>
          <div className="theme-grid">
            {g.themes.map(([id, label]) => {
              const [ok, tried] = stats[id] ?? [0, 0];
              return (
                <button key={id} onClick={() => go(`puzzles/themes/${id}`)}>
                  <strong>{label}</strong>
                  <span>
                    {tried ? `${Math.round((ok / tried) * 100)}% of ${tried}` : "New to you"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

const RUSH_MS = 180_000;

function Rush() {
  const best = useStore((s) => s.puzzles.rushBest);
  const [game, setGame] = useState<{ score: number; misses: number; ends: number } | null>(null);
  const [result, setResult] = useState<{ score: number; record: boolean } | null>(null);
  const [puzzle, setPuzzle] = useState<PuzzleLike | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const used = useRef(new Set<string>());

  const deal = useCallback(async (score: number) => {
    try {
      const seen = new Set([...getState().puzzles.seen, ...used.current]);
      const p = await pickPuzzle(500 + score * 45, seen);
      if (p) used.current.add(p.id);
      setPuzzle(p);
    } catch {
      setError(true);
    }
  }, []);

  const finish = useCallback((score: number) => {
    const record = score > getState().puzzles.rushBest;
    if (record) setState((s) => ({ ...s, puzzles: { ...s.puzzles, rushBest: score } }));
    setResult({ score, record });
    setGame(null);
    setPuzzle(null);
    play(record ? "win" : "draw");
  }, []);

  useEffect(() => {
    if (!game) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= game.ends) finish(game.score);
    }, 100);
    return () => clearInterval(id);
  }, [game, finish]);

  const start = () => {
    setError(false);
    setResult(null);
    setNow(Date.now());
    setGame({ score: 0, misses: 0, ends: Date.now() + RUSH_MS });
    void deal(0);
  };

  const verdict = (ok: boolean) => {
    if (!game || !puzzle) return;
    setState((s) => recordPuzzle(s, puzzle, ok, { rated: false }).state);
    const score = game.score + (ok ? 1 : 0);
    const misses = game.misses + (ok ? 0 : 1);
    if (misses >= 3) return finish(score);
    setGame({ ...game, score, misses });
    setTimeout(() => void deal(score), ok ? 250 : 450);
  };

  if (error) return <LoadError onRetry={start} />;
  if (!game)
    return (
      <section className="panel rush-intro">
        <h1>{result ? `${result.score} solved` : "Three minutes. Three misses."}</h1>
        <p>
          {result
            ? result.record
              ? "A new personal best. Look at you go."
              : `Your best is ${best}. It's getting nervous.`
            : "They start easy and get nasty. Solve as many as you can before your stop."}
        </p>
        <button className="primary big" onClick={start}>
          {result ? "Again" : "Start the clock"}
        </button>
        {!result && best > 0 && <p>Your best: {best}</p>}
      </section>
    );
  return (
    <div className="split">
      {puzzle ? (
        <PuzzleBoard key={puzzle.id} puzzle={puzzle} onVerdict={verdict}>
          {(p) => (
            <section className="panel rush">
              <time className={`clock${game.ends - now < 20_000 ? " low" : ""}`}>
                {clockText(game.ends - now)}
              </time>
              <strong className="score">{game.score}</strong>
              <span className="strikes" aria-label={`${game.misses} of 3 misses`}>
                {[0, 1, 2].map((i) => (
                  <i key={i} className={i < game.misses ? "used" : ""} />
                ))}
              </span>
              <p>{sideToMove(p.me)} to move</p>
            </section>
          )}
        </PuzzleBoard>
      ) : (
        <div className="stage">
          <div className="board-frame skeleton" />
        </div>
      )}
    </div>
  );
}

function Retry() {
  const cards = useStore((s) => s.puzzles.retry);
  const [current, setCurrent] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const due = cards.filter((c) => c.due <= Date.now()).sort((a, b) => a.due - b.due);
  const [card, setCard] = useState<RetryCard | null>(due[0] ?? null);

  if (!card) {
    const next = cards.reduce<number | null>((m, c) => Math.min(m ?? Infinity, c.due), null);
    return (
      <section className="panel rush-intro">
        <h1>{cards.length ? "All caught up" : "Nothing missed yet"}</h1>
        <p>
          {next
            ? `The next one comes back on ${new Date(next).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}.`
            : "Puzzles you miss, and blunders from your own games, land here. They come back after 1, 3, 7 and 21 days until they stick."}
        </p>
        <button className="primary" onClick={() => go("puzzles")}>
          Solve new ones
        </button>
      </section>
    );
  }
  return (
    <div className="split">
      <PuzzleBoard
        key={card.id + (current ?? "")}
        puzzle={card}
        onVerdict={(ok) => {
          setDone(true);
          setState((s) => {
            const r = reviewCard(s, card.id, ok);
            const day = dayKey();
            const [a, b] = r.puzzles.days[day] ?? [0, 0];
            const days = {
              ...r.puzzles.days,
              [day]: [a + (ok ? 1 : 0), b + 1] as [number, number],
            };
            return { ...r, puzzles: { ...r.puzzles, days } };
          });
        }}
      >
        {(p) => (
          <section className="panel lead">
            <h1>
              {p.finished
                ? "Filed away"
                : p.missed
                  ? "Not that one"
                  : p.onTrack
                    ? "Good move! What's next?"
                    : `${sideToMove(p.me)} to move`}
            </h1>
            <p>
              {card.source === "game"
                ? "This is from your own game. You played something else. What should it have been?"
                : p.finished
                  ? themeText(card)
                  : "You missed this one before. Not this time."}
            </p>
            {p.finished && done ? (
              <button
                className="primary big"
                onClick={() => {
                  setDone(false);
                  setCurrent(card.id);
                  setCard(due.find((c) => c.id !== card.id) ?? null);
                }}
              >
                {due.length ? "Next" : "Finish"}
              </button>
            ) : (
              <PuzzleHelp p={p} />
            )}
          </section>
        )}
      </PuzzleBoard>
    </div>
  );
}
