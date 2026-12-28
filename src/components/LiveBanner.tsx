"use client";

import { useMemo, useState } from "react";
import { CaptainList } from "@/components/CaptainList";
import { EventModal } from "@/components/EventModal";
import { splitEventTitle } from "@/lib/event-title";
import { computeLiveStatus, formatCountdown, formatDateTime, formatTime } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import type { EventCategory, EventWithCaptains } from "@/lib/types";

/** "Happening Now / Next Up" banner pinned against America/Toronto time. */
export function LiveBanner({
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
  const now = useNow(serverNow, 15_000);
  const [openId, setOpenId] = useState<string | null>(null);
  const [localCounts, setLocalCounts] = useState(counts);
  const { happening, next } = useMemo(() => computeLiveStatus(events, now), [events, now]);
  const open = events.find((e) => e.id === openId) ?? null;

  const pinned: { label: string; event: EventWithCaptains; live: boolean }[] = [
    ...happening.map((e) => ({ label: "Happening now", event: e, live: true })),
    ...(next ? [{ label: "Next up", event: next, live: false }] : []),
  ];

  if (!pinned.length) {
    return (
      <section className="card p-5">
        <div className="text-sm font-semibold text-muted">Live</div>
        <p className="mt-1 text-lg font-semibold">No upcoming events right now.</p>
        <p className="text-sm text-muted">Check the schedule for everything that happened this week.</p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      {pinned.map(({ label, event, live }) => (
        <article
          key={`${label}-${event.id}`}
          className={`card relative overflow-hidden p-5 ${live ? "border-accent/60" : ""}`}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className={live ? "text-accent" : "text-info"}>
              {label}
            </span>
            <span className="text-muted">
              {live
                ? `until ${formatTime(event.ends_at)}`
                : `${formatDateTime(event.starts_at)} · in ${formatCountdown(Date.parse(event.starts_at) - now)}`}
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-bold leading-tight">{splitEventTitle(event.title).name}</h2>
          {splitEventTitle(event.title).themed && (
            <p className="text-rust-soft">{splitEventTitle(event.title).themed}</p>
          )}
          {event.location && <p className="mt-1 text-sm text-muted">{event.location}</p>}
          {event.short_description && <p className="mt-2 text-sm">{event.short_description}</p>}
          <div className="mt-3">
            <CaptainList captains={event.captains} compact />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => setOpenId(event.id)}>
              Quick RSVP
            </button>
            <span className="text-sm text-muted">{localCounts[event.id] ?? 0} going</span>
          </div>
        </article>
      ))}
      <EventModal
        event={open}
        categories={categories}
        count={open ? (localCounts[open.id] ?? 0) : 0}
        now={now}
        onClose={() => setOpenId(null)}
        onCount={(id, c) => setLocalCounts((prev) => ({ ...prev, [id]: c }))}
      />
    </section>
  );
}
