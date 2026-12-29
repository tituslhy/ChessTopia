import type { PuzzleLike } from "./results";

/** Lichess themes worth training, grouped the way a coach would. */
export const THEME_GROUPS: { name: string; themes: [id: string, label: string][] }[] = [
  {
    name: "Checkmates",
    themes: [
      ["mateIn1", "Mate in 1"],
      ["mateIn2", "Mate in 2"],
      ["mateIn3", "Mate in 3"],
      ["backRankMate", "Back-rank mate"],
      ["smotheredMate", "Smothered mate"],
    ],
  },
  {
    name: "Tactics",
    themes: [
      ["fork", "Forks"],
      ["pin", "Pins"],
      ["skewer", "Skewers"],
      ["discoveredAttack", "Discovered attacks"],
      ["doubleCheck", "Double checks"],
      ["deflection", "Deflections"],
      ["attraction", "Attractions"],
      ["hangingPiece", "Hanging pieces"],
      ["trappedPiece", "Trapped pieces"],
      ["sacrifice", "Sacrifices"],
      ["intermezzo", "In-between moves"],
      ["quietMove", "Quiet moves"],
      ["defensiveMove", "Defence"],
    ],
  },
  {
    name: "Phase",
    themes: [
      ["opening", "Openings"],
      ["middlegame", "Middlegames"],
      ["endgame", "Endgames"],
      ["pawnEndgame", "Pawn endgames"],
      ["rookEndgame", "Rook endgames"],
      ["promotion", "Promotions"],
    ],
  },
];
export const THEME_LABELS: Record<string, string> = Object.fromEntries(
  THEME_GROUPS.flatMap((g) => g.themes),
);

/** On disk each puzzle is one row: id, fen, moves, rating, theme numbers. */
export type Row = [id: string, fen: string, moves: string, rating: number, themes: number[]];
export interface PuzzleIndex {
  source: string;
  total: number;
  themes: string[];
  bands: { from: number; count: number }[];
}

export const BAND = 100;
let index: Promise<PuzzleIndex> | null = null;
const bands = new Map<number, Promise<PuzzleLike[]>>();

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn't load puzzles (${res.status}).`);
  return res.json() as Promise<T>;
}

export function loadIndex(): Promise<PuzzleIndex> {
  index ??= getJson<PuzzleIndex>("/puzzles/index.json").catch((e) => {
    index = null;
    throw e;
  });
  return index;
}

export async function loadBand(from: number): Promise<PuzzleLike[]> {
  const { themes } = await loadIndex();
  let band = bands.get(from);
  if (!band) {
    band = getJson<Row[]>(`/puzzles/${from}.json`).then((rows) =>
      rows.map(([id, fen, moves, rating, t]) => ({
        id,
        fen,
        moves: moves.split(" "),
        rating,
        themes: t.map((i) => themes[i]),
      })),
    );
    band.catch(() => bands.delete(from));
    bands.set(from, band);
  }
  return band;
}

/** Look at the band that fits the target, then widen until something unseen turns up. */
export async function pickPuzzle(
  target: number,
  seen: ReadonlySet<string>,
  opts: { theme?: string; rng?: () => number } = {},
): Promise<PuzzleLike | null> {
  const rng = opts.rng ?? Math.random;
  const { bands: all } = await loadIndex();
  const order = [...all].sort(
    (a, b) => Math.abs(a.from + BAND / 2 - target) - Math.abs(b.from + BAND / 2 - target),
  );
  let repeat: PuzzleLike | null = null;
  for (const { from } of order) {
    const fits = (await loadBand(from)).filter((p) => !opts.theme || p.themes.includes(opts.theme));
    const fresh = fits.filter((p) => !seen.has(p.id));
    if (fresh.length) return fresh[Math.floor(rng() * fresh.length)];
    repeat ??= fits[Math.floor(rng() * fits.length)] ?? null;
  }
  return repeat;
}

/** Everyone gets the same puzzle on the same day, near 1300 to 1600. */
export async function dailyPuzzle(day: string): Promise<PuzzleLike | null> {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const { bands: all } = await loadIndex();
  const near = all.filter((b) => b.from >= 1200 && b.from <= 1500 && b.count > 0);
  const band = (near.length ? near : all)[h % (near.length || all.length)];
  if (!band) return null;
  const list = await loadBand(band.from);
  return list[(h >>> 8) % list.length] ?? null;
}
