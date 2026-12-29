/**
 * A shuffled back rank by Chess960 rules: bishops on opposite colours, king
 * between the rooks. Castling is off, because chess.js only knows the standard
 * kind, and offering it from the wrong squares would be worse than not at all.
 */
export function shuffledFen(rng: () => number = Math.random): string {
  const rank: string[] = Array(8).fill("");
  const free = () => rank.flatMap((p, i) => (p ? [] : [i]));
  const pick = (xs: number[]) => xs[Math.floor(rng() * xs.length)];
  rank[pick([0, 2, 4, 6])] = "b";
  rank[pick([1, 3, 5, 7])] = "b";
  rank[pick(free())] = "q";
  rank[pick(free())] = "n";
  rank[pick(free())] = "n";
  const [a, b, c] = free();
  rank[a] = "r";
  rank[b] = "k";
  rank[c] = "r";
  const row = rank.join("");
  return `${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w - - 0 1`;
}
