"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeliverablesAdmin } from "@/components/captains/DeliverablesAdmin";
import { GalleryAdmin } from "@/components/captains/GalleryAdmin";
import { PointsAdmin } from "@/components/captains/PointsAdmin";
import { PromptsAdmin } from "@/components/captains/PromptsAdmin";
import { Rosters } from "@/components/captains/Rosters";
import { ScheduleAdmin } from "@/components/captains/ScheduleAdmin";
import { ScuntsQueue } from "@/components/captains/ScuntsQueue";
import { StorageMeter } from "@/components/captains/StorageMeter";
import type { CaptainData } from "@/components/captains/types";

const TABS = [
  { id: "queue", label: "Scunts Queue" },
  { id: "rosters", label: "Event Rosters" },
  { id: "schedule", label: "Schedule & Captains" },
  { id: "deliverables", label: "Deliverables & Deadline" },
  { id: "prompts", label: "Scunt Prompts" },
  { id: "points", label: "Points" },
  { id: "gallery", label: "Gallery" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function CaptainDashboard({ data, loadError }: { data: CaptainData; loadError: string | null }) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("queue");
  const refresh = () => router.refresh();

  async function logout() {
    await fetch("/api/captains/auth", { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Captains Workspace</h1>
        <button type="button" className="btn text-xs" onClick={logout}>
          Log out
        </button>
      </div>
      {loadError && (
        <div className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{loadError}</div>
      )}
      <StorageMeter />
      <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`btn shrink-0 text-xs ${tab === t.id ? "btn-primary" : ""}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "queue" && <ScuntsQueue prompts={data.prompts} />}
      {tab === "rosters" && <Rosters events={data.events} counts={data.counts} />}
      {tab === "schedule" && (
        <ScheduleAdmin
          events={data.events}
          categories={data.categories}
          captains={data.captains}
          links={data.links}
          onChange={refresh}
        />
      )}
      {tab === "deliverables" && (
        <DeliverablesAdmin deliverables={data.deliverables} settings={data.settings} onChange={refresh} />
      )}
      {tab === "prompts" && (
        <PromptsAdmin sections={data.sections} prompts={data.prompts} onChange={refresh} />
      )}
      {tab === "points" && <PointsAdmin scores={data.scores} events={data.events} onChange={refresh} />}
      {tab === "gallery" && <GalleryAdmin items={data.gallery} onChange={refresh} />}
    </div>
  );
}
