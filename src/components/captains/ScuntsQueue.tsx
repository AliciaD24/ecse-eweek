"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { captainApi } from "@/components/captains/api";
import { formatDateTime } from "@/lib/time";
import { SUBMISSION_STATUSES, type ScuntPrompt, type ScuntSubmission, type SubmissionStatus } from "@/lib/types";

const STATUS_STYLE: Record<SubmissionStatus, string> = {
  pending: "text-info border-info/40",
  approved: "text-good border-good/40",
  sent_to_coords: "text-accent border-accent/40",
  rejected: "text-bad border-bad/40",
};

export function ScuntsQueue({ prompts }: { prompts: ScuntPrompt[] }) {
  const [status, setStatus] = useState<string>("pending");
  const [taskId, setTaskId] = useState<string>("");
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<{ key: string; items: ScuntSubmission[]; error: string }>({
    key: "",
    items: [],
    error: "",
  });
  const [zipState, setZipState] = useState("");
  const [zippedIds, setZippedIds] = useState<string[]>([]);

  const promptById = useMemo(() => new Map(prompts.map((p) => [p.id, p])), [prompts]);

  const queryKey = `${status}|${taskId}|${reloadToken}`;
  const loading = result.key !== queryKey;
  const items = result.items;
  const error = result.error;
  const setItems = (fn: (prev: ScuntSubmission[]) => ScuntSubmission[]) =>
    setResult((r) => ({ ...r, items: fn(r.items) }));
  const load = useCallback(() => setReloadToken((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (taskId) qs.set("task_id", taskId);
    captainApi<{ submissions: ScuntSubmission[] }>("GET", `/api/captains/submissions?${qs}`)
      .then((d) => !cancelled && setResult({ key: queryKey, items: d.submissions, error: "" }))
      .catch(
        (err) =>
          !cancelled &&
          setResult((r) => ({
            key: queryKey,
            items: r.items,
            error: err instanceof Error ? err.message : "Failed to load.",
          })),
      );
    return () => {
      cancelled = true;
    };
  }, [status, taskId, queryKey]);

  async function patch(id: string, body: Partial<ScuntSubmission>) {
    try {
      const { submission } = await captainApi<{ submission: ScuntSubmission }>(
        "PATCH",
        `/api/captains/submissions/${id}`,
        body,
      );
      setItems((prev) =>
        prev
          .map((s) => (s.id === id ? submission : s))
          .filter((s) => !status || s.status === status),
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this submission and its media permanently? This can't be undone.")) return;
    try {
      await captainApi("DELETE", `/api/captains/submissions/${id}`);
      setItems((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function downloadZip() {
    const targets = items.filter((s) => s.media.length > 0);
    if (!targets.length) return;
    setZipState("Preparing…");
    setZippedIds([]);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const links: string[] = [];
      let done = 0;
      for (const s of targets) {
        const { files } = await captainApi<{ files: { fileName: string; url: string }[] }>(
          "GET",
          `/api/captains/submissions/${s.id}/download?format=json`,
        );
        for (const f of files) {
          const res = await fetch(f.url);
          if (!res.ok) throw new Error(`Couldn't fetch ${f.fileName} (check R2 CORS allows GET).`);
          zip.file(f.fileName, await res.blob());
        }
        if (s.external_url) {
          const p = s.task_id ? promptById.get(s.task_id) : undefined;
          links.push(`${p?.code ?? "NOPROMPT"}\t${s.submitter_name}\t${s.external_url}`);
        }
        done += 1;
        setZipState(`Fetched ${done}/${targets.length}…`);
      }
      const linkOnly = items.filter((s) => !s.media.length && s.external_url);
      for (const s of linkOnly) {
        const p = s.task_id ? promptById.get(s.task_id) : undefined;
        links.push(`${p?.code ?? "NOPROMPT"}\t${s.submitter_name}\t${s.external_url}`);
      }
      if (links.length) zip.file("external_links.tsv", `code\tsubmitter\turl\n${links.join("\n")}\n`);
      setZipState("Zipping…");
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `ecse-scunts-${status || "all"}-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setZippedIds(items.map((s) => s.id));
      setZipState("");
    } catch (err) {
      setZipState("");
      alert(err instanceof Error ? err.message : "Zip failed.");
    }
  }

  async function markSent() {
    for (const id of zippedIds) {
      await captainApi("PATCH", `/api/captains/submissions/${id}`, { status: "sent_to_coords" }).catch(() => undefined);
    }
    setZippedIds([]);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="q-status">Status</label>
          <select id="q-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {SUBMISSION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label htmlFor="q-prompt">Prompt</label>
          <select id="q-prompt" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">All prompts</option>
            {prompts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.text.slice(0, 60)}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn" onClick={load} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-primary text-xs"
          onClick={downloadZip}
          disabled={!items.length || Boolean(zipState)}
        >
          ⬇ Download {items.length} shown as .zip
        </button>
        {zipState && <span className="text-xs text-muted">{zipState}</span>}
        {zippedIds.length > 0 && (
          <button type="button" className="btn text-xs" onClick={markSent}>
            Mark these {zippedIds.length} as sent to coords
          </button>
        )}
        <span className="text-xs text-muted">
          Files are named &lt;PromptCode&gt;_&lt;SubmitterName&gt;.&lt;ext&gt;
        </span>
      </div>

      {error && <p className="text-sm text-bad">{error}</p>}
      {!loading && !items.length && <p className="text-sm text-muted">Queue is empty.</p>}

      <ul className="space-y-3">
        {items.map((s) => {
          const p = s.task_id ? promptById.get(s.task_id) : undefined;
          return (
            <li key={s.id} className="card space-y-3 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="mr-2 font-mono font-bold text-accent">{p?.code ?? "—"}</span>
                  <span className="font-semibold">{s.submitter_name}</span>
                  <div className="text-xs text-muted">
                    {formatDateTime(s.created_at)}
                    {p && ` · ${p.text.slice(0, 80)}`}
                  </div>
                </div>
                <span className={`chip ${STATUS_STYLE[s.status]}`}>{s.status.replace(/_/g, " ")}</span>
              </div>

              {s.caption && <p className="text-sm">“{s.caption}”</p>}

              <div className="flex flex-wrap gap-2">
                {s.media.map((m, i) => (
                  <div key={m.key} className="w-24">
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-lg bg-black">
                      {m.kind === "video" ? (
                        <video src={`${m.url}#t=0.1`} muted preload="metadata" className="h-full w-full object-cover" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </a>
                    <a href={`/api/captains/submissions/${s.id}/download?i=${i}`} className="link mt-1 block text-center text-xs">
                      ⬇ file {s.media.length > 1 ? i + 1 : ""}
                    </a>
                  </div>
                ))}
                {s.external_url && (
                  <a href={s.external_url} target="_blank" rel="noopener noreferrer" className="btn h-fit text-xs">
                    ▶ External link
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {SUBMISSION_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`chip ${s.status === st ? STATUS_STYLE[st] : "text-muted"}`}
                    onClick={() => patch(s.id, { status: st })}
                  >
                    {st.replace(/_/g, " ")}
                  </button>
                ))}
                <label className="ml-auto flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={s.is_peak} onChange={(e) => patch(s.id, { is_peak: e.target.checked })} />
                  ★ Peak
                </label>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="number"
                  min={0}
                  defaultValue={s.points_awarded}
                  aria-label="Points awarded"
                  className="sm:w-28"
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (v !== s.points_awarded) void patch(s.id, { points_awarded: v });
                  }}
                />
                <input
                  defaultValue={s.review_comment}
                  placeholder="Review comment (captains only)"
                  maxLength={500}
                  onBlur={(e) => {
                    if (e.target.value !== s.review_comment) void patch(s.id, { review_comment: e.target.value });
                  }}
                />
                <button type="button" className="btn btn-danger text-xs" onClick={() => remove(s.id)}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
