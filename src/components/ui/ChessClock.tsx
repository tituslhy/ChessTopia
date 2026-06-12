'use client';

import React, { useEffect, useRef, useCallback } from 'react';

interface ChessClockProps {
  activeColor: 'w' | 'b' | null;
  moveCount: number;
  initialTimeMs: number;
  incrementMs: number;
  onFlagFall: (color: 'w' | 'b') => void;
  paused: boolean;
  resetCount: number;
}

export const ChessClock: React.FC<ChessClockProps> = ({
  activeColor,
  moveCount,
  initialTimeMs,
  incrementMs,
  onFlagFall,
  paused,
  resetCount,
}) => {
  // Store times in refs to avoid stale closures; drive display via a forced re-render counter
  const whiteTimeRef = useRef<number>(initialTimeMs);
  const blackTimeRef = useRef<number>(initialTimeMs);
  const startTurnTimeRef = useRef<number | null>(null);
  const activeColorRef = useRef<'w' | 'b' | null>(activeColor);

  // Display state — updated each interval tick
  const [displayWhite, setDisplayWhite] = React.useState<number>(initialTimeMs);
  const [displayBlack, setDisplayBlack] = React.useState<number>(initialTimeMs);

  // ── Reset ──────────────────────────────────────────────────────────
  // Run synchronously on resetCount change BEFORE the component paints
  // by using a layout-timing trick: store new initial values into refs,
  // then let the scheduled state update flush them to display.
  const resetRef = useRef<number>(resetCount);
  if (resetRef.current !== resetCount) {
    resetRef.current = resetCount;
    whiteTimeRef.current = initialTimeMs;
    blackTimeRef.current = initialTimeMs;
    startTurnTimeRef.current = null;
  }

  // Sync display whenever refs are dirtied by the reset guard above
  useEffect(() => {
    setDisplayWhite(whiteTimeRef.current);
    setDisplayBlack(blackTimeRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetCount]);

  // ── Increment on move ──────────────────────────────────────────────
  const prevMoveCountRef = useRef<number>(moveCount);
  useEffect(() => {
    if (moveCount === prevMoveCountRef.current) return;
    prevMoveCountRef.current = moveCount;

    // The player who JUST moved is the opposite of the NEW activeColor
    const playerWhoMoved = activeColor === 'w' ? 'b' : 'w';
    if (playerWhoMoved === 'w') {
      whiteTimeRef.current = Math.max(0, whiteTimeRef.current + incrementMs);
    } else {
      blackTimeRef.current = Math.max(0, blackTimeRef.current + incrementMs);
    }

    activeColorRef.current = activeColor;
    startTurnTimeRef.current = !paused && activeColor ? Date.now() : null;
  });

  // ── Countdown interval ─────────────────────────────────────────────
  const onFlagFallRef = useRef(onFlagFall);
  onFlagFallRef.current = onFlagFall;

  useEffect(() => {
    if (!activeColor || paused) {
      startTurnTimeRef.current = null;
      return;
    }

    if (startTurnTimeRef.current === null) {
      startTurnTimeRef.current = Date.now();
    }

    const baseline = activeColor === 'w' ? whiteTimeRef.current : blackTimeRef.current;
    const startTs = startTurnTimeRef.current;

    const id = setInterval(() => {
      const elapsed = Date.now() - startTs;
      const remaining = Math.max(0, baseline - elapsed);

      if (activeColor === 'w') {
        whiteTimeRef.current = remaining;
        setDisplayWhite(remaining);
        if (remaining === 0) { clearInterval(id); onFlagFallRef.current('w'); }
      } else {
        blackTimeRef.current = remaining;
        setDisplayBlack(remaining);
        if (remaining === 0) { clearInterval(id); onFlagFallRef.current('b'); }
      }
    }, 50);

    return () => {
      clearInterval(id);
      // Snapshot remaining time back into ref
      const elapsed = Date.now() - (startTurnTimeRef.current ?? Date.now());
      const remaining = Math.max(0, baseline - elapsed);
      if (activeColor === 'w') whiteTimeRef.current = remaining;
      else blackTimeRef.current = remaining;
    };
  }, [activeColor, paused]);

  // ── Format helper ──────────────────────────────────────────────────
  const formatTime = useCallback((timeMs: number): string => {
    if (timeMs <= 0) return '0.0';
    if (timeMs < 10000) {
      const s = Math.floor(timeMs / 1000);
      const tenths = Math.floor(((timeMs / 1000) - s) * 10);
      return `0:0${s}.${tenths}`;
    }
    const totalSec = Math.floor(timeMs / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }, []);

  return (
    <div className="flex w-full items-center justify-between gap-4 font-mono">
      {/* Black Player Clock */}
      <div
        className={`flex-1 rounded-xl border p-4 transition-all duration-300 ${
          activeColor === 'b' && !paused
            ? 'border-amber-500 bg-neutral-900 shadow-md text-amber-400 scale-102 ring-1 ring-amber-500/20'
            : 'border-neutral-800 bg-neutral-950 text-neutral-400'
        }`}
      >
        <div className="flex flex-col items-center">
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold mb-1">
            Black (Engine)
          </span>
          <span className="text-3xl font-bold tracking-tight">{formatTime(displayBlack)}</span>
        </div>
      </div>

      {/* White Player Clock */}
      <div
        className={`flex-1 rounded-xl border p-4 transition-all duration-300 ${
          activeColor === 'w' && !paused
            ? 'border-amber-500 bg-neutral-900 shadow-md text-amber-400 scale-102 ring-1 ring-amber-500/20'
            : 'border-neutral-800 bg-neutral-950 text-neutral-400'
        }`}
      >
        <div className="flex flex-col items-center">
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold mb-1">
            White (You)
          </span>
          <span className="text-3xl font-bold tracking-tight">{formatTime(displayWhite)}</span>
        </div>
      </div>
    </div>
  );
};
