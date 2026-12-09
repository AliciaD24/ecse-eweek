"use client";

import { useEffect, useState } from "react";
import { captainApi, csvEscape, downloadText } from "@/components/captains/api";
import { messengerUrl } from "@/lib/messenger";
import { formatDateTime } from "@/lib/time";
import type { EventRow, EventSignup } from "@/lib/types";

export function Rosters({ events, counts }: { events: EventRow[]; counts: Record<string, number> }) {
  const [eventId, setEventId] = useState(() => {
    const now = Date.now();
    return events.find((e) => Date.parse(e.ends_at) > now)?.id ?? events[0]?.id ?? "";
  });
  const [result, setResult] = useState<{ forId: string; signups: EventSignup[]; error: string }>({
    forId: "",
    signups: [],
    error: "",
  });
  const [copied, setCopied] = useState(false);

  const event = events.find((e) => e.id === eventId);
  const loading = Boolean(eventId) && result.forId !== eventId;
  const signups = result.forId === eventId ? result.signups : [];
  const error = result.forId === eventId ? result.error : "";
  const setSignups = (fn: (prev: EventSignup[]) => EventSignup[]) =>
    setResult((r) => ({ ...r, signups: fn(r.signups) }));

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    captainApi<{ signups: EventSignup[] }>("GET", `/api/captains/signups?event_id=${eventId}`)
      .then((d) => !cancelled && setResult({ forId: eventId, signups: d.signups, error: "" }))
      .catch(
        (err) =>
          !cancelled &&
          setResult({
            forId: eventId,
            signups: [],
            error: err instanceof Error ? err.message : "Failed to load.",
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  async function copyList() {
    const text = signups
      .map((s) => `${s.participant_name} — ${messengerUrl(s.messenger_handle)}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function exportCsv() {
    const header = ["participant_name", "messenger_handle", "messenger_link", "signed_up_at"];
    const rows = signups.map((s) =>
      [s.participant_name, s.messenger_handle, messengerUrl(s.messenger_handle), s.created_at]
        .map(csvEscape)
        .join(","),
    );
    const slug = (event?.title ?? "event").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();
    downloadText(`roster-${slug}.csv`, [header.join(","), ...rows].join("\n") + "\n", "text/csv");
  }

  async function remove(id: string) {
    if (!confirm("Remove this RSVP?")) return;
    try {
      await captainApi("DELETE", `/api/captains/signups/${id}`);
      setSignups((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  if (!events.length) return <p className="text-sm text-muted">No events yet.</p>;

  return (
    <div className="space-y-4">
      <div className="card p-3">
        <label htmlFor="roster-event">Event</label>
        <select id="roster-event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {formatDateTime(e.starts_at)} — {e.title} ({counts[e.id] ?? 0})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary text-xs" onClick={copyList} disabled={!signups.length}>
          {copied ? "Copied!" : "Copy Messenger List"}
        </button>
        <button type="button" className="btn text-xs" onClick={exportCsv} disabled={!signups.length}>
          Export CSV
        </button>
        <span className="self-center text-xs text-muted">{signups.length} RSVPs</span>
      </div>

      {error && <p className="text-sm text-bad">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !signups.length ? (
        <p className="text-sm text-muted">No RSVPs yet.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="p-2">#</th>
                <th className="p-2">Name</th>
                <th className="p-2">Messenger</th>
                <th className="p-2">Signed up</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {signups.map((s, i) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="p-2 text-muted">{i + 1}</td>
                  <td className="p-2 font-medium">{s.participant_name}</td>
                  <td className="p-2">
                    <a className="link" href={messengerUrl(s.messenger_handle)} target="_blank" rel="noopener noreferrer">
                      {s.messenger_handle}
                    </a>
                  </td>
                  <td className="p-2 text-muted">{formatDateTime(s.created_at)}</td>
                  <td className="p-2 text-right">
                    <button type="button" className="text-xs text-bad" onClick={() => remove(s.id)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
