import { is960, newGame } from "../lib/rules";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Grade } from "../lib/review";
import { boardTheme, type Style } from "../lib/themes";
import { useStore } from "../lib/store";
import { GradeGlyph } from "./Grade";
import { Piece, type PieceType } from "./Piece";

export type Arrow = { from: string; to: string; kind: "hint" | "best" | "threat" | "mine" };
/** What to pin on a square: a right or wrong answer, or how good a move was. */
export type Mark = "right" | "wrong" | Grade;

/** A right-click, or Ctrl+click, which is the same thing on a Mac. */
export const isRightClick = (e: { button: number; ctrlKey: boolean }) =>
  e.button === 2 || (e.button === 0 && e.ctrlKey);

interface Props {
  fen: string;
  flipped?: boolean;
  /** The side this person may move, or null for look-don't-touch. */
  movable: "w" | "b" | null;
  onMove?: (uci: string) => void;
  lastMove?: [string, string] | null;
  arrows?: Arrow[];
  marks?: Record<string, Mark>;
  premoves?: boolean;
  label?: string;
}

interface Placed {
  key: number;
  sq: string;
  type: PieceType;
  color: "w" | "b";
}

const FILES = "abcdefgh";
const xy = (sq: string, flipped: boolean): [number, number] => {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return flipped ? [7 - f, r] : [f, 7 - r];
};
const squareAt = (x: number, y: number, flipped: boolean) =>
  flipped ? `${FILES[7 - x]}${y + 1}` : `${FILES[x]}${8 - y}`;
const NAMES: Record<PieceType, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** The board from a FEN, without needing the position to be legal. */
function readFen(fen: string): Omit<Placed, "key">[] {
  const out: Omit<Placed, "key">[] = [];
  fen
    .split(" ")[0]
    .split("/")
    .forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) f += Number(ch);
        else {
          const type = ch.toLowerCase() as PieceType;
          out.push({ sq: `${FILES[f]}${8 - r}`, type, color: ch === type ? "b" : "w" });
          f++;
        }
      }
    });
  return out;
}

/** Give each piece a stable identity between positions, so it can slide instead of jump. */
function track(prev: Placed[], next: Omit<Placed, "key">[], fresh: () => number): Placed[] {
  const left = new Map(prev.map((p) => [p.sq, p]));
  const placed: (Placed | null)[] = next.map((n) => {
    const same = left.get(n.sq);
    if (same && same.type === n.type && same.color === n.color) {
      left.delete(n.sq);
      return same;
    }
    return null;
  });
  return next.map((n, i) => {
    if (placed[i]) return placed[i];
    const from =
      [...left.values()].find((p) => p.color === n.color && p.type === n.type) ??
      [...left.values()].find((p) => p.color === n.color && p.type === "p" && /[18]/.test(n.sq[1]));
    if (from) left.delete(from.sq);
    return { ...n, key: from?.key ?? fresh() };
  });
}

export function boardStyle(style: Pick<Style, "board">): CSSProperties {
  const t = boardTheme(style.board);
  return {
    "--sq-light": t.light,
    "--sq-dark": t.dark,
    "--frame": t.frame,
    "--glow": t.glow,
  } as CSSProperties;
}

