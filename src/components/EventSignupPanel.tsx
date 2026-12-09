"use client";

import { useState } from "react";
import { useParticipantProfile } from "@/lib/participant";

/**
 * Two-field RSVP. Messenger handles are written server-side only; the response
 * contains nothing but the public RSVP count.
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
  const [handle, setHandle] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [count, setCount] = useState(initialCount);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  // Fields fall back to the cached profile until the user edits them.
  const nameValue = name ?? profile.participant_name;
  const handleValue = handle ?? profile.messenger_handle;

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
          messenger_handle: handleValue,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as {
        count?: number;
        alreadySignedUp?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Sign-up failed.");
      saveProfile({
        participant_name: nameValue.trim(),
        messenger_handle: handleValue.trim(),
      });
      setCount(data.count ?? count);
      onCount?.(data.count ?? count);
      setState("done");
      setMessage(
        data.alreadySignedUp
          ? "You were already on the list — details updated."
          : "You're in! A captain may message you on Messenger.",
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
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label htmlFor={`name-${eventId}`}>Full name</label>
            <input
              id={`name-${eventId}`}
              required
              maxLength={80}
              autoComplete="name"
              value={nameValue}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor={`handle-${eventId}`}>
              Facebook Messenger profile link or handle
            </label>
            <input
              id={`handle-${eventId}`}
              required
              maxLength={180}
              placeholder="m.me/your.name or facebook.com/your.name"
              value={handleValue}
              onChange={(e) => setHandle(e.target.value)}
            />
            <p className="mt-1 text-xs text-muted">
              Only visible to E-Week captains, never shown publicly.
            </p>
          </div>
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
          <button type="submit" className="btn btn-primary w-full" disabled={state === "sending"}>
            {state === "sending" ? "Signing up…" : state === "done" ? "Update my RSVP" : "I'm in"}
          </button>
          {message && (
            <p className={`text-sm ${state === "error" ? "text-bad" : "text-good"}`}>{message}</p>
          )}
        </form>
      )}
    </section>
  );
}
