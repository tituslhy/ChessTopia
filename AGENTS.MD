# AGENTS.md — ChessTopia

## Project Overview
ChessTopia is a personal chess application built with Next.js and Stockfish.js.
It replicates core chess.com features for personal use: two play modes, puzzle
training, and a clean wooden-board aesthetic. No accounts, no databases, no
backend — everything runs in the browser.

## Stack
- Framework: Next.js 14+ (App Router, TypeScript strict mode)
- Styling: Tailwind CSS only — no component libraries, no inline styles
- Game Logic: chess.js v1.x
- Engine: Stockfish 16 WASM build served from /public/stockfish.js
- State: Zustand (global game state), React hooks (local component state)
- Persistence: localStorage only — no database, no Supabase, no backend
- Deployment: Vercel (zero config)
- Package manager: npm

## Directory Structure
```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── Board/
│   │   ├── ChessBoard.tsx
│   │   ├── ChessSquare.tsx
│   │   ├── ChessPieces.tsx
│   │   └── PawnPromotionModal.tsx
│   ├── Controls/
│   │   ├── GameControls.tsx
│   │   └── DifficultySelector.tsx
│   ├── Panels/
│   │   ├── MoveHistoryPanel.tsx
│   │   ├── EvaluationBar.tsx
│   │   ├── EngineLines.tsx
│   │   └── CapturedPieces.tsx
│   └── Puzzle/
│       ├── PuzzlePanel.tsx
│       └── PuzzleControls.tsx
├── hooks/
│   ├── useStockfish.ts
│   ├── useGameState.ts
│   └── usePuzzle.ts
├── lib/
│   ├── types.ts
│   ├── chess-game.ts
│   ├── opening-book.ts
│   └── puzzles.ts
├── store/
│   └── gameStore.ts
└── utils/
    └── parseFen.ts

public/
├── stockfish.js
├── stockfish.wasm
└── puzzles.json
```

## Game Modes

### Practice Mode
- Evaluation bar visible (vertical, centipawn + mate score)
- Engine lines panel shows top 2 principal variations
- Take-back allowed (undoes last 2 half-moves: player + engine)
- Configurable Stockfish difficulty: Skill Level 0-20
- Move quality indicators after each move (Best / Good / Inaccuracy / Mistake / Blunder)

### Game Mode
- No evaluation bar
- No engine lines
- No take-backs
- Configurable difficulty
- Clean competitive experience

### Puzzle Mode
- Tactical puzzles loaded from /public/puzzles.json
- Player must find the best move sequence
- Step-by-step verification against solution
- Correct / Wrong feedback with solution reveal on Give Up
- Streak counter and session score in localStorage

## Stockfish Integration Rules
- Stockfish MUST run in a Web Worker — never on the main thread
- Worker file served from /public/stockfish.js
- Send position via UCI: position fen <fen>
- Send go command: go depth <n> or go movetime <ms>
- Parse bestmove for engine move
- Parse info score cp and info score mate for evaluation
- Parse info pv for principal variation lines
- Difficulty maps to UCI: setoption name Skill Level value <0-20>
- isThinking boolean must block player input while engine calculates

## Zustand Store Structure

```
interface GameStore {
  // Mode
  mode: 'practice' | 'game' | 'puzzle'

  // Game state
  fen: string
  history: string[]
  moveList: Move[]
  status: 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'

  // Engine
  skillLevel: number
  isThinking: boolean
  evaluation: number
  mateIn: number | null
  engineLines: string[][]

  // UI
  selectedSquare: string | null
  legalMoves: string[]
  lastMove: { from: string; to: string } | null
  showEvalBar: boolean
}
```

## Board Aesthetic
- Light squares: #f0d9b5 (warm ivory)
- Dark squares: #b58863 (walnut brown)
- Board border: multi-layer box-shadow for wooden frame depth effect
- Pieces: Staunton-style SVG inline in ChessPieces.tsx
- Selected square: gold highlight
- Legal move dots: subtle semi-transparent circles
- Last move highlight: warm green tint on both squares
- Check: red glow on king square
- All colors defined as Tailwind custom tokens — never hardcoded inline

## Conventions
- TypeScript strict mode — no any, no @ts-ignore
- All shared types in src/lib/types.ts
- Tailwind only for styling — no CSS modules, no styled-components
- Zustand for global state, useState/useReducer for local component state
- React.memo on ChessSquare to prevent unnecessary re-renders
- Web Worker must be terminated and re-initialized on mode switch

## Hard Rules — Never Violate
- NO database of any kind (no Supabase, no Firebase, no SQLite)
- NO authentication
- NO backend API routes — pure frontend app
- NO inline styles — Tailwind classes only
- NO hardcoded colors outside tailwind.config.ts
- NO Python syntax in JavaScript/TypeScript files
- Stockfish NEVER runs on the main thread
- localStorage is the ONLY persistence mechanism
- Do NOT install unnecessary npm packages — keep dependencies lean
- Always verify npm run build passes before marking any phase complete
