import { newGame, squaresOf } from "../lib/rules";
import { useEffect, useMemo, useRef, useState } from "react";
import { EngineLines, EvalBar } from "../components/Analysis";
import { Board, isRightClick, type Arrow, type Mark } from "../components/Board";
import { BotFace } from "../components/BotFace";
import { Piece, type PieceType } from "../components/Piece";
import { Delta, Icon, signed } from "../components/ui";
import { botById } from "../lib/bots";
import { GradeIcon } from "../components/Grade";
import { ChatToggle, Helpers } from "../components/Helpers";
import { stakes } from "../lib/rating";
import { BOT_RD, canResume, currentRating, resumeGame } from "../lib/results";
import { positions, type Grade } from "../lib/review";
import { go } from "../lib/router";
import {
  RATING_NAMES,
  ratingKey,
  setState,
  useStore,
  type Assists,
  type GameRecord,
  type LiveGame,
} from "../lib/store";
import { clockText, lowMs, tcLabel } from "../lib/time";
import { lineFor } from "../lib/banter";
import { useLookBack } from "../lib/useLookBack";
import { useChat } from "../lib/useChat";
import { useGame } from "../lib/useGame";
import { useInsights } from "../lib/useInsights";
import type { Score } from "../lib/uci";
import { startGame } from "./Play";

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** What each side has taken, and who is ahead on material. */
function useCaptures(fen: string, startFen?: string) {
  return useMemo(() => {
    const count = (f: string) => {
      const m: Record<string, number> = {};
      for (const ch of f.split(" ")[0]) if (/[a-z]/i.test(ch)) m[ch] = (m[ch] ?? 0) + 1;
      return m;
    };
    const start = count(startFen ?? newGame().fen());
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

/** Ordinary moves go without a badge in the list, or it would be nothing but badges. */
const PLAIN = new Set<Grade>(["book", "excellent", "good"]);

export function MoveList({
  sans,
  marks,
  at,
  onPick,
}: {
  sans: string[];
  marks?: (Grade | undefined)[];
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
            onClick={(e) => {
              // After a click, the arrow keys would otherwise leave a focus ring behind here.
              if (e.detail) e.currentTarget.blur();
              onPick?.(i + 1);
            }}
            disabled={!onPick}
          >
            {san}
            {marks?.[i] && !PLAIN.has(marks[i]) && <GradeIcon grade={marks[i]} label />}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function sanList(startFen: string | undefined, moves: string[]) {
  const c = newGame(startFen);
  return moves.map((m) => c.move(m).san);
}

export function GameScreen({
  live,
  spin,
  onSpin,
  onLeave,
}: {
  live: LiveGame;
  /** The player turned the board round. */
  spin: boolean;
  onSpin: (on: boolean) => void;
  /** Off to pick a new bot. Gets the game if it was dropped without a result. */
  onLeave: (dropped: LiveGame | null) => void;
}) {
  useEffect(() => void window.scrollTo(0, 0), []);
  const { at: ply, goTo, browsing } = useLookBack(live.moves.length);
  const fens = useMemo(() => positions(live), [live.startFen, live.moves]);
  const g = useGame(live, fens[ply]);
  const messages = useChat(live);
  const chatOn = useStore((s) => s.settings.chat);
  const [hint, setHint] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [dismissed, setDismissed] = useState(-1);
  const flipped = (live.color === "b") !== spin;
  const sans = useMemo(() => sanList(live.startFen, live.moves), [live.startFen, live.moves]);
  const taken = useCaptures(fens[ply], live.startFen);
  const rating = useStore((s) => Math.round(s.ratings[ratingKey(live)].r));
  const cost = useStore(
    (s) => stakes(currentRating(s, ratingKey(live)), { r: g.bot.rating, rd: BOT_RD }).loss,
  );
  const newBot = () => {
    const kept = g.free && live.moves.length > 1 ? live : null;
    g.leave();
    onLeave(kept);
    window.scrollTo(0, 0);
  };
  const assists = live.rated ? null : live.assists;
  const myTurn = g.turn === live.color;

  useEffect(() => {
    setHint(null);
    setSure(false);
  }, [live.moves]);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);

  const insight = g.insights[fens[ply]];
  const arrow = (uci: string, kind: Arrow["kind"]): Arrow => ({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    kind,
  });
  const arrows: Arrow[] = [];
  if (!browsing) {
    const best = assists?.suggest && myTurn ? insight?.best : hint;
    if (best) arrows.push(arrow(best, "hint"));
    if (g.threat) arrows.push(arrow(g.threat, "threat"));
  }
  const reached = (n: number) => squaresOf(live.moves[n], sans[n]);
  // Your latest move keeps its mark while the bot answers, unless the bot just took that piece.
  const mine = (ply % 2 === 0) === (live.color === "w") ? ply - 2 : ply - 1;
  const grade = g.grades[mine];
  const marks: Record<string, Mark> =
    grade && (mine === ply - 1 || reached(mine)[1] !== reached(ply - 1)[1])
      ? { [reached(mine)[1]]: grade }
      : {};
  const setHelp = (key: keyof Assists, on: boolean) =>
    setState((s) =>
      s.live ? { ...s, live: { ...s.live, assists: { ...s.live.assists, [key]: on } } } : s,
    );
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
        low={live.tc !== null && g.left(side) < lowMs(live.tc)}
      />
    );
  };
  const showSlip = !leaving && g.slip && dismissed !== g.slip.ply && !browsing;

  return (
    <div className="split game">
      <div
        className="stage"
        onPointerDown={(e) => browsing && !isRightClick(e) && goTo(live.moves.length)}
      >
        {seat(flipped ? "w" : "b")}
        <div className="board-row">
          {assists?.evalBar && <EvalBar score={insight?.score} flipped={flipped} />}
          <Board
            fen={fens[ply]}
            flipped={flipped}
            movable={browsing ? null : live.color}
            onMove={g.push}
            premoves={!browsing}
            lastMove={ply ? reached(ply - 1) : null}
            arrows={arrows}
            marks={marks}
          />
        </div>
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
        {leaving && (
          <section className="panel note" role="alertdialog" aria-label="Leave this game?">
            <p>
              <strong>This one's rated.</strong> Leaving now counts as a loss ({signed(cost)}).
            </p>
            <div className="row">
              <button className="quiet danger" onClick={newBot}>
                Leave
              </button>
              <button className="quiet" autoFocus onClick={() => setLeaving(false)}>
                Keep playing
              </button>
            </div>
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
              ? "Looking back. Tap the board to return."
              : myTurn
                ? live.moves.length < 2
                  ? "Your move. The clock starts after both sides have moved."
                  : "Your move"
                : `${g.bot.name} is thinking`}
          </p>
          {assists?.engine && <EngineLines fen={fens[ply]} insight={insight} />}
          <MoveList sans={sans} at={ply} onPick={goTo} marks={g.grades} />
          <div className="controls">
            <a className="quiet leave" href="#/today">
              <Icon name="today" /> Home
            </a>
            {assists?.takebacks && (
              <button className="quiet" onClick={g.takeBack} disabled={!g.canTakeBack}>
                <Icon name="undo" /> Take back
              </button>
            )}
            {assists?.hints && !assists.suggest && (
              <button
                className="quiet"
                disabled={!myTurn || !insight || browsing}
                onClick={() => setHint(insight!.best)}
              >
                <Icon name="bulb" /> Hint
              </button>
            )}
            <button className="quiet" onClick={() => onSpin(!spin)}>
              <Icon name="flip" /> Flip
            </button>
            <button className="quiet" onClick={() => (g.free ? newBot() : setLeaving(true))}>
              <Icon name="play" /> New bot
            </button>
            <button
              className={`quiet${sure ? " danger" : ""}`}
              disabled={live.moves.length < 2}
              onClick={() => (sure ? g.resign() : setSure(true))}
            >
              <Icon name="flag" /> {sure ? "Really resign?" : "Resign"}
            </button>
          </div>
          <small className="fine">
            {tcLabel(live.tc)} ·{" "}
            {live.rated ? `rated ${RATING_NAMES[ratingKey(live)]}` : "practice"}
            {live.shuffle && !live.rated && " · Chess960"}
            {live.shuffle && ". To castle, move your king onto its rook."}
          </small>
          <details className="options">
            <summary>Options</summary>
            <div className="toggles">
              {assists && <Helpers value={assists} onChange={setHelp} />}
              <ChatToggle />
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}

/** The score of a position with nothing left to play, or null if the game could have gone on. */
function finalScore(fen: string): Score | null {
  const g = newGame(fen);
  if (g.isCheckmate()) return { type: "mate", value: g.turn() === "w" ? -1 : 1 };
  return g.isDraw() ? { type: "cp", value: 0 } : null;
}

/** Your result, in terms of how the bot takes it. */
const SAYS = { win: "lost", loss: "won", draw: "drew" } as const;
const HEADLINE = { win: "You won", loss: "You lost", draw: "Drawn" };
/** Laid out just like the game it follows, so the board stays exactly where it was. */
export function GameOver({
  game,
  spin,
  onClose,
}: {
  game: GameRecord;
  spin: boolean;
  onClose: () => void;
}) {
  useEffect(() => void window.scrollTo(0, 0), []);
  const bot = botById(game.botId);
  const fen = useMemo(() => positions(game).at(-1)!, [game]);
  const sans = useMemo(() => sanList(game.startFen, game.moves), [game]);
  const last = game.moves.at(-1);
  const chat = useStore((s) => s.settings.chat);
  const peak = useStore((s) => s.ratings[ratingKey(game)].peak);
  const isPeak = game.delta !== undefined && game.delta > 0 && game.ratingAfter === peak;
  const line = lineFor(bot, SAYS[game.result], new Set(), () => 0);
  const taken = useCaptures(fen, game.startFen);
  const flipped = (game.color === "b") !== spin;
  const final = useMemo(() => finalScore(fen), [fen]);
  const bar = !game.rated && game.assists.evalBar;
  const insight = useInsights([fen], bar && !final ? 1 : 0)[fen];
  const usual = useStore((s) => Math.round(s.ratings[ratingKey(game)].r));
  const seat = (side: "w" | "b") => {
    const isMe = side === game.color;
    const ms = game.tc && game.clocks ? game.clocks[side] : null;
    return (
      <Seat
        name={isMe ? "You" : bot.name}
        note={isMe ? `${game.rated ? (game.ratingAfter ?? usual) : "practice"}` : `${bot.rating}`}
        face={isMe ? undefined : <BotFace bot={bot} size={44} />}
        taken={taken[side]}
        takenColor={side === "w" ? "b" : "w"}
        lead={side === "w" ? taken.lead : -taken.lead}
        clock={ms === null ? null : clockText(ms)}
        active={false}
        says={isMe || !chat ? undefined : (line ?? null)}
        low={ms !== null && ms < lowMs(game.tc)}
      />
    );
  };
  return (
    <div className="split game">
      <div className="stage">
        {seat(flipped ? "w" : "b")}
        <div className="board-row">
          {bar && <EvalBar score={final ?? insight?.score} flipped={flipped} />}
          <Board
            fen={fen}
            flipped={flipped}
            movable={null}
            lastMove={last ? squaresOf(last, sans.at(-1)!) : null}
          />
        </div>
        {seat(flipped ? "b" : "w")}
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
              <small>{RATING_NAMES[ratingKey(game)]} rating</small>
            </p>
          )}
          {isPeak && (
            <p className="peak">Your highest {RATING_NAMES[ratingKey(game)]} rating yet</p>
          )}
          <button className="primary big" onClick={() => go(`review/${game.id}`)}>
            Find my mistakes
          </button>
          <div className="row">
            {canResume(game) && (
              <button className="quiet" onClick={() => setState((s) => resumeGame(s, game))}>
                <Icon name="undo" />{" "}
                {game.reason === "You resigned" ? "Play on after all" : "Take back and play on"}
              </button>
            )}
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
