import { useEffect, useMemo, useRef, useState } from "react";
import { Board, type Arrow } from "../components/Board";
import { BotFace } from "../components/BotFace";
import { Piece, type PieceType } from "../components/Piece";
import { Delta, Icon } from "../components/ui";
import { botById } from "../lib/bots";
import { positions, scoreText } from "../lib/review";
import { go } from "../lib/router";
import { useStore, type GameRecord, type LiveGame } from "../lib/store";
import { clockText, poolFor, POOL_NAMES, tcLabel } from "../lib/time";
import { toCp, type Score } from "../lib/uci";
import { lineFor } from "../lib/banter";
import { useChat } from "../lib/useChat";
import { useGame } from "../lib/useGame";
import { startGame } from "./Play";
import { Chess } from "chess.js";

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** What each side has taken, and who is ahead on material. */
function useCaptures(fen: string, startFen?: string) {
  return useMemo(() => {
    const count = (f: string) => {
      const m: Record<string, number> = {};
      for (const ch of f.split(" ")[0]) if (/[a-z]/i.test(ch)) m[ch] = (m[ch] ?? 0) + 1;
      return m;
    };
    const start = count(startFen ?? new Chess().fen());
    const now = count(fen);
    const lost = (upper: boolean) =>
      ["p", "n", "b", "r", "q"].flatMap((t) => {
        const k = upper ? t.toUpperCase() : t;
        return Array<PieceType>(Math.max(0, (start[k] ?? 0) - (now[k] ?? 0))).fill(t as PieceType);
      });
    const total = (upper: boolean) =>
      Object.entries(VALUES).reduce(
        (a, [t, v]) => a + v * (now[upper ? t.toUpperCase() : t] ?? 0),
        0,
      );
    return { w: lost(false), b: lost(true), lead: total(true) - total(false) };
  }, [fen, startFen]);
}

function Seat({
  name,
  note,
  face,
  taken,
  takenColor,
  lead,
  clock,
  active,
  low,
  says,
}: {
  name: string;
  note: string;
  face?: React.ReactNode;
  taken: PieceType[];
  takenColor: "w" | "b";
  lead: number;
  clock: string | null;
  active: boolean;
  low: boolean;
  /** The bot's latest line, on phones. Null keeps the space; undefined means no chat. */
  says?: string | null;
}) {
  const style = useStore((s) => s.style);
  return (
    <div className={`seat${active ? " active" : ""}${says !== undefined ? " chatty" : ""}`}>
      {face}
      <div className="who">
        <strong>{name}</strong> <small>{note}</small>
        <div className="taken">
          {taken.map((t, i) => (
            <i key={i} className={i > 0 && taken[i - 1] !== t ? "gap" : ""}>
              <Piece type={t} color={takenColor} set={style.pieces} finish={style.finish} />
            </i>
          ))}
          {lead > 0 && <small>+{lead}</small>}
        </div>
      </div>
      {clock && <time className={`clock${low ? " low" : ""}`}>{clock}</time>}
      {says && (
        <p key={says} className="bubble" aria-hidden="true">
          {says}
        </p>
      )}
    </div>
  );
}

function EvalBar({ score, flipped }: { score?: Score; flipped: boolean }) {
  const cp = score ? toCp(score, 1200) : 0;
  const white = score?.type === "mate" ? (score.value > 0 ? 1 : 0) : 1 / (1 + Math.exp(-cp / 300));
  return (
    <div
      className={`evalbar${flipped ? " flipped" : ""}`}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white * 100)}
      aria-valuetext={score ? `${scoreText(score)} for White` : "Thinking"}
    >
      <i style={{ transform: `scaleX(${white})` }} />
      <span>{score ? scoreText(score) : "…"}</span>
    </div>
  );
}

