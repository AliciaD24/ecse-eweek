import { NextRequest, NextResponse } from "next/server";
import { isUuid, jsonError } from "@/lib/http";
import { createPresignedDownload } from "@/lib/r2";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { extFromContentType, safeFilePart } from "@/lib/scunt-codes";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

/** Public "Download" button: redirect to a presigned R2 URL with an attachment filename. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.");
  if (!checkRateLimit("gallery-download", getClientIp(req), 120, 10 * 60_000)) {
    return jsonError("Too many downloads, slow down.", 429);
  }

  const sb = createAdminSupabaseClient();
  const { data, error } = await sb
    .from("gallery_photos")
    .select("storage_key,content_type,uploader_name,created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!data) return jsonError("Not found.", 404);

  const fileName = `ECSE-EWeek_${safeFilePart(data.uploader_name)}_${id.slice(0, 8)}.${extFromContentType(data.content_type)}`;
  try {
    return NextResponse.redirect(await createPresignedDownload(data.storage_key, fileName), 302);
  } catch (err) {
    console.error(err);
    return jsonError("Media storage is not configured.", 500);
  }
}
