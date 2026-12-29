import { memo } from "react";
import type { Bot } from "../lib/bots";
import type { Tone } from "../lib/themes";
import { draw } from "./Piece";

/** Every bot is a chess piece with a face; the mood follows how it plays. */
const FACE_AT = {
  p: [22.5, 15, 1],
  n: [19, 15.5, 0.8],
  b: [22.5, 16.5, 0.95],
  r: [22.5, 23, 1.15],
  q: [22.5, 21.5, 1.05],
  k: [22.5, 19.5, 1.05],
} as const;

export const BotFace = memo(function BotFace({ bot, size }: { bot: Bot; size?: number }) {
  const [light, dark] = bot.colors;
  const tone: Tone = { body: light, shade: dark, shine: light, line: "#170d14" };
  const [x, y, k] = FACE_AT[bot.piece];
  const mood = bot.temperament;
  return (
    <svg viewBox="0 0 45 45" className="bot-face" width={size} height={size} aria-hidden="true">
      <rect width="45" height="45" rx="11" fill={dark} />
      <circle cx="36" cy="8" r="20" fill={light} opacity="0.28" />
      <g transform="translate(-3.4 -0.5) scale(1.15)">
        {draw("classic", bot.piece, { ...tone, line: "#170d14" }, false, "")}
        <g transform={`translate(${x} ${y}) scale(${k})`} strokeLinecap="round" fill="none">
          <rect x="-6" y="-3.6" width="12" height="9" rx="4.4" fill={light} />
          <circle cx="-2.6" cy="0" r="1.900" fill="#fff" />
          <circle cx="2.6" cy="0" r="1.900" fill="#fff" />
          <circle cx={mood === "wildcard" ? -3.2 : -2.3} cy="0.2" r="0.900" fill="#170d14" />
          <circle cx={mood === "wildcard" ? 3.2 : 2.9} cy="0.2" r="0.900" fill="#170d14" />
          <g stroke="#170d14" strokeWidth="1">
            {mood === "attacker" && (
              <path d="M-4.600-3l3.200 1.400M4.600-3L1.400-1.600M-1.800 3.800Q0 2.600 1.800 3.800" />
            )}
            {mood === "turtle" && <path d="M-4.500-1.200h3.800M.7-1.200h3.800M-1.500 3.500h3" />}
            {mood === "trader" && (
              <path d="M-4.200-2.800h3M1.200-2.800h3M-2 3.200Q0 4.400 2 3.200" />
            )}
            {mood === "wildcard" && (
              <path d="M-4.400-2.600Q-3-4-1.400-2.800M1.400-3.600l3 .4M-2.200 3.300Q.6 4.800 2.200 2.600" />
            )}
            {mood === "allrounder" && <path d="M-1.900 3Q0 4.700 1.900 3" />}
          </g>
        </g>
      </g>
    </svg>
  );
});
