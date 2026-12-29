import type { ReactNode } from "react";

const PATHS: Record<string, string> = {
  today: "M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z",
  play: "M8 20h8M9 17h6l-1-7a3.500 3.500 0 1 0-4 0z",
  puzzles: "M4 8h4.500a2 2 0 1 1 4 0H17v4.500a2 2 0 1 1 0 4V20H4z",
  progress: "M4 19V5M4 19h16M7.500 15l4-5 3 3L20 6.500",
  style:
    "M12 4a8 8 0 1 0 0 16c1.600 0 1.800-1.200 1.200-2.200-.8-1.500.2-2.800 1.800-2.800h2a3 3 0 0 0 3-3c0-4.400-3.600-8-8-8zM8 11h.01M11 8h.01M15 9h.01",
  back: "M14.500 6l-6 6 6 6",
  next: "M9.500 6l6 6-6 6",
  flag: "M6 21V4h11l-2.500 4L17 12H6",
  undo: "M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3",
  bulb: "M9 18h6M10 21h4M8.500 15a6 6 0 1 1 7 0z",
  flip: "M7 4v14M4 15l3 3 3-3M17 20V6M14 9l3-3 3 3",
  dice: "M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  moon: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
  first: "M17 6l-6 6 6 6M7 6v12",
  last: "M7 6l6 6-6 6M17 6v12",
};

export function Icon({ name }: { name: keyof typeof PATHS | string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; name: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          className="chip"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export function Delta({ n }: { n: number }) {
  return <span className={`delta ${n > 0 ? "up" : n < 0 ? "down" : ""}`}>{signed(n)}</span>;
}