export function Board({
  fen,
  flipped = false,
  movable,
  onMove,
  lastMove,
  arrows = [],
  marks = {},
  premoves = false,
  label = "Chess board",
}: Props) {
  const style = useStore((s) => s.style);
  const settings = useStore((s) => s.settings);
  const theme = boardTheme(style.board);
  const el = useRef<HTMLDivElement>(null);
  const counter = useRef(0);
  const [tracked, setTracked] = useState<{ fen: string; pieces: Placed[] }>(() => ({
    fen,
    pieces: track([], readFen(fen), () => counter.current++),
  }));
  const [selected, setSelected] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<{ from: string; to: string } | null>(null);
  const [premove, setPremove] = useState<{ from: string; to: string; piece?: PieceType } | null>(
    null,
  );
  const [cursor, setCursor] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ sq: string; x: number; y: number; over: string } | null>(null);
  const press = useRef<{ sq: string; x: number; y: number; wasSelected: boolean } | null>(null);
  const skipSlide = useRef(false);
  /** Arrows you've drawn to think with. One that starts and ends on a square is a ring. */
  const [drawn, setDrawn] = useState<Arrow[]>([]);
  const [aim, setAim] = useState<Arrow | null>(null);
  /** On a touch screen, holding a finger still on a square starts an arrow, as a right-click does. */
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const letGo = () => {
    clearTimeout(hold.current?.timer);
    hold.current = null;
  };
  useEffect(() => letGo, []);
  const [touch, setTouch] = useState(false);

  if (tracked.fen !== fen) {
    setTracked({ fen, pieces: track(tracked.pieces, readFen(fen), () => counter.current++) });
    // Keep hold of a piece you'd already picked up when the bot moved, unless it got taken.
    const held = readFen(fen).find((p) => p.sq === selected);
    if (held?.color !== movable) setSelected(null);
    // The same goes for choosing a promotion: the bot moving mustn't snatch the choice away.
    const pawn = readFen(fen).find((p) => p.sq === promoting?.from);
    if (pawn?.type !== "p" || pawn.color !== movable) setPromoting(null);
    // Plans you made while the bot was thinking are still worth seeing after it moves.
    if (movable === null || fen.split(" ")[1] !== movable) setDrawn([]);
  }
  // Drawn in a fixed order: moving DOM nodes around would cut their slide short.
  const pieces = useMemo(() => [...tracked.pieces].sort((a, b) => a.key - b.key), [tracked]);
  const bySquare = useMemo(() => new Map(pieces.map((p) => [p.sq, p])), [pieces]);
  const turn = fen.split(" ")[1] as "w" | "b";
  const myTurn = movable !== null && movable === turn;

  const { reach: legal, castles } = useMemo(() => {
    const map = new Map<string, string[]>();
    const castles = new Map<string, string>();
    try {
      for (const m of newGame(fen).moves({ verbose: true })) {
        map.set(m.from, [...new Set([...(map.get(m.from) ?? []), m.to])]);
      }
      // Chess960 castling is the king taking its own rook, but dropping the king where it
      // lands works too, unless that's already an ordinary step.
      if (is960(fen))
        for (const m of newGame(fen).moves({ verbose: true })) {
          if (!m.isKingsideCastle() && !m.isQueensideCastle()) continue;
          const lands = (m.isKingsideCastle() ? "g" : "c") + m.from[1];
          const reach = map.get(m.from)!;
          if (lands === m.from || reach.includes(lands)) continue;
          reach.push(lands);
          castles.set(m.from + lands, m.lan);
        }
    } catch {
      // Not a playable position: show it, but offer no moves.
    }
    return { reach: map, castles };
  }, [fen]);
  if (promoting && myTurn && !legal.get(promoting.from)?.includes(promoting.to)) setPromoting(null);
  const checked = useMemo(() => {
    try {
      const c = newGame(fen);
      return c.isCheck() ? (c.findPiece({ type: "k", color: c.turn() })[0] as string) : null;
    } catch {
      return null;
    }
  }, [fen]);

  const isPromotion = (from: string, to: string) =>
    bySquare.get(from)?.type === "p" && /[18]/.test(to[1]);

  const attempt = (from: string, to: string): boolean => {
    if (!movable || from === to) return false;
    if (!myTurn) {
      if (!premoves) return false;
    } else if (!legal.get(from)?.includes(to)) return false;
    setSelected(null);
    if (isPromotion(from, to) && !settings.autoQueen) setPromoting({ from, to });
    else commit(from, to, isPromotion(from, to) ? "q" : undefined);
    return true;
  };
  const send = (from: string, to: string, piece?: PieceType) =>
    onMove?.(castles.get(from + to) ?? from + to + (piece ?? ""));
  /** Play the move, or line it up if it isn't our turn yet. */
  const commit = (from: string, to: string, piece?: PieceType) => {
    if (myTurn) send(from, to, piece);
    else setPremove({ from, to, piece });
  };

  // The moment it's our turn, try the move that was lined up.
  useEffect(() => {
    if (!premove || !myTurn) return;
    setPremove(null);
    const { from, to, piece } = premove;
    if (legal.get(from)?.includes(to)) send(from, to, piece);
    // Only a new position should trigger this.
  }, [fen, myTurn]);

  const canGrab = (sq: string) =>
    movable !== null && bySquare.get(sq)?.color === movable && (myTurn || premoves);

  const squareFromEvent = (e: { clientX: number; clientY: number }) => {
    const box = el.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * 8);
    const y = Math.floor(((e.clientY - box.top) / box.height) * 8);
    return x < 0 || y < 0 || x > 7 || y > 7 ? null : squareAt(x, y, flipped);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const sq = squareFromEvent(e);
    if (!sq) return;
    if (promoting) return setPromoting(null);
    if (isRightClick(e)) {
      if (press.current) return;
      setAim({ from: sq, to: sq, kind: "mine" });
      el.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0) return;
    // A second finger isn't a move.
    if (!e.isPrimary) return;
    setTouch(e.pointerType === "touch");
    if (e.pointerType === "touch" && !canGrab(sq)) {
      const { pointerId } = e;
      letGo();
      hold.current = {
        x: e.clientX,
        y: e.clientY,
        timer: window.setTimeout(() => {
          hold.current = null;
          setAim({ from: sq, to: sq, kind: "mine" });
          el.current?.setPointerCapture(pointerId);
        }, 420),
      };
    }
    // A finger that may be starting another arrow leaves the ones already there.
    if (e.pointerType !== "touch" || canGrab(sq)) setDrawn([]);
    skipSlide.current = false;
    setCursor(null);
    if (premove) setPremove(null);
    if (selected && selected !== sq && attempt(selected, sq)) return;
    if (canGrab(sq)) {
      press.current = { sq, x: e.clientX, y: e.clientY, wasSelected: selected === sq };
      setSelected(sq);
      el.current!.setPointerCapture(e.pointerId);
    } else setSelected(null);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8)
      letGo();
    if (aim) {
      const to = squareFromEvent(e) ?? aim.from;
      if (to !== aim.to) setAim({ ...aim, to });
      return;
    }
    const p = press.current;
    if (!p) return;
    if (!drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
    const box = el.current!.getBoundingClientRect();
    setDrag({
      sq: p.sq,
      x: ((e.clientX - box.left) / box.width) * 8 - 0.5,
      y: ((e.clientY - box.top) / box.height) * 8 - 0.5,
      over: squareFromEvent(e) ?? "",
    });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    // A plain tap rubs out the arrows, as a click does.
    if (hold.current) setDrawn([]);
    letGo();
    if (aim) {
      const done = { ...aim, to: squareFromEvent(e) ?? aim.from };
      // Drawing the same one again rubs it out.
      const same = (a: Arrow) => a.from === done.from && a.to === done.to;
      setDrawn(drawn.some(same) ? drawn.filter((a) => !same(a)) : [...drawn, done]);
      setAim(null);
      return;
    }
    const p = press.current;
    press.current = null;
    if (!p) return;
    if (drag) {
      const to = squareFromEvent(e);
      skipSlide.current = true;
      setDrag(null);
      if (to) attempt(p.sq, to);
    } else if (p.wasSelected) setSelected(null);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (promoting) {
      if (e.key === "Escape") setPromoting(null);
      return;
    }
    // Left and right step through the moves (see useLookBack) until the square cursor is out.
    const stepping = (e.key === "ArrowLeft" || e.key === "ArrowRight") && !cursor;
    if (step[e.key] && !stepping) {
      e.preventDefault();
      const [x, y] = xy(cursor ?? selected ?? (flipped ? "e7" : "e2"), flipped);
      const clamp = (n: number) => Math.max(0, Math.min(7, n));
      setCursor(
        cursor
          ? squareAt(clamp(x + step[e.key][0]), clamp(y + step[e.key][1]), flipped)
          : squareAt(x, y, flipped),
      );
    } else if ((e.key === "Enter" || e.key === " ") && cursor) {
      e.preventDefault();
      if (selected && attempt(selected, cursor)) return;
      setSelected(canGrab(cursor) && selected !== cursor ? cursor : null);
    } else if (e.key === "Escape") {
      setCursor(null);
      setSelected(null);
      setPremove(null);
    }
  };

  const at = (sq: string): CSSProperties => {
    const [x, y] = xy(sq, flipped);
    return { transform: `translate(${x * 100}%, ${y * 100}%)` };
  };
  const spoken = cursor
    ? `${cursor}${bySquare.has(cursor) ? `, ${bySquare.get(cursor)!.color === "w" ? "white" : "black"} ${NAMES[bySquare.get(cursor)!.type]}` : ", empty"}${selected && legal.get(selected)?.includes(cursor) ? ", can move here" : ""}`
    : "";
  const shown = [
    ...arrows,
    ...drawn.filter((a) => a.from !== aim?.from || a.to !== aim.to),
    ...(aim ? [aim] : []),
  ];
  const targets = selected && settings.legalDots && myTurn ? (legal.get(selected) ?? []) : [];

  return (
    <div className="board-frame" style={boardStyle(style)}>
      <div
        ref={el}
        className={`board${drag ? " dragging" : ""}${settings.animate ? "" : " still"}`}
        data-texture={theme.texture}
        data-touch={touch || undefined}
        tabIndex={movable ? 0 : -1}
        role="application"
        aria-label={`${label}. Press the up arrow to start moving around the squares, Enter to pick up and place a piece, and Escape to stop. Left and right step through the moves.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          letGo();
          press.current = null;
          setDrag(null);
          setAim(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={onKeyDown}
        onBlur={() => setCursor(null)}
      >
        {lastMove?.map((sq) => (
          <i key={`l${sq}`} className="sq last" style={at(sq)} />
        ))}
        {premove &&
          [premove.from, premove.to].map((sq) => (
            <i key={`p${sq}`} className="sq pre" style={at(sq)} />
          ))}
        {selected && <i className="sq sel" style={at(selected)} />}
        {checked && <i className="sq check" style={at(checked)} />}
        {Object.entries(marks).map(([sq, kind]) => (
          <i
            key={`m${sq}`}
            className={`sq ${kind === "right" || kind === "wrong" ? "mark" : "g"}-${kind}`}
            style={at(sq)}
          />
        ))}
        {settings.coordinates &&
          Array.from({ length: 8 }, (_, i) => (
            <span key={i} aria-hidden="true">
              <b
                className={`coord rank ${i % 2 ? "on-dark" : "on-light"}`}
                style={{ top: `${i * 12.5}%` }}
              >
                {squareAt(0, i, flipped)[1]}
              </b>
              <b
                className={`coord file ${i % 2 ? "on-light" : "on-dark"}`}
                style={{ left: `${i * 12.5}%` }}
              >
                {squareAt(i, 7, flipped)[0]}
              </b>
            </span>
          ))}
        {targets.map((sq) => (
          <i key={`t${sq}`} className={`sq ${bySquare.has(sq) ? "take" : "dot"}`} style={at(sq)} />
        ))}
        {drag?.over && <i className="sq over" style={at(drag.over)} />}
        {pieces.map((p) => {
          const held = drag?.sq === p.sq;
          return (
            <div
              key={p.key}
              className={`piece${held ? " held" : ""}${skipSlide.current && lastMove?.[1] === p.sq ? " placed" : ""}${canGrab(p.sq) ? " mine" : ""}`}
              data-square={p.sq}
              style={
                held ? { transform: `translate(${drag.x * 100}%, ${drag.y * 100}%)` } : at(p.sq)
              }
            >
              <Piece type={p.type} color={p.color} set={style.pieces} finish={style.finish} />
            </div>
          );
        })}
        {Object.entries(marks).map(([sq, kind]) => (
          <i key={`b${sq}`} className={`sq stamp ${kind}`} style={at(sq)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {/* An answer looks like the move grade with the same tick or cross. */}
              <GradeGlyph grade={kind === "right" ? "good" : kind === "wrong" ? "miss" : kind} />
            </svg>
          </i>
        ))}
        {premove?.piece && (
          <div className="piece ghost" style={at(premove.to)}>
            <Piece type={premove.piece} color={movable!} set={style.pieces} finish={style.finish} />
          </div>
        )}
        {cursor && <i className="sq cursor" style={at(cursor)} />}
        {shown.length > 0 && (
          <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
            {shown.map((a) => {
              const [x1, y1] = xy(a.from, flipped).map((n) => n + 0.5);
              const [x2, y2] = xy(a.to, flipped).map((n) => n + 0.5);
              if (a.from === a.to)
                return (
                  <circle
                    key={a.from + a.to + a.kind}
                    className="arrow ring"
                    cx={x1}
                    cy={y1}
                    r={0.44}
                  />
                );
              const len = Math.hypot(x2 - x1, y2 - y1) || 1;
              const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
              const [bx, by] = [x2 - ux * 0.42, y2 - uy * 0.42];
              return (
                <g key={a.from + a.to + a.kind} className={`arrow ${a.kind}`}>
                  <line x1={x1 + ux * 0.25} y1={y1 + uy * 0.25} x2={bx} y2={by} />
                  <polygon
                    points={`${x2 - ux * 0.05},${y2 - uy * 0.05} ${bx - uy * 0.24},${by + ux * 0.24} ${bx + uy * 0.24},${by - ux * 0.24}`}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {promoting && (
          <div
            className="promote"
            role="dialog"
            aria-label="Promote to"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: `${xy(promoting.to, flipped)[0] * 12.5}%`,
              [xy(promoting.to, flipped)[1] === 0 ? "top" : "bottom"]: 0,
            }}
          >
            {(["q", "n", "r", "b"] as const).map((t, i) => (
              <button
                key={t}
                autoFocus={i === 0}
                aria-label={NAMES[t]}
                onClick={() => {
                  setPromoting(null);
                  commit(promoting.from, promoting.to, t);
                }}
              >
                <Piece type={t} color={movable!} set={style.pieces} finish={style.finish} />
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="sr" aria-live="polite">
        {spoken}
      </span>
    </div>
  );
}
