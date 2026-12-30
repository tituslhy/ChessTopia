import { newGame } from "./rules";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { botById } from "./bots";
import { isAbort } from "./engine";
import { DRAW_FROM, DRAW_WAIT, MOST_OFFERS } from "./bots";
import { botExpected, botGivesUp, botMove, botOnDraw, resetEngine } from "./engines";
import { openingOf, useOpenings } from "./openings";
import { gradesOf, noteOf, positions, type Grade } from "./review";
import { AGREED, currentRating, finishGame, flagVerdict, verdict } from "./results";
import { play, playMove } from "./sound";
import { getState, NO_HELP, ratingKey, setState, useStore, type LiveGame } from "./store";
import { botThinkMs, hurriedMs, lowMs, mostMs, poolFor, tempoOf } from "./time";
import { useInsights, useThreat } from "./useInsights";

/** Seconds to find your place again after a reload. */
const COUNTDOWN = 3;
/** Any longer than this and you were away, so the game waits for you. */
const STILL_THERE = 20_000;

/** The page reloaded in the middle of this game, and only just now. */
function cameBack(live: LiveGame): boolean {
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return (
    live.paused === true &&
    entry?.type === "reload" &&
    Date.now() - (live.interrupted ?? 0) < STILL_THERE &&
    !document.hidden
  );
}

const clamp = (ms: number) => Math.max(100, Math.min(5000, ms));

