'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Chess, type Move, type Square, type PieceSymbol, type Color } from 'chess.js';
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
  { name: 'Blitz 5+0', timeMs: 300_000, incMs: 0 },
  { name: 'Rapid 10+0', timeMs: 600_000, incMs: 0 },
  { name: 'Rapid 15+10', timeMs: 900_000, incMs: 10_000 },
];

export default function PlayPage() {
  const gameRef = useRef<Chess>(new Chess());

  const [board, setBoard] = useState<(BoardPiece | null)[][]>(gameRef.current.board());
  const [fen, setFen] = useState<string>(gameRef.current.fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);
  const [turn, setTurn] = useState<Color>('w');
  const [gameStatus, setGameStatus] = useState<string>('Select a preset to begin playing!');
  const [gameActive, setGameActive] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [checkSquare, setCheckSquare] = useState<string | null>(null);

  const [currentPreset, setCurrentPreset] = useState<TimePreset>(TIME_PRESETS[1]);
  const [moveCount, setMoveCount] = useState<number>(0);
  const [resetClockCount, setResetClockCount] = useState<number>(0);

  const [fenHistory, setFenHistory] = useState<string[]>([gameRef.current.fen()]);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState<number>(-1);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  const [capturedPieces, setCapturedPieces] = useState<{ w: string[]; b: string[] }>({ w: [], b: [] });

  const [evaluation, setEvaluation] = useState<{ type: 'cp' | 'mate'; value: number } | null>(null);
  const [skillLevel, setSkillLevel] = useState<number>(8);
  const [coachMessages, setCoachMessages] = useState<CoachMessage[]>([]);
  const [isEngineThinking, setIsEngineThinking] = useState<boolean>(false);

  const prevEvaluationRef = useRef<{ type: 'cp' | 'mate'; value: number } | null>(null);

  // ── Helpers ──────────────────────────────────────────────────────
  const syncBoardState = useCallback(() => {
    const g = gameRef.current;
    const nextFen = g.fen();
    const nextBoard = g.board() as (BoardPiece | null)[][];
    setFen(nextFen);
    setBoard(nextBoard);
    setTurn(g.turn());

    // Check square
    if (g.isCheck()) {
      const flat = nextBoard.flat();
      const kingPiece = flat.find((p) => p && p.type === 'k' && p.color === g.turn());
      setCheckSquare(kingPiece?.square ?? null);
    } else {
      setCheckSquare(null);
    }
  }, []);

  const updateCapturedPieces = useCallback((g: Chess) => {
    const start: Record<string, number> = {
      wP: 8, wN: 2, wB: 2, wR: 2, wQ: 1,
      bP: 8, bN: 2, bB: 2, bR: 2, bQ: 1,
    };
    const cur: Record<string, number> = {
      wP: 0, wN: 0, wB: 0, wR: 0, wQ: 0,
      bP: 0, bN: 0, bB: 0, bR: 0, bQ: 0,
    };
    g.board().flat().forEach((p) => {
      if (p) { const k = p.color + p.type.toUpperCase(); cur[k] = (cur[k] ?? 0) + 1; }
    });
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
      addCoachMessage(`Game over — Checkmate! ${winner} wins.`, 'info');
    } else if (g.isDraw()) {
      setIsGameOver(true); setGameActive(false);
      setGameStatus('Draw!');
      addCoachMessage('Game drawn! Well played by both sides.', 'info');
    } else if (g.isCheck()) {
      setGameStatus('Check!');
    } else {
      setGameStatus('Game in progress…');
    }
  }, [addCoachMessage]);

  // ── Stockfish callbacks (stable refs) ───────────────────────────
  const handleStockfishBestMove = useCallback((bestMove: string) => {
    setIsEngineThinking(false);
    // We read gameActive / isGameOver from state via a ref to avoid stale closure
  }, []);

  const gameActiveRef = useRef(gameActive);
  const isGameOverRef = useRef(isGameOver);
  useEffect(() => { gameActiveRef.current = gameActive; }, [gameActive]);
  useEffect(() => { isGameOverRef.current = isGameOver; }, [isGameOver]);

  const executeMove = useCallback((from: string, to: string, promotion?: string) => {
    try {
      const move: Move | null = gameRef.current.move({ from, to, promotion });
      if (!move) return;

      syncBoardState();
      setLastMove({ from: move.from, to: move.to });
      setMoveCount((prev) => prev + 1);

      setFenHistory((prev) => {
        const trimmed = prev.slice(0, prev.length); // keep current history
        return [...trimmed, gameRef.current.fen()];
      });
      setMoveHistory((prev) => [...prev, move.san]);
      setCurrentMoveIndex((prev) => prev + 1);

      updateCapturedPieces(gameRef.current);
      checkGameEndings();
    } catch {
      // invalid move — silently ignore
    }
  }, [syncBoardState, updateCapturedPieces, checkGameEndings]);

  const engineMoveRef = useRef(executeMove);
  engineMoveRef.current = executeMove;

  const handleEngineMove = useCallback((bestMove: string) => {
    setIsEngineThinking(false);
    if (!gameActiveRef.current || isGameOverRef.current) return;
    engineMoveRef.current(bestMove.slice(0, 2), bestMove.slice(2, 4), bestMove.slice(4, 5) || undefined);
  }, []);

  const handleStockfishEvaluation = useCallback((evalData: { type: 'cp' | 'mate'; value: number }) => {
    setEvaluation(evalData);
  }, []);

  const { isEngineReady, findBestMove, stopCalculation, setSkillLevel: setEngineSkill } = useStockfish(
    handleEngineMove,
    handleStockfishEvaluation,
  );

  // ── Engine triggers ──────────────────────────────────────────────
  useEffect(() => {
    if (!gameActive || isGameOver || turn !== 'b') return;
    setIsEngineThinking(true);
    const depth = Math.min(15, 5 + Math.floor(skillLevel / 2));
    findBestMove(fen, skillLevel, depth);
  }, [fen, turn, gameActive, isGameOver, skillLevel, findBestMove]);

  useEffect(() => {
    if (!gameActive || isGameOver || turn !== 'w') return;
    findBestMove(fen, skillLevel, 10);
  }, [fen, turn, gameActive, isGameOver, skillLevel, findBestMove]);

  // ── Coach commentary ─────────────────────────────────────────────
  useEffect(() => {
    if (!evaluation || !gameActive || isGameOver || turn !== 'b') return;
    if (!prevEvaluationRef.current) { prevEvaluationRef.current = evaluation; return; }

    const absVal = (e: { type: 'cp' | 'mate'; value: number }, t: Color) =>
      e.type === 'mate' ? (e.value > 0 ? 10000 : -10000) : (t === 'w' ? e.value : -e.value);

    const diff = absVal(evaluation, 'b') - absVal(prevEvaluationRef.current, 'w');
    prevEvaluationRef.current = evaluation;

    if (diff < -250) addCoachMessage('That was a blunder! The engine capitalises hard on this.', 'error');
    else if (diff < -100) addCoachMessage('That was a mistake — consider checking threats first.', 'warning');
    else if (diff > 150) addCoachMessage('Brilliant move! You dramatically improved your position.', 'brilliant');
    else if (diff > 30) addCoachMessage('Great move! Precise and purposeful.', 'good');
    else addCoachMessage('Solid move. The game remains balanced.', 'info');
  }, [evaluation, turn, gameActive, isGameOver, addCoachMessage]);

  // ── Square selection ─────────────────────────────────────────────
  const handleSquareSelect = useCallback((square: string | null) => {
    if (!gameActive || turn !== 'w') return;
    setSelectedSquare(square);
    if (square) {
      const moves = gameRef.current.moves({ square: square as Square, verbose: true }) as Move[];
      setPossibleMoves(moves.map((m) => m.to));
    } else {
      setPossibleMoves([]);
    }
  }, [gameActive, turn]);

  // ── Game actions ─────────────────────────────────────────────────
  const handleStartGame = useCallback((preset: TimePreset) => {
    stopCalculation();
    gameRef.current = new Chess();
    setCurrentPreset(preset);
    setGameActive(true);
    setIsGameOver(false);
    setGameStatus('White to move. Good luck!');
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
    setCoachMessages([{ id: 'welcome', sender: 'coach', text: `Game started with ${preset.name}. Stockfish skill level ${skillLevel}. Make your first move!`, timestamp: new Date(), type: 'info' }]);
  }, [stopCalculation, syncBoardState, skillLevel]);

  const handleTakeBack = useCallback(() => {
    if (fenHistory.length < 3 || currentMoveIndex < 1) return;
    stopCalculation();
    const targetIdx = currentMoveIndex - 2;
    const targetFen = fenHistory[targetIdx + 1] ?? fenHistory[0];
    gameRef.current = new Chess(targetFen);
    const newFenH = fenHistory.slice(0, targetIdx + 2);
    const newMovH = moveHistory.slice(0, targetIdx + 1);
    setFenHistory(newFenH);
    setMoveHistory(newMovH);
    setCurrentMoveIndex(newFenH.length - 2);
    setLastMove(null);
    updateCapturedPieces(gameRef.current);
    syncBoardState();
    setSelectedSquare(null);
    setPossibleMoves([]);
    prevEvaluationRef.current = null;
    addCoachMessage('Move taken back. Board rolled back two half-moves.', 'info');
  }, [fenHistory, moveHistory, currentMoveIndex, stopCalculation, syncBoardState, updateCapturedPieces, addCoachMessage]);

  const handleJumpToMove = useCallback((index: number) => {
    stopCalculation();
    const newFenH = fenHistory.slice(0, index + 2);
    const newMovH = moveHistory.slice(0, index + 1);
    const targetFen = newFenH[newFenH.length - 1];
    gameRef.current = new Chess(targetFen);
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
    setGameStatus('Resigned. Black (Engine) wins.');
    addCoachMessage('You resigned. Good game — try again!', 'info');
  }, [gameActive, isGameOver, addCoachMessage]);

  const handleAskHint = useCallback(() => {
    if (!gameActive || isGameOver || turn !== 'w' || !isEngineReady) return;
    addCoachMessage('Analysing the position for the best continuation…', 'info');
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
          addCoachMessage(`Hint: consider moving ${mv.slice(0, 2).toUpperCase()} → ${mv.slice(2, 4).toUpperCase()}. This keeps your position well coordinated.`, 'good');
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
          <span className="text-3xl">🤖</span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              ChessTopia{' '}
              <span className="text-amber-500 font-medium text-xs border border-amber-500/30 px-2 py-0.5 rounded ml-2">
                Classic Mode
              </span>
            </h1>
            <p className="text-xs text-neutral-500">Play, analyze, and learn against Stockfish</p>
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
        {/* Board column */}
        <div className="lg:col-span-7 flex flex-col gap-6 w-full">
          <div className="flex justify-between items-center px-5 py-3 rounded-xl border border-neutral-800 bg-neutral-900/40">
            <span className="text-sm font-semibold text-neutral-300">{gameStatus}</span>
            <div className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${gameActive ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-600'}`} />
              <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                {gameActive ? 'Active' : 'Idle'}
              </span>
            </div>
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
                setGameStatus(`Time out! ${winner} wins.`);
                addCoachMessage(`Flag fall — ${winner} wins.`, 'warning');
              }}
              paused={!gameActive || isGameOver}
              resetCount={resetClockCount}
            />

            <div className="flex items-stretch gap-4 w-full">
              <EvalBar evaluation={evaluation} turn={turn} />
              <div className="flex-1">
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
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-5 flex flex-col gap-6 w-full">
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-neutral-800 pb-2">
              Game Controls
            </h3>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold uppercase text-neutral-500">Time Control</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TIME_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleStartGame(preset)}
                    className={`rounded-lg px-2 py-2 text-xs font-semibold transition-all border ${
                      currentPreset.name === preset.name && gameActive
                        ? 'bg-amber-500 text-neutral-950 border-amber-500 font-bold'
                        : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    {preset.name}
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
                onChange={(e) => { const v = parseInt(e.target.value); setSkillLevel(v); setEngineSkill(v); }}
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
