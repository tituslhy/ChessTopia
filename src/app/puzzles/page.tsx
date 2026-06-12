'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Chess, type Move, type Square, type Color, type PieceSymbol } from 'chess.js';
import { ChessBoard } from '@/components/ui/ChessBoard';
import { CoachChat } from '@/components/ui/CoachChat';
import puzzlesData from '@/data/puzzles.json';

interface Puzzle {
  id: string;
  title: string;
  description: string;
  fen: string;
  moves: string[];
  side: string;
}

interface CoachMessage {
  id: string;
  sender: 'coach' | 'player';
  text: string;
  timestamp: Date;
  type: 'info' | 'good' | 'warning' | 'error' | 'brilliant';
}

interface BoardPiece {
  type: PieceSymbol;
  color: Color;
  square: Square;
}

const PUZZLES: Puzzle[] = puzzlesData as Puzzle[];

export default function PuzzlesPage() {
  const [activePuzzle, setActivePuzzle] = useState<Puzzle>(PUZZLES[0]);
  const [puzzleSolved, setPuzzleSolved] = useState<boolean>(false);
  const [puzzleFailed, setPuzzleFailed] = useState<boolean>(false);

  const gameRef = useRef<Chess>(new Chess());
  const [board, setBoard] = useState<(BoardPiece | null)[][]>(gameRef.current.board());
  const [fen, setFen] = useState<string>('');
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);
  const [turn, setTurn] = useState<Color>('w');
  const [checkSquare, setCheckSquare] = useState<string | null>(null);

  const [currentMoveIdx, setCurrentMoveIdx] = useState<number>(0);
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);

  // Keep a ref of the active puzzle to use in callbacks without stale closure
  const activePuzzleRef = useRef<Puzzle>(PUZZLES[0]);
  const currentMoveIdxRef = useRef<number>(0);

  const syncBoard = useCallback(() => {
    const g = gameRef.current;
    const nextBoard = g.board() as (BoardPiece | null)[][];
    setBoard(nextBoard);
    setFen(g.fen());
    setTurn(g.turn());
    if (g.isCheck()) {
      const king = nextBoard.flat().find((p) => p?.type === 'k' && p.color === g.turn());
      setCheckSquare(king?.square ?? null);
    } else {
      setCheckSquare(null);
    }
  }, []);

  const addCoachMessage = useCallback((text: string, type: CoachMessage['type'] = 'info') => {
    setCoachMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), sender: 'coach', text, timestamp: new Date(), type },
    ]);
  }, []);

  const initPuzzle = useCallback((puzzle: Puzzle) => {
    setActivePuzzle(puzzle);
    activePuzzleRef.current = puzzle;
    gameRef.current = new Chess(puzzle.fen);
    setFen(puzzle.fen);
    setBoard(gameRef.current.board() as (BoardPiece | null)[][]);
    setTurn(gameRef.current.turn());
    setCheckSquare(null);
    setCurrentMoveIdx(0);
    currentMoveIdxRef.current = 0;
    setPuzzleSolved(false);
    setPuzzleFailed(false);
    setSelectedSquare(null);
    setPossibleMoves([]);
    setCoachMessages([{
      id: 'puzzle-intro',
      sender: 'coach',
      text: `Tactical Trainer — "${puzzle.title}". ${puzzle.description} Find the first winning move!`,
      timestamp: new Date(),
      type: 'info',
    }]);
  }, []);

  // Init first puzzle once on mount
  useEffect(() => {
    initPuzzle(PUZZLES[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const executeMove = useCallback((from: string, to: string, promotion?: string) => {
    if (puzzleSolved || puzzleFailed) return;

    const uciMove = `${from}${to}`;
    const puzzle = activePuzzleRef.current;
    const idx = currentMoveIdxRef.current;
    const expected = puzzle.moves[idx];

    if (uciMove !== expected) {
      setPuzzleFailed(true);
      addCoachMessage('Incorrect — that is not the winning path. Look for forcing threats!', 'error');

      // Reset to position at current step after a short delay
      setTimeout(() => {
        setPuzzleFailed(false);
        const resetGame = new Chess(puzzle.fen);
        for (let i = 0; i < idx; i++) {
          const m = puzzle.moves[i];
          resetGame.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m.slice(4, 5) || undefined });
        }
        gameRef.current = resetGame;
        setBoard(resetGame.board() as (BoardPiece | null)[][]);
        setFen(resetGame.fen());
        setTurn(resetGame.turn());
        setCheckSquare(null);
        setSelectedSquare(null);
        setPossibleMoves([]);
      }, 1500);
      return;
    }

    try {
      const move: Move | null = gameRef.current.move({ from, to, promotion });
      if (!move) return;

      const nextIdx = idx + 1;
      currentMoveIdxRef.current = nextIdx;
      setCurrentMoveIdx(nextIdx);
      syncBoard();
      setSelectedSquare(null);
      setPossibleMoves([]);

      if (nextIdx >= puzzle.moves.length) {
        setPuzzleSolved(true);
        addCoachMessage('Congratulations — puzzle solved! Outstanding tactical vision.', 'brilliant');
        return;
      }

      addCoachMessage('Correct! Processing the opponent response…', 'good');

      // Play computer response
      setTimeout(() => {
        const compMove = puzzle.moves[nextIdx];
        const compFrom = compMove.slice(0, 2);
        const compTo = compMove.slice(2, 4);
        const compPromo = compMove.slice(4, 5) || undefined;
        const result = gameRef.current.move({ from: compFrom, to: compTo, promotion: compPromo });
        if (result) {
          currentMoveIdxRef.current = nextIdx + 1;
          setCurrentMoveIdx(nextIdx + 1);
          syncBoard();
          addCoachMessage('Opponent responded. Find the next correct continuation!', 'info');
        }
      }, 800);
    } catch {
      // invalid move
    }
  }, [puzzleSolved, puzzleFailed, syncBoard, addCoachMessage]);

  const handleSquareSelect = useCallback((square: string | null) => {
    if (puzzleSolved || puzzleFailed || turn !== 'w') return;
    setSelectedSquare(square);
    if (square) {
      const moves = gameRef.current.moves({ square: square as Square, verbose: true }) as Move[];
      setPossibleMoves(moves.map((m) => m.to));
    } else {
      setPossibleMoves([]);
    }
  }, [puzzleSolved, puzzleFailed, turn]);

  const handleAskHint = useCallback(() => {
    if (puzzleSolved || puzzleFailed) return;
    const idx = currentMoveIdxRef.current;
    const from = activePuzzleRef.current.moves[idx]?.slice(0, 2).toUpperCase() ?? '?';
    addCoachMessage(`Hint: focus on the piece on ${from}. It plays a key role in the combination.`, 'good');
  }, [puzzleSolved, puzzleFailed, addCoachMessage]);

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-zinc-950 text-neutral-100 font-sans p-4 md:p-8">
      <header className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 mb-8 border-b border-neutral-800 pb-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🧩</span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              ChessTopia{' '}
              <span className="text-amber-500 font-medium text-xs border border-amber-500/30 px-2 py-0.5 rounded ml-2">
                Puzzle Trainer
              </span>
            </h1>
            <p className="text-xs text-neutral-500">Train tactical pattern recognition and combinations</p>
          </div>
        </div>
        <Link
          href="/"
          className="text-xs font-semibold px-4 py-2 bg-neutral-900 border border-neutral-800 rounded-lg hover:bg-neutral-800 transition-all text-neutral-400 hover:text-white"
        >
          ← Main Menu
        </Link>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Board */}
        <div className="lg:col-span-7 flex flex-col gap-6 w-full">
          <div className={`flex justify-between items-center px-5 py-4 rounded-xl border transition-all duration-300 ${
            puzzleSolved
              ? 'border-emerald-500 bg-emerald-950/20 text-emerald-300'
              : puzzleFailed
              ? 'border-red-500 bg-red-950/20 text-red-300'
              : 'border-neutral-800 bg-neutral-900/40'
          }`}>
            <div>
              <h2 className="text-sm font-bold">
                {puzzleSolved ? '👑 Puzzle Solved!' : puzzleFailed ? '❌ Incorrect Move' : '🔍 Find the winning continuation'}
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">{activePuzzle.description}</p>
            </div>
            <span className="text-[10px] uppercase font-extrabold tracking-wider bg-neutral-950 px-3 py-1 rounded-lg border border-neutral-800 shrink-0 ml-4">
              {activePuzzle.title}
            </span>
          </div>

          <div className="w-full">
            {fen && (
              <ChessBoard
                board={board}
                onMoveExecute={executeMove}
                playable={!puzzleSolved && !puzzleFailed && turn === 'w'}
                orientation="white"
                lastMove={null}
                possibleMoves={possibleMoves}
                selectedSquare={selectedSquare}
                onSquareSelect={handleSquareSelect}
                checkSquare={checkSquare}
              />
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-5 flex flex-col gap-6 w-full">
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-5">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-neutral-800 pb-2 mb-4">
              Select Puzzle
            </h3>
            <div className="flex flex-col gap-2.5">
              {PUZZLES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => initPuzzle(p)}
                  className={`flex flex-col text-left p-3.5 rounded-xl border transition-all ${
                    activePuzzle.id === p.id
                      ? 'border-amber-500 bg-neutral-900 text-white'
                      : 'border-neutral-800 hover:border-neutral-700 bg-neutral-950 hover:bg-neutral-900 text-neutral-400 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold">{p.title}</span>
                  <span className="text-[10px] text-neutral-500 leading-normal mt-1">{p.description}</span>
                </button>
              ))}
            </div>
          </div>

          <CoachChat messages={coachMessages} onAskHint={handleAskHint} isCalculating={false} />
        </div>
      </main>
    </div>
  );
}
