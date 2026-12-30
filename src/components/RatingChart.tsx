import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";

export interface Point {
  t: number;
  r: number;
}

/** The shape of a rating's recent results, without any numbers. */
export function Spark({ points }: { points: Point[] }) {
  const fade = useId();
  const rs = points.map((p) => p.r);
  const lo = Math.min(...rs);
  const span = Math.max(40, Math.max(...rs) - lo);
  const line = points
    .map((p, i) => `${(i / (points.length - 1)) * 100} ${26 - ((p.r - lo) / span) * 22}`)
    .join("L");
  return (
    <svg className="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      {points.length > 1 ? (
        <>
          <Fade id={fade} />
          <path fill={`url(#${fade})`} d={`M0 30L${line}L100 30Z`} />
          <path className="line" d={`M${line}`} />
        </>
      ) : (
        <path className="line none" d="M0 26H100" />
      )}
    </svg>
  );
}

const Fade = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="var(--tone)" stopOpacity="0.32" />
    <stop offset="1" stopColor="var(--tone)" stopOpacity="0" />
  </linearGradient>
);

/** One rating over time, evenly spaced by result so a quiet week doesn't squash the line. */
export function RatingChart({ points, name }: { points: Point[]; name: string }) {
  const box = useRef<SVGSVGElement>(null);
  const fade = useId();
  const [hover, setHover] = useState<number | null>(null);
  const [W, setWidth] = useState(640);
  useLayoutEffect(() => {
    const svg = box.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, entry.contentRect.width)),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, [points.length]);
  const H = W < 500 ? 180 : 220;
  const pad = { l: 44, r: 16, t: 26, b: 28 };
  const view = useMemo(() => {
    const rs = points.map((p) => p.r);
    const lo = Math.floor((Math.min(...rs) - 30) / 50) * 50;
    const hi = Math.ceil((Math.max(...rs) + 20) / 50) * 50;
    const step = [50, 100, 200, 500].find((s) => (hi - lo) / s <= 4) ?? 1000;
    const ticks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    return { lo, hi, ticks };
  }, [points]);

  if (points.length < 2)
    return (
      <p className="empty">
        Your next rated {name === "Puzzles" ? "puzzle" : "game"} will start your{" "}
        {name.toLowerCase()} chart.
      </p>
    );

  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (r: number) => pad.t + (1 - (r - view.lo) / (view.hi - view.lo)) * (H - pad.t - pad.b);
  const date = (t: number) =>
    new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const at = Math.min(hover ?? points.length - 1, points.length - 1);
  const p = points[at];
  const rs = points.map((q) => q.r);
  const high = rs.lastIndexOf(Math.max(...rs));
  const low = rs.lastIndexOf(Math.min(...rs));
  const line = points.map((q, i) => `${x(i).toFixed(1)} ${y(q.r).toFixed(1)}`).join("L");
  const floor = H - pad.b;
  /** Labels near an edge grow inwards. */
  const anchor = (i: number) =>
    x(i) < pad.l + 40 ? "start" : x(i) > W - pad.r - 40 ? "end" : "middle";
  const climb = p.r - points[0].r;
  const track = (clientX: number) => {
    const b = box.current!.getBoundingClientRect();
    const vx = ((clientX - b.left) / b.width) * W;
    const i = Math.round(((vx - pad.l) / (W - pad.l - pad.r)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  return (
    <figure className="chart">
      <figcaption aria-live="polite">
        <strong>{p.r}</strong>{" "}
        <span>{hover === null ? "now" : at === 0 ? "at the start" : date(p.t)}</span>
        {at > 0 && climb !== 0 && (
          <em className={climb > 0 ? "up" : "down"}>
            {climb > 0 ? "▲" : "▼"} {Math.abs(climb)} since {date(points[0].t)}
          </em>
        )}
      </figcaption>
      <svg
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          setHover(Math.max(0, Math.min(points.length - 1, at + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
        onBlur={() => setHover(null)}
        ref={box}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${name} rating from ${points[0].r} to ${points[points.length - 1].r} over ${points.length} results`}
        onPointerMove={(e) => track(e.clientX)}
        onPointerDown={(e) => track(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        {view.ticks.map((v) => (
          <g key={v}>
            <line className="grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 6}>
          {date(points[0].t)}
        </text>
        <text x={W - pad.r} y={H - 6} textAnchor="end">
          {date(points[points.length - 1].t)}
        </text>
        <Fade id={fade} />
        <path
          fill={`url(#${fade})`}
          d={`M${x(0)} ${floor}L${line}L${x(points.length - 1)} ${floor}Z`}
        />
        <path className="line" d={`M${line}`} />
        {high !== low && (
          <>
            <circle className="high" cx={x(high)} cy={y(rs[high])} r="5" />
            <text className="tag" x={x(high)} y={y(rs[high]) - 11} textAnchor={anchor(high)}>
              High {rs[high]}
            </text>
            <circle className="low" cx={x(low)} cy={y(rs[low])} r="5" />
            <text className="tag" x={x(low)} y={y(rs[low]) + 21} textAnchor={anchor(low)}>
              Low {rs[low]}
            </text>
          </>
        )}
        {hover !== null && (
          <line className="cross" x1={x(at)} x2={x(at)} y1={pad.t} y2={H - pad.b} />
        )}
        {(hover !== null || at !== high) && (
          <circle className="point" cx={x(at)} cy={y(p.r)} r="6" />
        )}
      </svg>
    </figure>
  );
}
