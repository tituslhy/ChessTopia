import { memo, type ReactNode } from "react";
import { FINISHES, finishTheme, type PieceSet, type Tone } from "../lib/themes";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

/* Neon and Tokens: outlines by Colin M.L. Burnett ("cburnett"), used under its BSD licence. */
const HORSE_BODY = "M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21";
const HORSE_HEAD =
  "M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3";
const DIAGRAM: Record<PieceType, { fills: string[]; lines?: string }> = {
  p: {
    fills: [
      "M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z",
    ],
  },
  n: {
    fills: [HORSE_BODY, HORSE_HEAD],
    lines: "M9 25.5h.1M14.6 15.6l-.5.9",
  },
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
      "M21.1 12.2V9h-2.9V6.2h2.9V3.4h2.8v2.8h2.9V9h-2.9v3.2z",
    ],
    lines: "M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0",
  },
};

/* Dark pieces need their inner detail in a light colour to stay readable. */
const detail = (tone: Tone, dark: boolean) => (dark ? tone.shine : tone.line);

/* Classic: flat tournament pieces, drawn part by part from the head down to the foot.
 * The outline shows where the parts of a light piece meet. In a dark one it disappears,
 * so `inside` draws those joints in a light colour. */
const CLASSIC: Record<PieceType, { fills: string[]; lines?: string; inside: string }> = {
  p: {
    fills: [
      "M22.5 21.9L25 21.9C25.15 28.005 27.06 30.6 29.86 33L22.5 33L15.14 33C17.94 30.6 19.85 28.005 20 21.9L22.5 21.9z",
      "M22.5 33L29.86 33C30.32 35.400000000000006 30.1 35.2 30.5 36.4L22.5 36.4L14.5 36.4C14.9 35.2 14.68 35.400000000000006 15.14 33L22.5 33z",
      "M14.3 36.4H30.7a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H14.3a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
      "M17.98 19.6H27.02a1 1 0 0 1 1 1V20.9a1 1 0 0 1 -1 1H17.98a1 1 0 0 1 -1 -1V20.6a1 1 0 0 1 1 -1z",
      "M17.6 15.4a4.9 4.9 0 1 0 9.8 0a4.9 4.9 0 1 0 -9.8 0z",
    ],
    inside: "M18.38 19.6H26.62M18.08 21.9H26.92M16.04 33H28.96M15.4 36.4H29.6",
  },
  n: {
    fills: [
      "M21.2 6.4c.9 1 1.500 1.900 1.900 3 7.900 1.500 11.300 7.700 10.500 15.100-.4 3.900-2.100 6-1.700 8.700H14.300c.2-4.700 6.300-6.300 7.200-10.700-1.800 1.300-3.500 1.700-5.200 1.800-.9 1.300-1.900 2.600-3.300 2.400-1.300-.2-2.300-1.500-2.200-2.900.2-2.200 3.200-5.300 4.300-8.400.8-2.200 2-3.900 4-5-.2-1.400.8-3 2.100-4z",
      "M22.5 33L31.14 33C31.68 35.400000000000006 31.7 35.2 32.1 36.4L22.5 36.4L12.9 36.4C13.3 35.2 13.32 35.400000000000006 13.86 33L22.5 33z",
      "M12.7 36.4H32.3a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H12.7a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
    ],
    lines: "M18.500 14.400h.1M12.900 23.300l.7-.5M25.500 13c3 2.200 4.700 5.800 4.500 10.500",
    inside:
      "M18.500 14.400h.1M12.900 23.300l.7-.5M25 11.800c4.600 1.600 6.900 6.200 6.500 12.200-.2 2.900-1.300 5-1.500 7M14.76 33H30.24M13.8 36.4H31.2",
  },
  b: {
    fills: [
      "M22.5 23.7L25.52 23.7C25.67 28.815 27.56 30.6 30.66 33L22.5 33L14.34 33C17.44 30.6 19.33 28.815 19.48 23.7L22.5 23.7z",
      "M22.5 33L30.66 33C31.17 35.400000000000006 31.1 35.2 31.5 36.4L22.5 36.4L13.5 36.4C13.9 35.2 13.83 35.400000000000006 14.34 33L22.5 33z",
      "M13.3 36.4H31.7a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H13.3a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
      "M17.79 21.4H27.21a1 1 0 0 1 1 1V22.7a1 1 0 0 1 -1 1H17.79a1 1 0 0 1 -1 -1V22.4a1 1 0 0 1 1 -1z",
      "M20.6 6.4a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z",
      "M22.5 8.2C27.1 11 29.2 14.6 28.1 18.2C27.5 20 26.4 20.9 25.7 21.6L22.5 21.6L19.3 21.6C18.6 20.9 17.5 20 16.9 18.2C15.8 14.6 17.9 11 22.5 8.2z",
    ],
    lines: "M25.3 12.4L22.6 16.8",
    inside: "M18.19 21.4H26.81M17.89 23.7H27.11M15.24 33H29.76M14.4 36.4H30.6M25.3 12.4L22.6 16.8",
  },
  r: {
    fills: [
      "M22.5 19.3L27.76 19.3C27.91 26.835 27.76 30.6 30.98 33L22.5 33L14.02 33C17.24 30.6 17.09 26.835 17.24 19.3L22.5 19.3z",
      "M22.5 33L30.98 33C31.51 35.400000000000006 31.5 35.2 31.9 36.4L22.5 36.4L13.1 36.4C13.5 35.2 13.49 35.400000000000006 14.02 33L22.5 33z",
      "M12.9 36.4H32.1a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H12.9a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
      "M16.93 17H28.07a1 1 0 0 1 1 1V18.3a1 1 0 0 1 -1 1H16.93a1 1 0 0 1 -1 -1V18a1 1 0 0 1 1 -1z",
      "M22.5 9L24.2 9L24.2 11.2L26.9 11.2L26.9 9L30.2 9L29.7 15.2L28.1 17L22.5 17L16.9 17L15.3 15.2L14.8 9L18.1 9L18.1 11.2L20.8 11.2L20.8 9L22.5 9z",
    ],
    lines: "M16.3 14.4H28.7",
    inside: "M17.33 17H27.67M17.03 19.3H27.97M14.92 33H30.08M14 36.4H31M16.3 14.4H28.7",
  },
  q: {
    fills: [
      "M22.5 21.1L26.2 21.1C26.35 27.645000000000003 28.06 30.6 31.46 33L22.5 33L13.54 33C16.94 30.6 18.65 27.645000000000003 18.8 21.1L22.5 21.1z",
      "M22.5 33L31.46 33C32.02 35.400000000000006 32.1 35.2 32.5 36.4L22.5 36.4L12.5 36.4C12.9 35.2 12.98 35.400000000000006 13.54 33L22.5 33z",
      "M12.3 36.4H32.7a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H12.3a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
      "M17 18.8H28a1 1 0 0 1 1 1V20.1a1 1 0 0 1 -1 1H17a1 1 0 0 1 -1 -1V19.8a1 1 0 0 1 1 -1z",
      "M20.6 6a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z",
      "M22.5 10L25.4 8.2L27.5 11.2L31.5 8.6C29.9 12.5 28.4 15.5 27.8 19L22.5 19L17.2 19C16.6 15.5 15.1 12.5 13.5 8.6L17.5 11.2L19.6 8.2L22.5 10z",
    ],
    lines: "M18.1 16.6H26.9",
    inside: "M17.4 18.8H27.6M17.1 21.1H27.9M14.44 33H30.56M13.4 36.4H31.6M18.1 16.6H26.9",
  },
  k: {
    fills: [
      "M22.5 21.1L26.42 21.1C26.57 27.645000000000003 28.15 30.6 31.62 33L22.5 33L13.38 33C16.85 30.6 18.43 27.645000000000003 18.58 21.1L22.5 21.1z",
      "M22.5 33L31.62 33C32.19 35.400000000000006 32.3 35.2 32.7 36.4L22.5 36.4L12.3 36.4C12.7 35.2 12.81 35.400000000000006 13.38 33L22.5 33z",
      "M12.1 36.4H32.9a1 1 0 0 1 1 1V38.6a1 1 0 0 1 -1 1H12.1a1 1 0 0 1 -1 -1V37.4a1 1 0 0 1 1 -1z",
      "M16.89 18.8H28.11a1 1 0 0 1 1 1V20.1a1 1 0 0 1 -1 1H16.89a1 1 0 0 1 -1 -1V19.8a1 1 0 0 1 1 -1z",
      "M21.2 9.6V6.9h-2.7V4.3h2.7V1.8h2.6v2.5h2.7v2.6h-2.7v2.7z",
      "M22.5 9.4C25.9 9.2 28.9 10 30.7 11.8C29.3 14 28.3 16.4 27.9 19L22.5 19L17.1 19C16.7 16.4 15.7 14 14.3 11.8C16.1 10 19.1 9.2 22.5 9.4z",
    ],
    lines: "M18 16.6H27",
    inside: "M17.29 18.8H27.71M16.99 21.1H28.01M14.28 33H30.72M13.2 36.4H31.8M18 16.6H27",
  },
};
function classic(type: PieceType, tone: Tone, dark: boolean): ReactNode {
  const { fills, lines, inside } = CLASSIC[type];
  const drawing = dark ? inside : lines;
  return (
    <g strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
      {fills.map((d) => (
        <path key={d} d={d} fill={tone.flat ?? tone.body} stroke={tone.flat ?? tone.line} />
      ))}
      {drawing && (
        <path
          d={drawing}
          fill="none"
          stroke={tone.flat ? "#fff" : detail(tone, dark)}
          strokeWidth="1.2"
        />
      )}
    </g>
  );
}

