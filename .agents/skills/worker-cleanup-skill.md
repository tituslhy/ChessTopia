---
name: worker-cleanup-skill
description: Orchestrates the initialization and termination of the Stockfish Web Worker.
---

## When to Use This

Every single time you write or modify a component or page layout that initiates a connection to `stockfish.js` inside the browser.

## Format

Always wrap the worker instance in a React `useEffect` hook that explicitly returns a cleanup function to prevent memory leaks during Next.js Hot Module Replacement (HMR):

```tsx
useEffect(() => {
  // Create worker instance using a standard relative public URL or worker loader
  const stockfishWorker = new Worker("/stockfish.js");

  stockfishWorker.onmessage = (event: MessageEvent) => {
    const line = event.data;
    // Process UCI commands (bestmove, info score cp, etc.)
  };

  // Assign instance to a ref so other functions can issue stockfishWorker.postMessage()
  workerRef.current = stockfishWorker;

  // CRITICAL CLEANUP
  return () => {
    stockfishWorker.terminate();
    console.log("Stockfish worker terminated safely.");
  };
}, []);
```

## Rules

• Lifecycle Guard: You must ensure worker.terminate() is explicitly invoked on unmount.
• Reference Preservation: Always store the active worker instance inside a React useRef so user move handlers can send messages down the thread without causing a re-render.
• Message Demuxing: Always parse incoming strings with strict conditional checks (e.g., if (line.startsWith('bestmove'))).

## Never Do This

• Never spin up a new new Worker() inside a raw function handler or on every component render pass. It will completely brick the user's browser.
