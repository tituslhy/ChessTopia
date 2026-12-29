import { Component, useEffect, type ReactNode } from "react";
import { PieceDefs } from "./components/Piece";
import { Icon } from "./components/ui";
import { useRoute } from "./lib/router";
import { didSaveFail, setState, useStore } from "./lib/store";
import { applyRoom, useScheme } from "./lib/themes";
import { Play } from "./pages/Play";
import { Progress } from "./pages/Progress";
import { Puzzles } from "./pages/Puzzles";
import { Review } from "./pages/Review";
import { StylePage } from "./pages/StylePage";
import { Today } from "./pages/Today";

const NAV = [
  ["today", "Today"],
  ["play", "Play"],
  ["puzzles", "Puzzles"],
  ["progress", "Progress"],
  ["style", "Style"],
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

/** On wide screens the switch sits in the side rail. On a phone it's at the top of Style. */
function ModeSwitch() {
  const light = useScheme(useStore((s) => s.settings.mode)) === "light";
  return (
    <button
      className="mode-switch"
      aria-label={light ? "Switch to dark" : "Switch to light"}
      onClick={() =>
        setState((s) => ({ ...s, settings: { ...s.settings, mode: light ? "dark" : "light" } }))
      }
    >
      <Icon name={light ? "moon" : "sun"} />
      <span>{light ? "Dark" : "Light"}</span>
    </button>
  );
}

export function App() {
  const [page = "today", ...rest] = useRoute();
  const room = useStore((s) => s.style.room);
  const saveFailed = useStore(() => didSaveFail());
  const mode = useStore((s) => s.settings.mode);
  useEffect(() => applyRoom(room, mode), [room, mode]);
  const tab = page === "review" ? "progress" : page;
  return (
    <>
      <PieceDefs />
      <nav aria-label="Main">
        <a className="brand" href="#/today">
          ChessTopia
        </a>
        {NAV.map(([id, name]) => (
          <a key={id} href={`#/${id}`} aria-current={tab === id ? "page" : undefined}>
            <Icon name={id} />
            <span>{name}</span>
          </a>
        ))}
        <ModeSwitch />
      </nav>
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
          ) : page === "progress" ? (
            <Progress show={rest[0]} />
          ) : page === "review" ? (
            <Review id={rest[0]} />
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