function neon(type: PieceType, tone: Tone): ReactNode {
  const { fills, lines } = DIAGRAM[type];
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
  const { fills, lines } = DIAGRAM[type];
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
const foot = (r: number) => [ring(33.5, r - 2, 3), ring(36, r, 4.5)];
const STAUNTON: Record<PieceType, ReactNode> = {
  p: [
    stem(22, 2.75, 34.1, 6.7),
    ...foot(9.9),
    ring(21.2, 5.65, 2.4),
    <circle key="h" cx={C} cy="16.3" r="5.55" />,
  ],
  r: [
    stem(17.5, 6.3, 34.1, 8.4),
    ...foot(11.7),
    ring(17.8, 8, 2.25),
    <path key="t" d="M13.15 9.2h4.2v2.75h3.05V9.2h4.2v2.75h3.05V9.2h4.2l-0.75 9H13.9z" />,
  ],
  n: [
    ...foot(11.4),
    <path
      key="h"
      d="M20.4 7c0.8 1 1.5 1.9 2 3 8.75 1.3 12.65 7.6 11.85 15.3 -0.45 4.1 -2.35 6.3 -1.75 9.5H13.25c0.2 -4.6 6.95 -6.3 7.75 -10.8 -2 1.4 -3.7 1.7 -5.5 1.8 -1 1.3 -1.9 2.7 -3.4 2.5 -1.3 -0.2 -2.5 -1.6 -2.4 -3 0.2 -2.2 3.3 -5.4 4.5 -8.6 0.8 -2.2 2.2 -4 4.2 -5.2 -0.2 -1.6 0.7 -3.5 2 -4.5z"
    />,
  ],
  b: [
    stem(22.25, 3.2, 34.1, 7.5),
    ...foot(10.95),
    ring(22.4, 6.65, 2.35),
    <path
      key="m"
      d="M22.5 9.8c4.55 2.55 6.5 5.5 6.5 8.25 0 2.4 -1.45 4.15 -3.1 5.05h-6.8c-1.65 -0.9 -3.1 -2.65 -3.1 -5.05 0 -2.75 1.95 -5.7 6.5 -8.25z"
    />,
    <circle key="t" cx={C} cy="8.6" r="2.05" />,
  ],
  q: [
    stem(20.7, 4.3, 34.1, 8.4),
    ...foot(11.95),
    ring(20.9, 7.4, 2.35),
    <path
      key="c"
      d="M12.3 10.6l4.2 3.5 2.75 -4.5 3.25 1.95 3.25 -1.95 2.75 4.5 4.2 -3.5 -3.85 10.5H16.15z"
    />,
    <circle key="t" cx={C} cy="8.65" r="2.25" />,
  ],
  k: [
    stem(20, 4.5, 34.1, 8.6),
    ...foot(12.15),
    ring(20.6, 7.6, 2.35),
    <path key="c" d="M14.1 13c3.15 -2.2 13.65 -2.2 16.8 0l-2.45 7.9H16.55z" />,
    <path key="x" d="M21.05 4.4h2.9v2.45h2.75v2.75h-2.75v2.5h-2.9v-2.5h-2.75v-2.75h2.75z" />,
  ],
};
const STAUNTON_DETAIL: Partial<Record<PieceType, string>> = {
  n: "M17.9 15h0.2M12.3 23.9l0.9 -0.6M27.1 13.3c3 2.6 4.25 5.7 3.95 9.5",
  b: "M24.25 13.1l-2.65 4.45",
};
function staunton(type: PieceType, tone: Tone, dark: boolean, grad: string): ReactNode {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="22.5" cy="40" rx="12.85" ry="2" fill="#000" opacity="0.22" />
      <g fill={`url(#${grad})`} stroke={tone.line} strokeWidth="1">
        {STAUNTON[type]}
      </g>
      {STAUNTON_DETAIL[type] && (
        <path d={STAUNTON_DETAIL[type]} fill="none" stroke={detail(tone, dark)} strokeWidth="1.5" />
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
        <path d="M11.5 38a11 11 0 0 1 22 0z" {...shade} />
        <circle cx="22.5" cy="19.6" r="7" {...fill} />
      </>
    ),
    r: (
      <>
        <path d="M10.5 9.5h6v4h3.5v-4h5v4h3.5v-4h6v11.7h-24z" {...fill} />
        <path d="M13.5 21.2h18V38h-18z" {...shade} />
        <path d="M19 38v-6.3a3.5 3.5 0 0 1 7 0V38z" fill={ink} />
      </>
    ),
    n: (
      <>
        <path d="M33 8.5V38H12z" {...shade} />
        <path d="M33 8.5a21.5 21.5 0 0 0-22 16.8h12L33 19z" {...fill} />
        <circle cx="23.8" cy="16.6" r="1.9" fill={ink} />
      </>
    ),
    b: (
      <>
        <path d="M12.5 38a10 10 0 0 1 20 0z" {...shade} />
        <path d="M22.5 7.5c9.8 8 9.8 16.2 0 24.2-9.8-8-9.8-16.2 0-24.2z" {...fill} />
        <path d="M26 14.2l-6.5 8.8" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
    q: (
      <>
        <path d="M8.5 12.7l7.5 8.5 6.5-12.5 6.5 12.5 7.5-8.5-4 15.8h-20z" {...fill} />
        <path d="M12.5 28.5h20V38h-20z" {...shade} />
        <circle cx="22.5" cy="33.2" r="2.6" fill={ink} />
      </>
    ),
    k: (
      <>
        <path d="M20 6.5h5v4.2h4.5v4.8H25v4.3h-5v-4.3h-4.5v-4.8H20z" {...fill} />
        <path d="M10.5 19.8h24L31 28.7H14z" {...fill} />
        <path d="M12.5 28.7h20V38h-20z" {...shade} />
        <path d="M17 33.3h11" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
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
    "....##......",
    "...####.....",
    "...###o.....",
    "....#o......",
    "...###o.....",
    "....#o......",
    "..#####o....",
    "..####oo....",
  ],
  r: [
    "",
    "",
    "",
    ".##.##.#o...",
    ".##.##.#o...",
    ".######oo...",
    "..#####o....",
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
    "....##......",
    "..######....",
    "....##......",
    ".##.##.#o...",
    "#########o..",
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
    <g strokeWidth="0.3">
      <path d={p.line} fill={tone.line} stroke={tone.line} />
      <path d={p["#"]} fill={tone.body} stroke={tone.body} />
      <path d={p.o} fill={tone.shade} stroke={tone.shade} />
    </g>
  );
}

const POCKET: Record<PieceType, { body: string; lines?: string; glint: string }> = {
  p: {
    body: "M15 32C7 25 11 14 22.5 14S38 25 30 32Q38 40 30 40H15Q7 40 15 32Z",
    glint: "M16 20Q17.5 18 20 17.5",
  },
  r: {
    body: "M10 21Q8 20 8 17V11Q8 8 11 8H13Q16 8 16 11V15H19V11Q19 8 22 8H23Q26 8 26 11V15H29V11Q29 8 32 8H34Q37 8 37 11V17Q37 20 35 21V33Q42 40 34 40H11Q3 40 10 33Z",
    lines: "M10 21H35M11 34H34",
    glint: "M11.5 12V16",
  },
  n: {
    body: "M13 32Q1 32 7 21L14 14Q10 2 21 9Q31 1 28 10Q40 14 35 32Q42 40 33 40H12Q3 40 13 32Z",
    lines: "M25 13Q33 16 32 25M10.5 25L10 26M13 32Q17 32 19 28",
    glint: "M12 20L16 16",
  },
  b: {
    body: "M11 33Q3 20 20 10A3.5 3.5 0 1 1 25 10Q42 20 34 33Q42 40 30 40H15Q3 40 11 33Z",
    lines: "M30 14L24 21M11 33Q22.5 37 34 33",
    glint: "M14 20Q15 17 19 15",
  },
  q: {
    body: "M11 34Q6 28 10 20L6 10Q5 6 9 8L17 14L20.5 6Q22.5 2 24.5 6L28 14L36 8Q40 6 39 10L35 20Q39 28 34 34Q41 40 30 40H15Q4 40 11 34Z",
    lines: "M10 20Q22.5 17 35 20",
    glint: "M21 13L22.5 10",
  },
  k: {
    body: "M10 34C1 23 9 10 20 14V11H17Q15 11 15 9Q15 7 17 7H20V5Q20 3 22.5 3Q25 3 25 5V7H28Q30 7 30 9Q30 11 28 11H25V14C36 10 44 23 35 34Q42 40 31 40H14Q3 40 10 34Z",
    lines: "M10 22Q22.5 16 35 22",
    glint: "M12 18Q13.5 16 16 16",
  },
};

function pocket(type: PieceType, tone: Tone, dark: boolean): ReactNode {
  const { body, lines, glint } = POCKET[type];
  const ink = detail(tone, dark);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {dark && <path d={body} fill="none" stroke={tone.shine} strokeWidth="3.5" />}
      <path d={body} fill={tone.body} stroke={tone.line} strokeWidth="2" />
      <path d="M13 37Q22.5 38.5 32 37" fill="none" stroke={tone.shade} strokeWidth="2" />
      <path d={glint} fill="none" stroke={tone.shine} strokeWidth="2" />
      {lines && <path d={lines} fill="none" stroke={ink} strokeWidth="1.8" />}
      {type === "n" ? (
        <>
          <ellipse cx="20" cy="20" rx="2" ry="2.8" fill={ink} />
          <ellipse
            cx="24"
            cy="24.5"
            rx="3"
            ry="1.6"
            fill={dark ? tone.shine : tone.shade}
            opacity=".65"
          />
        </>
      ) : (
        <g transform={type === "p" ? "translate(4.5 3) scale(.8)" : undefined}>
          {[18, 27].map((x) => (
            <ellipse key={x} cx={x} cy="27" rx="1.8" ry="2.6" fill={ink} />
          ))}
          {[14, 31].map((x) => (
            <ellipse
              key={x}
              cx={x}
              cy="30"
              rx="2.3"
              ry="1.3"
              fill={dark ? tone.shine : tone.shade}
              opacity=".65"
            />
          ))}
        </g>
      )}
    </g>
  );
}

/* Carved 3D: modelled and photographed in Blender by scripts/render-pieces.py. The picture is
 * a fifth wider than the square, to leave room for the shadow. A saved copy is never fetched
 * again, so new pictures need a new folder number. */
export const carvedFile = (type: PieceType, color: "w" | "b", finish: string) =>
  `/pieces/carved-1/${finish}/${color}${type}.webp`;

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
  if (set === "pocket") return pocket(type, tone, dark);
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
      {set === "carved" ? (
        <image href={carvedFile(type, color, f.id)} x="-4.5" y="-4.5" width="54" height="54" />
      ) : (
        draw(set, type, tone, color === "b", `lathe-${f.id}-${color}`)
      )}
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
              <stop offset="0.5" stopColor={f[c].body} />
              <stop offset="1" stopColor={f[c].shade} />
            </linearGradient>
          )),
        )}
      </defs>
    </svg>
  );
}
