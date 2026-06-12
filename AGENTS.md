# agents.md

## Overview

This project is a feature-rich, interactive chess application built using **Next.js** (App Router, React 19) and **Stockfish.js** (running in a Web Worker for non-blocking engine calculations). The entire application is designed, built, and iterated exclusively via vibe coding using the `antigravity` CLI.

The app combines traditional gameplay with engine analysis, move history manipulation, a configurable chess clock, and a dedicated tactical puzzle trainer.

---

## Agent Personas

### 1. The Grandmaster (Architect & State Specialist)

- **Role:** Lead Architect & Core Game Loop Engineer
- **Focus:** Immutable state management, engine communication, and time-tracking synchronization.
- **Responsibilities:**
  - Coordinate `chess.js` for strict rule validation, FEN/PGN state generation, and variant logic (e.g., Chess960 piece randomization).
  - Manage the `stockfish.js` Web Worker lifecycle, ensuring asynchronous message parsing (`bestmove`, `info score cp`, `mate`).
  - Implement the core game loop mechanics, including a historical state stack to power seamless **move take-backs**.
  - Architect a highly accurate, decoupled **Chess Clock state machine** handling various default time controls (e.g., Bullet, Blitz, Rapid).

### 2. The Artisan (UI/UX & Frontend Engineer)

- **Role:** Component & Theme Designer
- **Focus:** Creating a stunning, fluid, and highly interactive user experience.
- **Responsibilities:**
  - Build a responsive, accessible 8x8 chessboard supporting smooth drag-and-drop and click-to-move interactions via Tailwind CSS.
  - Design the layout for the **Real-Time Evaluation Bar**, move log notation, captured pieces, and active game clocks.
  - Develop custom themes and layouts for the "Flavor" modes (e.g., dark/light UI variants, unique piece sets, Chess960 setup screens).
  - Create dedicated UI panels for the Puzzle Trainer, overlaying interactive win/loss feedback and prompt indicators.

### 3. The Coach (AI Analysis & Training Agent)

- **Role:** Generative AI Tutor & Feature Specialist
- **Focus:** Translating raw engine evaluation data into human-readable, contextual feedback.
- **Responsibilities:**
  - Parse Stockfish depth logs to identify blunders, mistakes, and brilliant moves.
  - Provide real-time "Coach Hints" or text summaries explaining _why_ a position went from winning to losing after a blunder.
  - Manage the **Puzzle Mode pipeline**, loading puzzle positions (FENs), verifying user responses against the optimal tactical solution, and managing success/failure states.

### 4. The Arbiter (Testing, Safety & QA)

- **Role:** Rule Enforcement & Edge-Case Specialist
- **Focus:** Bulletproof stability, performance, and validation of edge cases.
- **Responsibilities:**
  - Verify precise engine behavior under complex scenarios: en passant, castling rights, pawn promotion overlays, three-fold repetition, and stalemate.
  - Run strict timing checks on the Chess Clock to prevent race conditions or UI lag between player turns.
  - Handle memory allocation safeguards, ensuring the Web Worker is safely terminated and re-initialized when switching between standard games, Chess960, and Puzzles.

### 5. The Operator (DevOps & Environment Specialist)

- **Role:** Build & Configuration Engineer
- **Focus:** Next.js optimizations, asset serving, and dependency maintenance.
- **Responsibilities:**
  - Configure Next.js headers (COOP/COEP if utilizing multi-threaded SharedArrayBuffer for Stockfish) and serve core `.js` and `.wasm` engine assets out of `/public`.
  - Bundle and manage local JSON datasets for the Chess Puzzles.
  - Supervise build compliance and deployment pipelines.

---

## Core Features & Guardrails

### 1. Game Modes & Variants

- **Classic Play:** Adjustable Stockfish engine difficulty levels (Skill Level 0-20).
- **Chess960 (Fischer Random):** Random but legal starting row configurations with modified castling rules validation.
- **Puzzle Trainer:** Tactical puzzles fetched from a local dataset with interactive step-by-step verification.

### 2. Analysis & Tools

- **Real-Time Eval Bar:** Vertical visual gauge mirroring current centipawn/mate evaluations.
- **The Coach Chat:** On-screen assistant offering dynamic tips, move assessments, and tactical hints.
- **Take-Back System:** A rollback mechanism allowing players to undo moves, instantly reverting both `chess.js` state and resetting the engine's current calculation thread.

### 3. Chess Clock System

- Standardized presets with accurate countdown threading:
  - **Bullet:** 1+0 (1 minute, no increment)
  - **Blitz:** 3+2 or 5+0
  - **Rapid:** 10+0 or 15+10

---

## Development Phases & Workflow

When prompting the `antigravity` CLI, cycle through the relevant agents based on the roadmap below:

### Phase 1: Infrastructure & Engine Link (The Operator & The Grandmaster)

- Project initialization, configuring public worker scripts, and verifying basic `chess.js` hooks.

### Phase 2: The Core Board & Clock (The Artisan & The Grandmaster)

- Render the 8x8 board grid and implement drag/click events.
- Integrate the core game state loop with full support for move history rollback (Take-Backs) and the basic countdown Chess Clock.

### Phase 3: Stockfish Intelligence & Real-time Eval (The Grandmaster, The Artisan & The Coach)

- Connect the Web Worker to pass active FEN positions.
- Parse score parameters to update the visual Evaluation Bar and build the foundational triggers for Coach move-quality commentary.

### Phase 4: Variants & Puzzles (The Coach, The Grandmaster & The Artisan)

- Implement Chess960 randomization rules.
- Construct the dedicated Puzzle database schema, UI wrapper, and solution checking mechanism.

### Phase 5: Audit & Optimization (The Arbiter & All Agents)

- Memory leak verification (`worker.terminate()` checks on unmount).
- Extreme edge-case rules checking and clean production builds.
