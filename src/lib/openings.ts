import { useEffect, useState } from "react";

/** Every position on the way through a named opening, from the Lichess openings table. */
export interface Openings {
  names: string[];
  /** Position to its name's index, or -1 for one that's only on the way somewhere. */
  at: Record<string, number>;
}

/** Pieces and turn only, squeezed into a short key (32-bit FNV-1a). */
export function openingKey(fen: string): string {
  let h = 0x811c9dc5;
  for (const ch of fen.split(" ", 2).join(" ")) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

/** How many moves from the start stayed in known openings, and the last name reached. */
export function openingOf(table: Openings, fens: string[]): { plies: number; name: string | null } {
  let plies = 0;
  let name: string | null = null;
  while (plies + 1 < fens.length) {
    const found = table.at[openingKey(fens[plies + 1])];
    if (found === undefined) break;
    plies++;
    if (found >= 0) name = table.names[found];
  }
  return { plies, name };
}

let loading: Promise<Openings> | undefined;
/** Null until it has loaded. Without it, opening moves are simply graded like any other. */
export function useOpenings(on = true): Openings | null {
  const [table, setTable] = useState<Openings | null>(null);
  useEffect(() => {
    if (!on) return;
    loading ??= fetch("/openings.json").then((r) => {
      if (!r.ok) throw new Error(`Openings: ${r.status}`);
      return r.json();
    });
    let here = true;
    loading.then(
      (t) => here && setTable(t),
      () => (loading = undefined),
    );
    return () => void (here = false);
  }, [on]);
  return table;
}
