import { botById } from "../lib/bots";
import { accuracy, finishedReview } from "../lib/review";
import { go } from "../lib/router";
import { RATING_NAMES, ratingKey, type GameRecord } from "../lib/store";
import { tcLabel } from "../lib/time";
import { BotFace } from "./BotFace";
import { Delta, Icon } from "./ui";

const RESULT = { win: "Beat", loss: "Lost to", draw: "Drew with" };

function detail(g: GameRecord): string {
  const notes = finishedReview(g);
  const good = notes && accuracy(notes, g.color === "w" ? 0 : 1);
  const date = new Date(g.at);
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return [
    g.color === "w" ? "White" : "Black",
    `${tcLabel(g.tc)}${g.tc || g.shuffle ? ` ${RATING_NAMES[ratingKey(g)].toLowerCase()}` : ""}`,
    date.toLocaleDateString(undefined, { day: "numeric", month: "short", year }),
    good ? `${good.toFixed(0)}% accuracy` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Finished games. Tapping one opens its review. */
export function GameList({ games }: { games: GameRecord[] }) {
  return (
    <ul className="games">
      {games.map((g) => (
        <li key={g.id}>
          <button onClick={() => go(`review/${g.id}`)}>
            <BotFace bot={botById(g.botId)} size={44} />
            <span>
              <strong>
                {RESULT[g.result]} {botById(g.botId).name}
              </strong>
              <small>{detail(g)}</small>
              <small>{g.reason}</small>
            </span>
            {g.delta !== undefined ? <Delta n={g.delta} /> : <small>Practice</small>}
            <Icon name="next" />
          </button>
        </li>
      ))}
    </ul>
  );
}
