'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Chess, type Move, type Square, type Color, type PieceSymbol } from 'chess.js';
import { ChessBoard } from '@/components/ui/ChessBoard';
import { ChessClock } from '@/components/ui/ChessClock';
import { EvalBar } from '@/components/ui/EvalBar';
import { CoachChat } from '@/components/ui/CoachChat';
import { MoveHistory } from '@/components/ui/MoveHistory';
import { useStockfish } from '@/hooks/useStockfish';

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

interface TimePreset {
  name: string;
  timeMs: number;
  incMs: number;
}

const TIME_PRESETS: TimePreset[] = [
  { name: 'Bullet 1+0', timeMs: 60_000, incMs: 0 },
  { name: 'Blitz 3+2', timeMs: 180_000, incMs: 2_000 },
  { name: 'Rapid 10+0', timeMs: 600_000, incMs: 0 },
];

// ── Chess960 helpers ─────────────────────────────────────────────────
function generateChess960BackRank(): string {
  const row = new Array(8).fill('');

  const darkSquares = [0, 2, 4, 6];
  row[darkSquares[Math.floor(Math.random() * darkSquares.length)]] = 'B';

  const lightSquares = [1, 3, 5, 7];
  row[lightSquares[Math.floor(Math.random() * lightSquares.length)]] = 'B';

  const empty = () => row.map((v, i) => (v === '' ? i : -1)).filter((i) => i >= 0);

  let e = empty();
  row[e[Math.floor(Math.random() * e.length)]] = 'Q';
  e = empty();
  row[e[Math.floor(Math.random() * e.length)]] = 'N';
  e = empty();
  row[e[Math.floor(Math.random() * e.length)]] = 'N';

  // Remaining 3 squares → R K R (king between rooks)
  e = empty();
  row[e[0]] = 'R'; row[e[1]] = 'K'; row[e[2]] = 'R';

  return row.join('').toLowerCase();
}

