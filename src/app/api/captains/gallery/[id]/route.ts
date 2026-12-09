import { NextResponse } from "next/server";
import { isUuid, jsonError, requireCaptain } from "@/lib/http";
import { deleteR2Object } from "@/lib/r2";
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
  const { data, error } = await sb
    .from("gallery_photos")
    .delete()
    .eq("id", id)
    .select("storage_key")
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (data?.storage_key) await deleteR2Object(data.storage_key).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
