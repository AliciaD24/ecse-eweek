import { NextResponse } from "next/server";
import { RESOURCES, sanitizeCaptainIds } from "@/lib/captain-resources";
import { jsonError, readJson, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  const denied = await requireCaptain();
  if (denied) return denied;

  const { resource } = await params;
  const config = RESOURCES[resource];
  if (!config) return jsonError("Unknown resource.", 404);

  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const result = config.sanitize(body, false);
  if ("error" in result) return jsonError(result.error);

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb.from(config.table).insert(result.row).select().single();
  if (error) return jsonError(error.message, 500);

  if (resource === "events") {
    const ids = sanitizeCaptainIds(body.captain_ids);
    if (ids && ids.length) {
      const { error: linkErr } = await sb
        .from("event_captains")
        .insert(ids.map((captain_id) => ({ event_id: data.id, captain_id })));
      if (linkErr) return jsonError(linkErr.message, 500);
    }
  }
  return NextResponse.json({ item: data }, { status: 201 });
}
