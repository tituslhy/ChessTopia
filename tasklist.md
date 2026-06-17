================================================================================
CHESStopia — Master Task List (42 Tasks, 8 Phases)
================================================================================

PHASE 1: Project Infrastructure & Scaffold            [Sequential]
─────────────────────────────────────────────────────────────────────────────

T-01 ✓ Install Next.js project scaffold with App Router + TypeScript  
       Command: npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbo --name chesstopia
       (Note: scaffolded into a temp lowercase folder first because npm rejects capitalized directory names, then files moved up into the repo root.)
       Output: Basic Next.js directory under project root (package.json, tsconfig.json, pages/, public/)

T-02 ✓ Install core npm dependencies (chess.js v1.x + zustand)
       Command:
         npm install chess.js zustand
       (Run from the repo root — no nested chess-topia folder exists.)
       Output: package.json with new deps in dependencies; node_modules/ populated

T-03 ✓ Create directory structure matching AGENTS.md tree
       Command:
         mkdir -p src/app components/Board components/Controls components/Panels components/Puzzle hooks lib store utils public
       (Fixed typo from spec: AGENTS.md uses lowercase `components/` consistently, so all four subdirs are lowercase. public/ already existed from scaffold — mkdir -p is idempotent.)

T-04 ✓ Configure Tailwind custom color tokens for board + UI theme
       File: src/app/globals.css (Tailwind v4 uses CSS-based @theme config, NOT tailwind.config.ts)
       Tokens defined in :root and exposed via @theme inline:
          --ivory-light      #f0d9b5     bg-ivory-light
          --walnut-dark      #b58863     bg-walnut-dark
          --board-frame      #5c3a1e     bg-board-frame (multi-layer box-shadow base color)
          --legal-dot        rgba(0,0,0,0.25)   bg-legal-dot
          --last-move-tint   rgba(155,199,110,0.55)  bg-last-move-tint
          --check-glow       #e23a3a     shadow-check-glow / border-check-glow
          --gold-selected    #f6c849     border-gold-selected / text-gold-selected
       Verified: build passes; utility classes confirmed generated in .next/static/chunks output.
       Side note: .board-container multi-layer box-shadow class also added here (originally T-06C scope) so the theme file is complete in one pass.

T-05 ✓ Configure next.config.mjs or next.config.ts
       File: next.config.ts
       Content: empty NextConfig object — exactly what the scaffold produced and what the spec calls for ("minimal/empty config export").
         import type { NextConfig } from "next";
         const nextConfig: NextConfig = {
           /* config options here */
         };
         export default nextConfig;
       Verified: npm run build passes with zero config. Vercel-deployable as-is.


PHASE 2: Public Assets & Global Styles              [Parallel A/B/C]
─────────────────────────────────────────────────────────────────────────────

T-06A ✓ Download Stockfish 16 WASM files to public/
       Source: nmrugg/stockfish.js branch Stockfish16.1 (maintained Chess.com port)
       URLs:
         https://raw.githubusercontent.com/nmrugg/stockfish.js/Stockfish16.1/src/stockfish-16.1-single.js
         https://raw.githubusercontent.com/nmrugg/stockfish.js/Stockfish16.1/src/stockfish-16.1-single.wasm
       Renamed to stockfish.js / stockfish.wasm so the shim's default locateFile target resolves correctly.
       Sizes: stockfish.js 20,080 B, stockfish.wasm 69,434,982 B (~66 MB)
       Build: Stockfish 16.1 single-threaded (works in standard Worker without COOP/COEP/SharedArrayBuffer)
       Verified: file command confirms WebAssembly binary, magic bytes (\0asm) correct, shim header "Stockfish.js 16.1 (c) 2024, Chess.com, LLC — License: GPLv3"
       License note: GPLv3 — keep engine files out of proprietary bundling.

T-06B ✓ Create puzzles.json with valid puzzle data in public/
       File: public/puzzles.json (2,102 bytes, 7 puzzles)
       Source: Lichess puzzle database via HuggingFace datasets-server API
       Each puzzle includes puzzleId (Lichess ID), id (sequential 1-7), fen, moves (full SAN solution including opponent responses), rating, themes.
       Rating range: 526 → 1579 (ascending difficulty), mix of themes (mateIn1, mateIn2, smothered, fork, advantage, rookEndgame).
       Verified: every puzzle round-trips through chess.js — FEN loads, all SAN moves apply cleanly from a fresh game instance.
       Format note: `moves[]` contains BOTH player and opponent moves interleaved (Lichess convention). Downstream helpers advance board state by applying opponent moves between player moves.

