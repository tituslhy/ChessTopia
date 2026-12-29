import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { botById } from "./bots";
import { isAbort } from "./engine";
import { botMove, engineFor, resetEngine } from "./engines";
import { finishGame, flagVerdict, verdict } from "./results";
import { play, playMove } from "./sound";
import { getState, setState, type LiveGame } from "./store";
import { botThinkMs } from "./time";
import { flip, winChance, type Score } from "./uci";

export interface Insight {
  /** White's point of view. */
  score: Score;
  best: string;
}

/** Everything that happens while a game against a bot is running. */
export function useGame(live: LiveGame) {
  const { moves, startFen, color } = live;
  const bot = botById(live.botId);
  const game = useMemo(() => {
    const g = new Chess(startFen);
    moves.forEach((m) => g.move(m));
    return g;
  }, [moves, startFen]);
  const fen = game.fen();
  const turn = game.turn();
  const over = game.isGameOver();
  const [engineError, setEngineError] = useState(false);
  const [retry, setRetry] = useState(0);

  // ── Clock: measured against real time, so a sleeping tab can't fall behind ──
  const turnStart = useRef(Date.now());
  const [now, setNow] = useState(() => Date.now());
  const running = live.tc !== null && moves.length >= 2 && !over;
  const left = useCallback(
    (side: "w" | "b") =>
      live.clocks[side] - (running && side === turn ? Date.now() - turnStart.current : 0),
    [live.clocks, running, turn],
  );

  useEffect(() => {
    turnStart.current = Date.now();
    setNow(Date.now());
  }, [moves]);

  const end = useCallback((result: "win" | "loss" | "draw", reason: string) => {
    const s = getState();
    if (!s.live) return;
    setState((st) => finishGame(st, s.live!, result, reason));
    play(result);
  }, []);

  const warned = useRef(false);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setNow(Date.now());
      const ms = left(turn);
      if (turn === color && ms < 10_000 && !warned.current) {
        warned.current = true;
        play("low");
      }
      if (ms <= 0) {
        const v = flagVerdict(game, turn, color);
        end(v.result, v.reason);
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, turn, color, left, game, end]);

  // ── Moves ──
  const push = useCallback(
    (uci: string) => {
      const s = getState();
      // The board may have moved on (take back, resign) while this was on its way.
      if (!s.live || s.live.id !== live.id || s.live.moves !== moves) return;
      const g = new Chess(fen);
      let san: string;
      try {
        san = g.move(uci).san;
      } catch {
        return;
      }
      playMove(san);
      const inc = (live.tc?.inc ?? 0) * 1000;
      const clocks = running
        ? { ...live.clocks, [turn]: Math.max(0, left(turn)) + inc }
        : live.clocks;
      const next: LiveGame = { ...s.live, moves: [...moves, uci], clocks };
      setState((st) => ({ ...st, live: next }));
      const full = new Chess(startFen);
      next.moves.forEach((m) => full.move(m));
      const done = verdict(full, color);
      if (done) end(done.result, done.reason);
    },
    [live, moves, fen, running, turn, left, startFen, color, end],
  );
  const pushRef = useRef(push);
  useEffect(() => {
    pushRef.current = push;
  }, [push]);

  // ── The bot's turn ──
  useEffect(() => {
    if (over || turn === color) return;
    const abort = new AbortController();
    const started = Date.now();
    let timer = 0;
    const think = botThinkMs(live.tc, live.clocks[turn], moves.length, Math.random());
    botMove(bot, startFen, moves, abort.signal)
      .then((move) => {
        if (!move || abort.signal.aborted) return;
        setEngineError(false);
        timer = window.setTimeout(
          () => pushRef.current(move),
          Math.max(0, think - (Date.now() - started)),
        );
      })
      .catch((e) => {
        if (isAbort(e)) return;
        resetEngine("bot");
        setEngineError(true);
      });
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
    // Clocks only change together with the moves.
  }, [moves, retry]);

  // ── Practice help: one evaluation per position feeds the bar, the hint and the coach ──
  const helping = !live.rated && (live.assists.evalBar || live.assists.hints || live.assists.coach);
  const [insights, setInsights] = useState<Record<string, Insight>>({});
  const analysed = useRef(new Set<string>());
  const leaving = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    leaving.current = abort;
    return () => {
      abort.abort();
      analysed.current.clear();
    };
  }, []);
  useEffect(() => {
    if (!helping || over || analysed.current.has(fen)) return;
    analysed.current.add(fen);
    const white = (s: Score) => (turn === "w" ? s : flip(s));
    // Left to finish even if the bot answers first: the coach needs both sides of your move.
    engineFor("analysis")
      .search(fen, "nodes 100000", { signal: leaving.current?.signal })
      .then(({ best, lines }) => {
        if (!best || !lines[0]) return;
        setInsights((m) => ({ ...m, [fen]: { score: white(lines[0].score), best } }));
      })
      .catch((e) => {
        analysed.current.delete(fen);
        if (!isAbort(e)) resetEngine("analysis");
      });
  }, [fen, helping, over, turn]);

  /** The player's latest move, if it threw something away. */
  const slip = useMemo(() => {
    if (live.rated || !live.assists.coach || !moves.length) return null;
    const mine = turn === color ? moves.length - 2 : moves.length - 1;
    if (mine < 0) return null;
    const g = new Chess(startFen);
    moves.slice(0, mine).forEach((m) => g.move(m));
    const before = insights[g.fen()];
    g.move(moves[mine]);
    const after = insights[g.fen()];
    if (!before || !after || before.best === moves[mine]) return null;
    const me = (s: Score) => winChance(color === "w" ? s : flip(s));
    const drop = me(before.score) - me(after.score);
    if (drop < 0.1) return null;
    const h = new Chess(startFen);
    moves.slice(0, mine).forEach((m) => h.move(m));
    return {
      blunder: drop >= 0.15,
      played: new Chess(h.fen()).move(moves[mine]).san,
      better: h.move(before.best).san,
      ply: mine,
    };
  }, [insights, moves, startFen, color, turn, live.rated, live.assists.coach]);

  const canTakeBack =
    !live.rated && live.assists.takebacks && moves.length >= (color === "w" ? 1 : 2);
  const takeBack = () => {
    if (!canTakeBack) return;
    const drop = turn === color ? 2 : 1;
    if (moves.length < drop) return;
    const clocks = { ...live.clocks };
    setState((s) =>
      s.live ? { ...s, live: { ...s.live, moves: moves.slice(0, -drop), clocks } } : s,
    );
  };

  /** Before both sides have moved, leaving costs nothing. */
  const leave = () => {
    if (moves.length < 2) setState((s) => ({ ...s, live: null }));
    else end("loss", "You resigned");
  };

  return {
    bot,
    game,
    fen,
    turn,
    left,
    now,
    running,
    push,
    insight: insights[fen] as Insight | undefined,
    slip,
    canTakeBack,
    takeBack,
    leave,
    engineError,
    retryEngine: () => {
      setEngineError(false);
      setRetry((n) => n + 1);
    },
  };
}
