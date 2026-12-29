import { useEffect, useMemo, useRef, useState } from "react";
import { BotFace } from "../components/BotFace";
import { Chips, Icon, signed, Toggle } from "../components/ui";
import { BOTS, botById, nearestBot, TEMPERAMENTS, type Temperament } from "../lib/bots";
import { shuffledFen } from "../lib/chess960";
import { stakes } from "../lib/rating";
import { BOT_RD, currentRating } from "../lib/results";
import { setState, uid, useStore, type GameSetup, type LiveGame } from "../lib/store";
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
  const finished = useStore((s) => s.games.find((g) => g.id === playing));
  if (live) {
    if (playing !== live.id) setPlaying(live.id);
    return <GameScreen key={live.id} live={live} />;
  }
  if (finished) return <GameOver game={finished} onClose={() => setPlaying(null)} />;
  return <Setup />;
}

type Filter = "all" | Temperament;
type ColorPick = "w" | "b" | "random";

function Setup() {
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
  const pool = poolFor(setup.tc);
  const me = currentRating(state, pool);
  const odds = useMemo(() => stakes(me, { r: bot.rating, rd: BOT_RD }), [me.r, me.rd, bot.rating]);
  const shown = BOTS.filter((b) => filter === "all" || b.temperament === filter);
  const nearest = nearestBot(me.r);
  const roster = useRef<HTMLDivElement>(null);
  // The roster scrolls sideways on a phone, so start it at whoever is picked.
  useEffect(() => {
    const el = roster.current;
    const b = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && b)
      el.scrollLeft = b.offsetLeft - el.offsetLeft - (el.clientWidth - b.clientWidth) / 2;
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
          {shown.map((b) => (
            <button
              key={b.id}
              className="bot"
              aria-pressed={b.id === bot.id}
              onClick={() => set({ botId: b.id })}
            >
              <BotFace bot={b} />
              <strong>{b.name}</strong>
              <span>
                {b.rating}
                {b === nearest && <em> your level</em>}
              </span>
            </button>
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

        <h3>Clock</h3>
        <div className="clocks">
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
              {k === "classical" && (
                <button
                  className="chip"
                  aria-pressed={!setup.tc}
                  onClick={() => (setCustom(false), set({ tc: null }))}
                >
                  No clock
                </button>
              )}
            </div>
          ))}
          <div>
            <span>Your own</span>
            <button
              className="chip"
              aria-pressed={custom}
              onClick={() => (setCustom(true), set({ tc: setup.tc ?? { min: 7, inc: 2 } }))}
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
          <button aria-pressed={setup.rated} onClick={() => set({ rated: true, shuffle: false })}>
            <strong>Rated</strong>
            <span>Counts towards your {POOL_NAMES[pool].toLowerCase()} rating. No help.</span>
          </button>
          <button aria-pressed={!setup.rated} onClick={() => set({ rated: false })}>
            <strong>Practice</strong>
            <span>Take moves back, get hints, learn. Rating stays put.</span>
          </button>
        </div>
        {!setup.rated && (
          <div className="toggles">
            {(
              [
                ["takebacks", "Take backs", "Undo as often as you like"],
                ["hints", "Hints", "Show the engine's favourite move"],
                ["coach", "Coach", "Tell me when I slip, and what was better"],
                ["evalBar", "Evaluation bar", "Who's winning, live"],
              ] as const
            ).map(([k, label, hint]) => (
              <Toggle
                key={k}
                label={label}
                hint={hint}
                on={setup.assists[k]}
                onChange={(v) => set({ assists: { ...setup.assists, [k]: v } })}
              />
            ))}
            <Toggle
              label="Shuffled back rank"
              hint="Chess960 starting positions, without castling"
              on={setup.shuffle}
              onChange={(v) => set({ shuffle: v })}
            />
          </div>
        )}
        <div className="start">
          {setup.rated && (
            <p className="odds">
              <span>
                {POOL_NAMES[pool]} <b>{Math.round(me.r)}</b>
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
          <button className="primary big" onClick={start}>
            <Icon name="play" /> Play {bot.name}, {tcLabel(setup.tc).toLowerCase()}
          </button>
        </div>
      </section>
    </div>
  );
}
