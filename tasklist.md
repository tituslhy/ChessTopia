================================================================================
CHESStopia — Master Task List (42 Tasks, 8 Phases)
================================================================================

PHASE 1: Project Infrastructure & Scaffold            [Sequential]
─────────────────────────────────────────────────────────────────────────────

T-01   Install Next.js project scaffold with App Router + TypeScript  
       Command: npx create-next-app@latest chess-topia --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
       Output: Basic Next.js directory under project root (package.json, tsconfig.json, pages/, public/)

T-02   Install core npm dependencies (chess.js v1.x + zustand)
       Commands:
         cd chess-topia && npm install chess.js zustand
       Output: package.json with new deps in dependencies; node_modules/ populated

T-03   Create directory structure matching AGENTS.md tree
       Commands:
         mkdir -p src/app components/Board Components/Controls Components/Panels Components/Puzzle hooks lib store utils public
       Output: Empty directories created per spec. No files yet — just scaffolding.

T-04   Configure tailwind.config.ts with custom color tokens for board + UI theme
       File: tailwind.config.ts  
       Content includes:
          - 'ivory-light': '#f0d9b5' (light/white square)
          - 'walnut-dark': '#b58863' (dark/black square)
          - 'board-frame': multi-layer box-shadow color tokens
          - 'legal-dot': rgba-based dot overlay color  
          - 'last-move-tint': warm green tint token
          - 'check-glow': red glow hex for king check state
          - 'gold-selected': selected piece highlight gold
          - extend theme with custom board colors as Tailwind utility classes (e.g., bg-ivory-light, text-walnut-dark)

T-05   Configure next.config.mjs or next.config.ts  
       File: next.config.mjs (or .ts if tsconfig uses .ts extension for Next.js config)
       Content: minimal/empty config export. Can be {} or omit entirely to keep zero-config Vercel deployability.


PHASE 2: Public Assets & Global Styles              [Parallel A/B/C]
─────────────────────────────────────────────────────────────────────────────

T-06A  Download Stockfish 16 WASM files to public/
       File: public/stockfish.js, public/stockfish.wasm  
       Source: https://github.com/nmrugg/stockfish.js/raw/master/stockfish.js (or equivalent Lichess stockfish.js releases) 
                  + stockfish.wasm from same source. Verify versions match Stockfish 16.
       Output: Two files in public/ that can be imported as Web Worker blobs via new URL('stockfish.js', import.meta.url).

T-06B  Create puzzles.json with valid puzzle data in public/
       File: public/puzzles.json
       Format: Array of puzzle objects, each containing:
          { id: number; fen: string; moves: string[]; rating?: number; theme?: string; }
       Data: Include at least 5 puzzles of increasing difficulty to enable streak/session scoring.

T-06C  Write src/app/globals.css with Tailwind imports + CSS board tokens  
       File: src/app/globals.css
       Content: 
          @tailwind base;
          @tailwind components;
          @tailwind utilities;  
         Body reset styles (margin 0, bg-base, text-primary, etc.)  
         Custom class .board-container with multi-layer box-shadow for wooden frame depth effect.
         Inline the custom color variables from tailwind.config.ts into :root CSS variables for square backgrounds: --light-squares: #f0d9b5; --dark-squares: #b58863;


PHASE 3: Core Types & Library Layer                 [Sequential → Parallel → Sequential]
─────────────────────────────────────────────────────────────────────────────

T-07   Define ALL shared TypeScript interfaces in lib/types.ts
       File: src/lib/types.ts  
       Interfaces/Types (all from AGENTS.md Zustand schema):
         interface Move { san: string; lan: string; from: string; to: string; piece: PieceType; capture?: boolean; }
         type PieceType = 'K'|'Q'|'R'|'B'|'N'|'P';
         type BoardSquare = string;    // e.g., 'e4', 'a1'
         interface GameState { fen: string; history: string[]; moveList: Move[]; status: GameStatus; }
         type GameStatus = 'playing'|'check'|'checkmate'|'stalemate'|'draw'; 
         interface EvaluationResult { cp: number|null; mateIn: number|null; pv: string[][]; bestMove: string; }  
         interface Puzzle { id: number; fen: string; moves: string[]; rating?: number; theme?: string; }
         interface StoreState { mode: 'practice'|'game'|'puzzle'; skillLevel: number; isThinking: boolean; ...all fields from AGENTS.md... }
         enum MoveQuality { BEST = 'Best', GOOD = 'Good', INACCURACY = 'Inaccuracy', MISTAKE = 'Mistake', BLUNDER = 'Blunder' };  

