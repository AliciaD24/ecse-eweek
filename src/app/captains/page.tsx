import type { Metadata } from "next";
import { CaptainDashboard } from "@/components/captains/CaptainDashboard";
import { CaptainLogin } from "@/components/captains/CaptainLogin";
import type { CaptainData } from "@/components/captains/types";
import { isCaptainAuthenticated } from "@/lib/captains-auth";
import { buildPrompts } from "@/lib/scunt-codes";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import type {
  AppSettings,
  Captain,
  Deliverable,
  EventCaptainLink,
  EventCategory,
  EventRow,
  GalleryItem,
  ScoreEntry,
  ScuntSection,
  ScuntTask,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Captains", robots: { index: false } };

const EMPTY: CaptainData = {
  events: [],
  categories: [],
  captains: [],
  links: [],
  counts: {},
  deliverables: [],
  scores: [],
  sections: [],
  prompts: [],
  settings: null,
  gallery: [],
};

async function loadCaptainData(): Promise<{ data: CaptainData; error: string | null }> {
  try {
    const sb = createAdminSupabaseClient();
    const [events, categories, captains, links, counts, deliverables, scores, sections, tasks, settings, gallery] =
      await Promise.all([
        sb.from("events").select("*").order("starts_at"),
        sb.from("event_categories").select("id,name,color").order("name"),
        sb.from("captains").select("id,name,role_label,messenger_url").order("name"),
        sb.from("event_captains").select("event_id,captain_id"),
        sb.rpc("get_event_signup_counts"),
        sb.from("ongoing_deliverables").select("*").order("sort_order"),
        sb.from("score_entries").select("*").order("awarded_at", { ascending: false }),
        sb.from("scunt_sections").select("*").order("sort_order"),
        sb.from("scunt_tasks").select("id,section_key,text,note,points,sort_order"),
        sb.from("app_settings").select("*").eq("id", "global").maybeSingle(),
        sb.from("gallery_photos").select("*").order("created_at", { ascending: false }).limit(300),
      ]);
    const firstError = [events, categories, captains, links, deliverables, scores, sections, tasks, gallery].find(
      (r) => r.error,
    )?.error;
    return {
      error: firstError ? firstError.message : null,
      data: {
        events: (events.data ?? []) as EventRow[],
        categories: (categories.data ?? []) as EventCategory[],
        captains: (captains.data ?? []) as Captain[],
        links: (links.data ?? []) as EventCaptainLink[],
        counts: Object.fromEntries(
          ((counts.data ?? []) as { event_id: string; signup_count: number }[]).map((r) => [
            r.event_id,
            Number(r.signup_count),
          ]),
        ),
        deliverables: (deliverables.data ?? []) as Deliverable[],
        scores: (scores.data ?? []) as ScoreEntry[],
        sections: (sections.data ?? []) as ScuntSection[],
        prompts: buildPrompts(
          (sections.data ?? []) as ScuntSection[],
          (tasks.data ?? []) as ScuntTask[],
        ),
        settings: (settings.data as AppSettings | null) ?? null,
        gallery: (gallery.data ?? []) as GalleryItem[],
      },
    };
  } catch (err) {
    return { data: EMPTY, error: err instanceof Error ? err.message : "Failed to load data." };
  }
}

export default async function CaptainsPage() {
  if (!(await isCaptainAuthenticated())) return <CaptainLogin />;
  const { data, error } = await loadCaptainData();
  return <CaptainDashboard data={data} loadError={error} />;
}
