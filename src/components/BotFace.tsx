import { memo } from "react";
import type { Bot } from "../lib/bots";
import { PORTRAITS } from "../lib/portraits";

/** The bot's portrait, or its initial while there is none. Its name is always written next to it, so it needs no label. */
export const BotFace = memo(function BotFace({ bot, size }: { bot: Bot; size?: number }) {
  const portrait = PORTRAITS[bot.id];
  if (!portrait)
    return (
      <svg
        className="bot-face"
        viewBox="0 0 40 40"
        width={size}
        height={size}
        style={{ background: bot.color }}
        aria-hidden="true"
      >
        <text x="20" y="27" textAnchor="middle" fontSize="20" fontWeight="650" fill="#fff">
          {bot.name.replace(/^(Auntie|Uncle|The|Sir|Professor) /, "")[0]}
        </text>
      </svg>
    );
  return (
    <img
      className="bot-face"
      src={portrait}
      width={size}
      height={size}
      alt=""
      draggable={false}
      style={{ background: bot.color }}
    />
  );
});
