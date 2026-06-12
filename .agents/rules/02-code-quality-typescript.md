---
trigger: always_on
---

# Code Quality & Static Analysis (Next.js & TS)

## Static Verification Pipeline

Before declaring any task complete, the executing agent must run and pass the following quality verification checks from the root directory:

1. **TypeScript Compilation Check (`tsc`)**:
   - Strict typing must be enforced. No implicit `any` usage allowed.
   - **Command**: Run `npx tsc --noEmit` to execute a type-safety compilation evaluation pass.

2. **Linting & Code Formatting (`eslint` & `prettier`)**:
   - Catch Next.js-specific rule violations (e.g., incorrect hook usage, missing image optimization attributes).
   - **Linter Command**: Run `npm run lint` or `npx eslint . --fix` to auto-resolve structural anomalies.
   - **Formatter Command**: Run `npx prettier --write .` to align codebase presentation layers.

## Component Layout Architecture

- **Component Placement**: Global, reusable UI components (Board, Clock, EvalBar) belong in `components/ui/`. Page layouts belong exclusively within the `app/` directory router structure.
- **Client vs Server Components**: Explicitly include the `'use client'` directive at the absolute top of any file utilizing React hooks (`useState`, `useEffect`, `useRef`), particularly those handling interactive chessboard movements, audio playback, or Web Worker triggers.
