import { NextResponse } from "next/server";
import { int, isUuid, jsonError, readJson, requireCaptain, str } from "@/lib/http";
import { deleteR2Object } from "@/lib/r2";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { SUBMISSION_STATUSES, type MediaItem, type SubmissionStatus } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.");

  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");

  const patch: Record<string, unknown> = {};
  if ("status" in body) {
    if (!SUBMISSION_STATUSES.includes(body.status as SubmissionStatus)) {
      return jsonError("Invalid status.");
    }
    patch.status = body.status;
  }
  if ("is_peak" in body) patch.is_peak = Boolean(body.is_peak);
  if ("points_awarded" in body) patch.points_awarded = Math.max(0, int(body.points_awarded));
  if ("review_comment" in body) patch.review_comment = str(body.review_comment, 500);
  if (!Object.keys(patch).length) return jsonError("Nothing to update.");

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb
    .from("scunt_submissions")
    .update(patch)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError("Not found.", 404);
  return NextResponse.json({ submission: data });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.");

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb
    .from("scunt_submissions")
    .delete()
    .eq("id", id)
    .select("media")
    .maybeSingle();
  if (error) return jsonError(error.message, 500);

  const media = ((data?.media ?? []) as MediaItem[]).filter((m) => m?.key);
  await Promise.allSettled(media.map((m) => deleteR2Object(m.key)));
  return NextResponse.json({ ok: true });
}
