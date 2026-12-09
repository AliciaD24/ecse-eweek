import type { Metadata } from "next";
import { Notice } from "@/components/Notice";
import { PointsView } from "@/components/points/PointsView";
import { getEventsLite, getScores, requestNow } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Points" };

export default async function PointsPage() {
  const [scores, events] = await Promise.all([getScores(), getEventsLite()]);
  const error = scores.error ?? events.error;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">ECSE Points</h1>
        <p className="text-sm text-muted">Live standing for ECSE across E-Week.</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <PointsView initialEntries={scores.data} events={events.data} serverNow={requestNow()} />
    </div>
  );
}
