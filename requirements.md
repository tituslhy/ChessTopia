# ChessTopia — Software Requirements Specification

> Personal chess application. No accounts, no databases, no backend. Everything runs in-browser.

---

## 1. Product Overview

ChessTopia is a single-page personal chess app built with Next.js and Stockfish.js. It replicates core chess.com-style features for personal use: three play modes (Practice, Game, Puzzle), an interactive wooden board, move quality indicators, engine evaluation bar, stockfish engine lines, captured pieces panel, puzzle training, and a clean, responsive UI. All state is persisted in localStorage only. There is no backend of any kind.

---

## 2. Non-functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | The app MUST run entirely in the browser with zero server-side rendering for game logic or state. |
| NFR-2 | No database of any kind — no Supabase, Firebase, SQLite, or any other storage backend. |
| NFR-3 | No authentication system whatsoever. |
| NFR-4 | No backend API routes. The Next.js app is pure frontend. |
| NFR-5 | Stockfish MUST run in a Web Worker. Never on the main thread. |
| NFR-6 | The ONLY persistence mechanism is localStorage (game state, settings, puzzle scores). |
| NFR-7 | All styling MUST use Tailwind CSS only — no CSS modules, no styled-components, no inline styles. |
| NFR-8 | No hardcoded color values outside of `tailwind.config.ts`. Use Tailwind custom tokens everywhere. |
| NFR-9 | TypeScript strict mode enabled: no `any`, no `@ts-ignore`. |
| NFR-10 | No unnecessary npm packages — the dependency list must stay lean. |
| NFR-11 | The app MUST deploy on Vercel with zero config. |

---

## 3. Game Modes

### 3.1 Practice Mode

| ID | Requirement |
|----|-------------|
| P-1 | Player plays against Stockfish engine as the opponent. |
| P-2 | An evaluation bar MUST be visible (vertical bar, centipawn + mate score). |
| P-3 | An engine lines panel MUST display the top 2 principal variations of the current position. |
| P-4 | Take-backs are allowed — undo at least the last 2 half-moves (player move + Stockfish response). |
| P-5 | Configureable Stockfish skill level from 0 to 20. |
| P-6 | Move quality indicators MUST display after each player move showing: Best, Good, Inaccuracy, Mistake, or Blunder. |

### 3.2 Game Mode

| ID | Requirement |
|----|-------------|
| G-1 | Player plays against Stockfish engine as the opponent. |
| G-2 | No evaluation bar is shown. |
| G-3 | No engine lines are displayed. |
| G-4 | No take-backs allowed. |
| G-5 | Configurable difficulty (Skill Level 0–20). |
| G-6 | Must deliver a clean, competitive experience — no extra panels or indicators. |

### 3.3 Puzzle Mode

| ID | Requirement |
|----|-------------|
| UH-1 | Tactical puzzles are loaded from `/public/puzzles.json`. |
| UH-2 | The player must find the best move sequence for each puzzle. |
| UH-3 | Moves are verified step-by-step against the pre-recorded solution. |
| UH-4 | Correct / Wrong feedback is displayed after each attempted move. |
| UH-5 | "Give Up" functionality exists — reveals the correct solution when triggered. |
| UH-6 | A streak counter tracks consecutive correct moves. |
| UH-7 | Session score MUST be persisted in localStorage. |

---

## 4. Stockfish Integration

| ID | Requirement |
|----|-------------|
| S-1 | The Stockfish WASM build (v16) served from `/public/stockfish.js` must run inside a Web Worker. |
| S-2 | Position updates to the engine are sent via the UCI command: `position fen <fen>`. |
| S-3 | Engine search is triggered by: `go depth <n>` or `go movetime <ms>`. |
| S-4 | The returned `bestmove` from Stockfish drives the computer's next move. |
| S-5 | The evaluation score (`info score cp` or `info score mate`) must be parsed and displayed on the eval bar. |
| S-6 | Principal variations (`info pv`) are parsed into visible engine lines (Practice Mode only). |
| S-7 | A configurable difficulty maps to the UCI option: `setoption name Skill Level value <0-20>`. |
| S-8 | A boolean flag `isThinking` MUST block all player input while Stockfish is calculating. |
| S-9 | The Web Worker must be properly terminated and re-initialized when switching game modes. |

