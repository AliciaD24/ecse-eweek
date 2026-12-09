import { NextRequest, NextResponse } from "next/server";
import { isUuid, jsonError, str } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { gatePublicWrite } from "@/lib/upload-gate";
import { verifyUploadedKeys } from "@/lib/verify-media";

export async function POST(req: NextRequest) {
  const gate = await gatePublicWrite(req, "gallery-submit", 30, 10 * 60_000);
  if ("error" in gate) return gate.error;
  const { body } = gate;

  const uploaderName = str(body.uploader_name, 80);
  if (!uploaderName) return jsonError("Your name is required.");
  const caption = str(body.caption, 200);
  const eventId = isUuid(body.event_id) ? body.event_id : null;

  const verified = await verifyUploadedKeys("gallery", body.media_keys, 20);
  if ("error" in verified) return jsonError(verified.error);
  if (!verified.media.length) return jsonError("Attach at least one photo or clip.");

  const sb = createAdminSupabaseClient();
  if (eventId) {
    const { data: ev } = await sb.from("events").select("id").eq("id", eventId).maybeSingle();
    if (!ev) return jsonError("That event no longer exists.");
  }

  const { data, error } = await sb
    .from("gallery_photos")
    .insert(
      verified.media.map((m) => ({
        uploader_name: uploaderName,
        caption,
        event_id: eventId,
        storage_key: m.key,
        media_url: m.url,
        kind: m.kind,
        content_type: m.contentType,
        size_bytes: m.size,
      })),
    )
    .select();
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ items: data ?? [] }, { status: 201 });
}
