"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CaptainList } from "@/components/CaptainList";
import { CategoryChips, EventModal } from "@/components/EventModal";
import { EventTags } from "@/components/EventTags";
import { splitEventTitle } from "@/lib/event-title";
import {
  formatCountdown,
  formatDateTime,
  formatTime,
  formatTimeRange,
  groupByTorontoDay,
  torontoDayKey,
  torontoLocalInputToIso,
  TORONTO_TZ,
} from "@/lib/time";
import { useNow } from "@/lib/use-now";
import type { EventCategory, EventWithCaptains } from "@/lib/types";

const ONGOING_MS = 12 * 60 * 60 * 1000;
const PX_PER_MIN = 1.3; // 78px per hour in the week grid
const GRID_PAD = 12; // room for the first hour label
const LANE_MIN_REM = 4.5; // narrowest readable event block
const MAX_GRID_MIN = 30 * 60; // grid never extends past 6 AM the next day

type View = "week" | "agenda";
type Day = { dayKey: string; label: string; items: EventWithCaptains[] };

// Default view follows screen width until the user picks one.
const wideQuery = "(min-width: 768px)";
function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(wideQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getWide = () => window.matchMedia(wideQuery).matches;

const shortDay = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));

/** "10:00 a.m." -> "10 am" */
const compactTime = (iso: string) =>
  formatTime(iso)
    .replace(":00", "")
    .replace(/\s*([ap])\.?m\.?/i, (_, x: string) => ` ${x.toLowerCase()}m`);

/** "10 am–12 pm", or "1–3 pm" when both halves match. */
function compactRange(startIso: string, endIso: string) {
  const start = compactTime(startIso);
  const end = compactTime(endIso);
  return `${start.slice(-2) === end.slice(-2) ? start.slice(0, -3) : start}–${end}`;
}