T-08A  Implement store/gameStore.ts — Zustand store matching full schema from AGENTS.md
       File: src/store/gameStore.ts
       Content: 
          - create() call returning full state with all fields from types.ts: mode, fen (initial FEN starting position), history=[], moveList=[], status='playing', skillLevel=5(default), isThinking=false, evaluation=0, mateIn=null, engineLines=[], selectedSquare=null, legalMoves=[], lastMove=null, showEvalBar=true
          - Actions: setMode(mode), makeMove(moveSan), undoTakeBack(undoes last 2 half-moves), updateEvaluation(cp,mate), toggleThinking(bool), setSkillLevel(n), resetBoard(), selectSquare(square), setLegalMoves(moves), highlightLastMove(from,to)  
          - All actions typed to Zustand StoreState interface
          - Initial FEN: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

T-08B  Implement lib/chess-game.ts — core chess game logic using chess.js v1.x
       File: src/lib/chess-game.ts  
       Content:
          - createBoard(fen?): Chess instance initialization with FEN input or starting position default 
          - getLegalMoves(fen): string[] list of SAN moves for that position (via .moves({verbose:true}))
          - isValidMove(game, moveSan): boolean checking legality
          - executeMove(game, moveSan): returns updated Game object + Move[] array
          - checkStatus(game): returns 'playing'|'check'|'checkmate'|'stalemate'|'draw' based on chess.js status
          - getBoardFen(game): string - extracts current FEN for Zustand update 
          - getPieceAtSquare(game, square): returns piece char or null (for rendering)
          - getCapturedPieces(game): Map<PieceType, number> of material captured by white and black
          - calculateMoveQuality(actualSAN, bestSAN, cpDiff): MoveQuality enum - maps centipawn diff and deviation from best move to Best/Good/Inaccuracy/Mistake/Blunder

T-08C  Implement lib/puzzles.ts — puzzle helper functions + data loading
       File: src/lib/puzzles.ts
       Content:
          - fetchPuzzles(): Promise<Puzzle[]> — loads puzzles.json from /puzzles.json via fetch() parsing JSON array
          - getExpectedMove(puzzle, stepIndex): string — returns the SAN move to play at given 0-based step index (throws if stepIndex >= moves.length)
          - validatePlayerMove(game, playerSAN, puzzleSolution): boolean — compares playerSAN against expected moves list element-by-element  
          - getNextPuzzleIndex(currentIndex): number — next index wrapping around
          - getFullSolutionDisplay(puzzle): string[] — returns SAN moves as a formatted display array for the Give Up reveal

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
          - Renders full board using nested mapping of ranks/files for ChessSquare components. Reads FEN string from store.state.fen or useGameState hook state to populate each square's piece char (K,Q,R,B,N,P,w/b)
          - Handles click event flow: on first click, selects the corresponding square and stores in store.selectedSquare. On second click on same square does nothing. On second click on different square -> executes move via makeMove() hook + triggers Stockfish analysis  
          - Promotes pawn modal trigger: when player initiates a pawn move to rank 7 or 8, pause execution and display PawnPromotionModal component as overlay. Wait for modal selection before finishing the move
          - Board rendering loop generates 64 ChessSquare components in proper layout: 8x8 with correct rank/file orientation from FEN reading (left = file a, rightmost = file h)
          - Add board orientation toggle (if black-to-move perspective): visually flips the board so 'a' file on right when rendering opponent's view (optional UX enhancement)
          - Wrap in <div> with Tailwind class board-container per global.css for multi-layer wooden frame box-shadow effect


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
          - Renders captured material for BOTH sides: white's captures (pieces they've eaten) vs black's captures. Group pieces by type and value descending (Queen, Rook, Bishop, Knight, Pawn order).
          - Each piece shown as Small SVG rendering from ChessPieces component or a small inline SVG icon to keep component dependency lean. Alternatively read captured state via chessGame.getCapturedPieces(game) — but game logic lives in hooks so this component can only access stored pieces through store selectors for captured pieces (if added), or passing captured pieces via board/hook as props.
          - Material difference indicator: "+2" means white has won 2 pieces more than black. Displayed as summary badge at top/bottom of captured panel. 
          - Separate sections: 'Captured by White' and 'Captured by Black', each with piece icons displayed horizontally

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
       Command: cd chess-topia && npm install && npm run build  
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