export default function Chess960Page() {
  const [startRow, setStartRow] = useState<string>('rkrnnqbb');
  const gameRef = useRef<Chess>(new Chess());

  const [board, setBoard] = useState<(BoardPiece | null)[][]>(gameRef.current.board());
  const [fen, setFen] = useState<string>('');
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);
  const [turn, setTurn] = useState<Color>('w');
  const [gameStatus, setGameStatus] = useState<string>('Click "Randomize & Play" to begin!');
  const [gameActive, setGameActive] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [checkSquare, setCheckSquare] = useState<string | null>(null);

  const [currentPreset, setCurrentPreset] = useState<TimePreset>(TIME_PRESETS[1]);
  const [moveCount, setMoveCount] = useState<number>(0);
  const [resetClockCount, setResetClockCount] = useState<number>(0);

  const [fenHistory, setFenHistory] = useState<string[]>([]);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState<number>(-1);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const [capturedPieces, setCapturedPieces] = useState<{ w: string[]; b: string[] }>({ w: [], b: [] });
  const [evaluation, setEvaluation] = useState<{ type: 'cp' | 'mate'; value: number } | null>(null);
  const [skillLevel, setSkillLevel] = useState<number>(8);
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isEngineThinking, setIsEngineThinking] = useState<boolean>(false);

  const prevEvaluationRef = useRef<{ type: 'cp' | 'mate'; value: number } | null>(null);
  const startRowRef = useRef(startRow);

  // ── Helpers ──────────────────────────────────────────────────────
  const syncBoardState = useCallback(() => {
    const g = gameRef.current;
    const nextFen = g.fen();
    const nextBoard = g.board() as (BoardPiece | null)[][];
    setFen(nextFen);
    setBoard(nextBoard);
    setTurn(g.turn());
    if (g.isCheck()) {
      const king = nextBoard.flat().find((p) => p && p.type === 'k' && p.color === g.turn());
      setCheckSquare(king?.square ?? null);
    } else {
      setCheckSquare(null);
    }
  }, []);

  const updateCapturedPieces = useCallback((g: Chess) => {
    const start: Record<string, number> = { wP: 8, wN: 2, wB: 2, wR: 2, wQ: 1, bP: 8, bN: 2, bB: 2, bR: 2, bQ: 1 };
    const cur: Record<string, number> = { wP: 0, wN: 0, wB: 0, wR: 0, wQ: 0, bP: 0, bN: 0, bB: 0, bR: 0, bQ: 0 };
    g.board().flat().forEach((p) => { if (p) { const k = p.color + p.type.toUpperCase(); cur[k] = (cur[k] ?? 0) + 1; } });
    const w: string[] = [], b: string[] = [];
    for (const k in start) {
      const diff = start[k] - (cur[k] ?? 0);
      const t = k[1].toLowerCase();
      for (let i = 0; i < diff; i++) { (k[0] === 'w' ? w : b).push(t); }
    }
    setCapturedPieces({ w, b });
  }, []);

  const addCoachMessage = useCallback((text: string, type: CoachMessage['type'] = 'info') => {
    setCoachMessages((prev) => [...prev, { id: crypto.randomUUID(), sender: 'coach', text, timestamp: new Date(), type }]);
  }, []);

  const checkGameEndings = useCallback(() => {
    const g = gameRef.current;
    if (g.isCheckmate()) {
      setIsGameOver(true); setGameActive(false);
      const winner = g.turn() === 'w' ? 'Black (Engine)' : 'White (You)';
      setGameStatus(`Checkmate! ${winner} wins.`);
      addCoachMessage(`Checkmate! ${winner} wins the Chess960 match.`, 'info');
    } else if (g.isDraw()) {
      setIsGameOver(true); setGameActive(false);
      setGameStatus('Draw!');
      addCoachMessage('Game drawn!', 'info');
    } else if (g.isCheck()) {
      setGameStatus('Check!');
    } else {
      setGameStatus('Game in progress…');
    }
  }, [addCoachMessage]);

  // ── Stable refs for engine callbacks ────────────────────────────
  const gameActiveRef = useRef(gameActive);
  const isGameOverRef = useRef(isGameOver);
  useEffect(() => { gameActiveRef.current = gameActive; }, [gameActive]);
  useEffect(() => { isGameOverRef.current = isGameOver; }, [isGameOver]);

  const executeMove = useCallback((from: string, to: string, promotion?: string) => {
    try {
      const piece = gameRef.current.get(from as Square);
      const target = gameRef.current.get(to as Square);

      // Chess960 castling intercept: king moves onto own rook
      if (piece?.type === 'k' && target?.type === 'r' && piece.color === target.color) {
        const rank = piece.color === 'w' ? '1' : '8';
        const row = startRowRef.current;
        const rightRookFile = ['a','b','c','d','e','f','g','h'][row.lastIndexOf('r')];
        const isKingside = to.startsWith(rightRookFile);
        const san = isKingside ? 'O-O' : 'O-O-O';
        const move = gameRef.current.move(san);
        if (!move) return;
        syncBoardState();
        setLastMove({ from: move.from, to: move.to });
        setMoveCount((p) => p + 1);
        setFenHistory((prev) => [...prev, gameRef.current.fen()]);
        setMoveHistory((prev) => [...prev, move.san]);
        setCurrentMoveIndex((p) => p + 1);
        updateCapturedPieces(gameRef.current);
        checkGameEndings();
        return;
        // keep rank in scope to avoid "unused" warning
        void rank;
      }

      const move: Move | null = gameRef.current.move({ from, to, promotion });
      if (!move) return;
      syncBoardState();
      setLastMove({ from: move.from, to: move.to });
      setMoveCount((p) => p + 1);
      setFenHistory((prev) => [...prev, gameRef.current.fen()]);
      setMoveHistory((prev) => [...prev, move.san]);
      setCurrentMoveIndex((p) => p + 1);
      updateCapturedPieces(gameRef.current);
      checkGameEndings();
    } catch {
      // invalid move
    }
  }, [syncBoardState, updateCapturedPieces, checkGameEndings]);

  const engineMoveRef = useRef(executeMove);
  engineMoveRef.current = executeMove;

  const handleEngineMove = useCallback((bestMove: string) => {
    setIsEngineThinking(false);
    if (!gameActiveRef.current || isGameOverRef.current) return;
    engineMoveRef.current(bestMove.slice(0, 2), bestMove.slice(2, 4), bestMove.slice(4, 5) || undefined);
  }, []);

  const handleStockfishEvaluation = useCallback((e: { type: 'cp' | 'mate'; value: number }) => {
    setEvaluation(e);
  }, []);

  const { isEngineReady, findBestMove, stopCalculation } = useStockfish(handleEngineMove, handleStockfishEvaluation);

  useEffect(() => {
    if (!gameActive || isGameOver || turn !== 'b') return;
    setIsEngineThinking(true);
    findBestMove(fen, skillLevel, Math.min(15, 5 + Math.floor(skillLevel / 2)));
  }, [fen, turn, gameActive, isGameOver, skillLevel, findBestMove]);

  useEffect(() => {
    if (!gameActive || isGameOver || turn !== 'w') return;
    findBestMove(fen, skillLevel, 10);
  }, [fen, turn, gameActive, isGameOver, skillLevel, findBestMove]);

  useEffect(() => {
    if (!evaluation || !gameActive || isGameOver || turn !== 'b') return;
    if (!prevEvaluationRef.current) { prevEvaluationRef.current = evaluation; return; }
    const abs = (ev: { type: 'cp' | 'mate'; value: number }, t: Color) =>
      ev.type === 'mate' ? (ev.value > 0 ? 10000 : -10000) : (t === 'w' ? ev.value : -ev.value);
    const diff = abs(evaluation, 'b') - abs(prevEvaluationRef.current, 'w');
    prevEvaluationRef.current = evaluation;
    if (diff < -250) addCoachMessage('Blunder! The engine will capitalise on this.', 'error');
    else if (diff < -100) addCoachMessage('Mistake — watch for tactical motifs in Chess960 positions.', 'warning');
    else if (diff > 150) addCoachMessage('Brilliant! You found the best continuation.', 'brilliant');
    else if (diff > 30) addCoachMessage('Good move. Solid Chess960 play.', 'good');
    else addCoachMessage('Balanced move. The position remains dynamic.', 'info');
  }, [evaluation, turn, gameActive, isGameOver, addCoachMessage]);

  const handleSquareSelect = useCallback((square: string | null) => {
    if (!gameActive || turn !== 'w') return;
    setSelectedSquare(square);
    if (!square) { setPossibleMoves([]); return; }

    const g = gameRef.current;
    const moves = g.moves({ square: square as Square, verbose: true }) as Move[];
    const destinations = moves.map((m) => m.to);

    // Also allow clicking own rook to trigger Chess960 castling
    const piece = g.get(square as Square);
    if (piece?.type === 'k' && piece.color === 'w') {
      const rank = '1';
      const row = startRowRef.current;
      const files = ['a','b','c','d','e','f','g','h'];
      const leftFile = files[row.indexOf('r')];
      const rightFile = files[row.lastIndexOf('r')];
      if (moves.some((m) => m.san === 'O-O')) destinations.push(`${rightFile}${rank}`, `g${rank}`);
      if (moves.some((m) => m.san === 'O-O-O')) destinations.push(`${leftFile}${rank}`, `c${rank}`);
    }

    setPossibleMoves(destinations);
  }, [gameActive, turn]);

  const handleStartChess960 = useCallback((preset: TimePreset, keepRow?: string) => {
    stopCalculation();
    const row = keepRow ?? generateChess960BackRank();
    setStartRow(row);
    startRowRef.current = row;
    setCurrentPreset(preset);

    const startingFen = `${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w KQkq - 0 1`;
    gameRef.current = new Chess(startingFen, { skipValidation: true });

    setGameActive(true);
    setIsGameOver(false);
    setGameStatus('Chess960 match started. White to move!');
    setSelectedSquare(null);
    setPossibleMoves([]);
    setMoveCount(0);
    setResetClockCount((c) => c + 1);
    setFenHistory([gameRef.current.fen()]);
    setMoveHistory([]);
    setCurrentMoveIndex(-1);
    setLastMove(null);
    setCapturedPieces({ w: [], b: [] });
    setEvaluation(null);
    prevEvaluationRef.current = null;
    syncBoardState();
    setCoachMessages([{
      id: 'welcome960', sender: 'coach',
      text: `Chess960 — back rank: ${row.toUpperCase()}. Castling target squares remain C1/G1 (King) and D1/F1 (Rook). Stockfish level ${skillLevel}.`,
      timestamp: new Date(), type: 'info',
    }]);
  }, [stopCalculation, syncBoardState, skillLevel]);

  const handleTakeBack = useCallback(() => {
    if (fenHistory.length < 3 || currentMoveIndex < 1) return;
    stopCalculation();
    const targetFen = fenHistory[currentMoveIndex - 1] ?? fenHistory[0];
    gameRef.current = new Chess(targetFen, { skipValidation: true });
    const newFenH = fenHistory.slice(0, currentMoveIndex);
    const newMovH = moveHistory.slice(0, currentMoveIndex - 1);
    setFenHistory(newFenH);
    setMoveHistory(newMovH);
    setCurrentMoveIndex(newFenH.length - 2);
    setLastMove(null);
    updateCapturedPieces(gameRef.current);
    syncBoardState();
    setSelectedSquare(null);
    setPossibleMoves([]);
    prevEvaluationRef.current = null;
    addCoachMessage('Move taken back.', 'info');
  }, [fenHistory, moveHistory, currentMoveIndex, stopCalculation, syncBoardState, updateCapturedPieces, addCoachMessage]);

  const handleJumpToMove = useCallback((index: number) => {
    stopCalculation();
    const newFenH = fenHistory.slice(0, index + 2);
    const newMovH = moveHistory.slice(0, index + 1);
    gameRef.current = new Chess(newFenH[newFenH.length - 1], { skipValidation: true });
    setFenHistory(newFenH);
    setMoveHistory(newMovH);
    setCurrentMoveIndex(newFenH.length - 2);
    setLastMove(null);
    updateCapturedPieces(gameRef.current);
    syncBoardState();
    setSelectedSquare(null);
    setPossibleMoves([]);
    prevEvaluationRef.current = null;
  }, [fenHistory, moveHistory, stopCalculation, syncBoardState, updateCapturedPieces]);

  const handleResign = useCallback(() => {
    if (!gameActive || isGameOver) return;
    setIsGameOver(true); setGameActive(false);
    setGameStatus('Resigned. Black wins.');
    addCoachMessage('You resigned. Good game!', 'info');
  }, [gameActive, isGameOver, addCoachMessage]);

  const handleAskHint = useCallback(() => {
    if (!gameActive || isGameOver || turn !== 'w' || !isEngineReady) return;
    addCoachMessage('Calculating Chess960 hint…', 'info');
    const w = new Worker('/stockfish.js');
    w.postMessage('uci');
    w.postMessage('setoption name Skill Level value 20');
    w.postMessage('ucinewgame');
    w.postMessage(`position fen ${fen}`);
    w.postMessage('go depth 15');
    w.onmessage = (e: MessageEvent<string>) => {
      if (e.data.startsWith('bestmove')) {
        const mv = e.data.split(' ')[1];
        if (mv && mv !== '(none)') {
          addCoachMessage(`Hint: ${mv.slice(0,2).toUpperCase()} → ${mv.slice(2,4).toUpperCase()}. In Chess960, centralising immediately gives strong initiative.`, 'good');
        }
        w.terminate();
      }
    };
  }, [gameActive, isGameOver, turn, fen, isEngineReady, addCoachMessage]);

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-zinc-950 text-neutral-100 font-sans p-4 md:p-8">
      <header className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 mb-8 border-b border-neutral-800 pb-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🎲</span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              ChessTopia{' '}
              <span className="text-amber-500 font-medium text-xs border border-amber-500/30 px-2 py-0.5 rounded ml-2">
                Chess960
              </span>
            </h1>
            <p className="text-xs text-neutral-500">Randomized starting positions — Fischer Random</p>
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
        <div className="lg:col-span-7 flex flex-col gap-6 w-full">
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 px-5 py-3 rounded-xl border border-neutral-800 bg-neutral-900/40">
            <div>
              <span className="text-sm font-semibold text-neutral-300 block">{gameStatus}</span>
              {gameActive && (
                <span className="text-[10px] text-neutral-500 font-bold uppercase tracking-wider mt-1 block">
                  Back rank: {startRow.toUpperCase()}
                </span>
              )}
            </div>
            <button
              onClick={() => handleStartChess960(currentPreset)}
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold px-4 py-2 text-xs transition-all shadow-md shrink-0"
            >
              🎲 Randomize &amp; Play
            </button>
          </div>

          <div className="flex flex-col gap-4">
            <ChessClock
              activeColor={gameActive ? turn : null}
              moveCount={moveCount}
              initialTimeMs={currentPreset.timeMs}
              incrementMs={currentPreset.incMs}
              onFlagFall={(c) => {
                setIsGameOver(true); setGameActive(false);
                const winner = c === 'w' ? 'Black (Engine)' : 'White (You)';
                setGameStatus(`Flag fall! ${winner} wins.`);
                addCoachMessage(`Time out — ${winner} wins.`, 'warning');
              }}
              paused={!gameActive || isGameOver}
              resetCount={resetClockCount}
            />

            <div className="flex items-stretch gap-4 w-full">
              <EvalBar evaluation={evaluation} turn={turn} />
              <div className="flex-1">
                {fen ? (
                  <ChessBoard
                    board={board}
                    onMoveExecute={executeMove}
                    playable={gameActive && !isGameOver && turn === 'w'}
                    orientation="white"
                    lastMove={lastMove}
                    possibleMoves={possibleMoves}
                    selectedSquare={selectedSquare}
                    onSquareSelect={handleSquareSelect}
                    checkSquare={checkSquare}
                  />
                ) : (
                  <div className="aspect-square w-full rounded-xl border border-dashed border-neutral-800 flex flex-col items-center justify-center text-center p-8 bg-neutral-950">
                    <span className="text-4xl mb-4">🎲</span>
                    <h3 className="text-lg font-bold text-white mb-2">Initialize Chess960</h3>
                    <p className="text-xs text-neutral-500 mb-6 max-w-[240px]">
                      Click the button above to generate a valid Fischer Random starting position.
                    </p>
                    <button
                      onClick={() => handleStartChess960(currentPreset)}
                      className="rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white font-semibold px-6 py-2.5 text-xs transition-all"
                    >
                      Initialize Board
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6 w-full">
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-neutral-800 pb-2">
              Match Presets
            </h3>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase text-neutral-500">Time Control</label>
              <div className="grid grid-cols-3 gap-2">
                {TIME_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => handleStartChess960(p, startRow)}
                    className={`rounded-lg px-2 py-2 text-xs font-semibold transition-all border ${
                      currentPreset.name === p.name && gameActive
                        ? 'bg-amber-500 text-neutral-950 border-amber-500 font-bold'
                        : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold uppercase text-neutral-500">Difficulty</label>
                <span className="text-xs text-amber-500 font-bold">Level {skillLevel} / 20</span>
              </div>
              <input
                type="range" min="0" max="20" value={skillLevel}
                onChange={(e) => setSkillLevel(parseInt(e.target.value))}
                className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
            </div>
            <div className="flex gap-2 mt-2">
              <button
                onClick={handleTakeBack}
                disabled={!gameActive || isGameOver || currentMoveIndex < 1}
                className="flex-1 rounded-lg border border-neutral-700 hover:bg-neutral-800 disabled:border-neutral-800 disabled:text-neutral-700 disabled:cursor-not-allowed text-xs font-semibold py-2 transition-all"
              >
                ↩ Take Back
              </button>
              <button
                onClick={handleResign}
                disabled={!gameActive || isGameOver}
                className="flex-1 rounded-lg border border-red-900/30 text-red-500 hover:bg-red-950/20 disabled:border-neutral-800 disabled:text-neutral-700 disabled:cursor-not-allowed text-xs font-semibold py-2 transition-all"
              >
                🏳️ Resign
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
            <CoachChat messages={coachMessages} onAskHint={handleAskHint} isCalculating={isEngineThinking} />
            <MoveHistory
              history={moveHistory}
              currentMoveIndex={currentMoveIndex}
              onJumpToMove={handleJumpToMove}
              capturedPieces={capturedPieces}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
