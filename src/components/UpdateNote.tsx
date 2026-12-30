import { useEffect, useState } from "react";
import { Icon } from "./ui";

const EVERY = 30_000;

/**
 * On the development server, says when the app has changed since this page was
 * loaded. The page never reloads by itself, because that would interrupt a game.
 */
export function UpdateNote({ quiet }: { quiet: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let mine: string | null = null;
    const look = async () => {
      try {
        const answer = await fetch("/__version");
        const now = await answer.text();
        if (!answer.ok || !/^\d+$/.test(now)) return;
        mine ??= now;
        if (now !== mine) setReady(true);
      } catch {
        // The server is off or restarting. Nothing to update to.
      }
    };
    void look();
    const id = setInterval(look, EVERY);
    return () => clearInterval(id);
  }, []);
  if (!ready || quiet) return null;
  return (
    <div className="update-note" role="status">
      <span>Update ready</span>
      <button className="quiet" onClick={() => location.reload()}>
        <Icon name="undo" /> Refresh
      </button>
    </div>
  );
}