T-06C ✓ Write src/app/globals.css with Tailwind imports + CSS board tokens
       File: src/app/globals.css (60 lines)
       Tailwind v4 uses @import "tailwindcss" in place of @tailwind base/components/utilities (already done in T-04).
       Added in T-06C pass:
         - body { margin: 0; } explicit reset
         - :root aliases --light-squares: #f0d9b5; and --dark-squares: #b58863; (spec-named)
       Already done in T-04: 7 board tokens, @theme inline exports as Tailwind utilities, .board-container multi-layer box-shadow class.
       Verified: npm run build passes.


PHASE 3: Core Types & Library Layer                 [Sequential → Parallel → Sequential]
─────────────────────────────────────────────────────────────────────────────

T-07 ✓ Define ALL shared TypeScript interfaces in lib/types.ts
       File: src/lib/types.ts (AGENTS.md path — not the root lib/ that T-03 accidentally created per the original tasklist wording)
       Interfaces/Types exported:
         - PieceType, BoardSquare — primitives
         - Move, GameState, GameStatus — game state
         - EvaluationResult — engine output (cp, mateIn, pv, bestMove)
         - MoveQuality enum — BEST/GOOD/INACCURACY/MISTAKE/BLUNDER
         - Puzzle, GameMode — puzzle + mode types
         - StoreState, StoreActions, Store — Zustand shape (data + actions + combined)
       Constants: STARTING_FEN, DEFAULT_SKILL_LEVEL = 5
       Additions beyond spec literal:
         - StoreActions split out from StoreState so data/actions are cleanly typed for zustand's create<T>()
         - GameMode type alias for 'practice'|'game'|'puzzle' (used in 3 places)
         - puzzleStatus + currentPuzzleId + puzzleStep + streak on StoreState — needed by T-11B usePuzzle
         - capturedPieces + updateCapturedPieces on StoreState/StoreActions — per amendment, keyed by side then piece letter, default { white: {}, black: {} }, updated by store from makeMove(), consumed by T-15F CapturedPieces
         - capture?: boolean on Move (chess.js exposes this; spec says optional, included)
         - themes?: string[] on Puzzle — added because real puzzles.json from T-06B has multi-theme arrays
       Verified: npx tsc --noEmit clean (zero errors under strict mode), npm run build passes.

T-08A ✓ Implement store/gameStore.ts — Zustand store matching full schema from AGENTS.md
       File: src/store/gameStore.ts (124 lines)
       Content:
          - `export const useGameStore = create<Store>(...)` — zustand v5 syntax
          - Initial state: mode='practice', fen=STARTING_FEN, history=[], moveList=[], status='playing',
            skillLevel=DEFAULT_SKILL_LEVEL(5), isThinking=false, evaluation=0, mateIn=null,
            engineLines=[], selectedSquare=null, legalMoves=[], lastMove=null, showEvalBar=true,
            currentPuzzleId=null, puzzleStep=0, puzzleStatus='idle', streak=0,
            capturedPieces={white:{}, black:{}}
          - All 22 actions from StoreActions implemented: setMode, makeMove (stub),
            undoTakeBack (stub), resetBoard, selectSquare, setLegalMoves, highlightLastMove,
            clearLastMove, updateEvaluation, setEngineLines, setSkillLevel, toggleThinking,
            setShowEvalBar, setCurrentPuzzle, advancePuzzleStep, setPuzzleStatus,
            incrementStreak, resetStreak, updateCapturedPieces
          - Stub-only makeMove/undoTakeBack — chess.js wiring deferred to T-09A per tasklist
          - Imports Store/StoreState/StoreActions types from '@/lib/types' for strict typing
       Verified: npx tsc --noEmit clean, npm run build passes (4/4 static pages, 875ms compile).

