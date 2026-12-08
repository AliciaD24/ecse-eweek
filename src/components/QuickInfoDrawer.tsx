"use client";

import { useEffect, useState } from "react";
import { CAMPUS_SPOTS, EQUITY_CONTACTS, EWEEK_RULES } from "@/lib/quick-info";

export function QuickInfoDrawer() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="card flex flex-col items-start gap-1 p-4 text-left hover:border-accent"
      >
        <span className="text-2xl" aria-hidden>ℹ︎</span>
        <span className="font-bold">Quick Info</span>
        <span className="text-xs text-muted">Buildings, equity contacts, rules</span>
      </button>

      <div
        className={`fixed inset-0 z-40 bg-black/60 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="E-Week quick info"
        aria-hidden={!open}
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-panel p-5 transition-transform sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none sm:border-l sm:border-t-0 ${
          open ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-x-full sm:translate-y-0"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">E-Week Quick Info</h2>
          <button type="button" className="text-2xl text-muted" onClick={() => setOpen(false)} aria-label="Close">
            ×
          </button>
        </div>

        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">Campus buildings</h3>
        <ul className="mb-5 space-y-2 text-sm">
          {CAMPUS_SPOTS.map((s) => (
            <li key={s.code}>
              <span className="font-semibold">{s.name}</span>{" "}
              <span className="chip ml-1">{s.code}</span>
              <div className="text-muted">{s.note}</div>
            </li>
          ))}
        </ul>

        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">Equity captains</h3>
        <ul className="mb-5 space-y-2 text-sm">
          {EQUITY_CONTACTS.map((c, i) => (
            <li key={i}>
              <span className="font-semibold">{c.name}</span> · <span className="text-muted">{c.role}</span>
              <div>
                {/^https?:\/\//.test(c.contact) ? (
                  <a className="link" href={c.contact} target="_blank" rel="noopener noreferrer">
                    {c.contact}
                  </a>
                ) : (
                  <span className="text-muted">{c.contact}</span>
                )}
              </div>
            </li>
          ))}
        </ul>

        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">E-Week rules</h3>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {EWEEK_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </aside>
    </>
  );
}
