"use client";

import { useState } from "react";
import { captainApi } from "@/components/captains/api";
import { QuarterHourInput, snapToQuarterHour } from "@/components/captains/QuarterHourInput";
import { ALCOHOL_LABEL, SETTING_LABEL } from "@/components/EventTags";
import { isoToTorontoLocalInput, formatDateTime, torontoLocalInputToIso } from "@/lib/time";
import type { Captain, EventAlcohol, EventCaptainLink, EventCategory, EventRow, EventSetting } from "@/lib/types";

type EventDraft = {
  id: string | null;
  title: string;
  short_description: string;
  long_description: string;
  access_info: string;
  captain_notes: string;
  location: string;
  starts_at: string; // datetime-local (Toronto)
  ends_at: string;
  categories: string[];
  setting: EventSetting;
  alcohol: EventAlcohol;
  captain_ids: string[];
};

const BLANK_EVENT: EventDraft = {
  id: null,
  title: "",
  short_description: "",
  long_description: "",
  access_info: "",
  captain_notes: "",
  location: "",
  starts_at: "",
  ends_at: "",
  categories: [],
  setting: "",
  alcohol: "",
  captain_ids: [],
};

const SETTING_OPTIONS: { value: EventSetting; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "indoor", label: SETTING_LABEL.indoor },
  { value: "outdoor", label: SETTING_LABEL.outdoor },
  { value: "both", label: SETTING_LABEL.both },
];
const ALCOHOL_OPTIONS: { value: EventAlcohol; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "drinking", label: "Drinking" },
  { value: "non_drinking", label: ALCOHOL_LABEL.non_drinking },
];

type CaptainDraft = { id: string | null; name: string; role_label: string; messenger_url: string };
const BLANK_CAPTAIN: CaptainDraft = { id: null, name: "", role_label: "Captain", messenger_url: "" };