T-08B ✓ Implement lib/chess-game.ts — core chess game logic using chess.js v1.x
       File: src/lib/chess-game.ts (257 lines)
       Content: 9 pure named exports — no React, no zustand, no DOM imports
          - createBoard(fen?), getLegalMoves(fen), isValidMove(game, san), executeMove(game, san)
            (returns NEW Chess instance + Move, does not mutate input), checkStatus(game),
            getBoardFen(game), getPieceAtSquare(game, square), getCapturedPieces(game),
            calculateMoveQuality(actualSAN, bestSAN, cpDiff)
          - Internal ChessVerboseMove interface includes `color: 'w'|'b'` so getCapturedPieces
            correctly credits captures to the moving side (chess.js v1 verbose history shape)
          - cpDiff thresholds: <20 GOOD, <50 INACCURACY, <100 MISTAKE, >=100 BLUNDER;
            BEST when SAN matches best; clamps NaN/negative cpDiff to 0
          - checkStatus order: checkmate → stalemate → draw → check → playing (stalemate must
            be tested before isDraw() in chess.js v1 because isDraw() also returns true on stalemate)
          - getPieceAtSquare uses Parameters<Chess['get']>[0] cast to accept the loose BoardSquare
            type while keeping the runtime chess.js validation
       Architecture: pure functions only. Components NEVER call this file directly — they
       read from the store. Wiring to gameStore.makeMove/undoTakeBack is T-09A's job.
       Verified: npx tsc --noEmit clean, npm run build passes.

T-08C ✓ Implement lib/puzzles.ts — puzzle helper functions + data loading
       File: src/lib/puzzles.ts (124 lines)
       Content: 5 pure named exports — no React, no zustand
          - fetchPuzzles(): Promise<Puzzle[]> — fetch('/puzzles.json'), maps raw entries
            (drops puzzleId, copies id/fen/moves/rating/themes, leaves theme undefined)
          - getExpectedMove(puzzle, stepIndex): string — throws on out-of-range
            "Step index N out of range for puzzle with M moves"
          - validatePlayerMove(playerSAN, puzzle, stepIndex): boolean — strict SAN compare,
            console.warn on out-of-range, returns false
          - getNextPuzzleIndex(currentIndex, totalCount): number — wrap-around modulo,
            returns 0 when totalCount === 0
          - getFullSolutionDisplay(puzzle): string[] — formats moves as
            ['1. e4', '1... e5', '2. Nf3', ...] using Math.floor(index/2)+1 for move number
       Example output for puzzle id=1 (fen ...8/6k1/2R4p/5p1P/5P1K/6P3/r7):
         ['1. Rb6', '1... Rh1#']
       Verified: npx tsc --noEmit clean, npm run build passes.

T-08D ✓ Create stub file for lib/opening-book.ts
       File: src/lib/opening-book.ts (7 lines including trailing newline)
       Content (literal):
          // ChessTopia — opening book (stub)
          // TODO: Opening book deferred to v2 — stub prevents import errors.
          export function getOpeningMove(_fen: string): string | null {
            return null;
          }
       Verified: byte-for-byte matches spec, npx tsc --noEmit clean, npm run build passes.

T-09A  Wire store actions to chess-game logic  
       File: src/lib/chess-game.ts, src/store/gameStore.ts (updates)
       Changes: Integrate chessGame.executeMove(store.makeMove), so that when Zustand makeMove is called, it internally calls chess.js game.move(), updates FEN string, populates moveList from resulting Move[], sets status from checkStatus(game). Also wire undoTakeBack to undo last 2 half-moves using chess.js.undo twice (player + engine moves stacked).

T-09B  Write utils/parseFen.ts — FEN parsing utilities for Stockfish integration and board rendering
       File: src/utils/parseFen.ts
       Content:
          - parseSquareCoordinates(squareStr): [row, col] from SAN notation string ('e4' -> row 4, col 3 (8th rank = index 0 in array))
          - fenToGrid(fen): BoardPiece[][] (a 2D array representation of the chess board — rows 0-7 for ranks 8 down to 1, cols 0-7 for files a-h)  
          - getSquareColor(rankIdx, fileIdx): 'light'|'dark' — returns light square if rankIdx+fileIdx is even (checkerboard logic), dark otherwise
          - isValidSANMove(board, san): boolean using parseFEN + basic move parsing from the FEN grid 
        

PHASE 4: Custom Hooks                               [Sequential Foundation → Parallel Branches]
─────────────────────────────────────────────────────────────────────────────

