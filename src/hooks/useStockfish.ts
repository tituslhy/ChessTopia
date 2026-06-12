'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface EngineEval {
  type: 'cp' | 'mate';
  value: number;
}

export function useStockfish(
  onBestMove: (move: string) => void,
  onEvaluation: (evaluation: EngineEval) => void
) {
  const workerRef = useRef<Worker | null>(null);
  const [isEngineReady, setIsEngineReady] = useState(false);
  const [currentSkillLevel, setCurrentSkillLevel] = useState<number>(10); // Default middle difficulty

  // Set up Web Worker connection
  useEffect(() => {
    // Instantiate standard single-threaded stockfish worker from public folder
    const worker = new Worker('/stockfish.js');

    worker.onmessage = (event: MessageEvent) => {
      const line = event.data;
      
      // Parse UCI status
      if (line === 'readyok') {
        setIsEngineReady(true);
      }
      
      // Parse bestmove
      if (line.startsWith('bestmove')) {
        const parts = line.split(' ');
        const move = parts[1]; // e.g. "e2e4"
        if (move && move !== '(none)') {
          onBestMove(move);
        }
      }

      // Parse score evaluation
      // Output format: info depth 4 seldepth 4 score cp 14 nodes 618 nps 154500 time 4 ...
      // Or: info depth 8 score mate -2 ...
      if (line.startsWith('info') && line.includes('score')) {
        const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);
        if (scoreMatch) {
          const type = scoreMatch[1] as 'cp' | 'mate';
          const value = parseInt(scoreMatch[2]);
          onEvaluation({ type, value });
        }
      }
    };

    workerRef.current = worker;

    // Send initial configuration commands
    worker.postMessage('uci');
    worker.postMessage('setoption name Skill Level value 10');
    worker.postMessage('isready');

    // CRITICAL CLEANUP: Terminate worker on unmount to prevent memory leaks
    return () => {
      worker.terminate();
      console.log('Stockfish worker terminated safely.');
    };
  }, [onBestMove, onEvaluation]);

  // Set engine difficulty (Skill Level ranges from 0 to 20)
  const setSkillLevel = useCallback((level: number) => {
    if (workerRef.current) {
      const clamped = Math.max(0, Math.min(20, level));
      setCurrentSkillLevel(clamped);
      workerRef.current.postMessage(`setoption name Skill Level value ${clamped}`);
      // Send a ping to verify readiness
      workerRef.current.postMessage('isready');
    }
  }, []);

  // Request best move computation for a FEN position
  const findBestMove = useCallback((fen: string, skillLevel: number = currentSkillLevel, depth: number = 10) => {
    if (workerRef.current) {
      workerRef.current.postMessage('stop');
      workerRef.current.postMessage(`setoption name Skill Level value ${skillLevel}`);
      workerRef.current.postMessage('ucinewgame');
      workerRef.current.postMessage(`position fen ${fen}`);
      // Limit search depth based on difficulty to make responses fast and proportional
      workerRef.current.postMessage(`go depth ${depth}`);
    }
  }, [currentSkillLevel]);

  // Force stop current calculations
  const stopCalculation = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.postMessage('stop');
    }
  }, []);

  return {
    isEngineReady,
    setSkillLevel,
    findBestMove,
    stopCalculation,
    skillLevel: currentSkillLevel,
  };
}
