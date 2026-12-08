"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { prepareMedia, uploadToR2 } from "@/lib/media-client";
import { useParticipantProfile } from "@/lib/participant";
import { formatDateTime } from "@/lib/time";
import type { EventRow, GalleryItem } from "@/lib/types";

type EventLite = Pick<EventRow, "id" | "title" | "starts_at">;

export function GalleryView({
  items: initialItems,
  events,
}: {
  items: GalleryItem[];
  events: EventLite[];
}) {
  const [items, setItems] = useState(initialItems);
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewing, setViewing] = useState<GalleryItem | null>(null);

  const eventTitle = useMemo(() => new Map(events.map((e) => [e.id, e.title])), [events]);
  const visible =
    eventFilter === "all"
      ? items
      : eventFilter === "none"
        ? items.filter((i) => !i.event_id)
        : items.filter((i) => i.event_id === eventFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
          <option value="all">All events ({items.length})</option>
          <option value="none">Untagged</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary shrink-0" onClick={() => setUploadOpen(true)}>
          + Upload photos / clips
        </button>
      </div>

      {!visible.length ? (
        <p className="py-10 text-center text-muted">No photos yet. Start the dump!</p>
      ) : (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewing(item)}
              className="group relative aspect-square overflow-hidden rounded-lg bg-panel"
            >
              {item.kind === "video" ? (
                <>
                  <video
                    src={`${item.media_url}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 text-xs">▶</span>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.media_url}
                  alt={item.caption || `Photo by ${item.uploader_name}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
              )}
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-2 pb-1 pt-4 text-left text-[11px]">
                {item.uploader_name}
              </span>
            </button>
          ))}
        </div>
      )}

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.caption || "Photo dump"} wide>
        {viewing && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl bg-black">
              {viewing.kind === "video" ? (
                <video src={viewing.media_url} controls autoPlay playsInline className="max-h-[65dvh] w-full object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={viewing.media_url} alt={viewing.caption || "Photo"} className="max-h-[65dvh] w-full object-contain" />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <div className="font-semibold">{viewing.uploader_name}</div>
                <div className="text-xs text-muted">
                  {viewing.event_id && eventTitle.get(viewing.event_id)
                    ? `${eventTitle.get(viewing.event_id)} · `
                    : ""}
                  {formatDateTime(viewing.created_at)}
                </div>
              </div>
              <a href={`/api/gallery/${viewing.id}/download`} className="btn btn-primary" download>
                ⬇ Download
              </a>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Add to the photo dump">
        {uploadOpen && (
          <GalleryUploadForm
            events={events}
            defaultEventId={eventFilter !== "all" && eventFilter !== "none" ? eventFilter : ""}
            onDone={(newItems) => {
              setItems((prev) => [...newItems, ...prev]);
              setUploadOpen(false);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function GalleryUploadForm({
  events,
  defaultEventId,
  onDone,
}: {
  events: EventLite[];
  defaultEventId: string;
  onDone: (items: GalleryItem[]) => void;
}) {
  const [profile, saveProfile] = useParticipantProfile();
  const [name, setName] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [eventId, setEventId] = useState(defaultEventId);
  const [caption, setCaption] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const nameValue = name ?? profile.participant_name;
  const codeValue = code ?? profile.team_access_code;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) {
      setError("Pick at least one photo or clip.");
      return;
    }
    setBusy(true);
    setError("");
    const keys: string[] = [];
    const failures: string[] = [];
    try {
      for (const [i, file] of files.entries()) {
        const step = `${i + 1}/${files.length}`;
        try {
          const prepared = await prepareMedia(file, (label, f) =>
            setStatus(`${label} ${step}${f !== null ? ` · ${Math.round(f * 100)}%` : ""}`),
          );
          const up = await uploadToR2(
            "/api/gallery/upload-url",
            prepared.file,
            { accessCode: codeValue, honeypot },
            (label, f) => setStatus(`${label} ${step}${f !== null ? ` · ${Math.round(f * 100)}%` : ""}`),
          );
          keys.push(up.key);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "failed";
          // A bad access code will fail every file: stop early.
          if (/access code/i.test(msg)) throw err;
          failures.push(`${file.name}: ${msg}`);
        }
      }
      if (!keys.length) throw new Error(failures.join("\n") || "Nothing uploaded.");
      setStatus("Saving…");
      const res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploader_name: nameValue,
          caption,
          event_id: eventId || null,
          media_keys: keys,
          accessCode: codeValue,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { items?: GalleryItem[]; error?: string };
      if (!res.ok || !data.items) throw new Error(data.error ?? "Upload failed.");
      saveProfile({ participant_name: nameValue.trim(), team_access_code: codeValue.trim() });
      if (failures.length) alert(`Some files were skipped:\n${failures.join("\n")}`);
      onDone(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="g-name">Your name</label>
          <input id="g-name" required maxLength={80} value={nameValue} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="g-code">Team access code</label>
          <input
            id="g-code"
            required
            autoCapitalize="off"
            autoCorrect="off"
            value={codeValue}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label htmlFor="g-event">Event</label>
        <select id="g-event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">— No specific event —</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="g-files">Photos / clips (up to 20)</label>
        <input
          id="g-files"
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 20))}
        />
      </div>
      <div>
        <label htmlFor="g-caption">Caption (optional)</label>
        <input id="g-caption" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
      </div>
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
      {status && <p className="text-sm text-muted">{status}</p>}
      {error && <p className="whitespace-pre-line text-sm text-bad">{error}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Uploading…" : `Upload ${files.length || ""}`.trim()}
      </button>
    </form>
  );
}
