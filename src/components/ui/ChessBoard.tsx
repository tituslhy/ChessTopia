'use client';

import React, { useState } from 'react';

// Elegant minimalist SVGs for chess pieces
interface PieceProps {
  color: 'w' | 'b';
  className?: string;
}

const PawnIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M22.5 9c-2.21 0-4 1.79-4 4 0 1.31.63 2.47 1.61 3.2C17.48 18.22 15 22.01 15 26.5c0 1.38 1.12 2.5 2.5 2.5h10c1.38 0 2.5-1.12 2.5-2.5 0-4.49-2.48-8.28-5.11-10.3.98-.73 1.61-1.89 1.61-3.2 0-2.21-1.79-4-4-4zM12 36h21v4H12z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const KnightIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M 22,10 C 22,10 19,11 16,15 C 13,19 13,24 13,24 C 13,24 15,22 18,22 C 18,22 17,24 15,27 C 13,30 13,34 13,34 C 13,34 21,32 24,29 C 27,26 28,22 28,22 C 28,22 29,23 31,23 C 33,23 34,20 34,20 C 34,20 32,21 31,19 C 30,17 28,15 28,15 C 28,15 27,10 22,10 z M 12,36 L 33,36 L 33,40 L 12,40 L 12,36 z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const BishopIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M9 36h27v4H9zm13.5-32c-3 0-5.5 2.5-5.5 5.5 0 1.5 1.5 3.5 3.5 5.5 2 2 2 4.5 2 6.5h0c0-2 0-4.5 2-6.5 2-2 3.5-4 3.5-5.5 0-3-2.5-5.5-5.5-5.5zM15 26.5c0-3 3-5 7.5-5s7.5 2 7.5 5v5.5H15z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const RookIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M9 39h27v3H9zm3-13h21v10H12zm2.5-12h16l2 9h-20zm-2.5-5h4v4h-4zm7 0h4v4h-4zm7 0h4v4h-4zm7 0h4v4h-4zm7 0h4v4h-4z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const QueenIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M8 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8-3a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 3a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM9 37h27v3H9zm3.5-21L9 34h27l-3.5-18L22.5 28z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const KingIcon: React.FC<PieceProps> = ({ color }) => {
  const fillClass = color === 'w' ? 'fill-neutral-100 stroke-neutral-800' : 'fill-neutral-800 stroke-neutral-200';
  return (
    <svg viewBox="0 0 45 45" className="w-full h-full drop-shadow-md transition-transform duration-200 hover:scale-105">
      <path
        d="M22.5 11.5V6m-3 2.5h6M11.5 37h22v3h-22zm3.5-19.5L9 34h27l-6-16.5L22.5 27.5zM22.5 14c-4.5 0-7.5 3-7.5 7.5S18 29 22.5 29s7.5-3 7.5-7.5S27 14 22.5 14z"
        className={fillClass}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const ChessPiece: React.FC<{ type: string; color: 'w' | 'b' }> = ({ type, color }) => {
  switch (type.toLowerCase()) {
    case 'p':
      return <PawnIcon color={color} />;
    case 'n':
      return <KnightIcon color={color} />;
    case 'b':
      return <BishopIcon color={color} />;
    case 'r':
      return <RookIcon color={color} />;
    case 'q':
      return <QueenIcon color={color} />;
    case 'k':
      return <KingIcon color={color} />;
    default:
      return null;
  }
};

// Main Board Component Props
interface ChessBoardProps {
  board: ({ type: string; color: 'w' | 'b'; square: string } | null)[][];
  onMoveExecute: (from: string, to: string, promotion?: string) => void;
  playable: boolean;
  orientation: 'white' | 'black';
  lastMove: { from: string; to: string } | null;
  possibleMoves: string[];
  selectedSquare: string | null;
  onSquareSelect: (square: string | null) => void;
  checkSquare: string | null;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  board,
  onMoveExecute,
  playable,
  orientation,
  lastMove,
  possibleMoves,
  selectedSquare,
  onSquareSelect,
  checkSquare,
}) => {
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string } | null>(null);

  // Setup ranks and files based on orientation
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const displayFiles = orientation === 'white' ? files : [...files].reverse();
  const displayRanks = orientation === 'white' ? ranks : [...ranks].reverse();

  // Find the piece at a given square name
  const getPieceAtSquare = (squareName: string) => {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r]?.[c];
        if (piece && piece.square === squareName) {
          return piece;
        }
      }
    }
    return null;
  };

  const handleSquareClick = (squareName: string) => {
    if (!playable) return;

    // If a promotion modal is open, ignore clicks
    if (promotionPending) return;

    const piece = getPieceAtSquare(squareName);

    // If a square is already selected, try to move there
    if (selectedSquare) {
      if (selectedSquare === squareName) {
        onSquareSelect(null);
        return;
      }

      if (possibleMoves.includes(squareName)) {
        // Check if this is a pawn promotion move
        const selectedPiece = getPieceAtSquare(selectedSquare);
        const targetRank = squareName[1];
        if (
          selectedPiece &&
          selectedPiece.type.toLowerCase() === 'p' &&
          ((selectedPiece.color === 'w' && targetRank === '8') ||
            (selectedPiece.color === 'b' && targetRank === '1'))
        ) {
          setPromotionPending({ from: selectedSquare, to: squareName });
          return;
        }

        // Execute normal move
        onMoveExecute(selectedSquare, squareName);
        onSquareSelect(null);
        return;
      }
    }

    // Select piece
    if (piece && ((piece.color === 'w' && playable) || (piece.color === 'b' && !playable))) {
      // White pieces are clickable if white turn, etc.
      onSquareSelect(squareName);
    } else {
      onSquareSelect(null);
    }
  };

  // HTML5 Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, squareName: string) => {
    if (!playable || promotionPending) {
      e.preventDefault();
      return;
    }
    onSquareSelect(squareName);
    e.dataTransfer.setData('text/plain', squareName);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetSquare: string) => {
    e.preventDefault();
    const sourceSquare = e.dataTransfer.getData('text/plain');
    if (sourceSquare && possibleMoves.includes(targetSquare)) {
      const piece = getPieceAtSquare(sourceSquare);
      const targetRank = targetSquare[1];
      if (
        piece &&
        piece.type.toLowerCase() === 'p' &&
        ((piece.color === 'w' && targetRank === '8') ||
          (piece.color === 'b' && targetRank === '1'))
      ) {
        setPromotionPending({ from: sourceSquare, to: targetSquare });
        return;
      }
      onMoveExecute(sourceSquare, targetSquare);
    }
    onSquareSelect(null);
  };

  const handlePromotionSelect = (pieceType: string) => {
    if (promotionPending) {
      onMoveExecute(promotionPending.from, promotionPending.to, pieceType);
      setPromotionPending(null);
      onSquareSelect(null);
    }
  };

  return (
    <div className="relative aspect-square w-full select-none overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 p-1 shadow-2xl">
      {/* 8x8 Grid */}
      <div className="grid h-full w-full grid-cols-8 grid-rows-8 gap-0">
        {displayRanks.map((rank, rIdx) => {
          return displayFiles.map((file, fIdx) => {
            const squareName = `${file}${rank}`;
            const piece = getPieceAtSquare(squareName);

            const isDark = (parseInt(rank) + file.charCodeAt(0)) % 2 === 0;
            const isSelected = selectedSquare === squareName;
            const isPossible = possibleMoves.includes(squareName);
            const isLastMoveFrom = lastMove?.from === squareName;
            const isLastMoveTo = lastMove?.to === squareName;
            const isCheck = checkSquare === squareName;

            // Compute background color styles
            let squareColor = isDark
              ? 'bg-[#b58863] text-[#f0d9b5]' // Classic chess.com brown
              : 'bg-[#f0d9b5] text-[#b58863]'; // Classic chess.com cream

            // Check highlighted styles
            if (isLastMoveFrom || isLastMoveTo) {
              squareColor = isDark ? 'bg-[#baba72]' : 'bg-[#e2e293]';
            }
            if (isSelected) {
              squareColor = 'bg-[#bac466]';
            }
            if (isCheck) {
              squareColor = 'bg-red-500/80 animate-pulse';
            }

            return (
              <div
                key={squareName}
                className={`relative flex items-center justify-center transition-colors duration-150 cursor-pointer ${squareColor}`}
                onClick={() => handleSquareClick(squareName)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, squareName)}
              >
                {/* Piece rendering */}
                {piece && (
                  <div
                    draggable={playable}
                    onDragStart={(e) => handleDragStart(e, squareName)}
                    className="w-[85%] h-[85%] flex items-center justify-center z-10"
                  >
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}

                {/* Possible move dot */}
                {isPossible && (
                  <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
                    {piece ? (
                      // Capture ring
                      <div className="w-[80%] h-[80%] rounded-full border-4 border-neutral-800/30 dark:border-neutral-200/30" />
                    ) : (
                      // Small dot
                      <div className="w-4 h-4 rounded-full bg-neutral-800/30 dark:bg-neutral-200/30" />
                    )}
                  </div>
                )}

                {/* Coordinate text overlays */}
                {fIdx === 0 && (
                  <span className="absolute top-1 left-1 text-[10px] font-bold opacity-45 pointer-events-none uppercase">
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span className="absolute bottom-1 right-1 text-[10px] font-bold opacity-45 pointer-events-none uppercase">
                    {file}
                  </span>
                )}
              </div>
            );
          });
        })}
      </div>

      {/* Pawn Promotion Modal Overlay */}
      {promotionPending && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/95 p-6 text-center shadow-2xl max-w-xs">
            <h3 className="text-lg font-bold text-white mb-4">Promote Pawn</h3>
            <div className="grid grid-cols-4 gap-3">
              {['q', 'r', 'b', 'n'].map((p) => {
                const turnColor = board.flatMap((r) => r).find((sq) => sq?.square === promotionPending.from)?.color || 'w';
                return (
                  <button
                    key={p}
                    onClick={() => handlePromotionSelect(p)}
                    className="flex aspect-square items-center justify-center rounded-xl bg-neutral-800 hover:bg-amber-500/20 hover:border hover:border-amber-500 border border-transparent p-2 transition-all"
                  >
                    <ChessPiece type={p} color={turnColor} />
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPromotionPending(null)}
              className="mt-4 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
