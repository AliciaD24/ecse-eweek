"use client";

import { captainApi } from "@/components/captains/api";
import { formatDateTime } from "@/lib/time";
import type { GalleryItem } from "@/lib/types";

export function GalleryAdmin({ items, onChange }: { items: GalleryItem[]; onChange: () => void }) {
  async function remove(id: string) {
    if (!confirm("Permanently delete this photo/clip from the gallery and storage? This can't be undone.")) return;
    try {
      await captainApi("DELETE", `/api/captains/gallery/${id}`);
      onChange();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  if (!items.length) return <p className="text-sm text-muted">Gallery is empty.</p>;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.id} className="card overflow-hidden">
          <div className="aspect-square bg-black">
            {i.kind === "video" ? (
              <video src={`${i.media_url}#t=0.1`} muted preload="metadata" className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.media_url} alt="" loading="lazy" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="space-y-1 p-2 text-xs">
            <div className="truncate font-medium">{i.uploader_name}</div>
            <div className="text-muted">{formatDateTime(i.created_at)}</div>
            <button type="button" className="text-bad" onClick={() => remove(i.id)}>
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
