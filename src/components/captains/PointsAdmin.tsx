"use client";

import { useState } from "react";
import { captainApi } from "@/components/captains/api";
import { formatDateTime, isoToTorontoLocalInput, torontoLocalInputToIso } from "@/lib/time";
import type { EventRow, ScoreEntry } from "@/lib/types";

type Draft = {
  id: string | null;
  source_label: string;
  points: number;
  event_id: string;
  note: string;
  awarded_at: string;
};

const blank = (): Draft => ({
  id: null,
  source_label: "",
  points: 0,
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
  const [busy, setBusy] = useState(false);
  const total = scores.reduce((s, e) => s + e.points, 0);
  const eventTitle = new Map(events.map((e) => [e.id, e.title]));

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
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <form onSubmit={save} className="card h-fit space-y-3 p-4">
        <h2 className="font-bold">{draft.id ? "Edit entry" : "Add points"}</h2>
        <div>
          <label>Source</label>
          <input
            required
            maxLength={120}
            value={draft.source_label}
            onChange={(e) => {
              const v = e.target.value;
              setDraft((d) => ({ ...d, source_label: v }));
            }}
            placeholder="e.g. Tug of war — 1st place"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label>Points (negative ok)</label>
            <input type="number" required value={draft.points} onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })} />
          </div>
          <div>
            <label>Awarded at</label>
            <input type="datetime-local" value={draft.awarded_at} onChange={(e) => setDraft({ ...draft, awarded_at: e.target.value })} />
          </div>
        </div>
        <div>
          <label>Event (optional)</label>
          <select
            value={draft.event_id}
            onChange={(e) => {
              const id = e.target.value;
              setDraft((d) => ({
                ...d,
                event_id: id,
                source_label: d.source_label || (eventTitle.get(id) ?? ""),
              }));
            }}
          >
            <option value="">— None —</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Note</label>
          <input maxLength={500} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {draft.id ? "Save" : "Add"}
          </button>
          {draft.id && (
            <button type="button" className="btn" onClick={() => setDraft(blank())}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="space-y-2">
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
                onClick={() =>
                  setDraft({
                    id: s.id,
                    source_label: s.source_label,
                    points: s.points,
                    event_id: s.event_id ?? "",
                    note: s.note,
                    awarded_at: isoToTorontoLocalInput(s.awarded_at),
                  })
                }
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
