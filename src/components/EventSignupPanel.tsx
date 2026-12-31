"use client";

import { useState } from "react";
import { useParticipantProfile } from "@/lib/participant";

/**
 * One-field RSVP (name only). The response contains nothing but the public
 * RSVP count; the roster itself is only visible in /captains.
 */
export function EventSignupPanel({
  eventId,
  initialCount,
  ended,
  onCount,
}: {
  eventId: string;
  initialCount: number;
  ended: boolean;
  onCount?: (count: number) => void;
}) {
  const [profile, saveProfile] = useParticipantProfile();
  const [name, setName] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [count, setCount] = useState(initialCount);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  // Fields fall back to the cached profile until the user edits them.
  const nameValue = name ?? profile.participant_name;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setMessage("");
    try {
      const res = await fetch(`/api/events/${eventId}/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participant_name: nameValue,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as {
        count?: number;
        alreadySignedUp?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Sign-up failed.");
      saveProfile({ participant_name: nameValue.trim() });
      setCount(data.count ?? count);
      onCount?.(data.count ?? count);
      setState("done");
      setMessage(
        data.alreadySignedUp
          ? "You're already on the list."
          : "You're in! See you there.",
      );
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Sign-up failed.");
    }
  }

  return (
    <section className="rounded-xl border border-line bg-panel-2 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">Sign up</h3>
        <span className="chip border-accent/40 text-accent">
          {count} going
        </span>
      </div>
      {ended ? (
        <p className="text-sm text-muted">This event has ended.</p>
      ) : (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={`name-${eventId}`}>Your full name</label>
          <div className="flex gap-2">
            <input
              id={`name-${eventId}`}
              required
              maxLength={80}
              autoComplete="name"
              value={nameValue}
              onChange={(e) => setName(e.target.value)}
              className="min-w-0 flex-1"
            />
            <button type="submit" className="btn btn-primary shrink-0" disabled={state === "sending" || state === "done"}>
              {state === "sending" ? "…" : state === "done" ? "✓ In" : "I'm in"}
            </button>
          </div>
          <p className="text-xs text-muted">Only captains see the list of names.</p>
          {/* Honeypot: hidden from humans */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="!hidden"
            aria-hidden
          />
          {message && (
            <p className={`text-sm ${state === "error" ? "text-bad" : "text-good"}`}>{message}</p>
          )}
        </form>
      )}
    </section>
  );
}