function hourLabel(min: number) {
  const h = Math.floor(min / 60) % 24;
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 || 12} ${suffix}`;
}

function mainCategory(e: EventWithCaptains, categories: EventCategory[]): EventCategory {
  // Prefer a specific category over the generic Day/Night buckets.
  const names = [...e.categories].sort(
    (a, b) => Number(/^(Day|Night) Events$/.test(a)) - Number(/^(Day|Night) Events$/.test(b)),
  );
  for (const n of names) {
    const c = categories.find((x) => x.name === n);
    if (c) return c;
  }
  return { id: "", name: "", color: "#22c55e" };
}

export function ScheduleView({
  events,
  categories,
  counts,
  scuntsClosesAt = null,
  serverNow,
}: {
  events: EventWithCaptains[];
  categories: EventCategory[];
  counts: Record<string, number>;
  scuntsClosesAt?: string | null;
  serverNow: number;
}) {
  const now = useNow(serverNow);
  const wide = useSyncExternalStore(subscribeWide, getWide, () => true);
  const [chosenView, setChosenView] = useState<View | null>(null);
  const view: View = chosenView ?? (wide ? "week" : "agenda");
  const [filter, setFilter] = useState<string | null>(null);
  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [newCounts, setNewCounts] = useState<Record<string, number>>({});
  const localCounts = { ...counts, ...newCounts };

  const { ongoing, days } = useMemo(() => {
    const visible = events.filter((e) => !filter || e.categories.includes(filter));
    const isOngoing = (e: EventWithCaptains) =>
      Date.parse(e.ends_at) - Date.parse(e.starts_at) >= ONGOING_MS;
    return {
      ongoing: visible.filter(isOngoing),
      days: groupByTorontoDay(
        visible.filter((e) => !isOngoing(e)),
        (e) => e.starts_at,
      ) as Day[],
    };
  }, [events, filter]);

  const todayKey = torontoDayKey(new Date(now));
  const open = events.find((e) => e.id === openId) ?? null;
  const agendaDays = dayFilter ? days.filter((d) => d.dayKey === dayFilter) : days;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Schedule view" className="inline-flex overflow-hidden rounded-lg border border-line">
          {(
            [
              ["week", "Week"],
              ["agenda", "Day / Agenda"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setChosenView(id)}
              className={`px-4 py-1.5 text-sm font-semibold ${
                view === id ? "bg-accent text-accent-ink" : "bg-panel text-muted hover:text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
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
      </div>

      {ongoing.length > 0 && (
        <section className="card flex flex-wrap items-stretch">
          <h2 className="flex items-center px-4 py-2 text-base font-semibold text-rust-soft">All week</h2>
          <ul className="flex flex-1 flex-wrap">
            {ongoing.map((e) => (
              <li key={e.id} className="min-w-36 flex-1 border-l border-line">
                <button
                  type="button"
                  onClick={() => setOpenId(e.id)}
                  className="h-full w-full px-3 py-2 text-left hover:bg-panel-2"
                >
                  <div className="font-semibold leading-tight">{splitEventTitle(e.title).name}</div>
                  <div className="text-xs text-muted">until {formatDateTime(e.ends_at)}</div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {scuntsClosesAt && (
        <Link
          href="/scunts"
          className="card flex flex-wrap items-baseline gap-x-3 border-rust/60 px-4 py-2 hover:bg-panel-2"
        >
          <span className="font-display font-semibold text-rust-soft">Scunts deadline</span>
          <span>{formatDateTime(scuntsClosesAt)}</span>
          <span className="text-sm text-muted">
            {Date.parse(scuntsClosesAt) > now
              ? `${formatCountdown(Date.parse(scuntsClosesAt) - now)} left to submit`
              : "Submissions are closed"}
          </span>
        </Link>
      )}

      {!days.length && !ongoing.length && <p className="text-muted">No events scheduled yet.</p>}

      {view === "week" && days.length > 0 && (
        <WeekGrid days={days} categories={categories} now={now} todayKey={todayKey} counts={localCounts} onOpen={setOpenId} />
      )}

      {view === "agenda" && days.length > 0 && (
        <>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
            <button
              type="button"
              onClick={() => setDayFilter(null)}
              className={`chip shrink-0 px-3 py-1 text-xs ${dayFilter === null ? "border-accent bg-accent text-accent-ink" : "text-muted"}`}
            >
              All days
            </button>
            {days.map((d, i) => (
              <button
                key={d.dayKey}
                type="button"
                onClick={() => setDayFilter(dayFilter === d.dayKey ? null : d.dayKey)}
                className={`chip shrink-0 px-3 py-1 text-xs ${
                  dayFilter === d.dayKey ? "border-accent bg-accent text-accent-ink" : "text-muted"
                }`}
              >
                Day {i + 1} · {shortDay(d.items[0].starts_at)}
                {d.dayKey === todayKey && " · Today"}
              </button>
            ))}
          </div>

          {agendaDays.map((day) => (
            <section key={day.dayKey} id={`day-${day.dayKey}`} className="max-w-5xl">
              <h2 className="sticky top-[56px] z-10 -mx-4 mb-2 bg-ink px-4 py-2 text-xl font-semibold">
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
                        <div className="w-24 shrink-0 text-sm font-semibold sm:w-32">
                          {compactRange(e.starts_at, e.ends_at)}
                          {live && <div className="text-accent">Live now</div>}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-lg font-semibold leading-tight">{splitEventTitle(e.title).name}</div>
                          {splitEventTitle(e.title).themed && (
                            <div className="text-sm text-rust-soft">{splitEventTitle(e.title).themed}</div>
                          )}
                          {e.location && <div className="text-sm text-muted">{e.location}</div>}
                          {e.short_description && <p className="text-sm">{e.short_description}</p>}
                          <div className="flex flex-wrap gap-1 pt-1">
                            <CategoryChips names={e.categories} categories={categories} />
                            <EventTags setting={e.setting} alcohol={e.alcohol} />
                          </div>
                          <CaptainList captains={e.captains} compact />
                        </div>
                        {(localCounts[e.id] ?? 0) > 0 && (
                          <div className="shrink-0 text-sm text-muted">{localCounts[e.id]} going</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}

      <EventModal
        event={open}
        categories={categories}
        count={open ? (localCounts[open.id] ?? 0) : 0}
        now={now}
        onClose={() => setOpenId(null)}
        onCount={(id, c) => setNewCounts((prev) => ({ ...prev, [id]: c }))}
      />
    </div>
  );
}

type Placed = {
  event: EventWithCaptains;
  top: number;
  height: number;
  lane: number;
  lanes: number;
  /** Lanes this block covers, including free ones to its right. */
  span: number;
};

/** Side-by-side lanes for overlapping events (classic calendar packing). */
function layoutDay(day: Day): { placed: Placed[]; dayStart: number; maxLanes: number } {
  const dayStart = Date.parse(torontoLocalInputToIso(`${day.dayKey}T00:00`) ?? "");
  const items = day.items
    .map((event) => {
      const start = (Date.parse(event.starts_at) - dayStart) / 60000;
      const end = Math.min((Date.parse(event.ends_at) - dayStart) / 60000, MAX_GRID_MIN);
      return { event, start, end: Math.max(end, start + 15) };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const placed: Placed[] = [];
  let cluster: (Placed & { end: number })[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    for (const p of cluster) {
      const blocking = cluster.filter(
        (o) => o.lane > p.lane && o.top < p.end && o.end > p.top,
      );
      const until = Math.min(laneEnds.length, ...blocking.map((o) => o.lane));
      placed.push({ ...p, lanes: laneEnds.length, span: until - p.lane });
    }
    cluster = [];
    laneEnds = [];
  };
  for (const it of items) {
    if (it.start >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let lane = laneEnds.findIndex((end) => end <= it.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(it.end);
    } else laneEnds[lane] = it.end;
    clusterEnd = Math.max(clusterEnd, it.end);
    cluster.push({ event: it.event, top: it.start, height: it.end - it.start, lane, lanes: 0, span: 1, end: it.end });
  }
  flush();
  return { placed, dayStart, maxLanes: Math.max(1, ...placed.map((p) => p.lanes)) };
}

function WeekGrid({
  days,
  categories,
  now,
  todayKey,
  counts,
  onOpen,
}: {
  days: Day[];
  categories: EventCategory[];
  now: number;
  todayKey: string;
  counts: Record<string, number>;
  onOpen: (id: string) => void;
}) {
  const columns = useMemo(() => days.map((d) => ({ day: d, ...layoutDay(d) })), [days]);
  const allPlaced = columns.flatMap((c) => c.placed);
  const gridStart = Math.floor(Math.min(...allPlaced.map((p) => p.top)) / 60) * 60;
  const gridEnd = Math.min(
    MAX_GRID_MIN,
    Math.ceil(Math.max(...allPlaced.map((p) => p.top + p.height)) / 60) * 60,
  );
  const hours: number[] = [];
  for (let m = gridStart; m < gridEnd; m += 60) hours.push(m);
  const height = (gridEnd - gridStart) * PX_PER_MIN + GRID_PAD;
  const y = (min: number) => (min - gridStart) * PX_PER_MIN + GRID_PAD;
  // Busy days get more width so side-by-side events stay readable.
  const columnRem = (maxLanes: number) => Math.max(11, maxLanes * LANE_MIN_REM);
  const template = columns
    .map((c) => `minmax(${columnRem(c.maxLanes)}rem, ${Math.max(3, c.maxLanes)}fr)`)
    .join(" ");

  return (
    <div className="card max-h-[85vh] overflow-auto">
      <div className="grid min-w-max" style={{ gridTemplateColumns: `3.5rem ${template}` }}>
        {/* Header row */}
        <div className="sticky left-0 top-0 z-30 border-b border-line bg-panel" />
        {columns.map(({ day }, i) => (
          <div
            key={day.dayKey}
            className={`sticky top-0 z-20 border-b border-l border-line bg-panel px-3 py-2 ${
              day.dayKey === todayKey ? "text-accent" : ""
            }`}
          >
            <span className="font-display text-lg font-semibold text-accent">Day {i + 1}</span>
            <span className="ml-2 text-sm text-muted">{shortDay(day.items[0].starts_at)}</span>
          </div>
        ))}

        {/* Hour gutter */}
        <div className="sticky left-0 z-10 bg-panel" style={{ height }}>
          {hours.map((m) => (
            <div
              key={m}
              className="absolute right-1 -translate-y-2 text-xs text-muted"
              style={{ top: y(m) }}
            >
              {hourLabel(m)}
            </div>
          ))}
        </div>

        {/* Day columns */}
        {columns.map(({ day, placed, dayStart, maxLanes }) => {
          const nowMin = (now - dayStart) / 60000;
          const showNow = nowMin >= gridStart && nowMin <= gridEnd;
          return (
            <div key={day.dayKey} className="relative border-l border-line" style={{ height }}>
              {hours.map((m) => (
                <div
                  key={m}
                  className={`absolute inset-x-0 border-t ${m % 1440 === 0 ? "border-rust/50" : "border-line/60"}`}
                  style={{ top: y(m) }}
                />
              ))}
              {showNow && (
                <div
                  className="absolute inset-x-0 z-10 h-0.5 bg-accent"
                  style={{ top: y(nowMin) }}
                  aria-label="Now"
                />
              )}
              {placed.map((p) => {
                const cat = mainCategory(p.event, categories);
                const past = Date.parse(p.event.ends_at) <= now;
                const { name } = splitEventTitle(p.event.title);
                const px = p.height * PX_PER_MIN - 2;
                // Show only the details that fit this block's size.
                const widthRem = (columnRem(maxLanes) * p.span) / p.lanes;
                const narrow = widthRem < 5.5;
                const showTime = px >= 50 && !(narrow && px < 100 && name.length > 18);
                const showPlace = px >= (narrow ? 120 : 75);
                const showText = (widthRem >= 9 && px >= 130) || (widthRem >= 5.5 && px >= 220);
                const showFooter = px >= (narrow ? 190 : 150);
                const going = counts[p.event.id] ?? 0;
                return (
                  <button
                    key={p.event.id}
                    type="button"
                    onClick={() => onOpen(p.event.id)}
                    title={`${p.event.title}, ${formatTimeRange(p.event.starts_at, p.event.ends_at)}`}
                    className={`absolute flex flex-col items-start overflow-hidden rounded-lg px-1.5 py-1 text-left text-[13px] leading-snug hover:brightness-125 ${past ? "opacity-55" : ""}`}
                    style={{
                      top: y(p.top) + 1,
                      height: px,
                      left: `calc(${(p.lane / p.lanes) * 100}% + 2px)`,
                      width: `calc(${(p.span / p.lanes) * 100}% - 4px)`,
                      background: `color-mix(in srgb, ${cat.color} 24%, var(--color-panel-2))`,
                    }}
                  >
                    <span className="w-full shrink-0 font-condensed text-[15px] font-semibold leading-tight [overflow-wrap:anywhere]">
                      {name}
                    </span>
                    {showTime && (
                      <span className="shrink-0" style={{ color: `color-mix(in srgb, ${cat.color} 65%, white)` }}>
                        {compactRange(p.event.starts_at, p.event.ends_at)}
                      </span>
                    )}
                    {showPlace && p.event.location && (
                      <span className="line-clamp-4 w-full shrink-0 text-text/80">{p.event.location}</span>
                    )}
                    {showText && p.event.short_description && (
                      <span className={`mt-1 w-full text-text/70 ${px < 200 ? "line-clamp-2" : "line-clamp-4"}`}>{p.event.short_description}</span>
                    )}
                    {showFooter && (
                      <span className={`mt-auto w-full shrink-0 pt-1 text-text/70 ${narrow ? "text-[11px]" : "text-xs"}`}>
                        {[
                          cat.name,
                          p.event.alcohol === "drinking" && "Alcohol",
                          going > 0 && `${going} going`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
