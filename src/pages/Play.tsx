import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Board } from "../components/Board";
import { BotFace } from "../components/BotFace";
import { ChatToggle, Helpers, OffersToggle } from "../components/Helpers";
import { Chips, Dialog, Toggle, Icon, signed } from "../components/ui";
import {
  BOTS,
  botById,
  nearestBot,
  TEMPERAMENTS,
  TIERS,
  type Bot,
  type Temperament,
  type Tier,
} from "../lib/bots";
import { newGame, shuffledFen } from "../lib/rules";
import { stakes } from "../lib/rating";
import { go } from "../lib/router";
import { BOT_RD, currentRating } from "../lib/results";
import {
  NO_HELP,
  PRACTICE,
  RATING_NAMES,
  ratingKey,
  setState,
  uid,
  useStore,
  type GameSetup,
  type LiveGame,
} from "../lib/store";
import { poolFor, POOL_NAMES, PRESETS, tcLabel, type Pool } from "../lib/time";
import { GameFrame, GameOver, GameScreen } from "./Game";

export function startGame(from: GameSetup, color: "w" | "b" = from.color) {
  begin(from, color, from.shuffle ? shuffledFen() : undefined);
}

function begin(from: GameSetup, color: GameSetup["color"], startFen?: string) {
  const { botId, tc, rated, shuffle, assists } = from;
  const setup: GameSetup = { botId, color, tc, rated, shuffle, assists };
  const ms = (setup.tc?.min ?? 0) * 60_000;
  const live: LiveGame = {
    ...setup,
    id: uid(),
    at: Date.now(),
    startFen,
    moves: [],
    clocks: { w: ms, b: ms },
  };
  setState((s) => ({ ...s, live, lastSetup: setup }));
}

export function Play() {
  const live = useStore((s) => s.live);
  const [playing, setPlaying] = useState<string | null>(null);
  // Kept here so the board doesn't turn round when the game ends.
  const [spin, setSpin] = useState(false);
  /** A practice game left for a new bot, in case that was a slip of the finger. */
  const [dropped, setDropped] = useState<LiveGame | null>(null);
  const finished = useStore((s) => s.games.find((g) => g.id === playing));
  if (live) {
    if (playing !== live.id) {
      setPlaying(live.id);
      setSpin(false);
      setDropped(null);
    }
    return (
      <GameScreen
        key={live.id}
        live={live}
        spin={spin}
        onSpin={setSpin}
        onLeave={(kept) => {
          setPlaying(null);
          setDropped(kept);
        }}
      />
    );
  }
  if (finished) return <GameOver game={finished} spin={spin} onClose={() => setPlaying(null)} />;
  return <Setup dropped={dropped} />;
}

type Filter = "all" | Temperament;
type ColorPick = "w" | "b" | "random";

