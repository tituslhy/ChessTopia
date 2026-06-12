# Stockfish.js Integration Plan

This plan details how to drop, configure, and communicate with **Stockfish.js** within the Next.js App Router workspace of **ChessTopia**.

---

## 1. Asset Placement in `/public`

Stockfish.js requires both JavaScript wrapper scripts and WebAssembly binary assets. We should place these assets directly inside the `/public/` directory so they are served statically at the root:

```bash
public/
├── stockfish.js       # The main entrypoint Web Worker wrapper script
└── stockfish.wasm     # The compiled WebAssembly engine binary
```

> [!NOTE]
> If using a multi-threaded build of Stockfish, you may also need `stockfish.worker.js`. If you prefer keeping the root public folder clean, these can be placed under a subfolder, e.g., `/public/stockfish/`, and referenced as `new Worker('/stockfish/stockfish.js')`.

---

## 2. Next.js Headers configuration (Cross-Origin Isolation)

If the compiled Stockfish build utilizes multi-threaded execution via SharedArrayBuffer, modern browsers require cross-origin isolation. We must inject COOP and COEP headers in [next.config.ts](file:///Users/tituslim/Documents/2.%20Personal%20Learning%20Folder/Personal%20Projects/ChessTopia/next.config.ts):

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
```

---

## 3. Web Worker Lifecycle Hook

Following our `worker-cleanup-skill` guidelines, we will create a React hook/state manager to control the Stockfish Web Worker instance. This ensures:
- The worker is initialized once on client mount.
- A single worker instance is preserved across component re-renders using a `useRef`.
- The worker is safely terminated on unmount to avoid background thread memory leaks.

### Draft Implementation (`src/hooks/useStockfish.ts`)

```typescript
'use client';

import { useEffect, useRef, useCallback } from 'react';

export function useStockfish(onMessage: (line: string) => void) {
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    // Instantiate the Stockfish web worker
    const worker = new Worker('/stockfish.js');

    worker.onmessage = (e: MessageEvent) => {
      onMessage(e.data);
    };

    workerRef.current = worker;

    // Send initial configuration commands
    worker.postMessage('uci');
    worker.postMessage('isready');

    // CRITICAL: Clean up and terminate the thread on unmount
    return () => {
      worker.terminate();
      console.log('Stockfish worker terminated safely.');
    };
  }, [onMessage]);

  const sendCommand = useCallback((command: string) => {
    if (workerRef.current) {
      workerRef.current.postMessage(command);
    }
  }, []);

  return { sendCommand };
}
```

---

## 4. UCI Command Coordination

Stockfish communicates using the **Universal Chess Interface (UCI)** protocol. The frontend page or engine coordinator will feed states into the worker:

| Phase | UCI Command Sent to Worker | Expected Stockfish Output to Parse |
| :--- | :--- | :--- |
| **Initialization** | `uci` | `uciok` |
| **Verification** | `isready` | `readyok` |
| **New Game Setup** | `ucinewgame` | *None (prepares internal state)* |
| **Position Update** | `position fen <FEN_STRING>` | *None (updates internal board)* |
| **Trigger Search** | `go depth <DEPTH>` or `go movetime <MS>` | `info depth ... score cp ...` <br> `bestmove <MOVE>` |
| **Stop Engine** | `stop` | `bestmove <MOVE>` (returns immediate best guess) |

---

## 5. Centipawn Evaluation parsing

To update the **Real-Time Evaluation Bar** and power **The Coach Chat**, the incoming messages will be parsed to extract current score evaluations:
- Matches against `/info .* score cp (-?\d+)/` to read relative centipawn values.
- Matches against `/info .* score mate (-?\d+)/` to detect forced mates.
- Scores will be normalized based on the active player's turn (since Stockfish scores are relative to the side to move).
