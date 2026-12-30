import { useRef, useState, useSyncExternalStore } from "react";
import { Board, boardStyle } from "../components/Board";
import { Piece } from "../components/Piece";
import { Chips, Icon, Toggle } from "../components/ui";
import { bringMistakes } from "../lib/results";
import { getState, readSave, setState, useStore, type Settings } from "../lib/store";
import { restoreSave, syncNow, syncPhase, watchSync } from "../lib/sync";
import {
  boardTheme,
  BOARDS,
  FINISHES,
  PIECE_SETS,
  PRESETS,
  roomFor,
  roomTheme,
  ROOMS,
  shuffleStyle,
  useScheme,
  withBoard,
  type Mode,
  type Style,
} from "../lib/themes";
import { dayKey } from "../lib/time";

const DEMO = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";

function Swatch({ style }: { style: Style }) {
  const tex = boardTheme(style.board).texture;
  return (
    <span className="mini" style={boardStyle(style)} data-texture={tex}>
      <Piece type="n" color="w" set={style.pieces} finish={style.finish} />
      <Piece type="k" color="b" set={style.pieces} finish={style.finish} />
      <Piece type="q" color="b" set={style.pieces} finish={style.finish} />
      <Piece type="p" color="w" set={style.pieces} finish={style.finish} />
    </span>
  );
}

export function StylePage() {
  const style = useStore((s) => s.style);
  const settings = useStore((s) => s.settings);
  const scheme = useScheme(settings.mode);
  const set = (patch: Partial<Style>) =>
    setState((s) => ({ ...s, style: { ...s.style, ...patch } }));
  const matching = style.match !== false;
  // Violet and the colours that match Amethyst are the same, so compare what's on screen.
  const accent = (s: Style) => roomTheme(s.room).dark["--accent"];
  const same = (a: Style, b: Style) =>
    a.board === b.board &&
    a.pieces === b.pieces &&
    a.finish === b.finish &&
    accent(a) === accent(b);
  const option = (
    id: string,
    name: string,
    on: boolean,
    patch: Partial<Style>,
    body: React.ReactNode,
  ) => (
    <button key={id} className="swatch" aria-pressed={on} onClick={() => set(patch)}>
      {body}
      <span>{name}</span>
    </button>
  );

  return (
    <div className="split styler">
      <div className="stage">
        <Board fen={DEMO} movable={null} lastMove={["d1", "h5"]} label="Preview" />
      </div>
      <div className="side">
        <h1>Make it yours</h1>
        <h2>Light or dark</h2>
        <Chips<Mode>
          label="Light or dark"
          value={settings.mode}
          onChange={(mode) => setState((s) => ({ ...s, settings: { ...s.settings, mode } }))}
          options={[
            { id: "light", name: "Light" },
            { id: "dark", name: "Dark" },
            { id: "auto", name: "Same as my device" },
          ]}
        />
        <button
          className="primary"
          onClick={() => {
            const next = shuffleStyle();
            set(matching ? withBoard(next, next.board) : next);
          }}
        >
          <Icon name="dice" /> Shuffle everything
        </button>
        <h2>Ready-made</h2>
        <div className="swatches">
          {PRESETS.map((p) =>
            option(p.name, p.name, same(p.style, style), p.style, <Swatch style={p.style} />),
          )}
        </div>
        <h2>Board</h2>
        <Toggle
          label="Match my board"
          hint="Pick a board and the site's colours follow. Ready-made looks keep their own."
          on={matching}
          onChange={(match) => set({ match, room: match ? roomFor(style.board) : style.room })}
        />
        <div className="swatches">
          {BOARDS.map((b) =>
            option(
              b.id,
              b.name,
              style.board === b.id,
              withBoard(style, b.id),
              <span
                className="mini"
                style={boardStyle({ board: b.id })}
                data-texture={b.texture}
              />,
            ),
          )}
        </div>
        <h2>Pieces</h2>
        <div className="swatches">
          {PIECE_SETS.map((p) =>
            option(
              p.id,
              p.name,
              style.pieces === p.id,
              { pieces: p.id },
              <Swatch style={{ ...style, pieces: p.id }} />,
            ),
          )}
        </div>
        <h2>Piece colours</h2>
        <div className="swatches">
          {FINISHES.map((f) =>
            option(
              f.id,
              f.name,
              style.finish === f.id,
              { finish: f.id },
              <Swatch style={{ ...style, finish: f.id }} />,
            ),
          )}
        </div>
        <h2>Site colour</h2>
        <p className="fine">Prefer your own mix? Picking one here turns matching off.</p>
        <div className="swatches">
          {ROOMS.map((r) =>
            option(
              r.id,
              r.name,
              style.room === r.id,
              { room: r.id, match: false },
              <span className="roomlet" style={roomTheme(r.id)[scheme] as React.CSSProperties}>
                <i />
                <b />
              </span>,
            ),
          )}
        </div>
        <SettingsPanel settings={settings} />
        <Backup />
      </div>
    </div>
  );
}

