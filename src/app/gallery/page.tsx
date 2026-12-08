import type { Metadata } from "next";
import { GalleryView } from "@/components/GalleryView";
import { Notice } from "@/components/Notice";
import { getEventsLite, getGallery } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Photo Dump" };

export default async function GalleryPage() {
  const [items, events] = await Promise.all([getGallery(), getEventsLite()]);
  const error = items.error ?? events.error;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">Photo Dump</h1>
        <p className="text-sm text-muted">Every pic & clip from the week. Tap to view or download.</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <GalleryView items={items.data} events={events.data} />
    </div>
  );
}
