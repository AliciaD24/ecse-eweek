import { createServerSupabaseClient } from "@/lib/supabase/server";
import { buildPrompts } from "@/lib/scunt-codes";
import type {
  AppSettings,
  Captain,
  Deliverable,
  EventCaptainLink,
  EventCategory,
  EventRow,
  EventWithCaptains,
  GalleryItem,
  ScoreEntry,
  ScuntPrompt,
  ScuntSection,
  ScuntSubmission,
  ScuntTask,
} from "@/lib/types";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

type Result<T> = { data: T; error: string | null };

async function safe<T>(fallback: T, fn: () => Promise<T>): Promise<Result<T>> {
  if (!isSupabaseConfigured()) {
    return { data: fallback, error: "Supabase is not configured yet." };
  }
  try {
    return { data: await fn(), error: null };
  } catch (err) {
    console.error(err);
    return {
      data: fallback,
      error: err instanceof Error ? err.message : "Failed to load data.",
    };
  }
}

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? ([] as unknown)) as T;
}

const EVENT_COLS =
  "id,title,short_description,long_description,access_info,captain_notes,location,starts_at,ends_at,categories,setting,alcohol";
const PUBLIC_EVENT_COLS =
  "id,title,short_description,long_description,access_info,location,starts_at,ends_at,categories,setting,alcohol";

/** Public schedule: events + assigned captains + categories + RSVP counts. */
export async function getSchedule() {
  return safe(
    {
      events: [] as EventWithCaptains[],
      categories: [] as EventCategory[],
      counts: {} as Record<string, number>,
    },
    async () => {
      const sb = await createServerSupabaseClient();
      const [ev, caps, links, cats, counts] = await Promise.all([
        sb.from("events").select(PUBLIC_EVENT_COLS).order("starts_at"),
        sb.from("captains").select("id,name,role_label,messenger_url").order("name"),
        sb.from("event_captains").select("event_id,captain_id"),
        sb.from("event_categories").select("id,name,color").order("name"),
        sb.rpc("get_event_signup_counts"),
      ]);
      const events = unwrap(ev) as Omit<EventRow, "captain_notes">[];
      const captains = unwrap(caps) as Captain[];
      const capById = new Map(captains.map((c) => [c.id, c]));
      const linkRows = unwrap(links) as EventCaptainLink[];
      const countRows = (counts.data ?? []) as { event_id: string; signup_count: number }[];
      return {
        events: events.map((e) => ({
          ...e,
          captain_notes: "",
          captains: linkRows
            .filter((l) => l.event_id === e.id)
            .map((l) => capById.get(l.captain_id))
            .filter((c): c is Captain => Boolean(c)),
        })),
        categories: unwrap(cats) as EventCategory[],
        counts: Object.fromEntries(countRows.map((r) => [r.event_id, Number(r.signup_count)])),
      };
    },
  );
}

export async function getDeliverables() {
  return safe([] as Deliverable[], async () => {
    const sb = await createServerSupabaseClient();
    return unwrap(
      await sb
        .from("ongoing_deliverables")
        .select("*")
        .order("sort_order")
        .order("due_at", { ascending: true, nullsFirst: false }),
    ) as Deliverable[];
  });
}

export async function getSettings() {
  return safe(null as AppSettings | null, async () => {
    const sb = await createServerSupabaseClient();
    const res = await sb.from("app_settings").select("*").eq("id", "global").maybeSingle();
    if (res.error) throw new Error(res.error.message);
    return (res.data as AppSettings | null) ?? null;
  });
}

export async function getScuntPrompts() {
  return safe([] as ScuntPrompt[], async () => {
    const sb = await createServerSupabaseClient();
    const [sections, tasks] = await Promise.all([
      sb.from("scunt_sections").select("*").order("sort_order"),
      sb.from("scunt_tasks").select("id,section_key,text,note,points,sort_order"),
    ]);
    return buildPrompts(unwrap(sections) as ScuntSection[], unwrap(tasks) as ScuntTask[]);
  });
}

export async function getScuntSections() {
  return safe([] as ScuntSection[], async () => {
    const sb = await createServerSupabaseClient();
    return unwrap(await sb.from("scunt_sections").select("*").order("sort_order")) as ScuntSection[];
  });
}

/** Public feed hides rejected submissions and internal review comments. */
export async function getPublicSubmissions(limit = 200) {
  return safe([] as ScuntSubmission[], async () => {
    const sb = await createServerSupabaseClient();
    const rows = unwrap(
      await sb
        .from("scunt_submissions")
        .select("id,task_id,submitter_name,caption,media,external_url,status,points_awarded,is_peak,created_at")
        .neq("status", "rejected")
        .order("created_at", { ascending: false })
        .limit(limit),
    ) as Omit<ScuntSubmission, "review_comment">[];
    return rows.map((r) => ({ ...r, review_comment: "" }));
  });
}

export async function getGallery(limit = 300) {
  return safe([] as GalleryItem[], async () => {
    const sb = await createServerSupabaseClient();
    return unwrap(
      await sb
        .from("gallery_photos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
    ) as GalleryItem[];
  });
}

export async function getEventsLite() {
  return safe([] as Pick<EventRow, "id" | "title" | "starts_at">[], async () => {
    const sb = await createServerSupabaseClient();
    return unwrap(
      await sb.from("events").select("id,title,starts_at").order("starts_at"),
    ) as Pick<EventRow, "id" | "title" | "starts_at">[];
  });
}

export async function getScores() {
  return safe([] as ScoreEntry[], async () => {
    const sb = await createServerSupabaseClient();
    return unwrap(
      await sb.from("score_entries").select("*").order("awarded_at", { ascending: true }),
    ) as ScoreEntry[];
  });
}

export { EVENT_COLS };

/** Request-time timestamp for server components (seeds client clocks). */
export function requestNow(): number {
  return Date.now();
}
