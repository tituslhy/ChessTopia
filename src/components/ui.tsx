import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ArrowDownUp,
  Bot,
  ChartNoAxesColumnIncreasing,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Dice5,
  Flag,
  Handshake,
  History,
  House,
  Lightbulb,
  Moon,
  Palette,
  Pause,
  Play,
  Puzzle,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Swords,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const icons = {
  check: Check,
  bot: Bot,
  timer: Timer,
  user: CircleUserRound,
  settings: SlidersHorizontal,
  random: Shuffle,
  down: ChevronDown,
  clock: Clock3,
  rating: ChartNoAxesColumnIncreasing,
  review: Search,
  games: History,
  today: House,
  play: Swords,
  pause: Pause,
  resume: Play,
  puzzles: Puzzle,
  progress: ChartNoAxesCombined,
  style: Palette,
  back: ChevronLeft,
  next: ChevronRight,
  flag: Flag,
  draw: Handshake,
  undo: Undo2,
  bulb: Lightbulb,
  flip: ArrowDownUp,
  dice: Dice5,
  sun: Sun,
  moon: Moon,
  first: ChevronFirst,
  last: ChevronLast,
  sound: Volume2,
  muted: VolumeX,
  close: X,
};

export function Icon({ name }: { name: keyof typeof icons }) {
  const Glyph = icons[name];
  return <Glyph className="icon" aria-hidden="true" />;
}

/** Mount while open. Closing before unmount lets the browser restore focus. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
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
