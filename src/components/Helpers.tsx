import { setState, useStore, type Assists } from "../lib/store";
import { Toggle } from "./ui";

const HELPERS: [keyof Assists, string, string][] = [
  ["takebacks", "Take backs", "Undo as often as you like, even after the game ends"],
  ["evalBar", "Evaluation bar", "Who's winning, live"],
  ["suggest", "Suggestion arrows", "Always show the best move"],
  ["threats", "Threat arrows", "Show what the bot is up to, in red"],
  ["coach", "Move feedback", "Marks on your moves, and a word when you slip"],
  ["hints", "Hint button", "The best move, only when you ask"],
  ["engine", "Engine lines", "Stockfish's top three ways to go on"],
];

/** Every helper as a switch, for the setup screen and for the middle of a game. */
export function Helpers({
  value,
  onChange,
}: {
  value: Assists;
  onChange: (key: keyof Assists, on: boolean) => void;
}) {
  return HELPERS.map(([key, label, hint]) => (
    <Toggle
      key={key}
      label={label}
      hint={hint}
      on={value[key]}
      onChange={(on) => onChange(key, on)}
    />
  ));
}

export function ChatToggle() {
  const on = useStore((s) => s.settings.chat);
  return (
    <Toggle
      label="Bot chat"
      hint="They talk. You can't answer back"
      on={on}
      onChange={(chat) => setState((s) => ({ ...s, settings: { ...s.settings, chat } }))}
    />
  );
}
