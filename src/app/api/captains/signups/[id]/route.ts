import { NextResponse } from "next/server";
import { isUuid, jsonError, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.");
  const sb = createAdminSupabaseClient();
  const { error } = await sb.from("event_signups").delete().eq("id", id);
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ ok: true });
}
