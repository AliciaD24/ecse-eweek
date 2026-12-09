"use client";

import { useMemo, useState } from "react";
import { CaptainList } from "@/components/CaptainList";
import { CategoryChips, EventModal } from "@/components/EventModal";
import { formatDateTime, formatTimeRange, groupByTorontoDay, torontoDayKey } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import type { EventCategory, EventWithCaptains } from "@/lib/types";

const ONGOING_MS = 12 * 60 * 60 * 1000;

export function ScheduleView({
  events,
  categories,
  counts,
  serverNow,
}: {
  events: EventWithCaptains[];
  categories: EventCategory[];
  counts: Record<string, number>;
  serverNow: number;
}) {
  const now = useNow(serverNow);
  const [filter, setFilter] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [localCounts, setLocalCounts] = useState(counts);

  const { ongoing, days } = useMemo(() => {
    const visible = events.filter((e) => !filter || e.categories.includes(filter));
    const isOngoing = (e: EventWithCaptains) =>
      Date.parse(e.ends_at) - Date.parse(e.starts_at) >= ONGOING_MS;
    return {
      ongoing: visible.filter(isOngoing),
      days: groupByTorontoDay(
        visible.filter((e) => !isOngoing(e)),
        (e) => e.starts_at,
      ),
    };
  }, [events, filter]);

  const todayKey = torontoDayKey(new Date(now));
  const open = events.find((e) => e.id === openId) ?? null;

  return (
    <div className="space-y-6">
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter(null)}
            className={`chip ${filter === null ? "border-accent text-accent" : "text-muted"}`}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(filter === c.name ? null : c.name)}
              className="chip"
              style={
                filter === c.name
                  ? { borderColor: c.color, color: c.color }
                  : { color: "var(--color-muted)" }
              }
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {ongoing.length > 0 && (
        <section className="card border-info/40 p-4">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-info">Ongoing all week</h2>
          <ul className="space-y-2">
            {ongoing.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(e.id)}
                  className="w-full rounded-lg p-2 text-left hover:bg-panel-2"
                >
                  <div className="font-semibold">{e.title}</div>
                  <div className="text-xs text-muted">
                    {formatDateTime(e.starts_at)} → {formatDateTime(e.ends_at)}
                    {e.location && ` · ${e.location}`}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!days.length && !ongoing.length && (
        <p className="text-muted">No events scheduled yet.</p>
      )}

      {days.map((day) => (
        <section key={day.dayKey} id={`day-${day.dayKey}`}>
          <h2 className="sticky top-[57px] z-10 -mx-4 mb-2 bg-ink/95 px-4 py-2 text-sm font-bold uppercase tracking-widest backdrop-blur">
            {day.label}
            {day.dayKey === todayKey && <span className="ml-2 text-accent">· Today</span>}
          </h2>
          <ul className="space-y-2">
            {day.items.map((e) => {
              const live = Date.parse(e.starts_at) <= now && Date.parse(e.ends_at) > now;
              const past = Date.parse(e.ends_at) <= now;
              return (
                <li key={e.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpenId(e.id)}
                    onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setOpenId(e.id)}
                    className={`card flex cursor-pointer gap-4 p-4 hover:border-accent ${live ? "border-accent/60" : ""} ${past ? "opacity-60" : ""}`}
                  >
                    <div className="w-20 shrink-0 text-sm font-semibold text-accent">
                      {formatTimeRange(e.starts_at, e.ends_at).split(" – ")[0]}
                      {live && <div className="text-[11px] font-bold uppercase text-accent">● Live</div>}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-bold leading-tight">{e.title}</div>
                      <div className="text-xs text-muted">
                        {formatTimeRange(e.starts_at, e.ends_at)}
                        {e.location && ` · 📍 ${e.location}`}
                      </div>
                      {e.short_description && <p className="text-sm">{e.short_description}</p>}
                      <CategoryChips names={e.categories} categories={categories} />
                      <CaptainList captains={e.captains} compact />
                    </div>
                    <div className="shrink-0 text-right text-xs text-muted">
                      {localCounts[e.id] ?? 0}
                      <br />
                      going
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <EventModal
        event={open}
        categories={categories}
        count={open ? (localCounts[open.id] ?? 0) : 0}
        now={now}
        onClose={() => setOpenId(null)}
        onCount={(id, c) => setLocalCounts((prev) => ({ ...prev, [id]: c }))}
      />
    </div>
  );
}
