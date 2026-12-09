import { formatCountdown, formatDateTime } from "@/lib/time";
import type { Deliverable, DeliverableStatus } from "@/lib/types";

export const STATUS_META: Record<DeliverableStatus, { label: string; cls: string; pct: number }> = {
  not_started: { label: "Not started", cls: "text-muted border-line", pct: 5 },
  in_progress: { label: "In progress", cls: "text-info border-info/40", pct: 45 },
  needs_help: { label: "Needs help", cls: "text-warn border-warn/40", pct: 45 },
  submitted: { label: "Submitted", cls: "text-accent border-accent/40", pct: 85 },
  complete: { label: "Complete", cls: "text-good border-good/40", pct: 100 },
};

export function DeliverablesTracker({
  deliverables,
  now,
}: {
  deliverables: Deliverable[];
  now: number;
}) {
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">Ongoing deliverables</h2>
      <p className="mb-4 text-sm text-muted">Short film, Design Comp & other week-long milestones.</p>
      {!deliverables.length ? (
        <p className="text-sm text-muted">Nothing tracked yet.</p>
      ) : (
        <ul className="space-y-4">
          {deliverables.map((d) => {
            const meta = STATUS_META[d.status] ?? STATUS_META.in_progress;
            const due = d.due_at ? Date.parse(d.due_at) : null;
            const overdue = due !== null && due < now && d.status !== "complete" && d.status !== "submitted";
            return (
              <li key={d.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">{d.title}</div>
                  <span className={`chip ${meta.cls}`}>{meta.label}</span>
                </div>
                {d.description && <p className="text-sm text-muted">{d.description}</p>}
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-2">
                  <div
                    className={`h-full rounded-full ${d.status === "needs_help" ? "bg-warn" : d.status === "complete" ? "bg-good" : "bg-accent"}`}
                    style={{ width: `${meta.pct}%` }}
                  />
                </div>
                <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted">
                  <span>{d.owner_note}</span>
                  {due !== null && (
                    <span className={overdue ? "font-semibold text-bad" : ""}>
                      Due {formatDateTime(d.due_at!)}
                      {due > now ? ` · ${formatCountdown(due - now)} left` : overdue ? " · overdue" : ""}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