function SettingsPanel({ settings }: { settings: Settings }) {
  const set = (patch: Partial<Settings>) =>
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  return (
    <section className="panel toggles">
      <h2>Feel</h2>
      <Toggle label="Sounds" on={settings.sound} onChange={(v) => set({ sound: v })} />
      <Toggle
        label="Bots talk during games"
        hint="Trash talk included. They can't hear you."
        on={settings.chat}
        onChange={(v) => set({ chat: v })}
      />
      <Toggle label="Pieces slide" on={settings.animate} onChange={(v) => set({ animate: v })} />
      <Toggle
        label="Show where a piece can go"
        on={settings.legalDots}
        onChange={(v) => set({ legalDots: v })}
      />
      <Toggle
        label="Letters and numbers on the board"
        on={settings.coordinates}
        onChange={(v) => set({ coordinates: v })}
      />
      <Toggle
        label="Always promote to a queen"
        on={settings.autoQueen}
        onChange={(v) => set({ autoQueen: v })}
      />
      <label className="slider">
        Puzzles a day <output>{settings.dailyGoal}</output>
        <input
          type="range"
          min="3"
          max="50"
          value={settings.dailyGoal}
          onChange={(e) => set({ dailyGoal: Number(e.target.value) })}
        />
      </label>
    </section>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const mistakes = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const save = () => {
    const { sync: _, ...mine } = getState();
    const url = URL.createObjectURL(new Blob([JSON.stringify(mine)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `chesstopia-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const restore = async (f: File) => {
    const next = readSave(await f.text());
    if (!next) return setMessage("That file isn't a ChessTopia backup. Nothing was changed.");
    restoreSave(next);
    setMessage("Restored.");
  };
  const bring = async (f: File) => {
    const old = readSave(await f.text());
    if (!old) return setMessage("That file isn't a ChessTopia backup. Nothing was changed.");
    const before = getState().puzzles.retry.length;
    setState((s) => bringMistakes(s, old));
    const n = getState().puzzles.retry.length - before;
    setMessage(
      n > 0
        ? `Added ${n} mistake ${n === 1 ? "puzzle" : "puzzles"}. Your ratings and games are as they were.`
        : "There's nothing new to practise in that file. Nothing was changed.",
    );
  };
  return (
    <section className="panel">
      <h2>Your data</h2>
      <SyncStatus />
      <div className="row">
        <button className="quiet" onClick={save}>
          Save a backup
        </button>
        <button className="quiet" onClick={() => file.current?.click()}>
          Restore a backup
        </button>
        <button className="quiet" onClick={() => mistakes.current?.click()}>
          Add mistake puzzles from a backup
        </button>
      </div>
      <input
        ref={mistakes}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void bring(f);
        }}
      />
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void restore(f);
        }}
      />
      {message && <p role="status">{message}</p>}
    </section>
  );
}

function SyncStatus() {
  const phase = useSyncExternalStore(watchSync, syncPhase);
  const at = useStore((s) => s.sync?.at);
  if (phase === "off")
    return (
      <p>
        Ratings, games and puzzles live on this device only. Save a file now and then, or to move to
        another phone. Restoring replaces what's here.
      </p>
    );
  const when = at
    ? new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : "";
  const last = when ? ` Last time: ${when}.` : "";
  const words = {
    busy: "Matching up with your other devices…",
    done: `Your devices match.${last}`,
    offline: `No signal. Everything is saved here and catches up later.${last}`,
    signedout: "You're signed out, so this device isn't matched with your others.",
    problem: `Couldn't reach your online save. Everything is still saved here.${last}`,
  }[phase];
  return (
    <>
      <p role="status">{words}</p>
      <p>Restoring a backup adds its games to what's online.</p>
      {phase === "signedout" ? (
        <button className="primary" onClick={() => location.reload()}>
          Sign in again
        </button>
      ) : (
        <button className="quiet" disabled={phase === "busy"} onClick={() => void syncNow()}>
          Match now
        </button>
      )}
    </>
  );
}
