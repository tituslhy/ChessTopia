import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  AnalyseButton,
  PuzzleBoard,
  PuzzleHelp,
  PuzzleTimer,
  sideToMove,
  type PuzzleState,
} from "../components/PuzzleBoard";
import { Chips, Delta, Icon, Toggle } from "../components/ui";
import { loadBand, loadIndex, pickPuzzle, THEME_GROUPS, THEME_LABELS } from "../lib/puzzles";
import { recordPuzzle, removeCard, reviewCard, type PuzzleLike } from "../lib/results";
import { go } from "../lib/router";
import { play } from "../lib/sound";
import { getState, setState, useStore, type RetryCard } from "../lib/store";
import { clockText, dayKey } from "../lib/time";

type Mode = "climb" | "themes" | "rush" | "retry";
const MODES: { id: Mode; name: string }[] = [
  { id: "climb", name: "Endless" },
  { id: "themes", name: "Themes" },
  { id: "rush", name: "Rush" },
  { id: "retry", name: "Mistakes" },
];

const themeText = (p: PuzzleLike) =>
  p.themes
    .map((t) => THEME_LABELS[t])
    .filter(Boolean)
    .join(", ");

export function Puzzles({ path }: { path: string[] }) {
  const mode = (MODES.find((m) => m.id === path[0])?.id ?? "climb") as Mode;
  const theme = path[1];
  return (
    <>
      {mode === "climb" && <Trainer key="climb" />}
      {mode === "themes" && (theme ? <Trainer key={theme} theme={theme} /> : <Themes />)}
      {mode === "rush" && <Rush />}
      {mode === "retry" && <Retry />}
    </>
  );
}

function Modes({ mode }: { mode: Mode }) {
  const due = useStore((s) => s.puzzles.retry.filter((c) => c.due <= Date.now()).length);
  return (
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
                Mistakes <b className="badge">{due}</b>
              </>
            ) : (
              m.name
            ),
        }))}
      />
    </div>
  );
}

function ModePage({ mode, children }: { mode: Mode; children: ReactNode }) {
  return (
    <div className="mode-page">
      <Modes mode={mode} />
      {children}
    </div>
  );
}

function Turn({ side, label }: { side: "w" | "b"; label: string }) {
  return (
    <div className="seat turn">
      <i className={side === "w" ? "white-side" : "black-side"} />
      You play {sideToMove(side)} <small>{label}</small>
    </div>
  );
}

function Loading({ mode }: { mode: Mode }) {
  return (
    <div className="stage">
      <Modes mode={mode} />
      <div className="board-frame skeleton" role="status">
        Loading puzzle…
      </div>
    </div>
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

  const mode = theme ? "themes" : "climb";
  if (status === "error")
    return (
      <ModePage mode={mode}>
        <LoadError onRetry={() => void next()} />
      </ModePage>
    );
  if (status === "empty")
    return (
      <ModePage mode={mode}>
        <p className="empty">No puzzles on this theme yet. Pick another one.</p>
      </ModePage>
    );

  return (
    <div className="match puzzle-match">
      {puzzle && status === "ready" ? (
        <PuzzleBoard
          header={<Modes mode={mode} />}
          footer={(p) => <Turn side={p.me} label={theme ? "Unrated practice" : "Rated puzzle"} />}
          key={puzzle.id}
          puzzle={puzzle}
          onVerdict={verdict}
        >
          {(p) => (
            <>
              <div className="training-title">
                <Icon name="puzzles" />
                {theme ? (THEME_LABELS[theme] ?? theme) : "Endless puzzles"}
              </div>
              <Feedback p={p} theme={theme} recovered={delta !== null && delta < 0} />
              {!theme && (
                <div className="timing">
                  {p.verdict && !p.verdict.solved ? (
                    <small>Time stopped after your first attempt.</small>
                  ) : (
                    <PuzzleTimer p={p} puzzle={puzzle} />
                  )}
                </div>
              )}
              <div className="answers">
                {p.finished ? (
                  <>
                    <AnalyseButton p={p} />
                    <NextButton
                      auto={autoNext && p.phase === "solved" && !p.analysed}
                      onNext={() => void next()}
                    />
                  </>
                ) : (
                  <PuzzleHelp p={p} />
                )}
              </div>
              {p.finished && themeText(puzzle) && <p className="fine">{themeText(puzzle)}</p>}
              <section className="stats">
                <div>
                  <strong>
                    {rating} {delta !== null && <Delta n={delta} />}
                  </strong>
                  <span>Puzzle rating</span>
                </div>
                <div>
                  <strong>{run}</strong>
                  <span>Streak</span>
                </div>
                <div>
                  <strong>{p.finished ? puzzle.rating : "?"}</strong>
                  <span>This puzzle</span>
                </div>
              </section>
              <Toggle
                label="Automatically start the next puzzle"
                on={autoNext}
                onChange={(v) =>
                  setState((s) => ({ ...s, settings: { ...s.settings, autoNext: v } }))
                }
              />
            </>
          )}
        </PuzzleBoard>
      ) : (
        <Loading mode={mode} />
      )}
    </div>
  );
}

function Feedback({ p, theme, recovered }: { p: PuzzleState; theme?: string; recovered: boolean }) {
  let title = `${sideToMove(p.me)} to move`;
  let prompt = theme
    ? `Look for ${(THEME_LABELS[theme] ?? theme).toLowerCase()}.`
    : "Find the best line.";
  if (p.phase === "solved") {
    title = recovered ? "There it is" : "Solved";
    prompt = "You found the whole line.";
  } else if (p.phase === "shown") {
    title = "Here's the idea";
    prompt = "Follow the moves on the board.";
  } else if (p.missed) {
    title = "Not that one";
    prompt = "What does your opponent want to do next?";
  } else if (p.onTrack) {
    title = "Good move!";
    prompt = "There's more. Find the next one.";
  }
  return (
    <div className="prompt" role="status">
      <h1>{title}</h1>
      <p>{prompt}</p>
    </div>
  );
}

function NextButton({ auto, onNext }: { auto: boolean; onNext: () => void }) {
  const nextRef = useRef(onNext);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    nextRef.current = onNext;
  }, [onNext]);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => nextRef.current(), 1100);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button className="primary" onClick={onNext} ref={button}>
      Next puzzle
    </button>
  );
}

