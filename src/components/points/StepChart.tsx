"use client";

import { useMemo, useRef, useState } from "react";
import { formatDateTime } from "@/lib/time";
import type { ScoreEntry } from "@/lib/types";

const W = 720;
const H = 260;
const PAD = { top: 16, right: 16, bottom: 28, left: 48 };

type Point = { t: number; total: number; entry: ScoreEntry | null };

function niceStep(range: number, ticks: number) {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const n = raw / mag;
  return (n >= 5 ? 10 : n >= 2 ? 5 : n >= 1 ? 2 : 1) * mag;
}

/** Cumulative step chart of ECSE points over time, with crosshair tooltip. */
export function StepChart({ entries, now }: { entries: ScoreEntry[]; now: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const points = useMemo<Point[]>(() => {
    const sorted = [...entries].sort((a, b) => Date.parse(a.awarded_at) - Date.parse(b.awarded_at));
    let total = 0;
    const out: Point[] = [];
    if (sorted.length) out.push({ t: Date.parse(sorted[0].awarded_at) - 60 * 60 * 1000, total: 0, entry: null });
    for (const e of sorted) {
      total += e.points;
      out.push({ t: Date.parse(e.awarded_at), total, entry: e });
    }
    return out;
  }, [entries]);

  if (points.length < 2) {
    return <p className="py-8 text-center text-sm text-muted">The chart appears once points are awarded.</p>;
  }

  const t0 = points[0].t;
  const t1 = Math.max(now, points[points.length - 1].t);
  const totals = points.map((p) => p.total);
  const minY = Math.min(0, ...totals);
  const maxY = Math.max(10, ...totals);
  const step = niceStep(maxY - minY, 4);
  const yLo = Math.floor(minY / step) * step;
  const yHi = Math.ceil(maxY / step) * step;

  const x = (t: number) => PAD.left + ((t - t0) / Math.max(1, t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - yLo) / Math.max(1, yHi - yLo)) * (H - PAD.top - PAD.bottom);

  let d = `M${x(points[0].t)},${y(points[0].total)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` H${x(points[i].t)} V${y(points[i].total)}`;
  }
  d += ` H${x(t1)}`;

  const yTicks: number[] = [];
  for (let v = yLo; v <= yHi + 1e-9; v += step) yTicks.push(v);
  const xTicks = [0, 0.5, 1].map((f) => t0 + f * (t1 - t0));

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    // Snap to the last step at or before the cursor.
    let idx = 0;
    for (let i = 0; i < points.length; i++) if (x(points[i].t) <= px) idx = i;
    setHover(idx);
  }

  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={`ECSE cumulative points, currently ${totals[totals.length - 1]}`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={1} opacity={v === 0 ? 1 : 0.5} />
            <text x={PAD.left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--color-muted)">
              {v}
            </text>
          </g>
        ))}
        {xTicks.map((t, i) => (
          <text
            key={i}
            x={x(t)}
            y={H - 8}
            textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
            fontSize={11}
            fill="var(--color-muted)"
          >
            {formatDateTime(new Date(t))}
          </text>
        ))}
        <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" />
        {points.slice(1).map((p, i) => (
          <circle key={i} cx={x(p.t)} cy={y(p.total)} r={4} fill="var(--color-accent)" stroke="var(--color-panel)" strokeWidth={2} />
        ))}
        {hp && (
          <>
            <line x1={x(hp.t)} x2={x(hp.t)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-muted)" strokeDasharray="3 3" />
            <circle cx={x(hp.t)} cy={y(hp.total)} r={6} fill="var(--color-accent)" stroke="var(--color-panel)" strokeWidth={2} />
          </>
        )}
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-48 rounded-lg border border-line bg-panel-2 p-2 text-xs shadow-lg"
          style={{
            left: `${(x(hp.t) / W) * 100}%`,
            transform: x(hp.t) > W / 2 ? "translateX(calc(-100% - 8px))" : "translateX(8px)",
          }}
        >
          <div className="text-muted">{formatDateTime(new Date(hp.t))}</div>
          <div className="text-base font-bold text-text">{hp.total} pts total</div>
          {hp.entry && (
            <div className="mt-1 text-text">
              {hp.entry.points >= 0 ? "+" : ""}
              {hp.entry.points} · {hp.entry.source_label}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
