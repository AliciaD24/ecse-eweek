"use client";

import { useMemo, useState } from "react";
import type { ScuntPrompt } from "@/lib/types";

export function MissionList({
  prompts,
  submissionCounts,
  onSubmit,
  onViewFeed,
  closed,
}: {
  prompts: ScuntPrompt[];
  submissionCounts: Record<string, number>;
  onSubmit: (prompt: ScuntPrompt) => void;
  onViewFeed: (prompt: ScuntPrompt) => void;
  closed: boolean;
}) {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<string>("all");

  const sections = useMemo(() => {
    const seen = new Map<string, string>();
    prompts.forEach((p) => seen.set(p.section_key, p.section_label));
    return [...seen.entries()];
  }, [prompts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return prompts.filter(
      (p) =>
        (section === "all" || p.section_key === section) &&
        (!q ||
          p.code.toLowerCase() === q ||
          p.code.toLowerCase().startsWith(q) ||
          p.text.toLowerCase().includes(q) ||
          p.note.toLowerCase().includes(q)),
    );
  }, [prompts, query, section]);

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          placeholder="Search prompts or codes (e.g. G1)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={section} onChange={(e) => setSection(e.target.value)} className="sm:max-w-52">
          <option value="all">All sections</option>
          {sections.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {!filtered.length ? (
        <p className="text-sm text-muted">No prompts match.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {filtered.map((p) => {
            const n = submissionCounts[p.id] ?? 0;
            return (
              <li key={p.id} className="flex items-start gap-3 p-3">
                <span className="mt-0.5 w-11 shrink-0 rounded-md bg-panel-2 py-1 text-center font-mono text-sm font-bold text-accent">
                  {p.code}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{p.text}</p>
                  {p.note && <p className="text-xs text-muted">{p.note}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>{p.points} pts</span>
                    <span>·</span>
                    {n > 0 ? (
                      <button type="button" className="link" onClick={() => onViewFeed(p)}>
                        {n} submission{n === 1 ? "" : "s"}
                      </button>
                    ) : (
                      <span>no submissions yet</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary shrink-0 text-xs"
                  disabled={closed}
                  onClick={() => onSubmit(p)}
                >
                  Submit
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