---

## 5. Board & Piece Rendering

### 5.1 Board

| ID | Requirement |
|----|-------------|
| B-1 | Light squares: `#f0d9b5` (warm ivory). |
| B-2 | Dark squares: `#b58863` (walnut brown). |
| B-3 | Board border uses a multi-layer box-shadow to simulate wooden frame depth. |

### 5.2 Pieces

| ID | Requirement |
|----|-------------|
| P-BI-1 | All chess pieces are Staunton-style SVG icons rendered inline in `ChessPieces.tsx`. |
| P-BI-2 | The selected square MUST have a gold highlight. |
| P-BI-3 | Legal moves from a selected piece are shown as subtle semi-transparent dots on target squares. |
| P-BI-4 | The last moved piece's squares get a warm green tint on both from and to. |
| P-BI-5 | A king in-check gets a red glow effect on its square. |

### 5.3 Aesthetic Rule

| ID | Requirement |
|----|-------------|
| A-1 | All colors MUST be defined as Tailwind custom tokens — never hardcoded inline anywhere. |

---

## 6. Zustand Global Store

The global state lives in a single Zustand store at `src/store/gameStore.ts` with the following fields:

| Field | Type | Purpose |
|-------|------|---------|
| `mode` | `'practice' \| 'game' \| 'puzzle'` | Current game mode identifier. |
| `fen` | `string` | The current FEN string of the board position. |
| `history` | `string[]` | Move history array (FEN strings or SAN). |
| `moveList` | `Move[]` | Parsed move data for rendering the history panel. |
| `status` | `'playing' \| 'check' \| 'checkmate' \| 'stalemate' \| 'draw'` | Game state / terminal condition. |
| `skillLevel` | `number` | Stockfish Skill Level 0–20. |
| `isThinking` | `boolean` | Whether Stockfish is currently calculating (blocks input). |
| `evaluation` | `number` | Centipawn eval score from Stockfish (+100 means white advantage). |
| `mateIn` | `number \| null` | Mate-in-N reported by engine. `null` if no mate found. |
| `engineLines` | `string[][]` | Top N principal variations for display as text. |
| `selectedSquare` | `string \| null` | Currently selected board square (e.g., 'e4'). |
| `legalMoves` | `string[]` | List of legal moves from the current position. |
| `lastMove` | `{ from: string; to: string }` or `null` | Previous move for highlighting purposes. |
| `showEvalBar` | `boolean` | Visibility toggle for the evaluation bar. |

---

## 7. UI Components & Layout

### 7.1 App Shell (`src/app/`)

| ID | Requirement |
|----|-------------|
| A-1 | Standard Next.js App Router layout with `page.tsx` as the root page. |
| A-2 | `layout.tsx` providers, fonts, and global styles only. |

### 7.2 Board Components (`src/components/Board/`)

| ID | Requirement |
|----|-------------|
| B-1 | `ChessBoard.tsx` — Renders the full board grid with piece placement from FEN. |
| B-2 | `ChessSquare.tsx` — Individual square component; MUST use `React.memo` for performance. |
| B-3 | `ChessPieces.tsx` — Inline Staunton-style SVG representations for all 12 piece types (6 white, 6 black). |
| B-4 | `PawnPromotionModal.tsx` — Modal to select promotion piece when a pawn reaches the last rank. |

### 7.3 Controls (`src/components/Controls/`)

| ID | Requirement |
|----|-------------|
| C-1 | `GameControls.tsx` — Buttons for take-back, new game, switch mode (where applicable). |
| C-2 | `DifficultySelector.tsx` — Dropdown or slider to adjust Stockfish Skill Level 0–20. |

### 7.4 Panels (`src/components/Panels/`)