function Themes() {
  const stats = useStore((s) => s.puzzles.themes);
  return (
    <ModePage mode="themes">
      <div className="themes">
        <h1>Practise a theme</h1>
        <p>Choose a pattern to practise. Your rating stays the same.</p>
        {THEME_GROUPS.map((g) => (
          <section className="panel" key={g.name}>
            <h2>{g.name}</h2>
            <div className="theme-grid">
              {g.themes.map(([id, label]) => {
                const [ok, tried] = stats[id] ?? [0, 0];
                return (
                  <button key={id} onClick={() => go(`puzzles/themes/${id}`)}>
                    <strong>{label}</strong>
                    <progress aria-label={label} value={ok} max={tried || 1} />
                    <span>
                      {tried
                        ? `${ok} of ${tried} · ${Math.round((ok / tried) * 100)}%`
                        : "New to you"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </ModePage>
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

  if (error)
    return (
      <ModePage mode="rush">
        <LoadError onRetry={start} />
      </ModePage>
    );
  if (!game)
    return (
      <ModePage mode="rush">
        <section className="panel rush-intro">
          <Icon name="timer" />
          <h1>{result ? `${result.score} solved` : "Three minutes. Three misses."}</h1>
          <p>
            {result
              ? result.record
                ? "A new personal best. Look at you go."
                : `Your best is ${best}.`
              : "Solve as many as you can. The puzzles get harder as you go."}
          </p>
          <button className="primary big" onClick={start}>
            {result ? "Again" : "Start the clock"}
          </button>
          {!result && best > 0 && <p>Personal best · {best}</p>}
        </section>
      </ModePage>
    );
  return (
    <div className="match puzzle-match">
      {puzzle ? (
        <PuzzleBoard
          key={puzzle.id}
          puzzle={puzzle}
          onVerdict={verdict}
          header={<Modes mode="rush" />}
          footer={() => (
            <div className="seat rush">
              <time className={`clock${game.ends - now < 20_000 ? " low" : ""}`}>
                {clockText(game.ends - now)}
              </time>
              <strong className="score">{game.score} solved</strong>
              <span className="strikes" role="img" aria-label={`${game.misses} of 3 misses`}>
                {[0, 1, 2].map((i) => (
                  <i key={i} className={i < game.misses ? "used" : ""} />
                ))}
              </span>
            </div>
          )}
        >
          {(p) => (
            <>
              <div className="training-title">
                <Icon name="timer" />
                Puzzle rush
              </div>
              <div className="prompt" role="status">
                <h1>
                  {p.wrong ? "Missed" : p.finished ? "Solved" : sideToMove(p.me) + " to move"}
                </h1>
                <p>
                  {p.onTrack
                    ? "Good move! Keep going."
                    : "Find the best line before time runs out."}
                </p>
              </div>
              <div className="stats">
                <div>
                  <strong>{game.score}</strong>
                  <span>Solved</span>
                </div>
                <div>
                  <strong>{game.misses} / 3</strong>
                  <span>Misses</span>
                </div>
                <div>
                  <strong>{best}</strong>
                  <span>Best</span>
                </div>
              </div>
            </>
          )}
        </PuzzleBoard>
      ) : (
        <Loading mode="rush" />
      )}
    </div>
  );
}

type Pile = RetryCard["source"];

/** Your own mistakes first; puzzles you got wrong are the other pile. */
function Piles({ pile, onPick }: { pile: Pile; onPick: (p: Pile) => void }) {
  const cards = useStore((s) => s.puzzles.retry);
  const name = (id: Pile, label: string) => {
    const due = cards.filter((c) => c.source === id && c.due <= Date.now()).length;
    return { id, name: due ? `${label} (${due})` : label };
  };
  return (
    <Chips<Pile>
      label="Which mistakes"
      value={pile}
      onChange={onPick}
      options={[name("game", "Your games"), name("puzzle", "Missed puzzles")]}
    />
  );
}

function SaveMistakes() {
  const on = useStore((s) => s.settings.saveMistakes);
  return (
    <Toggle
      label="Make puzzles from my games"
      hint="Up to three clear mistakes after every game"
      on={on}
      onChange={(saveMistakes) =>
        setState((s) => ({ ...s, settings: { ...s.settings, saveMistakes } }))
      }
    />
  );
}

function Retry() {
  const [pile, setPile] = useState<Pile>(() => {
    const due = getState().puzzles.retry.filter((c) => c.due <= Date.now());
    return due.length && due.every((c) => c.source === "puzzle") ? "puzzle" : "game";
  });
  return <PileOf key={pile} pile={pile} onPick={setPile} />;
}

function PileOf({ pile, onPick }: { pile: Pile; onPick: (p: Pile) => void }) {
  const all = useStore((s) => s.puzzles.retry);
  const cards = all.filter((c) => c.source === pile);
  const [current, setCurrent] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const due = cards.filter((c) => c.due <= Date.now()).sort((a, b) => a.due - b.due);
  const [picked, setCard] = useState<RetryCard | null>(due[0] ?? null);
  // Puzzles from a game that has only just finished turn up while this page is open.
  if (!picked && due[0]) setCard(due[0]);
  const card = picked;
  const next = () => {
    setDone(false);
    setCurrent(card?.id ?? null);
    setCard(due.find((c) => c.id !== card?.id) ?? null);
  };

  if (!card) {
    const soonest = cards.reduce<number | null>((m, c) => Math.min(m ?? Infinity, c.due), null);
    return (
      <ModePage mode="retry">
        <section className="panel rush-intro">
          <Piles pile={pile} onPick={onPick} />
          <Icon name="undo" />
          <h1>
            {cards.length
              ? "All caught up"
              : pile === "game"
                ? "No mistakes yet"
                : "Nothing missed yet"}
          </h1>
          <p>
            {soonest
              ? `The next one comes back on ${new Date(soonest).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}.`
              : `${pile === "game" ? "Play a game, and your clearest mistakes become puzzles here." : "Puzzles you get wrong appear here."} They come back after 1, 3, 7 and 21 days until they stick.`}
          </p>
          <button className="primary" onClick={() => go("puzzles")}>
            Solve new ones
          </button>
          {pile === "game" && <SaveMistakes />}
        </section>
      </ModePage>
    );
  }
  return (
    <div className="match puzzle-match">
      <PuzzleBoard
        header={<Modes mode="retry" />}
        footer={(p) => (
          <Turn side={p.me} label={card.source === "game" ? "From your game" : "Missed puzzle"} />
        )}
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
          <>
            <div className="training-title">
              <Icon name="undo" />
              Practise your mistakes
            </div>
            <Piles pile={pile} onPick={onPick} />
            <div className="prompt" role="status">
              <h1>
                {p.finished
                  ? "Filed away"
                  : p.missed
                    ? "Not that one"
                    : p.onTrack
                      ? "Good move!"
                      : `${sideToMove(p.me)} to move`}
              </h1>
              <p>
                {p.finished
                  ? "Your practice list is up to date."
                  : card.source === "game"
                    ? "Find the better move from your game."
                    : "You missed this one before. Try it again."}
              </p>
            </div>
            <div className="answers">
              {p.finished && done ? (
                <>
                  <AnalyseButton p={p} />
                  <button className="primary" onClick={next}>
                    {due.length ? "Next" : "Finish"}
                  </button>
                </>
              ) : (
                <PuzzleHelp p={p} />
              )}
            </div>
            <button
              className="quiet"
              onClick={() => {
                setState((s) => removeCard(s, card.id));
                next();
              }}
            >
              Remove this puzzle
            </button>
            {pile === "game" && <SaveMistakes />}
            {p.finished && themeText(card) && <p className="fine">{themeText(card)}</p>}
          </>
        )}
      </PuzzleBoard>
    </div>
  );
}