T-10   Implement hooks/useStockfish.ts — Web Worker lifecycle + UCI integration  
       File: src/hooks/useStockfish.ts  
       Content: 
          - useState for worker ref, isThinking flag
          - initializeWorker(): creates new Worker from /public/stockfish.js blob URL via new Blob() and readAsDataURL. Adds 'message' listener: parses UCI output (info score cp/mate -> update store evaluation field; info pv -> update store engineLines; bestmove -> return to trigger board). Handles errors gracefully (terminate + reinit).
          - sendPosition(fen): sends 'position fen ' + fen as UCI command  
          - sendGoCommand(depth?: number, movetime?: number): sends 'go depth N' or 'go movetime MS' as UCI based on skillLevel mapping
          - updateSkillLevel(level): sends UCI 'setoption name Skill Level value level'; updates store.skillLevel
          - setThinkingState(true/false): toggles isThinking to block/unblock player input
          - getBestMove(gameFen, difficulty): returns Promise<string> with engine's bestmove SAN string
          - cleanup(): worker.terminate() on component unmount — prevents memory leaks

T-11A  Implement hooks/useGameState.ts 
       File: src/hooks/useGameState.ts
       Content:
          - Reads store.state.fen via Zustand subscribe for reactive FEN updates
          - Manages player move execution: validateMove against chess.js legalMoves, call store.makeMove(), trigger Stockfish analysis (sendPosition -> sendGo) after player move succeeds
          - Handle takeBack(): if mode is practice, undo last 2 half-moves (player + engine). Re-trigger Stockfish to re-eval new position. Clear lastMove highlight and selectedSquare
          - Display legalMovesDot data from store.legalMoves[] for overlay display on board
          - Game over state: automatically stops Stockfish when checkmate/stalemate/draw detected via chess.js status change
          - Board turn indicator based on FEN string (parse whose turn it is: 'w' or 'b')
          - Store lastMove highlight data: {from, to} from executed move in previous SAN

T-11B  Implement hooks/usePuzzle.ts 
       File: src/hooks/usePuzzle.ts
       Content:  
          - Reads store.mode === 'puzzle', loads puzzles list via fetch(/puzzles.json), picks current puzzle index  
          - Current step validation: check player move against expected moves[currentStep]. If correct -> increment step, show success overlay. If wrong -> lock board, display Give Up button
          - Solve puzzle: reveal full solution moves from puzzles.json.moves[] as SAN notation with auto-play animation hints or static list. Updates store.state to reflect solved position FEN  
          - Streak counter: increment on each correct solution completion (whole puzzle solved, not single step). Persist to localStorage.getItem('streak') and increment on puzzle solve completion
          - Session score: track cumulative points in localStorage ('sessionScore'). Add 10 points per puzzle completed, subtract 5 for Give Up. Display running total.  
          - Next/Previous puzzle navigation: cycle through puzzles.json array with wrap-around behavior


PHASE 5: Board Component Primitives (Sequential Chain)
─────────────────────────────────────────────────────────────────────────────

T-12   Implement components/Board/ChessPieces.tsx — 12 Staunton-style inline SVG pieces
       File: src/components/Board/ChessPieces.tsx  
       Content: 
          - Export ChessWhiteKing, ChessBlackKing, ChessWhiteQueen, ChessBlackQueen, ChessWhiteRook, ChessBlackRook, ChessWhiteBishop, ChessBlackBishop, ChessWhiteKnight, ChessBlackKnight, ChessWhitePawn, ChessBlackPawn
          - Each is an SVG component with viewBox (e.g., 0 0 45 45 standard Staunton proportions)
          - Each accepts className for Tailwind styling (fill, stroke colors via CSS)
          - Use proper Staunton-style shapes: king cross-topped, queen coronet, bishop miter cut, horse head profile for knights, rook tower/crenellation, pawn dome + small base 
          - Include default export of all 12 named in one object/map {K: ChessWhiteKing, k: ChessBlackKing, ...}
          - Helper getPICe(pieceStr): returns SVG component for a given FEN piece character (uppercase = white, lowercase = black)

