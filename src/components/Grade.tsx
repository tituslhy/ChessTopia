import type { Grade } from "../lib/review";

export const GRADE_NAMES: Record<Grade, string> = {
  brilliant: "Brilliant",
  great: "Great",
  book: "Book",
  best: "Best",
  excellent: "Excellent",
  good: "Good",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  miss: "Miss",
  blunder: "Blunder",
};

const TEXT: Partial<Record<Grade, string>> = {
  brilliant: "!!",
  great: "!",
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
};
const LINE: Partial<Record<Grade, string>> = {
  book: "M12 8.200C10.600 7 8.600 6.600 6 6.700v9.600c2.600-.1 4.600.3 6 1.500 1.400-1.200 3.400-1.600 6-1.500V6.700c-2.600-.1-4.600.3-6 1.500zM12 8.200v9.600",
  good: "M7 12.500l3.500 3.500L17 9",
  miss: "M8 8l8 8M16 8l-8 8",
};
const SOLID: Partial<Record<Grade, string>> = {
  best: "M12 4.600l2.200 4.700 5.100.6-3.800 3.500 1 5.100-4.500-2.500-4.500 2.500 1-5.100-3.800-3.500 5.100-.6z",
  excellent:
    "M6 11h2.300v7H6zM9.500 11.200l2.700-5.700c1.300 0 2 .9 1.800 2.200l-.4 2.300h3.300c1 0 1.700.9 1.500 1.800l-1 4.700c-.2.9-.9 1.500-1.800 1.500H11c-.8 0-1.500-.4-1.500-1.200z",
};

/** The badge for a kind of move, for a 24 by 24 drawing. */
export function GradeGlyph({ grade }: { grade: Grade }) {
  return (
    <g className={`glyph g-${grade}`}>
      <circle cx="12" cy="12" r="11" />
      {TEXT[grade] && (
        <text x="12" y="17.200">
          {TEXT[grade]}
        </text>
      )}
      {LINE[grade] && <path className="line" d={LINE[grade]} />}
      {SOLID[grade] && <path d={SOLID[grade]} />}
    </g>
  );
}

export function GradeIcon({ grade, label }: { grade: Grade; label?: boolean }) {
  return (
    <svg
      className="grade-icon"
      viewBox="0 0 24 24"
      role={label ? "img" : undefined}
      aria-label={label ? GRADE_NAMES[grade] : undefined}
      aria-hidden={label ? undefined : true}
    >
      <GradeGlyph grade={grade} />
    </svg>
  );
}
