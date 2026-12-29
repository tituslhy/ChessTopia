import { memo, type ReactNode } from "react";
import { FINISHES, finishTheme, type PieceSet, type Tone } from "../lib/themes";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

/* Classic: outlines by Colin M.L. Burnett ("cburnett"), used under its BSD licence. */
const HORSE_BODY = "M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21";
const HORSE_HEAD =
  "M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3";
const CLASSIC: Record<PieceType, { fills: string[]; lines?: string }> = {
  p: {
    fills: [
      "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z",
    ],
  },
  n: { fills: [HORSE_BODY, HORSE_HEAD], lines: "M9 25.5h.1M14.6 15.6l-.5.9" },
  b: {
    fills: [
      "M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z",
      "M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z",
      "M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z",
    ],
    lines: "M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5",
  },
  r: {
    fills: [
      "M9 39h27v-3H9v3zm3-3v-4h21v4H12zm-1-22V9h4v2h5V9h5v2h5V9h4v5",
      "M34 14l-3 3H14l-3-3",
      "M31 17v12.5H14V17",
      "M31 29.5l1.5 2.5h-20l1.5-2.5",
    ],
    lines: "M11 14h23",
  },
  q: {
    fills: [
      "M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z",
      "M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z",
      "M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
    ],
    lines: "M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0",
  },
  k: {
    fills: [
      "M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5",
      "M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z",
    ],
    lines:
      "M22.5 11.63V6M20 8h5M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0",
  },
};

/* Dark pieces need their inner detail in a light colour to stay readable. */
const detail = (tone: Tone, dark: boolean) => (dark ? tone.shine : tone.line);

function classic(type: PieceType, tone: Tone, dark: boolean): ReactNode {
  const { fills, lines } = CLASSIC[type];
  return (
    <g strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {fills.map((d) => (
        <path key={d} d={d} fill={tone.body} stroke={tone.line} />
      ))}
      {lines && <path d={lines} fill="none" stroke={detail(tone, dark)} />}
    </g>
  );
}

function neon(type: PieceType, tone: Tone): ReactNode {
  const { fills, lines } = CLASSIC[type];
  return (
    <g strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" stroke={tone.body}>
      {fills.map((d) => (
        <path key={d} d={d} fill={tone.line} fillOpacity="0.82" />
      ))}
      {lines && <path d={lines} fill="none" strokeWidth="1.3" />}
    </g>
  );
}

function token(type: PieceType, tone: Tone, dark: boolean): ReactNode {
  const { fills, lines } = CLASSIC[type];
  const ink = detail(tone, dark);
  return (
    <>
      <circle cx="22.5" cy="24" r="19" fill={tone.line} />
      <circle cx="22.5" cy="22.5" r="19" fill={tone.shade} stroke={tone.line} />
      <circle cx="22.5" cy="22.5" r="16.4" fill={tone.body} stroke={ink} strokeOpacity="0.35" />
      <g
        transform="translate(22.5 22.5) scale(.62) translate(-22.5 -24)"
        stroke={ink}
        strokeWidth="1.4"
      >
        {fills.map((d) => (
          <path key={d} d={d} fill={ink} />
        ))}
        {lines && <path d={lines} fill="none" stroke={tone.body} strokeWidth="1.8" />}
      </g>
    </>
  );
}