export function MoveList({
  sans,
  marks,
  at,
  onPick,
}: {
  sans: string[];
  marks?: { text: string; grade: string }[];
  at: number;
  onPick?: (ply: number) => void;
}) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[aria-current]");
    const b = box.current;
    if (!el || !b) return;
    b.scrollTop = el.offsetTop - b.clientHeight / 2;
    b.scrollLeft = el.offsetLeft - b.clientWidth / 2;
  }, [at, sans.length]);
  return (
    <ol className="moves" ref={box} aria-label="Moves">
      {sans.map((san, i) => (
        <li key={i} className={i % 2 ? "black" : "white"}>
          {i % 2 === 0 && <span>{i / 2 + 1}</span>}
          <button
            aria-current={at === i + 1 ? "step" : undefined}
            className={marks?.[i]?.grade}
            onClick={() => onPick?.(i + 1)}
            disabled={!onPick}
          >
            {san}
            {marks?.[i]?.text}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function sanList(startFen: string | undefined, moves: string[]) {
  const c = new Chess(startFen);
  return moves.map((m) => c.move(m).san);
}

export function GameScreen({ live }: { live: LiveGame }) {
  useEffect(() => void window.scrollTo(0, 0), []);
  const g = useGame(live);
  const messages = useChat(live);
  const chatOn = useStore((s) => s.settings.chat);
  const [spin, setSpin] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(-1);
  const flipped = (live.color === "b") !== spin;
  const sans = useMemo(() => sanList(live.startFen, live.moves), [live.startFen, live.moves]);
  const fens = useMemo(() => positions(live), [live]);
  const ply = viewPly !== null && viewPly < live.moves.length ? viewPly : live.moves.length;
  const browsing = ply < live.moves.length;
  const taken = useCaptures(fens[ply], live.startFen);
  const lastUci = live.moves[ply - 1];
  const rating = useStore((s) => Math.round(s.ratings[poolFor(live.tc)].r));
  const assists = live.rated ? null : live.assists;
  const myTurn = g.turn === live.color;

  useEffect(() => {
    setHint(null);
    setSure(false);
    setViewPly(null);
  }, [live.moves]);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);

  const arrows: Arrow[] =
    hint && !browsing ? [{ from: hint.slice(0, 2), to: hint.slice(2, 4), kind: "hint" }] : [];
  const clock = (side: "w" | "b") => (live.tc ? clockText(g.left(side)) : null);
  const seat = (side: "w" | "b") => {
    const isMe = side === live.color;
    return (
      <Seat
        key={side}
        name={isMe ? "You" : g.bot.name}
        note={isMe ? `${live.rated ? rating : "practice"}` : `${g.bot.rating}`}
        face={isMe ? undefined : <BotFace bot={g.bot} size={44} />}
        taken={taken[side]}
        takenColor={side === "w" ? "b" : "w"}
        lead={side === "w" ? taken.lead : -taken.lead}
        clock={clock(side)}
        active={g.turn === side}
        says={isMe || !chatOn ? undefined : (messages.at(-1)?.text ?? null)}
        low={live.tc !== null && g.left(side) < 20_000}
      />
    );
  };
  const showSlip = g.slip && dismissed !== g.slip.ply && !browsing;

  return (
    <div className="split game">
      <div className="stage">
        {seat(flipped ? "w" : "b")}
        {assists?.evalBar && <EvalBar score={g.insight?.score} flipped={flipped} />}
        <Board
          fen={fens[ply]}
          flipped={flipped}
          movable={browsing ? null : live.color}
          onMove={g.push}
          premoves={!browsing}
          lastMove={lastUci ? [lastUci.slice(0, 2), lastUci.slice(2, 4)] : null}
          arrows={arrows}
        />
        {seat(flipped ? "b" : "w")}
      </div>
      <div className="side">
        {chatOn && (
          <section className="chat" aria-label={`${g.bot.name} says`} aria-live="polite">
            <BotFace bot={g.bot} size={84} />
            <div>
              {messages.map((m) => (
                <p key={m.id} className="bubble">
                  {m.text}
                </p>
              ))}
            </div>
          </section>
        )}
        {g.engineError && (
          <section className="panel note bad" role="alert">
            <p>
              {g.bot.name} couldn't load. If you're offline, open the app once with signal so it can
              save the engine.
            </p>
            <button className="quiet" onClick={g.retryEngine}>
              Try again
            </button>
          </section>
        )}
        {showSlip && (
          <section className="panel note" role="status">
            <p>
              <strong>{g.slip!.blunder ? "Ouch." : "Careful."}</strong> {g.slip!.played} gave
              something away. {g.slip!.better} was better.
            </p>
            <div className="row">
              {g.canTakeBack && (
                <button className="quiet wide-only" onClick={g.takeBack}>
                  Take it back
                </button>
              )}
              <button className="quiet" onClick={() => setDismissed(g.slip!.ply)}>
                Play on
              </button>
            </div>
          </section>
        )}
        <section className="panel">
          <p className="status" role="status">
            {browsing
              ? "Looking back. Tap the last move to return."
              : myTurn
                ? live.moves.length < 2
                  ? "Your move. The clock starts after both sides have moved."
                  : "Your move"
                : `${g.bot.name} is thinking`}
          </p>
          <MoveList
            sans={sans}
            at={ply}
            onPick={(p) => setViewPly(p === live.moves.length ? null : p)}
          />
          <div className="controls">
            <a className="quiet leave" href="#/today">
              <Icon name="today" /> Home
            </a>
            {assists?.takebacks && (
              <button className="quiet" onClick={g.takeBack} disabled={!g.canTakeBack}>
                <Icon name="undo" /> Take back
              </button>
            )}
            {assists?.hints && (
              <button
                className="quiet"
                disabled={!myTurn || !g.insight || browsing}
                onClick={() => setHint(g.insight!.best)}
              >
                <Icon name="bulb" /> Hint
              </button>
            )}
            <button className="quiet" onClick={() => setSpin(!spin)}>
              <Icon name="flip" /> Flip
            </button>
            <button
              className={`quiet${sure ? " danger" : ""}`}
              onClick={() => (live.moves.length < 2 || sure ? g.leave() : setSure(true))}
            >
              <Icon name="flag" />{" "}
              {live.moves.length < 2 ? "Cancel" : sure ? "Really resign?" : "Resign"}
            </button>
          </div>
          <small className="fine">
            {tcLabel(live.tc)} ·{" "}
            {live.rated ? `rated ${POOL_NAMES[poolFor(live.tc)].toLowerCase()}` : "practice"}
            {live.shuffle && " · shuffled"}
          </small>
        </section>
      </div>
    </div>
  );
}

/** Your result, in terms of how the bot takes it. */
const SAYS = { win: "lost", loss: "won", draw: "drew" } as const;
const HEADLINE = { win: "You won", loss: "You lost", draw: "Drawn" };
export function GameOver({ game, onClose }: { game: GameRecord; onClose: () => void }) {
  useEffect(() => void window.scrollTo(0, 0), []);
  const bot = botById(game.botId);
  const fen = useMemo(() => positions(game).at(-1)!, [game]);
  const last = game.moves.at(-1);
  const pool = poolFor(game.tc);
  const chat = useStore((s) => s.settings.chat);
  const line = lineFor(bot, SAYS[game.result], new Set(), () => 0);
  return (
    <div className="split">
      <div className="stage">
        <Board
          fen={fen}
          flipped={game.color === "b"}
          movable={null}
          lastMove={last ? [last.slice(0, 2), last.slice(2, 4)] : null}
        />
      </div>
      <div className="side">
        <section className={`panel verdict ${game.result}`}>
          <BotFace bot={bot} size={72} />
          <h1>{HEADLINE[game.result]}</h1>
          {chat && line && <p className="bubble below">{line}</p>}
          <p>{game.reason}</p>
          {game.delta !== undefined && (
            <p className="big-rating">
              {game.ratingAfter} <Delta n={game.delta} />
              <small>{POOL_NAMES[pool]} rating</small>
            </p>
          )}
          <button className="primary big" onClick={() => go(`review/${game.id}`)}>
            Find my mistakes
          </button>
          <div className="row">
            <button
              className="quiet"
              onClick={() => startGame({ ...game }, game.color === "w" ? "b" : "w")}
            >
              Rematch, swap sides
            </button>
            <button className="quiet" onClick={onClose}>
              New opponent
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
