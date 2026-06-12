'use client';

import React from 'react';

interface EvalBarProps {
  evaluation: {
    type: 'cp' | 'mate';
    value: number;
  } | null;
  turn: 'w' | 'b';
}

export const EvalBar: React.FC<EvalBarProps> = ({ evaluation, turn }) => {
  // Compute percentage of the white portion of the bar
  // 50% means equal, 100% means White is completely winning, 0% means Black is completely winning
  const getPercentage = (): number => {
    if (!evaluation) return 50;

    if (evaluation.type === 'mate') {
      // Mate evaluation
      if (evaluation.value > 0) {
        return 100; // White wins
      } else if (evaluation.value < 0) {
        return 0; // Black wins
      }
      return 50;
    }

    // Centipawn evaluation (Stockfish relative to active player, let's normalize it to White)
    // If turn is black, invert the evaluation so it is absolute from White's perspective
    let absoluteScore = evaluation.value;
    if (turn === 'b') {
      absoluteScore = -absoluteScore;
    }

    // Convert centipawns to pawns
    const pawns = absoluteScore / 100;

    // Clamp between -8 and +8 pawns for visualization
    const clampedPawns = Math.max(-8, Math.min(8, pawns));

    // Map -8..8 to 0..100%
    return ((clampedPawns + 8) / 16) * 100;
  };

  const getLabel = (): string => {
    if (!evaluation) return '0.0';

    if (evaluation.type === 'mate') {
      return `M${Math.abs(evaluation.value)}`;
    }

    let absoluteScore = evaluation.value;
    if (turn === 'b') {
      absoluteScore = -absoluteScore;
    }

    const pawns = absoluteScore / 100;
    const sign = pawns > 0 ? '+' : '';
    return `${sign}${pawns.toFixed(1)}`;
  };

  const whitePercent = getPercentage();
  const label = getLabel();
  const isWhiteWinning = whitePercent > 50;

  return (
    <div className="relative flex h-full w-6 flex-col overflow-hidden rounded-md border border-neutral-800 bg-neutral-900 shadow-inner">
      {/* Black evaluation section (top) */}
      <div className="flex-1 bg-neutral-900 transition-all duration-500 ease-out" />

      {/* White evaluation section (bottom) */}
      <div
        className="bg-neutral-100 transition-all duration-500 ease-out"
        style={{ height: `${whitePercent}%` }}
      />

      {/* Centered label showing numerical evaluation */}
      <div
        className={`absolute left-0 right-0 z-10 flex justify-center text-[10px] font-extrabold select-none ${
          isWhiteWinning
            ? 'bottom-2 text-neutral-900' // If white dominates, show text at bottom in black
            : 'top-2 text-neutral-100' // If black dominates, show text at top in white
        }`}
      >
        {label}
      </div>
    </div>
  );
};