type Close = { onClose: () => void };
function BotPicker({
  bot,
  nearest,
  pick,
  onClose,
}: Close & {
  bot: Bot;
  nearest: Bot;
  pick: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const list = useRef<HTMLDivElement>(null);
  // Start at the chosen bot, or at the top if the filter hides it.
  useLayoutEffect(() => {
    const box = list.current!;
    const chosen = box.querySelector('.bot[aria-pressed="true"]');
    box.scrollTop = 0;
    if (!chosen) return;
    const at = chosen.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    box.scrollTop = at.top - view.top - (view.height - at.height) / 2;
  }, [filter]);
  const tiers = (Object.keys(TIERS) as Tier[])
    .map((tier) => ({
      tier,
      bots: BOTS.filter((b) => b.tier === tier && (filter === "all" || b.temperament === filter)),
    }))
    .filter((t) => t.bots.length > 0);
  const peers = BOTS.filter((b) => b.tier === bot.tier);
  const mood = TEMPERAMENTS[bot.temperament];
  return (
    <Dialog title="Choose a bot" onClose={onClose}>
      <Chips<Filter>
        label="Playing style"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "all", name: "Everyone" },
          ...(Object.keys(TEMPERAMENTS) as Temperament[]).map((id) => ({
            id,
            name: `${TEMPERAMENTS[id].label}s`,
          })),
        ]}
      />
      <div className="bot-scroll" ref={list}>
        <div className="bots" role="group" aria-label="Opponents">
          {tiers.map(({ tier, bots }) => (
            <div key={tier} className="tier" role="group" aria-labelledby={`tier-${tier}`}>
              <h2 id={`tier-${tier}`}>{TIERS[tier]}</h2>
              <div>
                {bots.map((b) => (
                  <button
                    key={b.id}
                    className="bot"
                    aria-pressed={b.id === bot.id}
                    onClick={() => pick(b.id)}
                  >
                    {b.id === bot.id && (
                      <i className="chosen-mark">
                        <Icon name="check" />
                      </i>
                    )}
                    <BotFace bot={b} size={90} />
                    <strong>{b.name}</strong>
                    <small className="job">{b.job}</small>
                    <span>
                      {b.rating} <small>{TEMPERAMENTS[b.temperament].label}</small>
                      {b === nearest && <em>Your level</em>}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="plan">
          <strong>
            {bot.name} · {bot.job} · {mood.label}.
          </strong>{" "}
          {bot.style}. {mood.practise}.
        </p>
        {peers.length > 1 && (
          <div className="peers" role="group" aria-label="Same strength, different style">
            <span>Same strength, different style</span>
            <div>
              {peers.map((b) => (
                <button
                  key={b.id}
                  aria-pressed={b.id === bot.id}
                  aria-label={`${b.name}, ${TEMPERAMENTS[b.temperament].label}`}
                  onClick={() => pick(b.id)}
                >
                  <BotFace bot={b} size={44} />
                  {TEMPERAMENTS[b.temperament].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

function TimePicker({
  tc,
  change,
  onClose,
}: Close & { tc: GameSetup["tc"]; change: (tc: GameSetup["tc"]) => void }) {
  const [custom, setCustom] = useState(
    () => tc !== null && !PRESETS.some((p) => p.min === tc.min && p.inc === tc.inc),
  );
  const byPool = PRESETS.reduce(
    (m, p) => ((m[poolFor(p)] ??= []).push(p), m),
    {} as Record<Pool, typeof PRESETS>,
  );

  const pick = (value: GameSetup["tc"]) => {
    change(value);
    onClose();
  };
  return (
    <Dialog title="Time control" onClose={onClose}>
      <div className="clocks">
        <div role="group" aria-label="No timer">
          <span>Relaxed</span>
          <button className="chip" aria-pressed={!tc} onClick={() => pick(null)}>
            No timer
          </button>
        </div>
        {(Object.keys(byPool) as Pool[]).map((k) => (
          <div key={k} role="group" aria-label={POOL_NAMES[k]}>
            <span>{POOL_NAMES[k]}</span>
            {byPool[k].map((p) => (
              <button
                key={tcLabel(p)}
                className="chip"
                aria-pressed={!custom && tc?.min === p.min && tc?.inc === p.inc}
                onClick={() => pick(p)}
              >
                {tcLabel(p)}
              </button>
            ))}
          </div>
        ))}
        <div>
          <span>Your own</span>
          <button
            className="chip"
            aria-pressed={custom}
            onClick={() => (setCustom(true), change(tc && tc.min >= 1 ? tc : { min: 7, inc: 2 }))}
          >
            Custom
          </button>
        </div>
      </div>
      {custom && tc && (
        <div className="sliders">
          <label>
            Minutes each <output>{tc.min}</output>
            <input
              type="range"
              min="1"
              max="90"
              value={tc.min}
              onChange={(e) => change({ ...tc, min: Number(e.target.value) })}
            />
          </label>
          <label>
            Seconds added per move <output>{tc.inc}</output>
            <input
              type="range"
              min="0"
              max="60"
              value={tc.inc}
              onChange={(e) => change({ ...tc, inc: Number(e.target.value) })}
            />
          </label>
        </div>
      )}

      <button className="primary" onClick={onClose}>
        Done
      </button>
    </Dialog>
  );
}

function Settings({
  setup,
  set,
  onClose,
}: Close & { setup: GameSetup; set: (patch: Partial<GameSetup>) => void }) {
  return (
    <Dialog title="Game settings" onClose={onClose}>
      <h3>Variant</h3>
      <Chips<"standard" | "960">
        label="Variant"
        value={setup.shuffle ? "960" : "standard"}
        onChange={(v) => set({ shuffle: v === "960" })}
        options={[
          { id: "standard", name: "Standard" },
          { id: "960", name: "Chess960" },
        ]}
      />
      {setup.shuffle && (
        <p className="fine">
          The back rank is shuffled into one of 960 set-ups, so openings you've memorised won't
          help. To castle, move your king onto its rook.
        </p>
      )}

      {setup.rated && <p className="fine">Switching on any helper makes this a practice game.</p>}
      <div className="toggles">
        <Helpers
          value={setup.rated ? NO_HELP : setup.assists}
          onChange={(k, on) =>
            set({
              rated: false,
              assists: { ...(setup.rated ? NO_HELP : setup.assists), [k]: on },
            })
          }
        />
        <ChatToggle />
        <OffersToggle />
      </div>
      <button className="primary" onClick={onClose}>
        Done
      </button>
    </Dialog>
  );
}

function Setup({ dropped }: { dropped: LiveGame | null }) {
  useEffect(() => void window.scrollTo(0, 0), []);
  const state = useStore((s) => s);
  const [setup, setSetup] = useState<GameSetup>(state.lastSetup);
  const [colorPick, setColorPick] = useState<ColorPick>("random");
  const timeChoice = useRef<HTMLButtonElement>(null);
  const [dialog, show] = useState<"bots" | "time" | "settings" | null>(null);
  const close = () => show(null);
  const set = (patch: Partial<GameSetup>) => setSetup((s) => ({ ...s, ...patch }));
  const bot = botById(setup.botId);
  const key = ratingKey(setup);
  const me = currentRating(state, key);
  const odds = useMemo(() => stakes(me, { r: bot.rating, rd: BOT_RD }), [me.r, me.rd, bot.rating]);
  // Keep the previewed back rank when starting Chess960.
  const [preview] = useState(() => shuffledFen());
  const startFen = setup.shuffle ? preview : undefined;
  const fen = useMemo(() => startFen ?? newGame().fen(), [startFen]);
  const start = () =>
    begin(setup, colorPick === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorPick, startFen);

  return (
    <GameFrame
      setup={setup}
      rating={Math.round(me.r)}
      fen={fen}
      startFen={startFen}
      board={
        <div
          role="img"
          aria-label={`${setup.shuffle ? "Chess960" : "Standard"} starting position, ${colorPick === "b" ? "Black" : "White"} at the bottom`}
        >
          <div inert>
            <Board fen={fen} flipped={colorPick === "b"} movable={null} />
          </div>
        </div>
      }
    >
      <section className="panel config">
        <h1>
          <Icon name="bot" />
          Play vs Bot
        </h1>
        {dropped && (
          <p className="dropped" role="status">
            <span>You left your game against {botById(dropped.botId).name}. No result.</span>
            <button className="link" onClick={() => setState((s) => ({ ...s, live: dropped }))}>
              Go back to it
            </button>
          </p>
        )}

        <div className="opponent">
          <BotFace bot={bot} size={160} />
          <div>
            <h2>{bot.name}</h2>
            <strong>
              <Icon name="rating" />
              {bot.rating} · {TEMPERAMENTS[bot.temperament].label}
            </strong>
            <small className="job">{bot.job}</small>
            <p>{bot.tagline}</p>
            <button className="quiet" onClick={() => show("bots")}>
              Change bot <Icon name="down" />
            </button>
          </div>
        </div>
        <div className="choice">
          <h3 id="time-label">Time control</h3>
          <button
            ref={timeChoice}
            className="quiet time-choice"
            aria-labelledby="time-label time-value time-pool"
            onClick={() => show("time")}
          >
            <Icon name="clock" />
            <span id="time-value">{tcLabel(setup.tc)}</span>
            <span id="time-pool">{POOL_NAMES[poolFor(setup.tc)]}</span>
            <Icon name="down" />
          </button>
        </div>
        <div className="choice">
          <h3>Play as</h3>
          <Chips<ColorPick>
            label="Play as"
            value={colorPick}
            onChange={setColorPick}
            options={[
              {
                id: "w",
                name: (
                  <>
                    <i className="white-side" />
                    White
                  </>
                ),
              },
              {
                id: "random",
                name: (
                  <>
                    <Icon name="random" />
                    Random
                  </>
                ),
              },
              {
                id: "b",
                name: (
                  <>
                    <i className="black-side" />
                    Black
                  </>
                ),
              },
            ]}
          />
        </div>
        <div>
          <Toggle
            label="Rated game"
            on={setup.rated}
            onChange={(rated) =>
              set({
                rated,
                assists:
                  rated || Object.values(setup.assists).some(Boolean) ? setup.assists : PRACTICE,
              })
            }
          />
          {!setup.rated && <p className="fine">Practice · Your rating stays the same.</p>}
          {setup.rated && (
            <p className="odds">
              <span>
                {RATING_NAMES[key]} <b>{Math.round(me.r)}</b>
              </span>
              <span>
                Win <b className="up">{signed(odds.win)}</b>
              </span>
              <span>
                Draw <b>{signed(odds.draw)}</b>
              </span>
              <span>
                Lose <b className="down">{signed(odds.loss)}</b>
              </span>
            </p>
          )}
          {setup.rated && odds.win < 5 && (
            <p className="fine">
              {bot.name} is {Math.round(me.r) - bot.rating} points below your {RATING_NAMES[key]}{" "}
              rating, so a win proves little and a loss costs a lot. Pick someone closer, or if{" "}
              {Math.round(me.r)} is too high for you here,{" "}
              <button className="link" onClick={() => go(`progress/${key}`)}>
                start it over
              </button>
              .
            </p>
          )}
        </div>
        <button className="settings-link" onClick={() => show("settings")}>
          <Icon name="settings" />
          Game settings
          {setup.shuffle && <small>Chess960</small>}
          <Icon name="next" />
        </button>
        <div className="start">
          <button
            className="icon-button configure"
            aria-label="Change time, colour or game settings"
            onClick={() => {
              timeChoice.current?.focus({ preventScroll: true });
              timeChoice.current?.scrollIntoView({ block: "center" });
            }}
          >
            <Icon name="settings" />
          </button>
          <button className="primary big" onClick={start}>
            <Icon name="play" />
            Start game{" "}
            <span>
              {tcLabel(setup.tc)} · {setup.rated ? "Rated" : "Practice"}
            </span>
          </button>
        </div>
        {dialog === "bots" && (
          <BotPicker
            bot={bot}
            nearest={nearestBot(me.r)}
            pick={(botId) => {
              set({ botId });
              close();
            }}
            onClose={close}
          />
        )}
        {dialog === "time" && (
          <TimePicker tc={setup.tc} change={(tc) => set({ tc })} onClose={close} />
        )}
        {dialog === "settings" && <Settings setup={setup} set={set} onClose={close} />}
      </section>
    </GameFrame>
  );
}
