"use client";

import { useMemo, useRef, useState } from "react";
import { captainApi } from "@/components/captains/api";
import { formatDateTime, formatTime, isoToTorontoLocalInput, TORONTO_TZ, torontoLocalInputToIso } from "@/lib/time";
import type { EventRow, ScoreEntry } from "@/lib/types";

type Draft = {
  id: string | null;
  source_label: string;
  /** Empty while the box is blank, so a typed value never gets a leading 0. */
  points: number | "";
  event_id: string;
  note: string;
  awarded_at: string;
};

/** Ad-hoc sources not tied to a scheduled event. */
const MANUAL_SOURCES = ["Scunts", "Mini Minions", "Damn Things", "Coord bonus points"];

const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TORONTO_TZ, weekday: "short", month: "short", day: "numeric" }).format(
    new Date(iso),
  );

const blank = (): Draft => ({
  id: null,
  source_label: "",
  points: "",
  event_id: "",
  note: "",
  awarded_at: isoToTorontoLocalInput(new Date().toISOString()),
});

export function PointsAdmin({
  scores,
  events,
  onChange,
}: {
  scores: ScoreEntry[];
  events: EventRow[];
  onChange: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [mode, setMode] = useState<"event" | "manual">("manual");
  const [busy, setBusy] = useState(false);
  const [eventQuery, setEventQuery] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const pointsRef = useRef<HTMLInputElement>(null);

  const total = scores.reduce((s, e) => s + e.points, 0);
  const eventTitle = new Map(events.map((e) => [e.id, e.title]));
  const pointsByEvent = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of scores) if (s.event_id) m.set(s.event_id, (m.get(s.event_id) ?? 0) + s.points);
    return m;
  }, [scores]);
  const shownEvents = events.filter((e) =>
    e.title.toLowerCase().includes(eventQuery.trim().toLowerCase()),
  );

  function focusForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setTimeout(() => pointsRef.current?.select(), 50);
  }

  function scoreEvent(e: EventRow) {
    setMode("event");
    setDraft({ ...blank(), event_id: e.id, source_label: e.title });
    focusForm();
  }

  function manual(source = "") {
    setMode("manual");
    setDraft({ ...blank(), source_label: source });
    focusForm();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = {
        ...draft,
        event_id: draft.event_id || null,
        awarded_at: torontoLocalInputToIso(draft.awarded_at),
      };
      if (draft.id) await captainApi("PATCH", `/api/captains/scores/${draft.id}`, body);
      else await captainApi("POST", "/api/captains/scores", body);
      setDraft(blank());
      setMode("manual");
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this score entry?")) return;
    try {
      await captainApi("DELETE", `/api/captains/scores/${id}`);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Clickable event list */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Events: click to score</h2>
          <button type="button" className="btn btn-metal shrink-0 text-xs" onClick={() => manual()}>
            + Manual / Bonus Points
          </button>
        </div>
        <input
          type="search"
          placeholder="Filter events…"
          value={eventQuery}
          onChange={(e) => setEventQuery(e.target.value)}
        />
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-panel text-sm">
          {shownEvents.map((e) => {
            const awarded = pointsByEvent.get(e.id);
            const selected = mode === "event" && draft.event_id === e.id && !draft.id;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => scoreEvent(e)}
                  className={`flex w-full items-center gap-3 p-2.5 text-left hover:bg-panel-2 ${selected ? "bg-accent/10" : ""}`}
                >
                  <span className="w-24 shrink-0 text-xs text-muted">
                    {dayLabel(e.starts_at)}
                    <br />
                    {formatTime(e.starts_at)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                  {awarded !== undefined && (
                    <span className={`chip shrink-0 ${awarded < 0 ? "text-bad" : "text-good"}`}>
                      {awarded > 0 ? `+${awarded}` : awarded}
                    </span>
                  )}
                  <span className="shrink-0 text-accent" aria-hidden>
                    +
                  </span>
                </button>
              </li>
            );
          })}
          {!shownEvents.length && <li className="p-3 text-muted">No events.</li>}
        </ul>
      </section>

      {/* Award form */}
      <form ref={formRef} onSubmit={save} className="card h-fit space-y-3 p-4 lg:sticky lg:top-20">
        <h2 className="font-bold">
          {draft.id ? "Edit entry" : mode === "event" && draft.event_id ? "Award event points" : "Manual / bonus points"}
        </h2>
        {mode === "event" && draft.event_id && !draft.id ? (
          <div className="rounded-lg bg-panel-2 p-2 text-sm">
            <div className="text-xs text-muted">Event</div>
            <div className="font-semibold">{eventTitle.get(draft.event_id)}</div>
          </div>
        ) : (
          !draft.id && (
            <div className="flex flex-wrap gap-1.5">
              {MANUAL_SOURCES.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, source_label: src, event_id: "" }))}
                  className={`chip ${draft.source_label === src ? "border-rust bg-rust/15 text-rust-soft" : "text-muted"}`}
                >
                  {src}
                </button>
              ))}
            </div>
          )
        )}
        <div>
          <label htmlFor="pts-source">Source</label>
          <input
            id="pts-source"
            required
            maxLength={120}
            value={draft.source_label}
            onChange={(e) => {
              const v = e.target.value;
              setDraft((d) => ({ ...d, source_label: v }));
            }}
            placeholder="e.g. Tug of war: 1st place"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pts-points">Points (negative ok)</label>
            <input
              id="pts-points"
              ref={pointsRef}
              type="number"
              required
              placeholder="0"
              value={draft.points}
              onChange={(e) => setDraft({ ...draft, points: e.target.value === "" ? "" : Number(e.target.value) })}
            />
          </div>
          <div>
            <label htmlFor="pts-at">Awarded at</label>
            <input
              id="pts-at"
              type="datetime-local"
              value={draft.awarded_at}
              onChange={(e) => setDraft({ ...draft, awarded_at: e.target.value })}
            />
          </div>
        </div>
        {draft.id && (
          <div>
            <label htmlFor="pts-event">Event</label>
            <select
              id="pts-event"
              value={draft.event_id}
              onChange={(e) => setDraft({ ...draft, event_id: e.target.value })}
            >
              <option value="">None</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="pts-note">Note</label>
          <input id="pts-note" maxLength={500} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {draft.id ? "Save" : "Award points"}
          </button>
          {(draft.id || draft.event_id || draft.source_label) && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setDraft(blank());
                setMode("manual");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Entries */}
      <section className="space-y-2 lg:col-span-2 xl:col-span-1">
        <h2 className="font-bold">
          Entries · total <span className="text-accent">{total}</span>
        </h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-panel text-sm">
          {scores.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-2.5">
              <span className={`w-14 shrink-0 text-right font-bold tabular-nums ${s.points < 0 ? "text-bad" : "text-good"}`}>
                {s.points > 0 ? `+${s.points}` : s.points}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate">{s.source_label}</div>
                <div className="truncate text-xs text-muted">
                  {formatDateTime(s.awarded_at)}
                  {s.event_id && eventTitle.get(s.event_id) && ` · ${eventTitle.get(s.event_id)}`}
                  {s.note && ` · ${s.note}`}
                </div>
              </div>
              <button
                type="button"
                className="text-xs text-accent"
                onClick={() => {
                  setMode(s.event_id ? "event" : "manual");
                  setDraft({
                    id: s.id,
                    source_label: s.source_label,
                    points: s.points,
                    event_id: s.event_id ?? "",
                    note: s.note,
                    awarded_at: isoToTorontoLocalInput(s.awarded_at),
                  });
                  focusForm();
                }}
              >
                Edit
              </button>
              <button type="button" className="text-xs text-bad" onClick={() => remove(s.id)}>
                ✕
              </button>
            </li>
          ))}
          {!scores.length && <li className="p-3 text-muted">No entries yet.</li>}
        </ul>
      </section>
    </div>
  );
}