| ID | Requirement |
|----|-------------|
| P-1 | `MoveHistoryPanel.tsx` — Scrollable list of all moves in algebraic notation (SAN). Ordered newest-first or chronological. |
| P-2 | `EvaluationBar.tsx` — Vertical bar, centipawn + mate score overlay, visible in Practice Mode only. |
| P-3 | `EngineLines.tsx` — Top 2 principal variations rendered as text lines, visible in Practice Mode only. |
| P-4 | `CapturedPieces.tsx` — Displays captured material for both sides (white captures vs black captures). |

### 7.5 Puzzle Components (`src/components/Puzzle/`)

| ID | Requirement |
|----|-------------|
| PU-1 | `PuzzlePanel.tsx` — Renders the puzzle FEN, shows current step, gives correct/wrong feedback. |
| PU-2 | `PuzzleControls.tsx` — Controls panel with Give Up button, reset buttons, and session score display. |

### 7.6 Layout Rules

| ID | Requirement |
|----|-------------|
| L-1 | All components use Tailwind CSS classes exclusively for layout and styling. |
| L-2 | No component uses inline styles (`style={{}}`) under any circumstance. |
| L-3 | The board is centred prominently on screen with panels arranged around or below it. |

---

## 8. Custom Hooks

| Hook | Purpose | Requirement ID |
|------|---------|---------------|
| `useStockfish` | Manages Web Worker lifecycle (init, terminate), sends/receives UCI commands, parses engine output. | H-1 |
| `useGameState` | Manages board state, move validation (chess.js FEN updates), legal moves, game status detection (check, checkmate, stalemate, draw). | H-2 |
| `usePuzzle` | Loads puzzles from `puzzles.json`, steps through solution branches, validates player moves against expected moves. Handles Give Up and streak tracking. | H-3 |

---

## 9. Library & Utility Functions

| File | Purpose | Requirement ID |
|------|---------|---------------|
| `lib/types.ts` | All shared types/interfaces used across the app (Move, GameState, Puzzle, etc.). | LAY-1 |
| `lib/chess-game.ts` | Core game logic: move generation, legality checks, check/checkmate detection using chess.js v1.x. | LAY-2 |
| `lib/opening-book.ts` | Opening book for the first N moves (optional — can delay to v2). | LAY-3 |
| `lib/puzzles.ts` | Puzzle data structures and helpers; puzzles themselves are loaded from `puzzles.json`. | LAY-4 |
| `store/gameStore.ts` | The single Zustand store definition and actions. | LAY-5 |
| `utils/parseFen.ts` | FEN parsing utilities — converting FEN strings to board representation for stockfish, move validation, etc. | LAY-6 |

---

## 10. Public Assets

| File | Purpose | Requirement ID |
|------|---------|---------------|
| `public/stockfish.js` | Stockfish 16 compiled to WASM — served as a Web Worker blob. | PA-1 |
| `public/stockfish.wasm` | The WASM binary for the Stockfish engine. | PA-2 |
| `public/puzzles.json` | JSON array of tactical puzzles (FEN, solution moves, puzzle ID). | PA-3 |

---

## 11. Hard Rules — Never Violate

The following are absolute constraints that override every other requirement:

| Rule ID | Constraint |
|---------|-----------|
| HR-1 | NO database of any kind (no Supabase, no Firebase, no SQLite). |
| HR-2 | NO authentication system whatsoever. |
| HR-3 | NO backend API routes — this is a pure frontend application only. |
| HR-4 | NO inline styles anywhere — use Tailwind CSS classes exclusively. |
| HR-5 | NO hardcoded colors outside of `tailwind.config.ts`. Use Tailwind custom tokens everywhere in components. |
| HR-6 | Stockfish NEVER runs on the main thread — always in a Web Worker. |
| HR-7 | localStorage is the ONLY persistence mechanism. No cookies, no IndexedDB, no server storage. |
| HR-8 | Do NOT install unnecessary npm packages — keep dependencies lean (Next.js, chess.js, zustand, etc. only). |
| HR-9 | Always verify `npm run build` passes before marking any phase or deliverable complete. |
