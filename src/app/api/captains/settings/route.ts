import { NextResponse } from "next/server";
import { isoOrNull, jsonError, readJson, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function PATCH(req: Request) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const body = await readJson(req);
  if (!body || !("scunts_closes_at" in body)) return jsonError("scunts_closes_at is required.");

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb
    .from("app_settings")
    .upsert({
      id: "global",
      scunts_closes_at: isoOrNull(body.scunts_closes_at),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ settings: data });
}
