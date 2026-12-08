import { NextResponse } from "next/server";
import { RESOURCES, sanitizeCaptainIds } from "@/lib/captain-resources";
import { isUuid, jsonError, readJson, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ resource: string; id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = await requireCaptain();
  if (denied) return denied;

  const { resource, id } = await params;
  const config = RESOURCES[resource];
  if (!config) return jsonError("Unknown resource.", 404);
  if (!isUuid(id)) return jsonError("Invalid id.");

  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const result = config.sanitize(body, true);
  if ("error" in result) return jsonError(result.error);

  const sb = createAdminSupabaseClient();

  if (resource === "events" && (result.row.starts_at || result.row.ends_at)) {
    // Validate against the stored counterpart when only one bound changes.
    const { data: existing } = await sb
      .from("events")
      .select("starts_at,ends_at")
      .eq("id", id)
      .maybeSingle();
    if (existing) {
      const start = (result.row.starts_at as string) ?? existing.starts_at;
      const end = (result.row.ends_at as string) ?? existing.ends_at;
      if (Date.parse(end) <= Date.parse(start)) {
        return jsonError("End time must be after start time.");
      }
    }
  }

  let item: unknown = null;
  if (Object.keys(result.row).length > 0) {
    const { data, error } = await sb
      .from(config.table)
      .update(result.row)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) return jsonError(error.message, 500);
    if (!data) return jsonError("Not found.", 404);
    item = data;
  }

  if (resource === "events") {
    const ids = sanitizeCaptainIds(body.captain_ids);
    if (ids) {
      const del = await sb.from("event_captains").delete().eq("event_id", id);
      if (del.error) return jsonError(del.error.message, 500);
      if (ids.length) {
        const ins = await sb
          .from("event_captains")
          .insert(ids.map((captain_id) => ({ event_id: id, captain_id })));
        if (ins.error) return jsonError(ins.error.message, 500);
      }
    }
  }

  return NextResponse.json({ item });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireCaptain();
  if (denied) return denied;

  const { resource, id } = await params;
  const config = RESOURCES[resource];
  if (!config) return jsonError("Unknown resource.", 404);
  if (!isUuid(id)) return jsonError("Invalid id.");

  const sb = createAdminSupabaseClient();
  const { error } = await sb.from(config.table).delete().eq("id", id);
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ ok: true });
}
