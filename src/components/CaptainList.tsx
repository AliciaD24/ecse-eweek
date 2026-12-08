import { messengerUrl } from "@/lib/messenger";
import type { Captain } from "@/lib/types";

export function CaptainList({ captains, compact = false }: { captains: Captain[]; compact?: boolean }) {
  if (!captains.length) {
    return compact ? null : <p className="text-sm text-muted">No captains assigned yet.</p>;
  }
  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {captains.map((c) => (
          <a
            key={c.id}
            href={messengerUrl(c.messenger_url)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="chip hover:border-accent hover:text-accent"
          >
            💬 {c.name}
          </a>
        ))}
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line">
      {captains.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <div>
            <div className="font-semibold">{c.name}</div>
            <div className="text-xs text-muted">{c.role_label}</div>
          </div>
          <a
            href={messengerUrl(c.messenger_url)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn text-xs"
          >
            💬 Message
          </a>
        </li>
      ))}
    </ul>
  );
}