/* Turned wood: stacked rings, each lit from the left like something off a lathe. */
const C = 22.5;
const ring = (y: number, r: number, h: number) => (
  <rect key={`r${y}`} x={C - r} y={y} width={r * 2} height={h} rx={h / 2} />
);
const stem = (y1: number, r1: number, y2: number, r2: number) => {
  const h = y2 - y1;
  const a = `${y1 + h * 0.6}`;
  const b = `${y2 - h * 0.18}`;
  return (
    <path
      key={`s${y1}`}
      d={`M${C - r1} ${y1}C${C - r1} ${a} ${C - r2 * 0.72} ${b} ${C - r2} ${y2}H${C + r2}C${C + r2 * 0.72} ${b} ${C + r1} ${a} ${C + r1} ${y1}Z`}
    />
  );
};
const foot = (r: number) => [ring(34, r - 2, 3), ring(36.6, r, 4.6)];
const STAUNTON: Record<PieceType, ReactNode> = {
  p: [
    stem(20, 2.6, 34.6, 6.4),
    ...foot(9.6),
    ring(19, 5.4, 2.4),
    <circle key="h" cx={C} cy="14" r="5.4" />,
  ],
  r: [
    stem(16, 6, 34.6, 8),
    ...foot(11.4),
    ring(16.2, 7.6, 2.2),
    <path key="t" d="M13.6 7.4h4v2.8h2.9V7.4h4v2.8h2.9V7.4h4l-.7 9.2H14.3z" />,
  ],
  n: [
    ...foot(11),
    <path
      key="h"
      d="M20.4 5.2c.8 1 1.5 1.9 2 3 8.600 1.300 12.400 7.600 11.600 15.600-.5 4.600-2.400 7.400-1.800 11.200H13.600c.2-5.200 6.600-7.400 7.400-12.600-2 1.400-3.700 1.700-5.500 1.800-1 1.300-1.900 2.700-3.400 2.500-1.300-.2-2.500-1.600-2.400-3 .2-2.200 3.300-5.600 4.500-8.800.8-2.200 2.200-4 4.200-5.200-.2-1.600.7-3.500 2-4.500z"
    />,
  ],
  b: [
    stem(20.5, 3, 34.6, 7.2),
    ...foot(10.6),
    ring(21.2, 6.4, 2.3),
    <path
      key="m"
      d="M22.500 8.200c4.400 2.600 6.200 5.800 6.200 8.600 0 2.500-1.400 4.300-3 5.200h-6.400c-1.600-.9-3-2.700-3-5.200 0-2.800 1.800-6 6.200-8.600z"
    />,
    <circle key="t" cx={C} cy="7" r="2" />,
  ],
  q: [
    stem(19, 4, 34.6, 8),
    ...foot(11.6),
    ring(19.4, 7, 2.3),
    <path
      key="c"
      d="M12.800 8.800l4 3.600 2.600-4.600 3.100 4.200 3.100-4.200 2.600 4.600 4-3.600-3.700 10.800h-12z"
    />,
    <circle key="t" cx={C} cy="6" r="2.200" />,
  ],
  k: [
    stem(18, 4.2, 34.6, 8.2),
    ...foot(11.8),
    ring(19, 7.2, 2.3),
    <path key="c" d="M14.500 11.200c3-2.200 13-2.200 16 0l-2.300 8.200H16.800z" />,
    <path
      key="x"
      d="M21.100 2.600h2.800v2.500h2.700v2.700h-2.700v2.600h-2.800V7.800h-2.700V5.100h2.700z"
    />,
  ],
};
const STAUNTON_DETAIL: Partial<Record<PieceType, string>> = {
  n: "M17.900 13.200h.2M12.300 22.300l.9-.6M27 11.500c3 2.600 4.200 6 3.900 10",
  b: "M24.200 11.600l-2.600 4.600",
};
function staunton(type: PieceType, tone: Tone, dark: boolean, grad: string): ReactNode {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="22.500" cy="40.600" rx="12.500" ry="2" fill="#000" opacity="0.22" />
      <g fill={`url(#${grad})`} stroke={tone.line} strokeWidth="1">
        {STAUNTON[type]}
      </g>
      {STAUNTON_DETAIL[type] && (
        <path
          d={STAUNTON_DETAIL[type]}
          fill="none"
          stroke={detail(tone, dark)}
          strokeWidth="1.500"
        />
      )}
    </g>
  );
}

