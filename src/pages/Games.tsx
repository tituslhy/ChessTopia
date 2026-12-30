import { useState } from "react";
import { GameList } from "../components/GameList";
import { Chips, Icon } from "../components/ui";
import { go } from "../lib/router";
import { RATING_NAMES, ratingKey, useStore, type GameRecord, type RatingKey } from "../lib/store";

type Result = "all" | GameRecord["result"];
type Format = "all" | RatingKey;
const PAGE = 30;

export function Games() {
  const games = useStore((s) => s.games);
  const [result, setResult] = useState<Result>("all");
  const [format, setFormat] = useState<Format>("all");
  const [shown, setShown] = useState(PAGE);
  const formats = (Object.keys(RATING_NAMES) as RatingKey[]).filter((k) =>
    games.some((g) => ratingKey(g) === k),
  );
  const inFormat = games.filter((g) => format === "all" || ratingKey(g) === format);
  const list = inFormat.filter((g) => result === "all" || g.result === result);
  const count = (r: GameRecord["result"]) => inFormat.filter((g) => g.result === r).length;
  return (
    <div className="progress-page games-page">
      <h1>
        <Icon name="games" /> Your games
      </h1>
      {games.length ? (
        <>
          <div className="filters">
            <Chips<Result>
              label="Result"
              value={result}
              onChange={(r) => (setResult(r), setShown(PAGE))}
              options={[
                { id: "all", name: `All ${inFormat.length}` },
                { id: "win", name: `Wins ${count("win")}` },
                { id: "loss", name: `Losses ${count("loss")}` },
                { id: "draw", name: `Draws ${count("draw")}` },
              ]}
            />
            {formats.length > 1 && (
              <Chips<Format>
                label="Format"
                value={format}
                onChange={(f) => (setFormat(f), setShown(PAGE))}
                options={[
                  { id: "all", name: "Any format" },
                  ...formats.map((k) => ({ id: k, name: RATING_NAMES[k] })),
                ]}
              />
            )}
          </div>
          <section className="panel">
            {list.length ? (
              <GameList games={list.slice(0, shown)} />
            ) : (
              <p className="empty">No games like that yet.</p>
            )}
            {list.length > shown && (
              <button className="quiet" onClick={() => setShown(shown + PAGE)}>
                Show more
              </button>
            )}
          </section>
        </>
      ) : (
        <section className="panel">
          <p className="empty">Every game you finish is kept here, ready to look back on.</p>
          <button className="primary" onClick={() => go("play")}>
            Play a bot
          </button>
        </section>
      )}
    </div>
  );
}
