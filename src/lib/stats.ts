export interface Summary {
  n: number;
  min: number;
  max: number;
  mean: number;
  median: number;
  /** Sample standard deviation, or null for a single value. */
  sd: number | null;
}

export function summary(values: number[]): Summary | null {
  const n = values.length;
  if (!n) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const half = Math.floor(n / 2);
  return {
    n,
    min: sorted[0],
    max: sorted[n - 1],
    mean,
    median: n % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2,
    sd: n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : null,
  };
}

/** How many values fall on each step, empty steps in between included. */
export function histogram(values: number[], step: number): { at: number; n: number }[] {
  if (!values.length) return [];
  const bin = (v: number) => Math.round(v / step) * step;
  const bins = values.map(bin);
  const lo = Math.min(...bins);
  const hi = Math.max(...bins);
  return Array.from({ length: (hi - lo) / step + 1 }, (_, i) => {
    const at = lo + i * step;
    return { at, n: bins.filter((b) => b === at).length };
  });
}
