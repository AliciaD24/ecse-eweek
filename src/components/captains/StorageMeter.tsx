"use client";

import { useEffect, useState } from "react";
import { captainApi } from "@/components/captains/api";
import { FREE_STORAGE_BYTES } from "@/lib/media-limits";

type Usage = { bytes: number; videos: number; photos: number };

function formatSize(bytes: number): string {
  return bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;
}

/** How much of the free R2 storage is used. Warns only; it never blocks uploads. */
export function StorageMeter() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    captainApi<Usage>("GET", "/api/captains/storage")
      .then((d) => !cancelled && setUsage(d))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't read storage."));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="text-xs text-muted">{error}</p>;
  if (!usage) return <p className="text-xs text-muted">Checking storage…</p>;

  const percent = (usage.bytes / FREE_STORAGE_BYTES) * 100;
  const color = percent >= 95 ? "bg-bad" : percent >= 80 ? "bg-rust" : "bg-accent";

  return (
    <div className="card space-y-1.5 px-3 py-2 text-xs">
      <div className="flex flex-wrap justify-between gap-x-3">
        <span className="font-semibold">
          Storage: {formatSize(usage.bytes)} of {formatSize(FREE_STORAGE_BYTES)} used
        </span>
        <span className="text-muted">
          Videos: {usage.videos}, photos: {usage.photos}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-panel-2">
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
      {percent >= 80 && (
        <p className={percent >= 95 ? "text-bad" : "text-rust-soft"}>
          {percent >= 100 ? "Over the free storage. Cloudflare may charge for the extra." : "Getting close to the free limit."}{" "}
          Delete files you don&apos;t need in Gallery or Scunts Queue.
        </p>
      )}
    </div>
  );
}
