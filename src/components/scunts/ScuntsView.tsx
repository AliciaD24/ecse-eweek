"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/Modal";
import { ProofMedia } from "@/components/ProofMedia";
import { DeadlineBar } from "@/components/scunts/DeadlineBar";
import { MissionList } from "@/components/scunts/MissionList";
import { SubmitScuntForm } from "@/components/scunts/SubmitScuntForm";
import { SUBMISSION_STATUS_STYLE } from "@/lib/status-style";
import { formatDateTime } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import type { ScuntPrompt, ScuntSubmission } from "@/lib/types";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending review",
  approved: "Approved",
  sent_to_coords: "Sent to coords",
};

export function ScuntsView({
  prompts,
  submissions: initialSubmissions,
  closesAt,
  serverNow,
}: {
  prompts: ScuntPrompt[];
  submissions: ScuntSubmission[];
  closesAt: string | null;
  serverNow: number;
}) {
  const now = useNow(serverNow, 1000);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [active, setActive] = useState<ScuntPrompt | null>(null);
  const [feedFilter, setFeedFilter] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [tab, setTab] = useState<"prompts" | "feed">("prompts");

  const closed = closesAt ? Date.parse(closesAt) <= now : false;
  const promptById = useMemo(() => new Map(prompts.map((p) => [p.id, p])), [prompts]);

  const submissionCounts = useMemo(() => {
    const out: Record<string, number> = {};
    submissions.forEach((s) => {
      if (s.task_id) out[s.task_id] = (out[s.task_id] ?? 0) + 1;
    });
    return out;
  }, [submissions]);

  const leaderboard = useMemo(() => {
    const map = new Map<string, { name: string; count: number; peaks: number }>();
    submissions.forEach((s) => {
      const key = s.submitter_name.trim().toLowerCase();
      const row = map.get(key) ?? { name: s.submitter_name.trim(), count: 0, peaks: 0 };
      row.count += 1;
      if (s.is_peak) row.peaks += 1;
      map.set(key, row);
    });
    return [...map.values()].sort((a, b) => b.count - a.count || b.peaks - a.peaks).slice(0, 5);
  }, [submissions]);

  const feed = feedFilter ? submissions.filter((s) => s.task_id === feedFilter) : submissions;

  return (
    <div className="space-y-5">
      <DeadlineBar closesAt={closesAt} now={now} />

      {toast && (
        <div className="rounded-lg border border-good/40 px-3 py-2 text-sm text-good">{toast}</div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              className={`btn ${tab === "prompts" ? "btn-primary" : ""}`}
              onClick={() => setTab("prompts")}
            >
              Prompts ({prompts.length})
            </button>
            <button
              type="button"
              className={`btn ${tab === "feed" ? "btn-primary" : ""}`}
              onClick={() => setTab("feed")}
            >
              Submissions ({submissions.length})
            </button>
          </div>

          {tab === "prompts" ? (
            <MissionList
              prompts={prompts}
              submissionCounts={submissionCounts}
              closed={closed}
              onSubmit={setActive}
              onViewFeed={(p) => {
                setFeedFilter(p.id);
                setTab("feed");
              }}
            />
          ) : (
            <section className="space-y-3">
              {feedFilter && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted">Showing</span>
                  <span className="font-mono font-bold text-accent">
                    {promptById.get(feedFilter)?.code}
                  </span>
                  <button type="button" className="link" onClick={() => setFeedFilter(null)}>
                    show all
                  </button>
                </div>
              )}
              {!feed.length ? (
                <p className="text-sm text-muted">No submissions yet — be the first!</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {feed.map((s) => {
                    const p = s.task_id ? promptById.get(s.task_id) : undefined;
                    return (
                      <article key={s.id} className="card space-y-2 p-3">
                        <div className="flex items-start justify-between gap-2 text-sm">
                          <div>
                            {p && <span className="mr-1.5 font-mono font-bold text-accent">{p.code}</span>}
                            <span className="font-semibold">{s.submitter_name}</span>
                          </div>
                          <div className="flex gap-1">
                            {s.is_peak && <span className="chip border-accent/50 text-accent">★ Peak</span>}
                            <span className={`chip ${SUBMISSION_STATUS_STYLE[s.status] ?? "text-muted"}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
                          </div>
                        </div>
                        {p && <p className="line-clamp-2 text-xs text-muted">{p.text}</p>}
                        <ProofMedia media={s.media} externalUrl={s.external_url || undefined} />
                        {s.caption && <p className="text-sm">{s.caption}</p>}
                        <p className="text-[11px] text-muted">{formatDateTime(s.created_at)}</p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="card h-fit p-4">
          <h2 className="mb-3 font-bold">Top Scunt Contributors</h2>
          {!leaderboard.length ? (
            <p className="text-sm text-muted">No submissions yet.</p>
          ) : (
            <ol className="space-y-2">
              {leaderboard.map((r, i) => (
                <li key={r.name} className="flex items-center gap-3 text-sm">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      i === 0 ? "bg-accent text-accent-ink" : "bg-panel-2 text-muted"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate font-medium">{r.name}</span>
                  <span className="tabular-nums text-muted">
                    {r.count}
                    {r.peaks > 0 && <span className="ml-1 text-accent">★{r.peaks}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title="Submit scunt proof">
        {active && (
          <SubmitScuntForm
            key={active.id}
            prompt={active}
            onDone={(s) => {
              setSubmissions((prev) => [s, ...prev]);
              setActive(null);
              setToast(`Submitted ${active.code}! Captains will review it soon.`);
              setTimeout(() => setToast(""), 5000);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
