---
name: precision-timer-skill
description: Implements countdown loops for the Bullet, Blitz, and Rapid chess clocks.
---

## When to Use This

Whenever you write code tracking the active countdown of a player's remaining match time.

## Format

Always calculate clock updates dynamically by evaluating absolute Unix timestamps, mitigating browser background tab throttling:

```typescript
const startTurnTime = Date.now();
const initialPlayerTime = playerTimeRemaining;

const intervalId = setInterval(() => {
  const elapsedTime = Date.now() - startTurnTime;
  const newTimeRemaining = Math.max(0, initialPlayerTime - elapsedTime);

  setPlayerTimeRemaining(newTimeRemaining);

  if (newTimeRemaining === 0) {
    clearInterval(intervalId);
    handleFlagFall(); // Game lost on time
  }
}, 100); // Poll frequently for smooth UI updates
```

## Rules

• Timestamp Comparison: Always subtract a dynamic delta (Date.now() - startTime) from the current pool rather than subtracting static numbers like time - 1.
• Decimal Formatting: For Bullet time controls (under 10 seconds), formatting must display fractions of a second (e.g., 0:04.2).
• Increment Application: If the clock profile includes an increment (e.g., 3+2), add the increment time to the current pool immediately after the player broadcasts their move string, before flipping the clock active ref.

## Never Do This

• Never use a blind setInterval(() => setTime(t => t - 1), 1000). It will drift wildly the moment the user clicks onto another tab or window.
