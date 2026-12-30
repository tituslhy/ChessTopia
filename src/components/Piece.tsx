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
const foot = (r: number) => [ring(33, r - 2, 3), ring(35.4, r, 4.4)];
const STAUNTON: Record<PieceType, ReactNode> = {
  p: [
    stem(24, 2.9, 33.6, 7),
    ...foot(10.2),
    ring(23.4, 5.9, 2.4),
    <circle key="h" cx={C} cy="18.6" r="5.7" />,
  ],
  r: [
    stem(19, 6.6, 33.6, 8.8),
    ...foot(12),
    ring(19.4, 8.4, 2.3),
    <path key="t" d="M12.7 11h4.4v2.7h3.2V11h4.4v2.7h3.2V11h4.4l-.8 8.8H13.5z" />,
  ],
  n: [
    ...foot(11.8),
    <path
      key="h"
      d="M20.4 8.800c.8 1 1.5 1.900 2 3 8.900 1.300 12.900 7.600 12.100 15-.4 3.600-2.300 5.200-1.700 7.800H12.900c.2-4 7.300-5.200 8.100-9-2 1.400-3.700 1.700-5.500 1.800-1 1.300-1.900 2.700-3.400 2.500-1.300-.2-2.500-1.600-2.400-3 .2-2.200 3.300-5.200 4.500-8.400.8-2.200 2.200-4 4.200-5.200-.2-1.600.7-3.500 2-4.500z"
    />,
  ],
  b: [
    stem(24, 3.4, 33.6, 7.8),
    ...foot(11.3),
    ring(23.6, 6.9, 2.4),
    <path
      key="m"
      d="M22.500 11.400c4.700 2.500 6.800 5.200 6.800 7.900 0 2.300-1.500 4-3.200 4.900h-7.200c-1.700-.9-3.200-2.600-3.200-4.900 0-2.700 2.100-5.400 6.800-7.900z"
    />,
    <circle key="t" cx={C} cy="10.2" r="2.1" />,
  ],
  q: [
    stem(22.4, 4.6, 33.6, 8.8),
    ...foot(12.3),
    ring(22.4, 7.8, 2.4),
    <path
      key="c"
      d="M11.800 12.400l4.400 3.400 2.900-4.400 3.400 1.900 3.400-1.900 2.900 4.400 4.400-3.400-4 10.200H15.800z"
    />,
    <circle key="t" cx={C} cy="10.4" r="2.300" />,
  ],
  k: [
    stem(22, 4.8, 33.6, 9),
    ...foot(12.5),
    ring(22.2, 8, 2.4),
    <path key="c" d="M13.700 14.800c3.300-2.200 14.300-2.200 17.600 0l-2.600 7.600H16.300z" />,
    <path key="x" d="M21 6.200h3v2.400h2.800v2.800H24v2.400h-3v-2.400h-2.800V8.600H21z" />,
  ],
};
const STAUNTON_DETAIL: Partial<Record<PieceType, string>> = {
  n: "M17.900 16.800h.2M12.300 25.500l.9-.6M27.200 15.100c3 2.600 4.300 5.400 4 9",
  b: "M24.300 14.600l-2.700 4.300",
};
function staunton(type: PieceType, tone: Tone, dark: boolean, grad: string): ReactNode {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="22.500" cy="39.400" rx="13.200" ry="2" fill="#000" opacity="0.22" />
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
        <circle cx="22.500" cy="20.200" r="7" {...fill} />
      </>
    ),
    r: (
      <>
        <path d="M10.500 11h6v4h3.500v-4h5v4h3.500v-4h6v11.500h-24z" {...fill} />
        <path d="M13.500 22.500h18V38h-18z" {...shade} />
        <path d="M19 38v-5.500a3.500 3.500 0 0 1 7 0V38z" fill={ink} />
      </>
    ),
    n: (
      <>
        <path d="M33.500 10v28h-22z" {...shade} />
        <path d="M33.500 10a22 22 0 0 0-23 16h12.500l10.500-6z" {...fill} />
        <circle cx="24" cy="17.700" r="1.900" fill={ink} />
      </>
    ),
    b: (
      <>
        <path d="M12.500 38a10 10 0 0 1 20 0z" {...shade} />
        <path d="M22.500 9c10 7.500 10 15.500 0 23-10-7.500-10-15.500 0-23z" {...fill} />
        <path d="M26 15.500l-6.500 8.500" stroke={ink} strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
    q: (
      <>
        <path d="M8.500 14l7.500 8 6.500-12 6.500 12 7.500-8-4 15h-20z" {...fill} />
        <path d="M12.500 29h20v9h-20z" {...shade} />
        <circle cx="22.500" cy="33.500" r="2.600" fill={ink} />
      </>
    ),
    k: (
      <>
        <path d="M20 8h5v4h4.500v4.500H25v4h-5v-4h-4.500V12H20z" {...fill} />
        <path d="M10.500 20.500h24L31 29H14z" {...fill} />
        <path d="M12.500 29h20v9h-20z" {...shade} />
        <path d="M17 33.500h11" stroke={ink} strokeWidth="2.400" strokeLinecap="round" />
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
    "",
    "",
    "....##......",
    "...####.....",
    "...###o.....",
    "....#o......",
    "...###o.....",
    "..#####o....",
    "..####oo....",
  ],
  r: [
    "",
    "",
    "",
    "",
    ".##.##.#o...",
    ".##.##.#o...",
    ".######oo...",
    "..#####o....",
    "..#####o....",
    "..#####o....",
    ".######oo...",
    ".######oo...",
  ],
  n: [
    "",
    "",
    "...#..#.....",
    "...####o....",
    "..#.###oo...",
    ".######oo...",
    ".#######o...",
    ".##.####o...",
    "...####oo...",
    "..####oo....",
    ".######oo...",
    ".######oo...",
  ],
  b: [
    "",
    "",
    "....##......",
    "....#o......",
    "...##.o.....",
    "..##.##o....",
    "..#.###o....",
    "..#####o....",
    "...###o.....",
    "...###o.....",
    "..#####o....",
    ".######oo...",
  ],
  q: [
    "",
    "",
    "#...##...o..",
    "##.####.oo..",
    "##.####.oo..",
    ".########o..",
    ".#######o...",
    "..#####o....",
    "...###o.....",
    "..#####o....",
    ".#######o...",
    ".#######o...",
  ],
  k: [
    "",
    "",
    "....##......",
    "..######....",
    "....##......",
    ".##.##.#o...",
    "#########o..",
    ".#######o...",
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
