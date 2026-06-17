'use client';

/**
 * ChessTopia — Zustand v5 global game store (T-08A).
 * Strict-mode clean: no `any`, no `@ts-ignore`.
 */

import { create } from 'zustand';

import type { Store, GameMode, PieceType, Move, BoardSquare } from '@/lib/types';

import {
  STARTING_FEN,
  DEFAULT_SKILL_LEVEL,
} from '@/lib/types';

export const useGameStore = create<Store>((set) => ({
       // Mode
  mode: 'practice',
  setMode: (mode: GameMode) => set({ mode }),

       // Game state
  fen: STARTING_FEN,
  history: [] as string[],
  moveList: [] as Move[],
  status: 'playing',
  makeMove: (moveSan: string): void => {
         // T-08A stub: append to moveList & a placeholder history entry.
    set((state) => ({
      fen: state.fen,
      history: [...state.history, moveSan],
      moveList: [
          ...state.moveList,
        	{ san: moveSan, lan: '', from: '' as BoardSquare, to: '' as BoardSquare, piece: 'P' },
      	],
      status: 'playing',
    	}),
  	);
    },
  undoTakeBack: (): void => {
    // T-08A stub: drop the last two entries -- no chess.js wiring yet.
    set((state) => {
      if (state.moveList.length >= 2) {
        return {
          moveList: state.moveList.slice(0, -2),
          history: state.history.slice(0, -2),
        };
      }
      if (state.moveList.length === 1) {
        return { moveList: [], history: [] };
      }
      return state;
    });
  },
  resetBoard: (): void => {
    set({
      fen: STARTING_FEN,
      history: [],
      moveList: [],
      status: 'playing',
      lastMove: null,
      selectedSquare: null,
      legalMoves: [],
      engineLines: [],
      isThinking: false,
      evaluation: 0,
      mateIn: null,
    	},
  	);
    },

       // Selection
  selectedSquare: null as BoardSquare | null,
  selectSquare: (square: BoardSquare | null) => set({ selectedSquare: square }),

  legalMoves: [] as string[],
  setLegalMoves: (moves: string[]) => set({ legalMoves: moves }),

  lastMove: null as { from: BoardSquare; to: BoardSquare } | null,
  highlightLastMove: (from: BoardSquare, to: BoardSquare) =>
    set({ lastMove: { from, to } },
  	),
  clearLastMove: () => set({ lastMove: null }),

       // Engine
  skillLevel: DEFAULT_SKILL_LEVEL,
  setSkillLevel: (level: number) => set({ skillLevel: level }),

  isThinking: false,
  toggleThinking: (isThinkingVal: boolean) => set({ isThinking: isThinkingVal }),

  evaluation: 0,
  mateIn: null as number | null,
  updateEvaluation: (cp: number, mateInVal: number | null) =>
    set({ evaluation: cp, mateIn: mateInVal }),

  engineLines: [] as string[][],
  setEngineLines: (lines: string[][]) => set({ engineLines: lines }),

       // UI
  showEvalBar: true,
  setShowEvalBar: (show: boolean) => set({ showEvalBar: show }),

       // Puzzle
  currentPuzzleId: null as number | null,
  setCurrentPuzzle: (id: number | null) => set({ currentPuzzleId: id }),

  puzzleStep: 0,
  advancePuzzleStep: () => set((state) => ({ puzzleStep: state.puzzleStep + 1 })),

  puzzleStatus: 'idle',
  setPuzzleStatus: (status: Store['puzzleStatus']) => set({ puzzleStatus: status }),

  streak: 0,
  incrementStreak: () => set((state) => ({ streak: state.streak + 1 })),
  resetStreak: () => set({ streak: 0 }),

       // Captured pieces -- matching StoreState capturedPieces shape exactly
  capturedPieces: { white: {} as Record<PieceType, number>, black: {} as Record<PieceType, number> },
  updateCapturedPieces(next) {
    set({ capturedPieces: next });
 	},
}));
