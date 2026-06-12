---
trigger: always_on
---

# Chess Architecture & Engine Guardrails

## Stockfish Web Worker Lifecycles

- **Resource Leaks**: Every component initializing a Stockfish Web Worker (`new Worker(...)`) MUST implement an explicit cleanup routine within a React `useEffect` return function calling `worker.terminate()`.
- **Thread Separation**: Never execute heavy Stockfish analytical parsing loops on the main UI browser thread. Keep all engine execution constrained to the worker space.

## Chess Clock Precision Tuning

- **Drift Mitigation**: Never use naive `setInterval` countdown tracking that relies on simple state decrementing (`time - 1`).
- **Implementation Constraint**: Timers must calculate delta changes by evaluating active, absolute millisecond intervals using performance timestamps (`performance.now()` or `Date.now()`) to protect against browser tab background throttling.

## State Mutability

- **Engine Rules Validation**: Never calculate legal moves manually via custom UI logic. Trust `chess.js` as the single source of truth for move execution, FEN generation, and checkmate/draw verification.
- **Animation Strategy**: Board components must render piece positions strictly based on the FEN output array provided by `chess.js` rather than interpolating visual coordinates manually, ensuring seamless compatibility for both standard games and Chess960 variants.
