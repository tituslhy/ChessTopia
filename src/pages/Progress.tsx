import { useMemo, useState } from "react";
import { BotFace } from "../components/BotFace";
import { RatingChart } from "../components/RatingChart";
import { Delta, Icon } from "../components/ui";
import { botById, TEMPERAMENTS, type Temperament } from "../lib/bots";
import { THEME_LABELS } from "../lib/puzzles";
import { MIN_RATING, SETTLED_RD } from "../lib/rating";
import { setLevels, undoLevels } from "../lib/results";
import { go } from "../lib/router";
import {
  RATING_NAMES,
  ratingKey,
  strongestPool,
  getState,
  setState,
  useStore,
  type RatingKey,
  type State,
} from "../lib/store";
import { POOLS, tcLabel } from "../lib/time";

const KEYS: RatingKey[] = ["puzzle", ...POOLS, "chess960"];
const nameOf = (k: RatingKey) => RATING_NAMES[k];

/** For when ratings started in the wrong place, such as bullet beginning as high as blitz. */
function LevelForm({ of }: { of: RatingKey }) {
  const now = useStore((s) => Math.round(s.ratings[of].r));
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [keys, setKeys] = useState<RatingKey[]>([]);
  const [undo, setUndo] = useState<{ keys: RatingKey[]; before: State } | null>(null);
  const level = Number(text);
  const ok = keys.length > 0 && Number.isInteger(level) && level >= MIN_RATING && level <= 3200;
  const all = keys.length === KEYS.length;
  if (!open)
    return (
      <div className="row">
        <button
          className="restart"
          onClick={() => (setText(String(now)), setKeys([of]), setUndo(null), setOpen(true))}
        >
          <Icon name="undo" /> Start again from…
        </button>
        {undo && (
          <button
            className="quiet"
            onClick={() => (setState((s) => undoLevels(s, undo.keys, undo.before)), setUndo(null))}
          >
            <Icon name="undo" /> Undo
          </button>
        )}
      </div>
    );
  return (
    <form
      className="level"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        setUndo({ keys, before: getState() });
        setState((s) => setLevels(s, keys, level));
        setOpen(false);
      }}
    >
      <label>
        Start again from
        <input
          type="number"
          inputMode="numeric"
          min={MIN_RATING}
          max={3200}
          step={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="which" role="group" aria-label="Which ratings">
        <button
          type="button"
          className="chip"
          aria-pressed={all}
          onClick={() => setKeys(all ? [] : KEYS)}
        >
          All
        </button>
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            className="chip"
            aria-pressed={keys.includes(k)}
            onClick={() => setKeys(keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k])}
          >
            {nameOf(k)}
          </button>
        ))}
      </div>
      <div className="row">
        <button className="primary" disabled={!ok}>
          {ok
            ? `Set ${keys.length === 1 ? nameOf(keys[0]) : `${keys.length} ratings`} to ${level}`
            : "Pick a number and a rating"}
        </button>
        <button type="button" className="quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <p className="fine">
        The ones you pick get a new start, peak, lowest and chart. The rest don't change, and your
        games all stay.
      </p>
    </form>
  );
}

export function Progress({ show }: { show?: string }) {
  const s = useStore((x) => x);
  const [key, setKey] = useState<RatingKey>(() => {
    if (KEYS.includes(show as RatingKey)) return show as RatingKey;
    const pool = strongestPool(s);
    return s.ratings[pool].games > 0 ? pool : "puzzle";
  });
  const since = s.ratings[key].since;
  const points = useMemo(
    () => s.history.filter((h) => h.key === key && h.t >= (since ?? 0)).slice(-200),
    [s.history, key, since],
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
      <h1>
        <Icon name="progress" /> Your ratings
      </h1>
      <div className="ratings" role="group" aria-label="Choose a rating">
        {KEYS.map((k) => (
          <button key={k} aria-pressed={k === key} onClick={() => setKey(k)}>
            <span>{nameOf(k)}</span>
            <strong>
              {Math.round(s.ratings[k].r)}
              {s.ratings[k].rd > SETTLED_RD && <sup>?</sup>}
            </strong>
            <small>
              {s.ratings[k].games} {k === "puzzle" ? "puzzle" : "game"}
              {s.ratings[k].games !== 1 && "s"}
            </small>
          </button>
        ))}
      </div>
      <section className="panel trend">
        <h2>{nameOf(key)} rating</h2>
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
        <details>
          <summary>How this rating works</summary>
          <p className="fine">
            {r.rd > SETTLED_RD
              ? `This rating is still settling. Your true level is probably within ${Math.round(r.rd * 1.96)} points of this. Each result moves it a lot, up or down, and the swings shrink as you play.`
              : `Settled to within about ${Math.round(r.rd * 1.96)} points.`}{" "}
            Beating someone at your own level gains as much as losing costs. You gain less for
            beating a much weaker bot, and lose less to a much stronger one.
          </p>
        </details>
        <LevelForm of={key} />
      </section>

      <div className="columns">
        <section className="panel">
          <h2>Against each style</h2>
          {!s.games.length ? (
            <p className="empty">
              After your first game, compare how you do against attackers, traders and other styles.
            </p>
          ) : (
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
          )}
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
              Try three puzzles on the same theme to see your success rate here.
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
                  {g.delta !== undefined ? <Delta n={g.delta} /> : <small>Practice</small>}
                  <Icon name="next" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            No games yet. <a href="#/play">Play a bot</a>
          </p>
        )}
      </section>
    </div>
  );
}
