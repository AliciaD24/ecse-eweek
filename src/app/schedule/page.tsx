import type { Metadata } from "next";
import { Notice } from "@/components/Notice";
import { ScheduleView } from "@/components/ScheduleView";
import { getSchedule, getSettings, requestNow } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage() {
  const [{ data, error }, settings] = await Promise.all([getSchedule(), getSettings()]);
  return (
    <div className="wide-page space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Schedule</h1>
        <p className="text-sm text-muted">All times in Montréal (America/Toronto). Tap an event to sign up.</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <ScheduleView
        events={data.events}
        categories={data.categories}
        counts={data.counts}
        scuntsClosesAt={settings.data?.scunts_closes_at ?? null}
        serverNow={requestNow()}
      />
    </div>
  );
}
