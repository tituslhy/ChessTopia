/** Openings people really play, by level. Built by scripts/build-book.ts from Lichess games. */
export type Book = Record<string, string>[];

/** The lowest rating in each level of the book. */
export const BOOK_LEVELS = [0, 1100, 1500, 1900];

/** A short name for a position: who stands where, whose move it is, and who may castle. */
export function positionKey(fen: string): string {
  let h = 0x811c9dc5;
  for (const ch of fen.split(" ").slice(0, 3).join(" "))
    h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

/** The moves people of this rating play here, with how often (in percent), or none. */
export function bookMoves(book: Book, rating: number, fen: string): [string, number][] {
  const level = BOOK_LEVELS.findLastIndex((from) => rating >= from);
  const entry = book[level]?.[positionKey(fen)];
  if (!entry) return [];
  // Opening moves never promote, so a move is always four characters and the rest is its share.
  return entry.split(" ").map((e) => [e.slice(0, 4), Number(e.slice(4))]);
}

let loading: Promise<Book> | undefined;
/** Without the book (say, offline before it was saved) the bots just think for themselves. */
export const loadBook = (): Promise<Book> =>
  (loading ??= fetch("/book.json")
    .then((r) => (r.ok ? (r.json() as Promise<Book>) : Promise.reject(new Error("No book"))))
    .catch(() => {
      loading = undefined;
      return [];
    }));