/** Everything that happens while a game against a bot is running. */
export function useGame(live: LiveGame, viewed: string) {
  const { moves, startFen, color } = live;
  const bot = botById(live.botId);
  const game = useMemo(() => {
    const g = newGame(startFen);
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
  const paused = live.paused === true && !over;
  const running = live.tc !== null && moves.length >= 2 && !over && !paused;
  const left = useCallback(
    (side: "w" | "b") =>
      live.clocks[side] - (running && side === turn ? Date.now() - turnStart.current : 0),
    [live.clocks, running, turn],
  );

  useEffect(() => {
    turnStart.current = Date.now();
    setNow(Date.now());
  }, [moves, paused]);

  const end = useCallback(
    (result: "win" | "loss" | "draw", reason: string, clocks?: LiveGame["clocks"]) => {
      const { live: last } = getState();
      if (!last) return;
      setState((s) => finishGame(s, { ...last, clocks: clocks ?? last.clocks }, result, reason));
      play(result);
    },
    [],
  );
  /** Both clocks as they stand, for a game that ends in the middle of someone's turn. */
  const stopped = useCallback(
    () => ({ w: Math.max(0, left("w")), b: Math.max(0, left("b")) }),
    [left],
  );

  // ── Pausing: nobody loses on time while they're looking at something else ──
  const canPause = live.tc !== null && moves.length > 0 && !over && !paused;
  const [countdown, setCountdown] = useState(() => (cameBack(live) ? COUNTDOWN : 0));
  const unloading = useRef(false);
  const pause = useCallback(() => {
    if (!canPause) return;
    const interrupted = unloading.current ? Date.now() : undefined;
    const clocks = stopped();
    setState((s) =>
      s.live?.id === live.id && s.live.moves === moves
        ? { ...s, live: { ...s.live, clocks, paused: true, interrupted } }
        : s,
    );
  }, [canPause, stopped, live.id, moves]);
  const resume = () => {
    turnStart.current = Date.now();
    setCountdown(0);
    setState((s) =>
      s.live ? { ...s, live: { ...s.live, paused: false, interrupted: undefined } } : s,
    );
  };
  const resumeRef = useRef(resume);
  resumeRef.current = resume;
  useEffect(() => {
    if (!countdown) return;
    const id = setTimeout(() => {
      // Looking at something else by now, so wait for them after all.
      if (document.hidden) setCountdown(0);
      else if (countdown > 1) setCountdown(countdown - 1);
      else resumeRef.current();
    }, 1000);
    return () => clearTimeout(id);
  }, [countdown]);
  const pauseRef = useRef(pause);
  useEffect(() => {
    pauseRef.current = pause;
    const away = () => document.hidden && pause();
    // Comes just before the page goes, reloads included.
    const leaving = () => {
      unloading.current = true;
      pause();
    };
    // Kept alive by the browser and shown again: an ordinary pause from here on.
    const shown = () => (unloading.current = false);
    // Also catches a bot's move that lands just after the tab was hidden.
    away();
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", leaving);
    window.addEventListener("pageshow", shown);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", leaving);
      window.removeEventListener("pageshow", shown);
    };
  }, [pause]);
  useEffect(
    () => () => {
      // Off to another page of the app.
      if (!location.hash.startsWith("#/play")) pauseRef.current();
    },
    [],
  );

  const warned = useRef(false);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setNow(Date.now());
      const ms = left(turn);
      if (turn === color && ms < lowMs(live.tc) / 2 && !warned.current) {
        warned.current = true;
        play("low");
      }
      if (ms <= 0) {
        const v = flagVerdict(game, turn, color);
        end(v.result, v.reason, stopped());
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, turn, color, left, stopped, game, end]);

  // ── Moves ──
  const push = useCallback(
    (uci: string) => {
      const s = getState();
      // The board may have moved on (take back, resign) while this was on its way.
      if (!s.live || s.live.id !== live.id || s.live.moves !== moves) return;
      const g = newGame(fen);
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
      const full = newGame(startFen);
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

  const endRef = useRef(() => {});
  useEffect(() => {
    endRef.current = () => {
      // It may have been taken back or left in the meantime.
      const now = getState().live;
      if (now?.id === live.id && now.moves === moves) end("win", `${bot.name} resigned`, stopped());
    };
  });

  // ── The bot's turn ──
  useEffect(() => {
    if (over || paused || turn === color) return;
    const abort = new AbortController();
    const started = Date.now();
    let timer = 0;
    const left = live.clocks[turn];
    const budget = live.tc ? Math.min(mostMs(left), left / 30 + live.tc.inc * 600) : 5000;
    // Nobody resigns to an opponent who may well run out of time first.
    const low = live.tc !== null && live.clocks[color] <= lowMs(live.tc);
    const mayFlag = low && (!live.tc?.inc || live.clocks[color] < 3000);
    const resigns = !live.playOn && !mayFlag && botGivesUp(bot, startFen, moves, low, abort.signal);
    const answer = botMove(bot, startFen, moves, abort.signal, clamp(budget));
    // Asked right away, so that it's ready by the time the move is.
    const hurried =
      live.tc && ["hyperbullet", "bullet"].includes(poolFor(live.tc)) ? live.tc : null;
    const guess = hurried && botExpected(bot, startFen, moves).catch(() => 0.5);
    Promise.all([resigns, answer])
      .then(async ([resigned, { move, sure: clear }]) => {
        if (!move || abort.signal.aborted) return;
        setEngineError(false);
        const sure = resigned ? 0.3 : clear;
        let think = botThinkMs(live.tc, left, sure, Math.random());
        if (hurried) {
          const expected = (await guess) ?? 0.5;
          if (abort.signal.aborted) return;
          const pace = (bot.pace ?? 1) * tempoOf(live.id);
          const who = { rating: bot.rating, pace, ply: moves.length };
          think = hurriedMs(hurried, left, sure, { ...who, shuffle: live.shuffle, expected });
        }
        timer = window.setTimeout(
          () => (resigned ? endRef.current() : pushRef.current(move)),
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
    // Clocks only change together with the moves, or while paused.
  }, [moves, retry, paused]);

  // ── Practice help: one look per position feeds the bar, the arrows, the marks and the lines ──
  const help = live.rated ? NO_HELP : live.assists;
  const helping =
    help.evalBar || help.hints || help.coach || help.suggest || help.threats || help.engine;
  const insights = useInsights(
    [...(over ? [] : [fen]), ...(viewed === fen ? [] : [viewed])],
    helping ? (help.engine ? 3 : help.coach ? 2 : 1) : 0,
    true,
  );
  const canThreaten = help.threats && !over && turn === color && !game.isCheck();
  const threat = useThreat(canThreaten ? fen : null, insights[fen]?.score);

  const openings = useOpenings(help.coach && !live.shuffle);
  /** How good each of your moves was, as far as it's been worked out. */
  const grades = useMemo((): (Grade | undefined)[] => {
    if (!help.coach) return [];
    const fens = positions({ startFen, moves });
    const notes = moves.map((move, i) => {
      const before = insights[fens[i]];
      // The last position of a finished game never gets looked at.
      const after = insights[fens[i + 1]] ?? (move === before?.best ? before : undefined);
      if (!before || !after) return;
      const look = { ...before, second: before.lines[1]?.score };
      return noteOf(look, move, after.score, i % 2 === 0 ? "w" : "b");
    });
    const book = openings ? openingOf(openings, fens).plies : 0;
    return gradesOf(fens, moves, notes, book).map((grade, i) =>
      (i % 2 === 0) === (color === "w") ? grade : undefined,
    );
  }, [insights, moves, startFen, color, help.coach, openings]);

  /** The player's latest move, if it threw something away. */
  const slip = useMemo(() => {
    const ply = turn === color ? moves.length - 2 : moves.length - 1;
    const grade = grades[ply];
    if (grade !== "mistake" && grade !== "miss" && grade !== "blunder") return null;
    const before = positions({ startFen, moves: moves.slice(0, ply) }).at(-1)!;
    return {
      ply,
      blunder: grade === "blunder",
      played: newGame(before).move(moves[ply]).san,
      better: newGame(before).move(insights[before]!.best).san,
    };
  }, [grades, insights, moves, startFen, color, turn]);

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

  /** Practice games, and any game before both sides have moved, can be dropped without a result. */
  const free = !live.rated || moves.length < 2;
  const resign = () => end("loss", "You resigned", stopped());

  // ── Offering a draw: on your own turn, and not again straight after a no ──
  const { botOffer } = live;
  const offered = botOffer?.open === true && botOffer.at === moves.length && turn === color;
  const opponent = () => ({
    rating: currentRating(getState(), ratingKey(live)).r,
    shortOfTime: live.tc !== null && left(color) <= lowMs(live.tc),
  });
  const [offering, setOffering] = useState(false);
  const drawFrom = Math.max(
    DRAW_FROM,
    live.drawRefused === undefined ? 0 : live.drawRefused + DRAW_WAIT,
  );
  /** Your own moves still to play before you can ask. */
  const drawIn = Math.max(0, Math.ceil((drawFrom - moves.length) / 2));
  const canOffer = turn === color && !offered && !over && !paused && !offering && drawIn === 0;
  useEffect(() => {
    if (!offering) return;
    // Moving or pausing takes the offer back.
    const abort = new AbortController();
    const asked = Date.now();
    let timer = 0;
    botOnDraw("takes", bot, startFen, moves, opponent(), abort.signal)
      .then((yes) => {
        const wait = Math.max(0, 900 + Math.random() * 900 - (Date.now() - asked));
        timer = window.setTimeout(() => {
          const s = getState();
          if (s.live?.id !== live.id || s.live.moves !== moves) return;
          setOffering(false);
          if (yes) end("draw", AGREED, stopped());
          else setState((st) => ({ ...st, live: { ...s.live!, drawRefused: moves.length } }));
        }, wait);
      })
      .catch((e) => {
        if (isAbort(e)) return;
        resetEngine("bot");
        setOffering(false);
      });
    return () => {
      abort.abort();
      clearTimeout(timer);
      setOffering(false);
    };
  }, [offering, moves, paused]);

  // ── The bot offers one, once it has moved. It stands until you answer or move ──
  const mayOffer =
    useStore((s) => s.settings.drawOffers) &&
    (botOffer === undefined ||
      (botOffer.count < MOST_OFFERS && moves.length >= botOffer.at + DRAW_WAIT));
  const pondered = useRef(-1);
  useEffect(() => {
    // Just turned yours down, so it isn't about to ask.
    if (!mayOffer || over || paused || turn !== color || live.drawRefused === moves.length) return;
    if (pondered.current === moves.length) return;
    const abort = new AbortController();
    let timer = 0;
    botOnDraw("offers", bot, startFen, moves, opponent(), abort.signal)
      .then((yes) => {
        if (abort.signal.aborted) return;
        // One look per position, however often you pause.
        pondered.current = moves.length;
        if (!yes) return;
        timer = window.setTimeout(
          () =>
            setState((s) =>
              s.live?.id === live.id && s.live.moves === moves && !s.live.paused
                ? {
                    ...s,
                    live: {
                      ...s.live,
                      botOffer: {
                        at: moves.length,
                        count: (s.live.botOffer?.count ?? 0) + 1,
                        open: true,
                      },
                    },
                  }
                : s,
            ),
          700,
        );
      })
      // Never mind, then. The bot's own turn reports a broken engine.
      .catch(() => {});
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [moves, paused, mayOffer]);
  const acceptDraw = () => offered && end("draw", AGREED, stopped());
  const declineDraw = () =>
    setState((s) =>
      s.live?.botOffer
        ? { ...s, live: { ...s.live, botOffer: { ...s.live.botOffer, open: false } } }
        : s,
    );
  const leave = () => {
    if (free) setState((s) => ({ ...s, live: null }));
    else resign();
  };

  return {
    bot,
    game,
    fen,
    turn,
    left,
    now,
    running,
    paused,
    countdown,
    canPause,
    pause,
    resume,
    push,
    insights,
    threat,
    grades,
    slip,
    canTakeBack,
    takeBack,
    free,
    resign,
    offered,
    acceptDraw,
    declineDraw,
    offering,
    offerDraw: () => canOffer && setOffering(true),
    canOffer,
    drawIn,
    refused: live.drawRefused === moves.length,
    leave,
    engineError,
    retryEngine: () => {
      setEngineError(false);
      setRetry((n) => n + 1);
    },
  };
}
