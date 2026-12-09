"use client";

import { useState } from "react";
import { captainApi } from "@/components/captains/api";
import { STATUS_META } from "@/components/DeliverablesTracker";
import { formatDateTime, isoToTorontoLocalInput, torontoLocalInputToIso } from "@/lib/time";
import { DELIVERABLE_STATUSES, type AppSettings, type Deliverable, type DeliverableStatus } from "@/lib/types";

type Draft = {
  id: string | null;
  title: string;
  description: string;
  status: DeliverableStatus;
  due_at: string;
  owner_note: string;
  sort_order: number;
};

const BLANK: Draft = {
  id: null,
  title: "",
  description: "",
  status: "in_progress",
  due_at: "",
  owner_note: "",
  sort_order: 0,
};

export function DeliverablesAdmin({
  deliverables,
  settings,
  onChange,
}: {
  deliverables: Deliverable[];
  settings: AppSettings | null;
  onChange: () => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deadline, setDeadline] = useState(isoToTorontoLocalInput(settings?.scunts_closes_at));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function saveDeadline(clear = false) {
    setBusy(true);
    setMsg("");
    try {
      await captainApi("PATCH", "/api/captains/settings", {
        scunts_closes_at: clear ? null : torontoLocalInputToIso(deadline),
      });
      if (clear) setDeadline("");
      setMsg("Deadline saved.");
      onChange();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      const body = { ...draft, due_at: torontoLocalInputToIso(draft.due_at) };
      if (draft.id) await captainApi("PATCH", `/api/captains/deliverables/${draft.id}`, body);
      else await captainApi("POST", "/api/captains/deliverables", body);
      setDraft(null);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function quickStatus(id: string, status: DeliverableStatus) {
    try {
      await captainApi("PATCH", `/api/captains/deliverables/${id}`, { status });
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this deliverable?")) return;
    try {
      await captainApi("DELETE", `/api/captains/deliverables/${id}`);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Scunts deadline</h2>
        <p className="text-xs text-muted">
          Currently: {settings?.scunts_closes_at ? formatDateTime(settings.scunts_closes_at) : "not set (open)"}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          <button type="button" className="btn btn-primary shrink-0" disabled={busy || !deadline} onClick={() => saveDeadline()}>
            Save deadline
          </button>
          <button type="button" className="btn shrink-0" disabled={busy} onClick={() => saveDeadline(true)}>
            Clear
          </button>
        </div>
        {msg && <p className="text-xs text-muted">{msg}</p>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Ongoing deliverables</h2>
          <button type="button" className="btn btn-primary text-xs" onClick={() => setDraft({ ...BLANK, sort_order: deliverables.length })}>
            + New
          </button>
        </div>

        {draft && (
          <form onSubmit={save} className="card space-y-3 border-accent/50 p-4">
            <div>
              <label>Title</label>
              <input required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div>
              <label>Description</label>
              <input maxLength={300} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label>Status</label>
                <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as DeliverableStatus })}>
                  {DELIVERABLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Due (Montréal time)</label>
                <input type="datetime-local" value={draft.due_at} onChange={(e) => setDraft({ ...draft, due_at: e.target.value })} />
              </div>
              <div>
                <label>Sort order</label>
                <input type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <label>Owner / note</label>
              <input maxLength={120} value={draft.owner_note} onChange={(e) => setDraft({ ...draft, owner_note: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Save
              </button>
              <button type="button" className="btn" onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <ul className="space-y-2">
          {deliverables.map((d) => (
            <li key={d.id} className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{d.title}</div>
                <div className="text-xs text-muted">
                  {d.due_at ? `Due ${formatDateTime(d.due_at)}` : "No due date"}
                  {d.owner_note && ` · ${d.owner_note}`}
                </div>
              </div>
              <select
                className="sm:w-40"
                value={d.status}
                onChange={(e) => quickStatus(d.id, e.target.value as DeliverableStatus)}
              >
                {DELIVERABLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn text-xs"
                  onClick={() =>
                    setDraft({
                      id: d.id,
                      title: d.title,
                      description: d.description,
                      status: d.status,
                      due_at: isoToTorontoLocalInput(d.due_at),
                      owner_note: d.owner_note,
                      sort_order: d.sort_order,
                    })
                  }
                >
                  Edit
                </button>
                <button type="button" className="btn btn-danger text-xs" onClick={() => remove(d.id)}>
                  ✕
                </button>
              </div>
            </li>
          ))}
          {!deliverables.length && <li className="text-sm text-muted">No deliverables yet.</li>}
        </ul>
      </section>
    </div>
  );
}
