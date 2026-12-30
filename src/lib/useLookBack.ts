import { useEffect, useRef, useState } from "react";

/** Left and right arrow keys, unless something else on the page is already using them. */
export function useArrowKeys(onStep: (by: 1 | -1) => void, on = true) {
  const latest = useRef(onStep);
  useEffect(() => {
    latest.current = onStep;
  });
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      // With a modifier it's a browser shortcut, such as Alt+Left for the previous page.
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select")) return;
      e.preventDefault();
      latest.current(e.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on]);
}

/**
 * Which position is on the board: the latest, or an earlier one you've stepped back to.
 * Any new move brings you back to the latest. Pass `undo` while the latest move is only
 * a try, and stepping back takes it off the board for good.
 */
export function useLookBack(latest: number, undo?: () => void, keys = true) {
  const [view, setView] = useState({ at: latest, latest });
  const at = view.latest === latest ? view.at : latest;
  const goTo = (n: number) => {
    if (undo && n < latest) {
      undo();
      setView({ at: Math.max(0, n), latest: latest - 1 });
    } else setView({ at: Math.max(0, Math.min(latest, n)), latest });
  };
  useArrowKeys((by) => goTo(at + by), keys);
  return { at, goTo, browsing: at < latest };
}
