import { NextRequest, NextResponse } from "next/server";
import { isUuid, jsonError, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const eventId = req.nextUrl.searchParams.get("event_id");
  if (!isUuid(eventId)) return jsonError("event_id is required.");

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb
    .from("event_signups")
    .select("id,event_id,participant_name,messenger_handle,note,created_at")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ signups: data ?? [] });
}
