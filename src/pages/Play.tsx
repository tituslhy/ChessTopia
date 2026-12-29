import { useEffect, useMemo, useRef, useState } from "react";
import { BotFace } from "../components/BotFace";
import { ChatToggle, Helpers } from "../components/Helpers";
import { Chips, Icon, signed } from "../components/ui";
import {
  BOTS,
  botById,
  nearestBot,
  TEMPERAMENTS,
  TIERS,
  type Temperament,
  type Tier,
} from "../lib/bots";
import { shuffledFen } from "../lib/rules";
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
import { GameOver, GameScreen } from "./Game";

export function startGame(from: GameSetup, color: "w" | "b" = from.color) {
  const { botId, tc, rated, shuffle, assists } = from;
  const setup: GameSetup = { botId, color, tc, rated, shuffle, assists };
  const ms = (setup.tc?.min ?? 0) * 60_000;
  const live: LiveGame = {
    ...setup,
    id: uid(),
    at: Date.now(),
    startFen: setup.shuffle ? shuffledFen() : undefined,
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

function Setup({ dropped }: { dropped: LiveGame | null }) {
  const last = useStore((s) => s.lastSetup);
  const state = useStore((s) => s);
  const [setup, setSetup] = useState<GameSetup>(last);
  const [colorPick, setColorPick] = useState<ColorPick>("random");
  const [filter, setFilter] = useState<Filter>("all");
  const [custom, setCustom] = useState(
    () =>
      setup.tc !== null && !PRESETS.some((p) => p.min === setup.tc!.min && p.inc === setup.tc!.inc),
  );
  const set = (patch: Partial<GameSetup>) => setSetup((s) => ({ ...s, ...patch }));
  const bot = botById(setup.botId);
  const key = ratingKey(setup);
  const me = currentRating(state, key);
  const odds = useMemo(() => stakes(me, { r: bot.rating, rd: BOT_RD }), [me.r, me.rd, bot.rating]);
  const tiers = (Object.keys(TIERS) as Tier[])
    .map((tier) => ({
      tier,
      bots: BOTS.filter((b) => b.tier === tier && (filter === "all" || b.temperament === filter)),
    }))
    .filter((t) => t.bots.length > 0);
  const peers = BOTS.filter((b) => b.tier === bot.tier);
  const nearest = nearestBot(me.r);
  const roster = useRef<HTMLDivElement>(null);
  // The roster scrolls sideways on a phone, so start it at whoever is picked.
  useEffect(() => {
    const el = roster.current;
    const b = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && b)
      el.scrollLeft +=
        b.getBoundingClientRect().left -
        el.getBoundingClientRect().left -
        (el.clientWidth - b.clientWidth) / 2;
  }, []);
  const mood = TEMPERAMENTS[bot.temperament];
  const byPool = PRESETS.reduce(
    (m, p) => ((m[poolFor(p)] ??= []).push(p), m),
    {} as Record<Pool, typeof PRESETS>,
  );

  const start = () =>
    startGame(setup, colorPick === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorPick);

  return (
    <div className="setup">
      <section className="roster">
        <h1>Pick a fight</h1>
        {dropped && (
          <p className="dropped" role="status">
            <span>You left your game against {botById(dropped.botId).name}. No result.</span>
            <button className="link" onClick={() => setState((s) => ({ ...s, live: dropped }))}>
              Go back to it
            </button>
          </p>
        )}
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
        <div className="bots" ref={roster} role="group" aria-label="Opponents">
          {tiers.map(({ tier, bots }) => (
            <div key={tier} className="tier" role="group" aria-labelledby={`tier-${tier}`}>
              <h2 id={`tier-${tier}`}>{TIERS[tier]}</h2>
              <div>
                {bots.map((b) => (
                  <button
                    key={b.id}
                    className="bot"
                    aria-pressed={b.id === bot.id}
                    onClick={() => set({ botId: b.id })}
                  >
                    <BotFace bot={b} />
                    <strong>{b.name}</strong>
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
      </section>

      <section className="panel config">
        <div className="chosen">
          <BotFace bot={bot} size={84} />
          <div>
            <h2>
              {bot.name} <em>{bot.rating}</em>
            </h2>
            <p>{bot.tagline}</p>
          </div>
        </div>
        <p className="plan">
          <strong>{mood.label}.</strong> {bot.style}. {mood.practise}.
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
                  onClick={() => set({ botId: b.id })}
                >
                  <BotFace bot={b} size={44} />
                  {TEMPERAMENTS[b.temperament].label}
                </button>
              ))}
            </div>
          </div>
        )}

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

        <h3>Clock</h3>
        <div className="clocks">
          <div role="group" aria-label="No timer">
            <span>Relaxed</span>
            <button
              className="chip"
              aria-pressed={!setup.tc}
              onClick={() => (setCustom(false), set({ tc: null }))}
            >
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
                  aria-pressed={!custom && setup.tc?.min === p.min && setup.tc?.inc === p.inc}
                  onClick={() => (setCustom(false), set({ tc: p }))}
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
              onClick={() => (
                setCustom(true),
                set({ tc: setup.tc && setup.tc.min >= 1 ? setup.tc : { min: 7, inc: 2 } })
              )}
            >
              Custom
            </button>
          </div>
        </div>
        {custom && setup.tc && (
          <div className="sliders">
            <label>
              Minutes each <output>{setup.tc.min}</output>
              <input
                type="range"
                min="1"
                max="90"
                value={setup.tc.min}
                onChange={(e) => set({ tc: { min: Number(e.target.value), inc: setup.tc!.inc } })}
              />
            </label>
            <label>
              Seconds added per move <output>{setup.tc.inc}</output>
              <input
                type="range"
                min="0"
                max="60"
                value={setup.tc.inc}
                onChange={(e) => set({ tc: { min: setup.tc!.min, inc: Number(e.target.value) } })}
              />
            </label>
          </div>
        )}

        <h3>Your pieces</h3>
        <Chips<ColorPick>
          label="Your pieces"
          value={colorPick}
          onChange={setColorPick}
          options={[
            { id: "random", name: "Surprise me" },
            { id: "w", name: "White" },
            { id: "b", name: "Black" },
          ]}
        />

        <h3>Rules</h3>
        <div className="mode" role="group" aria-label="Game type">
          <button aria-pressed={setup.rated} onClick={() => set({ rated: true })}>
            <strong>Rated</strong>
            <span>Counts towards your {RATING_NAMES[key]} rating. No help.</span>
          </button>
          <button
            aria-pressed={!setup.rated}
            onClick={() =>
              set({
                rated: false,
                assists: Object.values(setup.assists).some(Boolean) ? setup.assists : PRACTICE,
              })
            }
          >
            <strong>Practice</strong>
            <span>Take moves back, get hints, learn. Rating stays put.</span>
          </button>
        </div>
        <h3>Options</h3>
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
        </div>
        <div className="start">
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
          <button className="primary big" onClick={start}>
            <Icon name="play" /> Play {bot.name}, {tcLabel(setup.tc).toLowerCase()}
          </button>
        </div>
      </section>
    </div>
  );
}
