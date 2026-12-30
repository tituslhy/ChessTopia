import { Component, useEffect, type ReactNode } from "react";
import { PieceDefs } from "./components/Piece";
import { Icon } from "./components/ui";
import { UpdateNote } from "./components/UpdateNote";
import { fileReview } from "./lib/results";
import { finishedReview } from "./lib/review";
import { useReviewJob } from "./lib/reviewJobs";
import { useRoute } from "./lib/router";
import { didSaveFail, setState, useStore } from "./lib/store";
import { applyRoom, useScheme } from "./lib/themes";
import { Games } from "./pages/Games";
import { Play } from "./pages/Play";
import { Progress } from "./pages/Progress";
import { Puzzles } from "./pages/Puzzles";
import { Review } from "./pages/Review";
import { StylePage } from "./pages/StylePage";
import { Today } from "./pages/Today";

const NAV = [
  ["today", "Today"],
  ["play", "Play"],
  ["games", "Games"],
  ["puzzles", "Puzzles"],
  ["progress", "Progress"],
] as const;

class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="panel note bad" role="alert">
        <p>Something broke on this screen. Your ratings and games are safe.</p>
        <button className="quiet" onClick={() => this.setState({ failed: false })}>
          Try again
        </button>
      </section>
    );
  }
}

function SoundSwitch() {
  const sound = useStore((s) => s.settings.sound);
  const label = sound ? "Mute sound" : "Enable sound";
  return (
    <button
      className="icon-button"
      title={label}
      aria-label={label}
      onClick={() =>
        setState((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }))
      }
    >
      <Icon name={sound ? "sound" : "muted"} />
    </button>
  );
}

function ModeSwitch() {
  const light = useScheme(useStore((s) => s.settings.mode)) === "light";
  const label = light ? "Switch to dark" : "Switch to light";
  return (
    <button
      className="icon-button"
      title={label}
      aria-label={label}
      onClick={() =>
        setState((s) => ({ ...s, settings: { ...s.settings, mode: light ? "dark" : "light" } }))
      }
    >
      <Icon name={light ? "moon" : "sun"} />
    </button>
  );
}

/** Goes through finished games in the background, whichever page you're on. */
function MistakeFinder() {
  const due = useStore((s) => s.games.find((g) => g.practice === "due"));
  const { failed } = useReviewJob(due);
  const review = due && finishedReview(due);
  useEffect(() => {
    if (review) setState((s) => fileReview(s, due, review));
    // Give up on this game, or a broken engine would be tried forever. Its review page still can.
    else if (due && failed)
      setState((s) => ({
        ...s,
        games: s.games.map((g) => (g.id === due.id ? { ...g, practice: undefined } : g)),
      }));
  }, [due, review, failed]);
  return null;
}

export function App() {
  const [page = "today", ...rest] = useRoute();
  const room = useStore((s) => s.style.room);
  const saveFailed = useStore(() => didSaveFail());
  const mode = useStore((s) => s.settings.mode);
  useEffect(() => applyRoom(room, mode), [room, mode]);
  const playing = useStore((s) => s.live !== null);
  const tab = page === "review" ? "games" : page;
  return (
    <>
      <PieceDefs />
      <MistakeFinder />
      <UpdateNote quiet={(page === "play" && playing) || rest[0] === "rush"} />
      <header className="topbar">
        <div className="bar">
          <a className="brand" href="#/today">
            <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M8 2l6 4 5-3-1 4c7 3 10 10 10 18h-9c3-4 3-7 2-10-1 5-8 6-9 10H5c1-6 9-8 11-13l-7 5-2-1-2 2-3-4 7-8zm2 7-2 2h3l1-2zM5 27h23l2 4H3z"
              />
            </svg>
            ChessTopia
          </a>
          <nav aria-label="Main">
            {NAV.map(([id, name]) => (
              <a key={id} href={`#/${id}`} aria-current={tab === id ? "page" : undefined}>
                <Icon name={id} />
                <span>{name}</span>
              </a>
            ))}
          </nav>
          <div className="tools">
            <SoundSwitch />
            <ModeSwitch />
            <a
              className="icon-button"
              href="#/style"
              title="Style"
              aria-label="Style"
              aria-current={tab === "style" ? "page" : undefined}
            >
              <Icon name="style" />
            </a>
          </div>
        </div>
      </header>
      <main>
        {saveFailed && (
          <section className="panel note bad" role="alert">
            <p>
              This browser's storage is full, so new results aren't being saved. Save a backup from
              Style.
            </p>
          </section>
        )}
        <Catch key={page + rest.join("/")}>
          {page === "play" ? (
            <Play />
          ) : page === "puzzles" ? (
            <Puzzles path={rest} />
          ) : page === "games" ? (
            <Games />
          ) : page === "progress" ? (
            <Progress show={rest[0]} />
          ) : page === "review" ? (
            <Review id={rest[0]} at={rest[1] ? Number(rest[1]) : undefined} />
          ) : page === "style" ? (
            <StylePage />
          ) : (
            <Today />
          )}
        </Catch>
      </main>
    </>
  );
}
