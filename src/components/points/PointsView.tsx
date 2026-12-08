"use client";

import { useEffect, useMemo, useState } from "react";
import { StepChart } from "@/components/points/StepChart";
import { formatDateTime } from "@/lib/time";
import type { EventRow, ScoreEntry } from "@/lib/types";

type EventLite = Pick<EventRow, "id" | "title">;
const POLL_MS = 15_000;

export function PointsView({
  initialEntries,
  events,
  serverNow,
}: {
  initialEntries: ScoreEntry[];
  events: EventLite[];
  serverNow: number;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [now, setNow] = useState(serverNow);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [view, setView] = useState<"chart" | "table">("chart");

  // Poll every 15s, only while the tab is visible.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    async function refresh() {
      try {
        const res = await fetch("/api/points", { cache: "no-store" });
        const data = (await res.json()) as { entries?: ScoreEntry[] };
        if (!cancelled && res.ok && data.entries) {
          setEntries(data.entries);
          setNow(Date.now());
          setLastSync(Date.now());
        }
      } catch {
        // transient network errors: try again next tick
      }
    }
    function start() {
      if (timer) return;
      void refresh();
      timer = setInterval(refresh, POLL_MS);
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
    function onVisibility() {
      if (document.visibilityState === "visible") start();
      else stop();
    }
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const total = entries.reduce((s, e) => s + e.points, 0);
  const eventTitle = useMemo(() => new Map(events.map((e) => [e.id, e.title])), [events]);

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; total: number; items: ScoreEntry[] }>();
    for (const e of entries) {
      const key = e.event_id ? `event:${e.event_id}` : `source:${e.source_label.toLowerCase()}`;
      const label = e.event_id ? (eventTitle.get(e.event_id) ?? e.source_label) : e.source_label;
      const g = map.get(key) ?? { key, label, total: 0, items: [] };
      g.total += e.points;
      g.items.push(e);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [entries, eventTitle]);

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-5">
      <section className="card p-6 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-muted">ECSE total</div>
        <div className="text-6xl font-black tabular-nums text-accent">{total.toLocaleString()}</div>
        <div className="mt-1 text-xs text-muted">
          <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-good" aria-hidden />
          Live · updates every 15s
          {lastSync && ` · synced ${formatDateTime(new Date(lastSync))}`}
        </div>
      </section>

      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Progression</h2>
          <div className="flex gap-1 text-xs">
            <button type="button" className={`chip ${view === "chart" ? "border-accent text-accent" : "text-muted"}`} onClick={() => setView("chart")}>
              Chart
            </button>
            <button type="button" className={`chip ${view === "table" ? "border-accent text-accent" : "text-muted"}`} onClick={() => setView("table")}>
              Table
            </button>
          </div>
        </div>
        {view === "chart" ? (
          <StepChart entries={entries} now={now} />
        ) : (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-1">When</th>
                  <th>Source</th>
                  <th className="text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {[...entries].reverse().map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="py-1.5 text-muted">{formatDateTime(e.awarded_at)}</td>
                    <td>{e.source_label}</td>
                    <td className="text-right tabular-nums">{e.points > 0 ? `+${e.points}` : e.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">Breakdown</h2>
        {!groups.length ? (
          <p className="text-sm text-muted">No points awarded yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {groups.map((g) => {
              const open = expanded.has(g.key);
              return (
                <li key={g.key}>
                  <button
                    type="button"
                    onClick={() => toggle(g.key)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                  >
                    <span className={`text-muted transition-transform ${open ? "rotate-90" : ""}`}>›</span>
                    <span className="flex-1 font-medium">{g.label}</span>
                    <span className="text-xs text-muted">{g.items.length}×</span>
                    <span className="w-16 text-right font-bold tabular-nums">{g.total}</span>
                  </button>
                  {open && (
                    <ul className="mb-2 ml-6 space-y-1 text-sm">
                      {g.items.map((e) => (
                        <li key={e.id} className="flex justify-between gap-3 text-muted">
                          <span>
                            {formatDateTime(e.awarded_at)}
                            {e.note && ` · ${e.note}`}
                            {e.event_id && e.source_label !== g.label && ` · ${e.source_label}`}
                          </span>
                          <span className="tabular-nums text-text">{e.points > 0 ? `+${e.points}` : e.points}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
