'use client';

import React, { useRef, useEffect } from 'react';
import { ChessPiece } from './ChessBoard';

interface MoveHistoryProps {
  history: string[]; // List of move SAN strings (e.g., ['e4', 'e5', 'Nf3'])
  currentMoveIndex: number; // For highlighting active step in history stack
  onJumpToMove: (index: number) => void;
  capturedPieces: {
    w: string[]; // Captured white pieces (captured by Black)
    b: string[]; // Captured black pieces (captured by White)
  };
}

export const MoveHistory: React.FC<MoveHistoryProps> = ({
  history,
  currentMoveIndex,
  onJumpToMove,
  capturedPieces,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Group moves into pairs (each pair represents a full move turn)
  const renderMovePairs = () => {
    const pairs = [];
    for (let i = 0; i < history.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: history[i],
        whiteIdx: i,
        black: history[i + 1] || null,
        blackIdx: i + 1,
      });
    }

    return pairs.map((pair) => {
      const isWhiteActive = currentMoveIndex === pair.whiteIdx;
      const isBlackActive = currentMoveIndex === pair.blackIdx;
      const isWhiteDimmed = pair.whiteIdx > currentMoveIndex;
      const isBlackDimmed = pair.blackIdx > currentMoveIndex;

      return (
        <div key={pair.num} className="grid grid-cols-3 gap-2 px-3 py-1.5 text-xs hover:bg-neutral-900/20 rounded-md">
          {/* Move Number */}
          <span className="text-neutral-500 font-bold">{pair.num}.</span>

          {/* White Move */}
          <span
            onClick={() => onJumpToMove(pair.whiteIdx)}
            className={`cursor-pointer transition-colors px-1.5 py-0.5 rounded font-medium ${
              isWhiteActive
                ? 'bg-amber-500 text-neutral-950 font-bold'
                : isWhiteDimmed
                ? 'text-neutral-600 line-through decoration-neutral-800'
                : 'text-neutral-200 hover:text-amber-400 hover:bg-neutral-800'
            }`}
          >
            {pair.white}
          </span>

          {/* Black Move */}
          {pair.black ? (
            <span
              onClick={() => onJumpToMove(pair.blackIdx)}
              className={`cursor-pointer transition-colors px-1.5 py-0.5 rounded font-medium ${
                isBlackActive
                  ? 'bg-amber-500 text-neutral-950 font-bold'
                  : isBlackDimmed
                  ? 'text-neutral-600 line-through decoration-neutral-800'
                  : 'text-neutral-200 hover:text-amber-400 hover:bg-neutral-800'
              }`}
            >
              {pair.black}
            </span>
          ) : (
            <span className="text-neutral-600">...</span>
          )}
        </div>
      );
    });
  };

  // Scroll to active move
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [history.length]);

  return (
    <div className="flex h-[320px] flex-col rounded-xl border border-neutral-800 bg-neutral-900/40 backdrop-blur-md shadow-lg overflow-hidden">
      {/* Captured Pieces Bar */}
      <div className="flex flex-col gap-2 border-b border-neutral-800 bg-neutral-950/60 p-3">
        {/* Captured White Pieces (Captured by Black, displayed near Black side/top) */}
        <div className="flex items-center gap-1.5 min-h-[20px]">
          <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-bold shrink-0 mr-1">Captured W:</span>
          <div className="flex gap-0.5 overflow-x-auto">
            {capturedPieces.w.map((p, idx) => (
              <div key={idx} className="h-5 w-5 opacity-65 flex items-center justify-center">
                <ChessPiece type={p} color="w" />
              </div>
            ))}
          </div>
        </div>

        {/* Captured Black Pieces (Captured by White, displayed near White side/bottom) */}
        <div className="flex items-center gap-1.5 min-h-[20px]">
          <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-bold shrink-0 mr-1">Captured B:</span>
          <div className="flex gap-0.5 overflow-x-auto">
            {capturedPieces.b.map((p, idx) => (
              <div key={idx} className="h-5 w-5 opacity-65 flex items-center justify-center">
                <ChessPiece type={p} color="b" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Move Log Title */}
      <div className="px-4 py-2 bg-neutral-950/40 border-b border-neutral-800 flex justify-between items-center">
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Move Log</span>
        {history.length > 0 && (
          <span className="text-[9px] text-neutral-500 font-semibold">
            Click on a move to revert board state
          </span>
        )}
      </div>

      {/* Move Scroll Area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-3 space-y-1.5 scrollbar-thin scrollbar-thumb-neutral-800"
      >
        {history.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-xs text-neutral-500 p-4">
            No moves played yet.
          </div>
        ) : (
          <div className="space-y-1">{renderMovePairs()}</div>
        )}
      </div>
    </div>
  );
};