function bauhaus(type: PieceType, tone: Tone, dark: boolean): ReactNode {
  const ink = detail(tone, dark);
  const fill = { fill: tone.body, stroke: tone.line, strokeWidth: 1.3 };
  const shade = { fill: tone.shade, stroke: tone.line, strokeWidth: 1.3 };
  const shapes: Record<PieceType, ReactNode> = {
    p: (
      <>
        <path d="M11.500 38a11 11 0 0 1 22 0z" {...shade} />
        <circle cx="22.500" cy="19" r="7" {...fill} />
      </>
    ),
    r: (
      <>
        <path d="M10.500 8h6v4h3.500V8h5v4h3.500V8h6v12h-24z" {...fill} />
        <path d="M13.500 20h18v18h-18z" {...shade} />
        <path d="M19 38v-7a3.500 3.500 0 0 1 7 0v7z" fill={ink} />
      </>
    ),
    n: (
      <>
        <path d="M32.500 7v31h-20z" {...shade} />
        <path d="M32.500 7a21 21 0 0 0-21 17.500h11.500L32.500 18z" {...fill} />
        <circle cx="23.500" cy="15.500" r="1.900" fill={ink} />
      </>
    ),
    b: (
      <>
        <path d="M12.500 38a10 10 0 0 1 20 0z" {...shade} />
        <path
          d="M22.500 6c9.500 8.500 9.500 17 0 25.500-9.500-8.500-9.500-17 0-25.500z"
          {...fill}
        />
        <path d="M26 13l-6.500 9" stroke={ink} strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
    q: (
      <>
        <path d="M8.500 11.500l7.500 9 6.500-13 6.500 13 7.500-9-4 16.500h-20z" {...fill} />
        <path d="M12.500 28h20v10h-20z" {...shade} />
        <circle cx="22.500" cy="33" r="2.600" fill={ink} />
      </>
    ),
    k: (
      <>
        <path d="M20 5h5v4.500h4.500v5H25V19h-5v-4.500h-4.500v-5H20z" {...fill} />
        <path d="M10.500 19h24L31 28.500H14z" {...fill} />
        <path d="M12.500 28.500h20V38h-20z" {...shade} />
        <path d="M17 33.200h11" stroke={ink} strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
  };
  return <g strokeLinejoin="round">{shapes[type]}</g>;
}

/* Pixel: "#" is body, "o" is shade. The outline is worked out from the shape. */
const PIXELS: Record<PieceType, string[]> = {
  p: [
    "",
    "",
    "",
    "....##......",
    "...####.....",
    "...###o.....",
    "....#o......",
    "...###o.....",
    "....#o......",
    "...###o.....",
    "..#####o....",
    "..####oo....",
  ],
  r: [
    "",
    "",
    ".##.##.#o...",
    ".##.##.#o...",
    ".######oo...",
    "..#####o....",
    "..#####o....",
    "..#####o....",
    "..#####o....",
    "..#####o....",
    ".######oo...",
    ".######oo...",
  ],
  n: [
    "",
    "...#..#.....",
    "...####o....",
    "..#.###oo...",
    ".######oo...",
    ".#######o...",
    ".##.####o...",
    "...####oo...",
    "..#####o....",
    "..####oo....",
    ".######oo...",
    ".######oo...",
  ],
  b: [
    "",
    "....##......",
    "....#o......",
    "...##.o.....",
    "..##.##o....",
    "..#.###o....",
    "..#####o....",
    "...###o.....",
    "....#o......",
    "...###o.....",
    "..#####o....",
    ".######oo...",
  ],
  q: [
    "",
    "#...##...o..",
    "##.####.oo..",
    "##.####.oo..",
    ".########o..",
    ".#######o...",
    "..#####o....",
    "..#####o....",
    "...###o.....",
    "..#####o....",
    ".#######o...",
    ".#######o...",
  ],
  k: [
    "....##......",
    "..######....",
    "....##......",
    ".##.##.#o...",
    "#########o..",
    "#########o..",
    ".#######o...",
    "..#####o....",
    "..#####o....",
    "..#####o....",
    ".#######o...",
    ".#######o...",
  ],
};
const PIXEL_PATHS = Object.fromEntries(
  (Object.keys(PIXELS) as PieceType[]).map((type) => {
    const rows = PIXELS[type].map((r) => r.padEnd(12, "."));
    const at = (x: number, y: number) => rows[y]?.[x] ?? ".";
    const width = Math.max(...rows.map((r) => r.search(/\.*$/)));
    const cell = 3.1;
    const ox = (45 - width * cell) / 2;
    const layers = { "#": "", o: "", line: "" };
    for (let y = -1; y <= 12; y++)
      for (let x = -1; x <= 12; x++) {
        const c = at(x, y);
        const edge =
          c === "." &&
          [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== ".");
        const key = c === "#" ? "#" : c === "o" ? "o" : edge ? "line" : null;
        if (key)
          layers[key] +=
            `M${(ox + x * cell).toFixed(2)} ${(3.6 + y * cell).toFixed(2)}h${cell}v${cell}h-${cell}z`;
      }
    return [type, layers];
  }),
) as Record<PieceType, { "#": string; o: string; line: string }>;

function pixel(type: PieceType, tone: Tone): ReactNode {
  const p = PIXEL_PATHS[type];
  // A hairline stroke in the same colour closes the seams between cells.
  return (
    <g strokeWidth="0.300">
      <path d={p.line} fill={tone.line} stroke={tone.line} />
      <path d={p["#"]} fill={tone.body} stroke={tone.body} />
      <path d={p.o} fill={tone.shade} stroke={tone.shade} />
    </g>
  );
}

export function draw(
  set: PieceSet,
  type: PieceType,
  tone: Tone,
  dark: boolean,
  grad: string,
): ReactNode {
  if (set === "classic") return classic(type, tone, dark);
  if (set === "neon") return neon(type, tone);
  if (set === "token") return token(type, tone, dark);
  if (set === "bauhaus") return bauhaus(type, tone, dark);
  if (set === "pixel") return pixel(type, tone);
  return staunton(type, tone, dark, grad);
}

export const Piece = memo(function Piece({
  type,
  color,
  set,
  finish,
}: {
  type: PieceType;
  color: "w" | "b";
  set: PieceSet;
  finish: string;
}) {
  const f = finishTheme(finish);
  const tone = f[color];
  return (
    <svg
      viewBox="0 0 45 45"
      className="piece-art"
      aria-hidden="true"
      style={set === "neon" ? { filter: `drop-shadow(0 0 3px ${tone.body})` } : undefined}
    >
      {draw(set, type, tone, color === "b", `lathe-${f.id}-${color}`)}
    </svg>
  );
});

/** Shared gradients for the turned pieces. Mounted once, near the root. */
export function PieceDefs() {
  return (
    <svg width="0" height="0" className="defs" aria-hidden="true">
      <defs>
        {FINISHES.flatMap((f) =>
          (["w", "b"] as const).map((c) => (
            <linearGradient key={f.id + c} id={`lathe-${f.id}-${c}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor={f[c].shade} />
              <stop offset="0.140" stopColor={f[c].body} />
              <stop offset="0.320" stopColor={f[c].shine} />
              <stop offset="0.500" stopColor={f[c].body} />
              <stop offset="1" stopColor={f[c].shade} />
            </linearGradient>
          )),
        )}
      </defs>
    </svg>
  );
}