export function ScheduleAdmin({
  events,
  categories,
  captains,
  links,
  onChange,
}: {
  events: EventRow[];
  categories: EventCategory[];
  captains: Captain[];
  links: EventCaptainLink[];
  onChange: () => void;
}) {
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [capDraft, setCapDraft] = useState<CaptainDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const captainsFor = (eventId: string) =>
    links.filter((l) => l.event_id === eventId).map((l) => l.captain_id);

  function editEvent(e: EventRow) {
    setDraft({
      id: e.id,
      title: e.title,
      short_description: e.short_description,
      long_description: e.long_description,
      access_info: e.access_info,
      captain_notes: e.captain_notes,
      location: e.location,
      starts_at: snapToQuarterHour(isoToTorontoLocalInput(e.starts_at)),
      ends_at: snapToQuarterHour(isoToTorontoLocalInput(e.ends_at)),
      categories: e.categories,
      setting: e.setting ?? "",
      alcohol: e.alcohol ?? "",
      captain_ids: captainsFor(e.id),
    });
    setError("");
  }

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        ...draft,
        starts_at: torontoLocalInputToIso(draft.starts_at),
        ends_at: torontoLocalInputToIso(draft.ends_at),
      };
      if (draft.id) await captainApi("PATCH", `/api/captains/events/${draft.id}`, body);
      else await captainApi("POST", "/api/captains/events", body);
      setDraft(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent(id: string) {
    if (!confirm("Delete this event? Its RSVPs and captain assignments are deleted too.")) return;
    try {
      await captainApi("DELETE", `/api/captains/events/${id}`);
      if (draft?.id === id) setDraft(null);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function saveCaptain(e: React.FormEvent) {
    e.preventDefault();
    if (!capDraft) return;
    setBusy(true);
    setError("");
    try {
      if (capDraft.id) await captainApi("PATCH", `/api/captains/captains/${capDraft.id}`, capDraft);
      else await captainApi("POST", "/api/captains/captains", capDraft);
      setCapDraft(null);
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCaptain(id: string) {
    if (!confirm("Remove this captain? They'll be unassigned from all events.")) return;
    try {
      await captainApi("DELETE", `/api/captains/captains/${id}`);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  const toggle = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Events ({events.length})</h2>
          <button type="button" className="btn btn-primary text-xs" onClick={() => setDraft({ ...BLANK_EVENT })}>
            + New event
          </button>
        </div>

        {draft && (
          <form onSubmit={saveEvent} className="card space-y-3 border-accent/50 p-4">
            <h3 className="font-semibold">{draft.id ? "Edit event" : "New event"}</h3>
            <div>
              <label>Title</label>
              <input required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-start">Starts (Montréal time)</label>
                <QuarterHourInput id="ev-start" required value={draft.starts_at} onChange={(v) => setDraft({ ...draft, starts_at: v })} />
              </div>
              <div>
                <label htmlFor="ev-end">Ends (Montréal time)</label>
                <QuarterHourInput id="ev-end" required value={draft.ends_at} onChange={(v) => setDraft({ ...draft, ends_at: v })} />
              </div>
            </div>
            <div>
              <label>Location</label>
              <input maxLength={200} value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="e.g. McConnell 437" />
            </div>
            <div>
              <label>Short description (120 chars)</label>
              <input maxLength={120} value={draft.short_description} onChange={(e) => setDraft({ ...draft, short_description: e.target.value })} />
            </div>
            <div>
              <label>Full description</label>
              <textarea rows={3} value={draft.long_description} onChange={(e) => setDraft({ ...draft, long_description: e.target.value })} />
            </div>
            <div>
              <label>Access / what to bring</label>
              <textarea rows={2} value={draft.access_info} onChange={(e) => setDraft({ ...draft, access_info: e.target.value })} />
            </div>
            <div>
              <label>Captain notes (private)</label>
              <textarea rows={2} value={draft.captain_notes} onChange={(e) => setDraft({ ...draft, captain_notes: e.target.value })} />
            </div>
            {categories.length > 0 && (
              <div>
                <label>Categories</label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="chip"
                      style={draft.categories.includes(c.name) ? { borderColor: c.color, color: c.color } : { color: "var(--color-muted)" }}
                      onClick={() => setDraft({ ...draft, categories: toggle(draft.categories, c.name) })}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <fieldset className="space-y-2 rounded-lg border border-line p-3">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-muted">
                Accessibility &amp; Environment
              </legend>
              <Segmented
                label="Setting"
                options={SETTING_OPTIONS}
                value={draft.setting}
                onChange={(v) => setDraft({ ...draft, setting: v })}
              />
              <Segmented
                label="Alcohol presence"
                options={ALCOHOL_OPTIONS}
                value={draft.alcohol}
                onChange={(v) => setDraft({ ...draft, alcohol: v })}
              />
              {draft.alcohol === "drinking" && (
                <p className="text-xs text-rust-soft">Shows an &ldquo;Alcohol will be present&rdquo; notice on the event.</p>
              )}
            </fieldset>
            <div>
              <label>Captains at this event</label>
              {!captains.length ? (
                <p className="text-xs text-muted">Add captains on the right first.</p>
              ) : (
                <div className="grid max-h-48 grid-cols-2 gap-1 overflow-y-auto rounded-lg border border-line p-2 text-sm">
                  {captains.map((c) => (
                    <label key={c.id} className="m-0 flex items-center gap-2 text-sm text-text">
                      <input
                        type="checkbox"
                        checked={draft.captain_ids.includes(c.id)}
                        onChange={() => setDraft({ ...draft, captain_ids: toggle(draft.captain_ids, c.id) })}
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
            {error && <p className="text-sm text-bad">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Save event"}
              </button>
              <button type="button" className="btn" onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <ul className="divide-y divide-line rounded-2xl border border-line bg-panel">
          {events.map((e) => {
            const caps = captainsFor(e.id)
              .map((id) => captains.find((c) => c.id === id)?.name)
              .filter(Boolean);
            return (
              <li key={e.id} className="flex items-start gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{e.title}</div>
                  <div className="text-xs text-muted">
                    {formatDateTime(e.starts_at)} → {formatDateTime(e.ends_at)}
                    {e.location && ` · ${e.location}`}
                  </div>
                  <div className="text-xs text-muted">Captains: {caps.length ? caps.join(", ") : "none"}</div>
                </div>
                <button type="button" className="btn text-xs" onClick={() => editEvent(e)}>
                  Edit
                </button>
                <button type="button" className="btn btn-danger text-xs" onClick={() => deleteEvent(e.id)}>
                  ✕
                </button>
              </li>
            );
          })}
          {!events.length && <li className="p-3 text-sm text-muted">No events yet.</li>}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Captains ({captains.length})</h2>
          <button type="button" className="btn btn-primary text-xs" onClick={() => setCapDraft({ ...BLANK_CAPTAIN })}>
            + Add
          </button>
        </div>
        {capDraft && (
          <form onSubmit={saveCaptain} className="card space-y-2 border-accent/50 p-3">
            <div>
              <label>Name</label>
              <input required maxLength={80} value={capDraft.name} onChange={(e) => setCapDraft({ ...capDraft, name: e.target.value })} />
            </div>
            <div>
              <label>Role</label>
              <input maxLength={60} value={capDraft.role_label} onChange={(e) => setCapDraft({ ...capDraft, role_label: e.target.value })} />
            </div>
            <div>
              <label>Messenger link or handle</label>
              <input required maxLength={200} value={capDraft.messenger_url} onChange={(e) => setCapDraft({ ...capDraft, messenger_url: e.target.value })} placeholder="m.me/name" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary text-xs" disabled={busy}>
                Save
              </button>
              <button type="button" className="btn text-xs" onClick={() => setCapDraft(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        <ul className="divide-y divide-line rounded-2xl border border-line bg-panel text-sm">
          {captains.map((c) => (
            <li key={c.id} className="flex items-center gap-2 p-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.name}</div>
                <div className="truncate text-xs text-muted">
                  {c.role_label} · {c.messenger_url}
                </div>
              </div>
              <button type="button" className="text-xs text-accent" onClick={() => setCapDraft({ ...c })}>
                Edit
              </button>
              <button type="button" className="text-xs text-bad" onClick={() => deleteCaptain(c.id)}>
                ✕
              </button>
            </li>
          ))}
          {!captains.length && <li className="p-3 text-muted">No captains yet.</li>}
        </ul>
      </section>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <div className="mb-1 text-xs text-muted">{label}</div>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value || "none"}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`chip px-3 py-1 ${value === o.value ? "border-accent bg-accent/15 text-accent" : "text-muted"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
