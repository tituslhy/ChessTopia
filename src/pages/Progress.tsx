import { useMemo, useState } from "react";
import { BotFace } from "../components/BotFace";
import { RatingChart } from "../components/RatingChart";
import { Delta } from "../components/ui";
import { botById, TEMPERAMENTS, type Temperament } from "../lib/bots";
import { THEME_LABELS } from "../lib/puzzles";
import { SETTLED_RD } from "../lib/rating";
import { go } from "../lib/router";
import { RATING_NAMES, ratingKey, strongestPool, useStore, type RatingKey } from "../lib/store";
import { POOLS, tcLabel } from "../lib/time";

const KEYS: RatingKey[] = ["puzzle", ...POOLS, "chess960"];
const nameOf = (k: RatingKey) => RATING_NAMES[k];

export function Progress() {
  const s = useStore((x) => x);
  const [key, setKey] = useState<RatingKey>(() => {
    const pool = strongestPool(s);
    return s.ratings[pool].games > 0 ? pool : "puzzle";
  });
  const points = useMemo(
    () => s.history.filter((h) => h.key === key).slice(-200),
    [s.history, key],
  );
  const styles = (Object.keys(TEMPERAMENTS) as Temperament[]).map((id) => {
    const games = s.games.filter((g) => botById(g.botId).temperament === id);
    const wins = games.filter((g) => g.result === "win").length;
    const draws = games.filter((g) => g.result === "draw").length;
    return { id, n: games.length, wins, draws, losses: games.length - wins - draws };
  });
  const themes = Object.entries(s.puzzles.themes)
    .filter(([id, [, n]]) => THEME_LABELS[id] && n >= 3)
    .map(([id, [ok, n]]) => ({ id, pct: Math.round((ok / n) * 100), n }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 6);
  const r = s.ratings[key];

  return (
    <div className="progress-page">
      <h1>Your ratings</h1>
      <div className="ratings" role="group" aria-label="Choose a rating">
        {KEYS.map((k) => (
          <button key={k} aria-pressed={k === key} onClick={() => setKey(k)}>
            <span>{nameOf(k)}</span>
            <strong>
              {Math.round(s.ratings[k].r)}
              {s.ratings[k].rd > SETTLED_RD && <sup>?</sup>}
            </strong>
            <small>
              {s.ratings[k].games} {k === "puzzle" ? "puzzles" : "games"}
            </small>
          </button>
        ))}
      </div>
      <section className="panel">
        <div className="stats four">
          {(
            [
              ["Now", r.r],
              ["Peak", r.peak],
              ["Started at", r.start],
              ["Lowest", r.low],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <strong>{Math.round(value)}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <RatingChart key={key} points={points} name={nameOf(key)} />
        <p className="fine">
          {r.rd > SETTLED_RD
            ? `Still settling: your true level is probably within ${Math.round(r.rd * 1.96)} points of this. Each result moves it a lot, up or down, and the swings shrink as you play.`
            : `Settled to within about ${Math.round(r.rd * 1.96)} points.`}{" "}
          Beating someone at your own level gains as much as losing costs. You gain less for beating
          a much weaker bot, and lose less to a much stronger one.
        </p>
      </section>

      <div className="columns">
        <section className="panel">
          <h2>Against each style</h2>
          <table>
            <thead>
              <tr>
                <th>Style</th>
                <th>Won</th>
                <th>Drawn</th>
                <th>Lost</th>
              </tr>
            </thead>
            <tbody>
              {styles.map((x) => (
                <tr key={x.id} className={x.n ? "" : "none"}>
                  <th scope="row">{TEMPERAMENTS[x.id].label}s</th>
                  <td>{x.wins}</td>
                  <td>{x.draws}</td>
                  <td>{x.losses}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Weakest themes</h2>
          {themes.length ? (
            <ul className="weak">
              {themes.map((t) => (
                <li key={t.id}>
                  <button onClick={() => go(`puzzles/themes/${t.id}`)}>
                    <span>{THEME_LABELS[t.id]}</span>
                    <progress max={100} value={t.pct} aria-hidden="true" />
                    <b>{t.pct}%</b>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">
              Solve a few more puzzles and the ideas you miss most show up here.
            </p>
          )}
        </section>
      </div>

      <section className="panel">
        <h2>Recent games</h2>
        {s.games.length ? (
          <ul className="games">
            {s.games.slice(0, 40).map((g) => (
              <li key={g.id}>
                <button onClick={() => go(`review/${g.id}`)}>
                  <BotFace bot={botById(g.botId)} size={40} />
                  <span>
                    <strong>
                      {g.result === "win" ? "Beat" : g.result === "loss" ? "Lost to" : "Drew with"}{" "}
                      {botById(g.botId).name}
                    </strong>
                    <small>
                      {tcLabel(g.tc)} {RATING_NAMES[ratingKey(g)].toLowerCase()} · {g.reason} ·{" "}
                      {new Date(g.at).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                      })}
                    </small>
                  </span>
                  {g.delta !== undefined ? <Delta n={g.delta} /> : <small>practice</small>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            No games yet. <a href="#/play">Pick a fight</a>
          </p>
        )}
      </section>
    </div>
  );
}