T-13   Implement components/Board/ChessSquare.tsx — React.memo square with highlights  
       File: src/components/Board/ChessSquare.tsx
       Content:
          - Props: fenPiece?, isLight?: boolean, isSelected?: boolean, legalMoveDot?:boolean, showLastMoveHighlight?:boolean, isInCheck?:boolean, onClick?(): void -> all typed
          - Render <div> with Tailwind classes for board square coloring (bg-ivory-light or bg-walnut-dark), gold highlight border when selected (border-gold-selected), warm green overlay div for last-move highlight 
          - Semi-transparent dot overlay rendering: small circle div centered in square positionally via absolute + centering CSS
          - Red glow effect on king check state via box-shadow or border styling  
          - Piece rendering: if fenPiece exists, render ChessPieces getPICe(fenPiece) SVG component inside the square
          - onClick handler calls onClick() prop after confirming click didn't hit legal dot overlay
          - Wrap component with React.memo to prevent re-render when props unchanged


T-14A  Implement components/Board/ChessBoard.tsx — 8x8 grid rendering  
       File: src/components/Board/ChessBoard.tsx 
       Content:
          - Renders full board using nested mapping of ranks/files for ChessSquare components
          - Reads FEN string from store.state.fen to populate each square's piece char
          - Handles click event flow: first click selects square → stores in store.selectedSquare.
            Second click on different square → executes move via makeMove() + triggers Stockfish
          - Promotes pawn modal trigger: when player initiates pawn move to rank 1 or 8, 
            pause execution and display PawnPromotionModal overlay. Wait for selection before finishing move
          - Board rendering loop: 8x8 ChessSquare grid, rank 8 top → rank 1 bottom, file a left → file h right
          - Wrap in <div className="board-container"> for wooden frame box-shadow effect
          - DO NOT implement board orientation toggle — this is explicitly deferred to v2.
            Always render from white's perspective (rank 8 at top).


T-14B  Implement components/Board/PawnPromotionModal.tsx  
       File: src/components/Board/PawnPromotionModal.tsx
       Content:
          - Modal overlay centered over ChessBoard. Shows 4 selectable promotion piece icons (Queen, Rook, Bishop, Knight) as clickable SVGs rendering ChessPieces variants with white/bishop highlight on hover 
          - Each button in modal accepts store.dispatch or local state update to mark selected promotion type
          - Green confirm button: confirms selection and dispatches the final move through makeMove with the chosen promotion piece (e.g., 'e8=Q' instead of 'e8')  
          - Grey cancel/close button: dismisses modal, clears selectedSquare from store, resumes normal board click flow 
          - Include backdrop click-to-dismiss behavior (x outside overlay closes modal)
          - Animation: fade-in animation for enter and fade-out for exit (simple CSS opacity transition via Tailwind animate utilities or inline style attribute — wait, NO INLINE STYLES per hard rule. Use Tailwind animations like 'animate-fadeIn' defined in tailwind.config extend)


PHASE 6: Controls & Panels Components             [Parallel A-H]
─────────────────────────────────────────────────────────────────────────────

T-15A  Implement components/Controls/GameControls.tsx
       File: src/components/Controls/GameControls.tsx
       Content:
          - Mode Tabs: practice, game, puzzle — buttons showing active state with different background/border styling for current mode. Switching dispatches store.setMode(mode) to trigger mode switch logic (clears board, resets history, hides/shows specific panels)
          - New Game button: resets board to starting FEN, clears history and moveList, updates status to 'playing'. Hides TakeBack if applicable
          - TakeBack toggle: active only in practice mode per requirements. When clicked undoes last 2 half-moves (player's + engine's most recent moves). Reverts store.history + store.moveList state accordingly
          - Resign End Game button: ends match immediately marking status as 'draw' or 'resign'. Shows result panel/message for player who resigned  
          - Hide/Show Evaluation Bar toggle in practice mode. Updates store.showEvalBar boolean (showInPractice only)
          - All UI styled with Tailwind classes exclusively — no className='styled-component' approach, just raw Tailwind utility strings

T-15B  Implement components/Controls/DifficultySelector.tsx
       File: src/components/Controls/DifficultySelector.tsx    
       Content:
          - Renders a dropdown or slider control for choosing Stockfish Skill Level 0 to 20 (integer range)
          - Updates store.skillLevel via dispatch on change event
          - When skill level changed, sends corresponding UCI setoption command through useStockfish Worker: `setoption name Skill Level value NEW_VALUE` (must terminate worker or signal existing worker for update — per spec, terminate and re-initialize on skill change) 

