"use client";

import { useState } from "react";
import { captainApi } from "@/components/captains/api";
import type { ScuntPrompt, ScuntSection } from "@/lib/types";

type Draft = {
  id: string | null;
  section_key: string;
  text: string;
  note: string;
  points: number;
  sort_order: number;
};

export function PromptsAdmin({
  sections,
  prompts,
  onChange,
}: {
  sections: ScuntSection[];
  prompts: ScuntPrompt[];
  onChange: () => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  function newDraft(sectionKey: string) {
    const inSection = prompts.filter((p) => p.section_key === sectionKey);
    const nextOrder = inSection.reduce((m, p) => Math.max(m, p.sort_order + 1), 0);
    setDraft({ id: null, section_key: sectionKey, text: "", note: "", points: 50, sort_order: nextOrder });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      if (draft.id) await captainApi("PATCH", `/api/captains/scunt-tasks/${draft.id}`, draft);
      else await captainApi("POST", "/api/captains/scunt-tasks", draft);
      setDraft(null);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this prompt? Existing submissions keep their media but lose the prompt link, and later codes in the section shift.")) return;
    try {
      await captainApi("DELETE", `/api/captains/scunt-tasks/${id}`);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted">
        Codes (e.g. G1) are assigned from each section&apos;s prefix and sort order. Changing order or deleting a prompt renumbers later prompts.
      </p>
      {draft && (
        <form onSubmit={save} className="card space-y-3 border-accent/50 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label>Section</label>
              <select value={draft.section_key} onChange={(e) => setDraft({ ...draft, section_key: e.target.value })}>
                {sections.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.prefix} — {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Points</label>
              <input type="number" min={0} value={draft.points} onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })} />
            </div>
            <div>
              <label>Sort order</label>
              <input type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label>Prompt</label>
            <textarea required rows={2} maxLength={500} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
          </div>
          <div>
            <label>Note (optional)</label>
            <input maxLength={500} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save prompt
            </button>
            <button type="button" className="btn" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {sections.map((s) => {
        const list = prompts.filter((p) => p.section_key === s.key);
        return (
          <section key={s.key} className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">
                <span className="font-mono text-accent">{s.prefix}</span> {s.label} ({list.length})
              </h2>
              <button type="button" className="btn text-xs" onClick={() => newDraft(s.key)}>
                + Prompt
              </button>
            </div>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-panel text-sm">
              {list.map((p) => (
                <li key={p.id} className="flex items-start gap-3 p-2.5">
                  <span className="w-10 shrink-0 font-mono font-bold text-accent">{p.code}</span>
                  <div className="min-w-0 flex-1">
                    <div>{p.text}</div>
                    <div className="text-xs text-muted">
                      {p.points} pts · order {p.sort_order}
                      {p.note && ` · ${p.note}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-accent"
                    onClick={() =>
                      setDraft({
                        id: p.id,
                        section_key: p.section_key,
                        text: p.text,
                        note: p.note,
                        points: p.points,
                        sort_order: p.sort_order,
                      })
                    }
                  >
                    Edit
                  </button>
                  <button type="button" className="text-xs text-bad" onClick={() => remove(p.id)}>
                    ✕
                  </button>
                </li>
              ))}
              {!list.length && <li className="p-2.5 text-muted">No prompts.</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
