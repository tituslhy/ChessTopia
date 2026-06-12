---
name: client-component-skill
description: Scaffolds and modifies interactive React components for the Chess UI.
---

## When to Use This

Use this every time you create or modify a component that requires user interaction (clicking a piece, dragging, selecting a theme, opening a modal) or handles state.

## Format

Always write modern, clean functional React components using Tailwind CSS and TypeScript:

```tsx
"use client";

import React from "react";

interface ComponentNameProps {
  // Always strictly type all props, state variables, and handlers
  onMoveExecute?: (from: string, to: string) => void;
}

export const ComponentName: React.FC<ComponentNameProps> = ({
  onMoveExecute,
}) => {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-white shadow-md">
      {/* Interactive elements go here */}
    </div>
  );
};
```

## Rules

• Directive First: Always place the 'use client'; string at the absolute top of the file before any imports.
• Tailwind Consistency: Use arbitrary values (bg-[#769656]) only for exact official chess board colors. Otherwise, stick to standard Tailwind neutral tokens (bg-neutral-900, border-neutral-800).
• No Prop Drilling: If a chess state needs to travel more than two components deep (e.g., from Board to Square to Piece), suggest refactoring into a React Context or global state hook.

## Never Do This

• Never use old React class-based components.
• Never mix raw CSS or inline style objects unless calculating dynamic pixel offsets for drag animations.