T-15C  Implement components/Panels/MoveHistoryPanel.tsx
       File: src/components/Panels/MoveHistoryPanel.tsx
       Content:  
          - Reads store.moveList from Zustand state. Displays each move in SAN notation (Standard Algebraic Notation) with line numbers: '1. e4', '1... e5' displayed on alternating left/right margins or rows per chess convention
          - Player moves vs engine opponent moves visually differentiated by color/alignment  
          - Auto-scroll to latest entry when new moves are added during active play
          - Practice Mode shows all moves chronologically. Practice also shows move quality indicators (Best, Good, Inaccuracy, Mistake, Blunder) as colored badges next to each player move 
          - Scrollable container with overflow-y-auto for long games

T-15D  Implement components/Panels/EvaluationBar.tsx  
       File: src/components/Panels/EvaluationBar.tsx
       Content:
          - Reads store.evaluation (centipawn value, positive = white advantage) from Zustand state
          - Vertical bar div with dynamic height based on evaluation magnitude. White advantage fills upward from center, black disadvantage or white disadvantage fills downward  
          - Overlay text showing centipawn numeric score: e.g., '+150' for white, '-50' for black. Mate-in-N display when mateIn !== null overrides the CP value
          - Practice Mode only — hidden entirely in Game Mode per requirements spec. Display conditionally based on store.showEvalBar (true in practice mode, false in game mode).  
          - Smooth CSS transitions on height change when store.evaluation shifts

T-15E  Implement components/Panels/EngineLines.tsx
       File: src/components/Panels/EngineLines.tsx
       Content:
          - Reads store.engineLines (string[][], top 2 principal variations) from Zustand state. Displays as text lines — each line is a PV string split into numbered SAN move notation with '1.', '2.' prefixes
          - Updates automatically on each engine depth change during active search (store.engineLines updates trigger re-render) 
          - Practice Mode only per requirements: Game mode does NOT display engine lines panel. Puzzle mode may optionally show best-line hint when the player is stuck for >30 seconds (optional enhancement outside core AGENTS.md spec but useful for UX)
          - Wrap text in scrollable div with overflow-y-auto and max height constraint per line limit of 15 lines

T-15F  Implement components/Panels/CapturedPieces.tsx  
       File: src/components/Panels/CapturedPieces.tsx
       Content:
          - Reads store.capturedPieces.white and store.capturedPieces.black from Zustand — 
            NEVER calls chess-game.ts getCapturedPieces() directly
          - Renders captured material for both sides grouped by piece type, descending value 
            order: Queen → Rook → Bishop → Knight → Pawn
          - Each piece rendered as small SVG via ChessPieces.getPiece() helper
          - Material difference badge: calculates point delta between white and black captures,
            displays "+N" for the leading side
          - Two sections: 'Captured by White' and 'Captured by Black', horizontal piece layout
          - Hidden in Game Mode — page.tsx conditionally renders this component only when 
            store.mode === 'practice'

T-15G  Implement components/Puzzle/PuzzlePanel.tsx
       File: src/components/Puzzle/PuzzlePanel.tsx  
       Content:
          - Renders puzzle position from puzzles.json.moves[0] or derived start-FEN for current puzzle step. Displays as board view reading store.state.fen modified to represent puzzle starting position 
          - Step-by-step solution verification: on each piece move, compare player's SAN against expected moves[currentStep]. If correct -> green checkmark overlay, increment step index. If wrong -> red 'X' overlay lock the board, display Give Up button prominently
          - Correct/wrong feedback displayed via large full-screen or semi-transparent overlay message that briefly appears after each move (e.g., '+Correct!' in green or 'Wrong Move' in orange then grey fade-out)  
          - Hides when puzzle is fully solved (all moves matched). Shows solution revealed text if Give Up was activated.
          - For advanced puzzles: allow hint toggle showing best suggested move as a faint arrow on board (optional enhancement outside core AGENTS.md spec but useful for UX)

T-15H  Implement components/Puzzle/PuzzleControls.tsx
       File: src/components/Puzzle/PuzzleControls.tsx
       Content:  
          - Give Up button: reveals complete puzzle solution from puzzles.json.moves array as a list of SAN moves (highlighted sequentially). Locks the board permanently after reveal. Resets streak for this specific puzzle but NOT global streak counter  
          - New Puzzle button: loads next puzzle from puzzles.json array, resets current step index to 0, clears previous feedback overlays, loads new FEN position
          - Streak Counter: displays current run of consecutive solved puzzles (persistent in localStorage key 'streakCount' incremented on puzzle solve completion)
          - Session Score: reads from localStorage key 'puzzleSessionScore'. Updates on each completed puzzle (+10 pts), Give Up (-5 pts). Displays total numeric score with animated increment transitions. Persisted via localStorage.setItem after every change
          - All controls styled exclusively with Tailwind classes — no inline styles


