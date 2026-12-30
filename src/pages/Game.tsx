import { newGame, squaresOf } from "../lib/rules";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { EngineLines, EvalBar } from "../components/Analysis";
import { Board, isRightClick, type Arrow, type Mark } from "../components/Board";
import { BotFace } from "../components/BotFace";
import { Piece, type PieceType } from "../components/Piece";
import { Dialog, Delta, Icon, signed } from "../components/ui";
import { botById, type Bot } from "../lib/bots";
import { GradeIcon } from "../components/Grade";
import { ChatToggle, Helpers, OffersToggle } from "../components/Helpers";
import { stakes } from "../lib/rating";
import { BOT_RD, canResume, calledOff, currentRating, resumeGame } from "../lib/results";
import { positions, type Grade } from "../lib/review";
import { go } from "../lib/router";
import {
  RATING_NAMES,
  ratingKey,
  setState,
  useStore,
  type Assists,
  type GameSetup,
  type Side,
  type GameRecord,
  type LiveGame,
} from "../lib/store";
import { POOL_NAMES, poolFor, clockText, lowMs, tcLabel } from "../lib/time";
import { lineFor } from "../lib/banter";
import { useLookBack } from "../lib/useLookBack";
import { useChat } from "../lib/useChat";
import { useGame } from "../lib/useGame";
import { useReviewJob } from "../lib/reviewJobs";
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
  bot,
  rating,
  taken,
  takenColor,
  lead,
  ms,
  active,
  low,
}: {
  bot?: Bot;
  rating: number;
  taken: PieceType[];
  takenColor: Side;
  lead: number;
  ms: number | null;
  active: boolean;
  low: boolean;
}) {
  const style = useStore((s) => s.style);
  return (
    <div className="seat">
      {bot ? (
        <BotFace bot={bot} size={44} />
      ) : (
        <span className="self">
          <Icon name="user" />
        </span>
      )}
      <div className="who">
        <div className="identity">
          <strong>{bot?.name ?? "You"}</strong>
          <span>{rating}</span>
          {bot && <small>BOT</small>}
        </div>
        {(taken.length > 0 || lead > 0) && (
          <div className="taken">
            {taken.map((t, i) => (
              <i key={i} className={i > 0 && taken[i - 1] !== t ? "gap" : ""}>
                <Piece type={t} color={takenColor} set={style.pieces} finish={style.finish} />
              </i>
            ))}
            {lead > 0 && <small>+{lead}</small>}
          </div>
        )}
      </div>
      {ms !== null && (
        <time className={`clock${active ? " running" : ""}${low ? " low" : ""}`}>
          <Icon name="timer" />
          {clockText(ms)}
        </time>
      )}
    </div>
  );
}

export function GameFrame({
  setup,
  fen,
  startFen,
  rating,
  spin = false,
  clocks,
  running,
  board,
  evaluation,
  children,
  onReturn,
}: {
  setup: GameSetup;
  fen: string;
  startFen?: string;
  rating: number;
  spin?: boolean;
  clocks?: LiveGame["clocks"];
  running?: Side;
  board: ReactNode;
  evaluation?: ReactNode;
  children: ReactNode;
  onReturn?: () => void;
}) {
  const taken = useCaptures(fen, startFen);
  const bot = botById(setup.botId);
  const seat = (mine: boolean) => {
    const other = setup.color === "w" ? "b" : "w";
    const side = mine ? setup.color : other;
    const ms = setup.tc ? (clocks?.[side] ?? setup.tc.min * 60000) : null;
    return (
      <Seat
        bot={mine ? undefined : bot}
        rating={mine ? rating : bot.rating}
        taken={taken[side]}
        takenColor={mine ? other : setup.color}
        lead={side === "w" ? taken.lead : -taken.lead}
        ms={ms}
        active={running === side}
        low={ms !== null && ms < lowMs(setup.tc)}
      />
    );
  };
  return (
    <div className="match">
      <div
        className="stage"
        onPointerDown={(e) => {
          if (!isRightClick(e)) onReturn?.();
        }}
      >
        {seat(spin)}
        <div className="position">
          {board}
          {evaluation}
        </div>
        {seat(!spin)}
      </div>
      {children}
    </div>
  );
}

