"use client";

import { formatCountdown, formatDateTime } from "@/lib/time";

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function DeadlineBar({ closesAt, now }: { closesAt: string | null; now: number }) {
  if (!closesAt) {
    return (
      <div className="card p-4 text-sm text-muted">Scunts deadline TBA — submissions are open.</div>
    );
  }
  const end = Date.parse(closesAt);
  const left = end - now;
  const closed = left <= 0;
  const pct = closed ? 0 : Math.min(100, Math.max(2, (left / WINDOW_MS) * 100));
  const urgent = !closed && left < 6 * 60 * 60 * 1000;

  return (
    <div className={`card p-4 ${urgent ? "border-warn/60" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-muted">
          {closed ? "Scunts closed" : "Scunts close in"}
        </span>
        <span className="text-xs text-muted">{formatDateTime(closesAt)}</span>
      </div>
      <div className={`text-2xl font-black tabular-nums ${closed ? "text-bad" : urgent ? "text-warn" : "text-accent"}`}>
        {closed ? "Closed" : formatCountdown(left)}
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel-2">
        <div
          className={`h-full rounded-full transition-[width] ${urgent ? "bg-warn" : "bg-accent"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