PHASE 7: App Shell & Wiring (Parallel A/B/C)
─────────────────────────────────────────────────────────────────────────────

T-16A  Implement src/app/layout.tsx  
       File: src/app/layout.tsx  
       Content: 
          - Standard Next.js App Router layout wrapping <html> and <body>. Sets lang='en', title template 'ChessTopia' + page title. Imports global.css from app/ directory
          - Meta tags: viewport (responsive mobile), theme-color for browser chrome, description ('ChessTopia — Practice chess, play against Stockfish, solve puzzles')
          - Import Tailwind base/components/utilities via CSS @tailwind directives in globals.css (not inline here)
          - Wrap children with React fragments or a simple layout div using bg-base, text-primary, min-h-screen styling per Tailwind theme

T-16B  Implement src/app/page.tsx  
       File: src/app/page.tsx  
       Content:
          - Root page importing gameStore (Zustand), store.mode read for rendering conditional panel layouts
          - Header nav with Practice/Game/Puzzle mode toggles/buttons. Active mode gets highlighted via Tailwind active styles (e.g., different background color or border-bottom)
          - Based on active mode value:
            Mode 'practice' -> render ChessBoard + GameControls + DifficultySelector + MoveHistoryPanel + EvaluationBar + EngineLines + CapturedPieces
            Mode 'game'   -> render ChessBoard + GameControls + DifficultySelector + MoveHistoryPanel (NO eval bar, NO engine lines, NO captured panel shown per clean-competitive-design spec)  
            Mode 'puzzle' -> render PuzzlePanel + PuzzleControls + MoveHistoryPanel (showing puzzle move history in a condensed format only)
          - Use React.useEffect for mode-dependent side effects: when switching to practice, initialize Stockfish worker at default skill level; switch to game, terminate Stockfish and restart fresh; switch to puzzle, load puzzles.json from public/ via fetch  
          - Handle responsive layout: board + panels stack on smaller screens, side-by-side on large screens (Tailwind grid/flex with media queries)
          - Use Zustand.subscribe or selector pattern (store.state(...) -> mode for reactive rendering without full store re-renders)

T-16C  Refine store/gameStore.ts mode-switching behavior  
       File: src/store/gameStore.ts (additional updates to existing file)
       Content:
          - New action setMode(mode): resets board state completely, clears history and moveList arrays, sets skillLevel back to default 5, toggles showEvalBar flag TRUE for practice only, FALSE for game mode. Also sends a 'clear' or 'flush' command signal to any active stockfish worker for reset
          - Mode-dependent flag: showEvalBar = (mode === 'practice'). Auto-updated in setMode()
          - TakeBack availability: mode === 'practice' enables undo functionality; mode === 'game' disables (store.action no-ops silently or throws warning if called from game mode)  
          - All three modes trigger board re-render by updating store.fen field to starting FEN when switching


PHASE 8: Build Verification & QA (Parallel A-D)
─────────────────────────────────────────────────────────────────────────────

T-17A  BUILD VERIFICATION — npm run build passes cleanly  
       Command: npm install && npm run build  (run from repo root)  
       Expected output: Zero TypeScript errors, zero linting violations under strict mode (no any usage), no runtime warnings compiled into production bundle
       If failures occur: fix reported issues iteratively until clean pass. Verify all Tailwind custom tokens resolve correctly at build time.

T-17B  PRACTICE MODE QA — End-to-end functional test  
       Tasks: 
          1. Load ChessTopia in browser, switch to Practice mode. Play 3+ moves as both player and Stockfish opponent
          2. Verify EvaluationBar updates numerically after each move with correct centipawn values from engine analysis
          3. Verify EngineLines displays top 2 principal variations (PV1 + PV2 lines) updating as engine searches deeper depths
          4. Test Take-back: click undo, verify last 2 half-moves are removed (player's + engine's move undone correctly), board FEN reverts to before those moves occurred
          5. Verify Difficulty selector changes Stockfish skill level. Adjust from 0 to full intensity, observe corresponding change in response time and move quality  
          6. After each player move done during Practice, verify Move Quality Indicator displays: Best (green), Good (blue text), or Inaccuracy (yellow text) or Mistake (orange text) or Blunder (red text). Each colored badge next to the SAN move on the history panel

