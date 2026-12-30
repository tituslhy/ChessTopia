import { newGame } from "./rules";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHANCE, lineFor, momentOf, type Moment } from "./banter";
import { botById } from "./bots";
import { play } from "./sound";
import { useStore, type LiveGame } from "./store";

const SLOW_MS = 40_000;
/** Moves of quiet after a comment, so a bot never turns into a podcast. */
const REST = 3;

export interface Message {
  id: number;
  text: string;
}

/** The bot's running commentary. You can't answer back, which is how it likes it. */
export function useChat(live: LiveGame): Message[] {
  const on = useStore((s) => s.settings.chat);
  const [messages, setMessages] = useState<Message[]>([]);
  const said = useRef(new Set<string>());
  const lastSpoke = useRef(-REST);
  const seen = useRef(live.moves);
  const greeted = useRef(false);
  const timers = useRef(new Set<number>());
  const { moves, startFen, color, botId, paused } = live;

  const speak = useCallback(
    (moment: Moment, delay: number) => {
      const text = lineFor(botById(botId), moment, said.current);
      if (!text) return;
      said.current.add(text);
      const t = window.setTimeout(() => {
        timers.current.delete(t);
        setMessages((m) => [...m, { id: (m.at(-1)?.id ?? 0) + 1, text }].slice(-3));
        play("chat");
      }, delay);
      timers.current.add(t);
    },
    [botId],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
      greeted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!on || greeted.current) return;
    greeted.current = true;
    if (moves.length < 2) {
      lastSpoke.current = moves.length;
      speak("hello", 500);
    }
  }, [on, moves.length, speak]);

  useEffect(() => {
    const before = seen.current;
    seen.current = moves;
    if (!on || moves === before || !moves.length) return;
    let moment: Moment;
    if (moves.length < before.length) {
      lastSpoke.current = Math.min(lastSpoke.current, moves.length);
      moment = "takeback";
    } else {
      const g = newGame(startFen);
      moves.slice(0, -1).forEach((m) => g.move(m));
      const byBot = g.turn() !== color;
      const made = g.move(moves[moves.length - 1]);
      if (g.isGameOver()) return;
      moment = momentOf(made, byBot);
      if (moment === "idle" && !byBot) return;
    }
    if (moves.length - lastSpoke.current < REST || Math.random() > (CHANCE[moment] ?? 0)) return;
    lastSpoke.current = moves.length;
    speak(moment, 350 + Math.random() * 600);
  }, [moves, on, startFen, color, speak]);

  const offered = live.botOffer?.open && live.botOffer.at === moves.length ? moves.length : null;
  useEffect(() => {
    if (!on || offered === null) return;
    lastSpoke.current = offered;
    speak("offers", 0);
  }, [on, offered, speak]);

  // Long think on your side: the bot gets restless, once.
  useEffect(() => {
    const myTurn = (moves.length % 2 === 0) === (color === "w");
    if (!on || paused || !myTurn || moves.length < 4) return;
    const t = setTimeout(() => speak("slow", 0), SLOW_MS);
    return () => clearTimeout(t);
  }, [moves, on, paused, color, speak]);

  return on ? messages : [];
}
