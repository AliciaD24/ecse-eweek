"use client";

import { useState } from "react";
import { prepareMedia, uploadToR2, type UploadedMedia } from "@/lib/media-client";
import { MAX_IMAGE_MB, MAX_VIDEO_MB } from "@/lib/media-limits";
import { useParticipantProfile } from "@/lib/participant";
import type { ScuntPrompt, ScuntSubmission } from "@/lib/types";

const MAX_FILES = 6;

export function SubmitScuntForm({
  prompt,
  onDone,
}: {
  prompt: ScuntPrompt;
  onDone: (submission: ScuntSubmission) => void;
}) {
  const [profile, saveProfile] = useParticipantProfile();
  const [name, setName] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [externalUrl, setExternalUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ label: string; fraction: number | null } | null>(null);
  const [error, setError] = useState("");

  const nameValue = name ?? profile.participant_name;
  const codeValue = code ?? profile.team_access_code;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!files.length && !externalUrl.trim()) {
      setError("Attach a photo/video or paste a Drive/YouTube link.");
      return;
    }
    setBusy(true);
    try {
      const uploaded: UploadedMedia[] = [];
      for (const [i, file] of files.entries()) {
        const step = files.length > 1 ? ` (${i + 1}/${files.length})` : "";
        const prepared = await prepareMedia(file, (label, fraction) =>
          setProgress({ label: label + step, fraction }),
        );
        uploaded.push(
          await uploadToR2(
            "/api/scunts/upload-url",
            prepared.file,
            { accessCode: codeValue, honeypot },
            (label, fraction) => setProgress({ label: label + step, fraction }),
          ),
        );
      }
      setProgress({ label: "Saving submission", fraction: null });
      const res = await fetch("/api/scunts/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_id: prompt.id,
          submitter_name: nameValue,
          caption,
          external_url: externalUrl.trim(),
          media_keys: uploaded.map((u) => u.key),
          accessCode: codeValue,
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { submission?: ScuntSubmission; error?: string };
      if (!res.ok || !data.submission) throw new Error(data.error ?? "Submission failed.");
      saveProfile({ participant_name: nameValue.trim(), team_access_code: codeValue.trim() });
      onDone(data.submission);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="rounded-lg bg-panel-2 p-3 text-sm">
        <span className="mr-2 font-mono font-bold text-accent">{prompt.code}</span>
        {prompt.text}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="scunt-name">Your name</label>
          <input
            id="scunt-name"
            required
            maxLength={80}
            value={nameValue}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="scunt-code">Team access code</label>
          <input
            id="scunt-code"
            required
            autoCapitalize="off"
            autoCorrect="off"
            value={codeValue}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label htmlFor="scunt-files">Photos / videos (up to {MAX_FILES})</label>
        <input
          id="scunt-files"
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, MAX_FILES))}
          aria-describedby="scunt-size-limit"
        />
        <p
          id="scunt-size-limit"
          className="mt-1.5 rounded-md border border-warn/40 bg-warn/10 px-2 py-1 text-xs font-semibold text-warn"
        >
          Max file size: {MAX_IMAGE_MB} MB per photo, {MAX_VIDEO_MB} MB per video (after compression). For
          longer videos, paste a Google Drive or YouTube link below.
        </p>
        <p className="mt-1 text-xs text-muted">
          Photos are shrunk to 1600px JPEG, videos to 1080p MP4 or smaller on your phone before upload.
        </p>
      </div>
      <div>
        <label htmlFor="scunt-url">…or a link for long videos (Google Drive / YouTube)</label>
        <input
          id="scunt-url"
          type="url"
          inputMode="url"
          placeholder="https://drive.google.com/…"
          value={externalUrl}
          onChange={(e) => setExternalUrl(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="scunt-caption">Caption (optional)</label>
        <input
          id="scunt-caption"
          maxLength={200}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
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
      {progress && (
        <div className="text-sm">
          <div className="mb-1 text-muted">
            {progress.label}
            {progress.fraction !== null && ` · ${Math.round(progress.fraction * 100)}%`}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-panel-2">
            <div
              className={`h-full bg-accent ${progress.fraction === null ? "w-1/3 animate-pulse" : ""}`}
              style={progress.fraction !== null ? { width: `${progress.fraction * 100}%` } : undefined}
            />
          </div>
        </div>
      )}
      {error && <p className="text-sm text-bad">{error}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Working…" : "Submit proof"}
      </button>
    </form>
  );
}
