import { useLayoutEffect, useMemo, useRef, useState } from "react";

export interface Point {
  t: number;
  r: number;
}

/** One rating over time, evenly spaced by result so a quiet week doesn't squash the line. */
export function RatingChart({ points, name }: { points: Point[]; name: string }) {
  const box = useRef<SVGSVGElement>(null);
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
  const pad = { l: 44, r: 16, t: 14, b: 26 };
  const view = useMemo(() => {
    const rs = points.map((p) => p.r);
    const lo = Math.floor((Math.min(...rs) - 20) / 50) * 50;
    const hi = Math.ceil((Math.max(...rs) + 20) / 50) * 50;
    const step = [50, 100, 200, 500].find((s) => (hi - lo) / s <= 4) ?? 1000;
    const ticks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    return { lo, hi, ticks };
  }, [points]);

  if (points.length < 2)
    return (
      <p className="empty">
        {points.length ? "One more rated result" : "Two rated results"} will start your{" "}
        {name.toLowerCase()} chart.
      </p>
    );

  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (r: number) => pad.t + (1 - (r - view.lo) / (view.hi - view.lo)) * (H - pad.t - pad.b);
  const date = (t: number) =>
    new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const at = Math.min(hover ?? points.length - 1, points.length - 1);
  const p = points[at];
  const track = (clientX: number) => {
    const b = box.current!.getBoundingClientRect();
    const vx = ((clientX - b.left) / b.width) * W;
    const i = Math.round(((vx - pad.l) / (W - pad.l - pad.r)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  return (
    <figure className="chart">
      <figcaption aria-live="polite">
        <strong>{p.r}</strong> <span>{hover === null ? "now" : date(p.t)}</span>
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
        <polyline
          className="line"
          points={points.map((q, i) => `${x(i).toFixed(1)},${y(q.r).toFixed(1)}`).join(" ")}
        />
        {hover !== null && (
          <line className="cross" x1={x(at)} x2={x(at)} y1={pad.t} y2={H - pad.b} />
        )}
        <circle className="point" cx={x(at)} cy={y(p.r)} r="5" />
      </svg>
    </figure>
  );
}