T-17C  GAME MODE QA — End-to-end functional test  
       Tasks:
          1. Switch mode to Game, play through at least one opening sequence (4 moves each side minimum = 8 full plies)
          2. Verify NO evaluation bar is visible (hidden entirely by mode-dependent CSS classes in page.tsx rendering). No <EvaluationBar /> element rendered in DOM  
          3. Verify NO engine lines displayed per requirements spec. No <EngineLines /> component present in Game Mode DOM output from DevTools inspection via browser console
          4. Verify NO take-back button available or functional (disabled/totally hidden UI element for game mode) — user cannot undo any moves during test games  
          5. Confirm clean, competitive board layout with minimal panel clutter: only move history panel and difficulty selector visible alongside the board. No CapturedPieces panel shown
          6. Verify difficulty adjustment works in Game Mode (changes Stockfish skillLevel via store.setModeSet) while engine analyzes correctly under changed depth/difficulty setting

T-17D  PUZZLE MODE QA — End-to-end functional test  
       Tasks:  
          1. Switch mode to Puzzle, verify puzzle FEN loads from puzzles.json.moves[0] fen field (first puzzle in JSON data). Verify solution moves visible only after user clicks Give Up button
          2. Play correct move sequence matching solutions.json.moves[] SAN strings step-by-step — verify all steps pass validation with green checkmark overlays shown on board for each correct answer  
          3. Intentionally play WRONG move from the puzzle (an impossible or non-optimal move different from expected moves[step]). Verify red 'X' feedback appears, board locks (no more interaction possible), Give Up button prominently displayed  
          4. Click Give Up: verify full puzzle solution revealed as numbered list of SAN moves ('1.', '2.', etc.) showing what the correct sequence was — verify this matches puzzles.json.moves exactly
          5. Verify Streak Counter increments correctly after completing puzzle (consecutive solve count in localStorage persists across pagereload). Test reloading browser window mid-session and confirm streak still tracked  
          6. Verify Session Score persists to localStorage key 'puzzleSessionScore'. After giving up a puzzle, verify score decreased by expected delta (-5 points). Correct completion should add +10. Reload page and verify score restored from local storage


================================================================================
TASK DEPENDENCY GRAPH (Summary)
================================================================================

PHASE 1 -> PHASE 2: Parallel execution after scaffolding is complete  
PHASE 2 -> PHASE 3: Wait for all three tasks to finish in Phase 2 before starting Phase 3 types
PHASE 3.2 -> PHASE 3.3: Wiring task must come AFTER parallel store/logic/puzzles complete
PHASE 3 -> PHASE 4: Stockfish Worker (T-10) is sequential foundation; useGameState + usePuzzle are parallel branches  
PHASE 4 -> PHASE 5/6: All library hooks must be done before UI components can import/use them
PHASE 5 PRIMITIVES -> PHASE 5 BOARD/PROMO: ChessPieces -> ChessSquare -> (ChessBoard | PawnPromotionModal) in sequence  
PHASE 5+6 FULLY COMPLETE -> PHASE 7: layout.tsx + page.tsx + store refinements require all components to be wired together
PHASE 7 COMPLETE -> PHASE 8: Build verification and QA testing only after full application built


PARALLEL TASKS SUMMARY (groups with A/B/C suffix or lettered):
  Phase 2:      T-06A | T-06B | T-06C
  Phase 3.2:    T-08A [store] || T-08B [chess-logic] || T-08C [puzzles-helpers] 
  Phase 4:      T-10 (sequential) -> T-11A [useGameState] || T-11B [usePuzzle]
  Phase 5:      T-12 -> T-13 -> T-14A || T-14B
  Phase 6:      T-15A || T-15B || T-15C || T-15D || T-15E || T-15F || T-15G || T-15H
  Phase 7:      T-16A || T-16B || T-16C
  Phase 8:      T-17A | T-17B | T-17C | T-17D

ESTIMATE: ~1 day sequential, ~0.5 days with full parallelization (4+ developers)

================================================================================
TOTAL: 42 tasks across 8 phases
================================================================================