function Playback({
  ply,
  total,
  goTo,
}: {
  ply: number;
  total: number;
  goTo: (ply: number) => void;
}) {
  return (
    <div className="playback" role="group" aria-label="Move through the game">
      <button
        className="icon-button"
        aria-label="First position"
        disabled={!ply}
        onClick={() => goTo(0)}
      >
        <Icon name="first" />
      </button>
      <button
        className="icon-button"
        aria-label="Previous move"
        disabled={!ply}
        onClick={() => goTo(ply - 1)}
      >
        <Icon name="back" />
      </button>
      <span>
        {ply} / {total}
      </span>
      <button
        className="icon-button"
        aria-label="Next move"
        disabled={ply === total}
        onClick={() => goTo(ply + 1)}
      >
        <Icon name="next" />
      </button>
      <button
        className="icon-button"
        aria-label="Latest position"
        disabled={ply === total}
        onClick={() => goTo(total)}
      >
        <Icon name="last" />
      </button>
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
  const [sure, setSure] = useState<"draw" | "resign" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [dismissed, setDismissed] = useState(-1);
  const flipped = (live.color === "b") !== spin;
  const sans = useMemo(() => sanList(live.startFen, live.moves), [live.startFen, live.moves]);
  const [options, setOptions] = useState(false);
  const chat = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages]);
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
    setSure(null);
  }, [live.moves]);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(null), 4000);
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
  const showSlip = !leaving && !g.offered && g.slip && dismissed !== g.slip.ply && !browsing;

  return (
    <GameFrame
      setup={live}
      fen={fens[ply]}
      startFen={live.startFen}
      spin={spin}
      rating={rating}
      clocks={{ w: g.left("w"), b: g.left("b") }}
      running={g.running ? g.turn : undefined}
      onReturn={browsing ? () => goTo(live.moves.length) : undefined}
      evaluation={assists?.evalBar && <EvalBar score={insight?.score} flipped={flipped} />}
      board={
        <div className={`pausable${g.paused ? " paused" : ""}`}>
          <div inert={g.paused}>
            <Board
              fen={fens[ply]}
              flipped={flipped}
              movable={browsing || g.paused ? null : live.color}
              onMove={g.push}
              premoves={!browsing && !g.paused}
              lastMove={ply ? reached(ply - 1) : null}
              arrows={arrows}
              marks={marks}
            />
          </div>
          {g.paused && (
            <button className="primary big" autoFocus onClick={g.resume}>
              <Icon name="resume" /> {g.countdown ? `Carrying on in ${g.countdown}` : "Resume game"}
            </button>
          )}
        </div>
      }
    >
      <section className="panel game">
        <div className="match-heading">
          <h1>
            {POOL_NAMES[poolFor(live.tc)]} · {tcLabel(live.tc)}
          </h1>
          <span>{live.rated ? "Rated" : "Practice"}</span>
          {live.tc && (
            <button
              className="icon-button"
              aria-label={g.paused ? "Resume" : "Pause"}
              title={g.paused ? "Resume" : "Pause"}
              disabled={!g.paused && !g.canPause}
              onClick={g.paused ? g.resume : g.pause}
            >
              <Icon name={g.paused ? "resume" : "pause"} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Options"
            title="Options"
            onClick={() => setOptions(true)}
          >
            <Icon name="settings" />
          </button>
        </div>

        {chatOn && (
          <section className="chat" aria-label={`${g.bot.name} says`} aria-live="polite">
            <BotFace bot={g.bot} size={76} />
            <div ref={chat}>
              {!messages.length && <strong>{g.bot.name}</strong>}
              {messages.map((m) => (
                <p className="bubble" key={m.id}>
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
          <Dialog title="Leave this game?" onClose={() => setLeaving(false)}>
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
          </Dialog>
        )}
        {g.offered && !leaving && (
          <section className="panel note" role="status">
            <p>
              <strong>{g.bot.name}</strong> offers a draw.
            </p>
            <div className="row">
              <button className="quiet" onClick={g.acceptDraw}>
                Accept
              </button>
              <button className="quiet" onClick={g.declineDraw}>
                Play on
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
        {live.shuffle && <small>Chess960 · To castle, move your king onto its rook.</small>}
        <p className="status" role="status">
          {g.paused
            ? g.countdown
              ? "The page reloaded. Your clocks are just as you left them."
              : "Paused. Both clocks are stopped."
            : browsing
              ? "Looking back. Tap the board to return."
              : g.offering
                ? `You offered a draw. ${g.bot.name} is thinking it over.`
                : g.refused
                  ? `${g.bot.name} turned down the draw. Your move.`
                  : myTurn
                    ? live.tc && live.moves.length < 2
                      ? "Your move. The clock starts after both sides have moved."
                      : "Your move"
                    : `${g.bot.name} is thinking`}
        </p>
        {assists?.engine && <EngineLines fen={fens[ply]} insight={insight} />}
        <MoveList sans={sans} at={ply} onPick={goTo} marks={g.grades} />
        <Playback ply={ply} total={sans.length} goTo={goTo} />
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
            className={`quiet${sure === "draw" ? " asking" : ""}`}
            disabled={!g.canOffer}
            title={
              g.drawIn > 0
                ? `You can offer a draw in ${g.drawIn} ${g.drawIn === 1 ? "move" : "moves"}`
                : undefined
            }
            onClick={() => {
              if (sure !== "draw") return setSure("draw");
              setSure(null);
              g.offerDraw();
            }}
          >
            <Icon name="draw" />{" "}
            {sure === "draw" ? "Offer it?" : g.drawIn > 0 ? `Draw in ${g.drawIn}` : "Draw"}
          </button>
          <button
            className={`quiet${sure === "resign" ? " danger" : ""}`}
            disabled={live.moves.length < 2}
            onClick={() => (sure === "resign" ? g.resign() : setSure("resign"))}
          >
            <Icon name="flag" /> {sure === "resign" ? "Really resign?" : "Resign"}
          </button>
        </div>
        {options && (
          <Dialog title="Options" onClose={() => setOptions(false)}>
            <div className="toggles">
              {assists && <Helpers value={assists} onChange={setHelp} />}
              <ChatToggle />
              <OffersToggle />
            </div>
            <button className="primary" onClick={() => setOptions(false)}>
              Done
            </button>
          </Dialog>
        )}
      </section>
    </GameFrame>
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
/** What became of the game's mistakes. */
function Practice({ game }: { game: GameRecord }) {
  const { practice } = game;
  const { progress } = useReviewJob(practice === "due" ? game : undefined);
  if (practice === undefined)
    return game.moves.length ? (
      <p className="fine">Review the game to turn your mistakes into puzzles.</p>
    ) : null;
  if (practice === 0) return <p className="fine">No clear puzzles in this game.</p>;
  return (
    <section className="save-puzzles">
      <div role="status">
        <Icon name="puzzles" />
        <strong>
          {practice === "due"
            ? "Looking for puzzles in this game"
            : `${practice} new ${practice === 1 ? "puzzle" : "puzzles"} from this game`}
        </strong>
      </div>
      {practice === "due" ? (
        <progress value={progress} max={1} aria-label="Looking for puzzles" />
      ) : (
        <button className="quiet" onClick={() => go("puzzles/retry")}>
          Fix {practice === 1 ? "it" : "them"} now <Icon name="next" />
        </button>
      )}
    </section>
  );
}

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

  const flipped = (game.color === "b") !== spin;
  const final = useMemo(() => finalScore(fen), [fen]);
  const bar = !game.rated && game.assists.evalBar;
  const insight = useInsights([fen], bar && !final ? 1 : 0)[fen];
  const usual = useStore((s) => Math.round(s.ratings[ratingKey(game)].r));
  return (
    <GameFrame
      setup={game}
      fen={fen}
      startFen={game.startFen}
      spin={spin}
      rating={game.ratingAfter ?? usual}
      clocks={game.clocks}
      evaluation={bar && <EvalBar score={final ?? insight?.score} flipped={flipped} />}
      board={
        <Board
          fen={fen}
          flipped={flipped}
          movable={null}
          lastMove={last ? squaresOf(last, sans.at(-1)!) : null}
        />
      }
    >
      <section className="panel verdict">
        <div className="outcome" role="status">
          <div>
            <h1>{HEADLINE[game.result]}</h1>
            <p>{game.reason}</p>
          </div>
          {game.delta !== undefined && (
            <p className="big-rating">
              {game.ratingAfter} <Delta n={game.delta} />
              <small>{RATING_NAMES[ratingKey(game)]} rating</small>
            </p>
          )}
        </div>
        {isPeak && <p className="peak">Your highest {RATING_NAMES[ratingKey(game)]} rating yet</p>}
        <button className="primary big" onClick={() => go(`review/${game.id}`)}>
          <Icon name="review" /> Review game
        </button>
        <Practice game={game} />
        {chat && line && (
          <div className="farewell">
            <BotFace bot={bot} size={64} />
            <p className="bubble">{line}</p>
          </div>
        )}
        <div className="row">
          {canResume(game) && (
            <button className="quiet" onClick={() => setState((s) => resumeGame(s, game))}>
              <Icon name="undo" /> {calledOff(game) ? "Play on after all" : "Take back and play on"}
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
    </GameFrame>
  );
}
