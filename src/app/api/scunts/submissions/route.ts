import { NextRequest, NextResponse } from "next/server";
import { isHttpUrl, isUuid, jsonError, str } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { gatePublicWrite } from "@/lib/upload-gate";
import { verifyUploadedKeys } from "@/lib/verify-media";

export async function POST(req: NextRequest) {
  const gate = await gatePublicWrite(req, "scunt-submit", 30, 10 * 60_000);
  if ("error" in gate) return gate.error;
  const { body } = gate;

  const submitterName = str(body.submitter_name, 80);
  if (!submitterName) return jsonError("Your name is required.");
  if (!isUuid(body.task_id)) return jsonError("Pick a scunt prompt.");
  const caption = str(body.caption, 200);
  const externalUrl = str(body.external_url, 500);
  if (externalUrl && !isHttpUrl(externalUrl)) {
    return jsonError("External link must start with https://");
  }

  const verified = await verifyUploadedKeys("scunts", body.media_keys, 6);
  if ("error" in verified) return jsonError(verified.error);
  if (!verified.media.length && !externalUrl) {
    return jsonError("Attach at least one photo/video or paste a link.");
  }

  const sb = createAdminSupabaseClient();
  const { data: task } = await sb
    .from("scunt_tasks")
    .select("id")
    .eq("id", body.task_id)
    .maybeSingle();
  if (!task) return jsonError("That prompt no longer exists.");

  const { data: settings } = await sb
    .from("app_settings")
    .select("scunts_closes_at")
    .eq("id", "global")
    .maybeSingle();
  if (settings?.scunts_closes_at && Date.parse(settings.scunts_closes_at) < Date.now()) {
    return jsonError("Scunt submissions are closed.", 403);
  }

  const { data, error } = await sb
    .from("scunt_submissions")
    .insert({
      task_id: body.task_id,
      submitter_name: submitterName,
      caption,
      media: verified.media,
      external_url: externalUrl,
    })
    .select("id,task_id,submitter_name,caption,media,external_url,status,points_awarded,is_peak,created_at")
    .single();
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ submission: { ...data, review_comment: "" } }, { status: 201 });
}
