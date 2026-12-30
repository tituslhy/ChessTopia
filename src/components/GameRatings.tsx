import { useMemo, useState } from "react";
import { accuracy, canRate, finishedReview, FROM_THE_GAME, myGameRating } from "../lib/review";
import { useReviewJob } from "../lib/reviewJobs";
import { go } from "../lib/router";
import { histogram, summary } from "../lib/stats";
import { RATING_NAMES, ratingKey, useStore, type RatingKey } from "../lib/store";
import { Chips } from "./ui";

/** With fewer games than this a standard deviation is mostly luck. */
const ENOUGH = 10;
/** Game ratings are rounded to this. */
const STEP = 50;

function Histogram({ values }: { values: number[] }) {
  const [on, setOn] = useState<number | null>(null);
  const bins = useMemo(() => histogram(values, STEP), [values]);
  const top = Math.max(...bins.map((b) => b.n));
  const shown = on === null ? null : bins[on];
  const every = Math.ceil(bins.length / 6);
  return (
    <figure className="histogram">
      <figcaption aria-live="polite">
        {shown
          ? `Around ${shown.at}: ${shown.n} ${shown.n === 1 ? "game" : "games"}`
          : "How many games landed on each rating. Point at or tap a bar for the number."}
      </figcaption>
      <ol onPointerLeave={() => setOn(null)}>
        {bins.map((b, i) => (
          <li key={b.at}>
            <button
              aria-label={`Around ${b.at}: ${b.n} ${b.n === 1 ? "game" : "games"}`}
              onPointerEnter={() => setOn(i)}
              onFocus={() => setOn(i)}
              onBlur={() => setOn(null)}
              onClick={() => setOn(i)}
            >
              <i style={{ height: `${(b.n / top) * 100}%` }} />
            </button>
            <span>{i % every === 0 ? b.at : ""}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** How well you played, game by game, summed up. */
export function GameRatings() {
  const games = useStore((s) => s.games);
  const ratings = useStore((s) => s.ratings);
  const [format, setFormat] = useState<"all" | RatingKey>("all");
  const [catchingUp, setCatchingUp] = useState(false);
  const rated = useMemo(
    () =>
      games.flatMap((game) => {
        const notes = finishedReview(game);
        const rating = notes && myGameRating(game, notes, ratings[ratingKey(game)].r);
        if (!notes || !rating) return [];
        return [{ game, rating, accuracy: accuracy(notes, game.color === "w" ? 0 : 1)! }];
      }),
    [games, ratings],
  );
  const waiting = games.filter((g) => canRate(g) && !finishedReview(g));
  const { failed } = useReviewJob(catchingUp ? waiting[0] : undefined);
  const formats = (Object.keys(RATING_NAMES) as RatingKey[]).filter((k) =>
    rated.some((r) => ratingKey(r.game) === k),
  );
  const list = rated.filter((r) => format === "all" || ratingKey(r.game) === format);
  const values = useMemo(() => list.map((r) => r.rating), [rated, format]);
  const s = summary(values);
  const acc = summary(list.map((r) => r.accuracy));
  // The newest one, if there are several.
  const open = (rating: number) => go(`review/${list.find((r) => r.rating === rating)!.game.id}`);

  return (
    <section className="panel game-ratings">
      <h2>Game ratings</h2>
      <p className="fine">The level you played at in each game, from its review.</p>
      {formats.length > 1 && (
        <Chips
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { id: "all", name: "All games" },
            ...formats.map((k) => ({ id: k, name: RATING_NAMES[k] })),
          ]}
        />
      )}
      {s && acc ? (
        <>
          <div className="stats six">
            <button onClick={() => open(s.max)}>
              <strong>{s.max}</strong>
              <span>Highest</span>
            </button>
            <button onClick={() => open(s.min)}>
              <strong>{s.min}</strong>
              <span>Lowest</span>
            </button>
            <div>
              <strong>{Math.round(s.median)}</strong>
              <span>Median</span>
            </div>
            <div>
              <strong>{Math.round(s.mean)}</strong>
              <span>Mean</span>
            </div>
            <div>
              <strong>{s.sd !== null && s.n >= ENOUGH ? `±${Math.round(s.sd)}` : "–"}</strong>
              <span>{s.n >= ENOUGH ? "Std dev." : `Std dev. from ${ENOUGH} games`}</span>
            </div>
            <div>
              <strong>{s.n}</strong>
              <span>{s.n === 1 ? "Game" : "Games"}</span>
            </div>
          </div>
          {s.n >= 5 && <Histogram values={values} />}
          <p className="fine">
            A game rating is mostly your usual rating: the game itself only moves it about{" "}
            {Math.round(FROM_THE_GAME * 100)}% of the way. So these numbers are closer together than
            your play really is. Accuracy isn't adjusted like that: yours averages{" "}
            {acc.mean.toFixed(1)}%
            {acc.sd !== null && acc.n >= ENOUGH
              ? `, with a standard deviation of ${acc.sd.toFixed(1)}.`
              : "."}
          </p>
        </>
      ) : (
        <p className="empty">Your first reviewed game of 10 moves or more will show up here.</p>
      )}
      <p className="fine">Games under 10 moves, or played with help on, don't count.</p>
      {waiting.length > 0 && (
        <button
          className="quiet"
          disabled={catchingUp && !failed}
          onClick={() => setCatchingUp(true)}
        >
          {catchingUp && !failed
            ? `Reviewing, ${waiting.length} to go`
            : `Review ${waiting.length} more ${waiting.length === 1 ? "game" : "games"} to include ${waiting.length === 1 ? "it" : "them"}`}
        </button>
      )}
    </section>
  );
}
