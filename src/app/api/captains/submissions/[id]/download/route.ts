import { NextRequest, NextResponse } from "next/server";
import { int, isUuid, jsonError, requireCaptain } from "@/lib/http";
import { createPresignedDownload } from "@/lib/r2";
import { buildPrompts, submissionFileName } from "@/lib/scunt-codes";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import type { MediaItem, ScuntSection, ScuntTask } from "@/lib/types";

/**
 * Redirects to a short-lived presigned R2 URL whose Content-Disposition names
 * the file <PromptCode>_<SubmitterName>.<ext>. Pass ?format=json to get the
 * URL + filename instead (used for bulk zip downloads).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireCaptain();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.");

  const sb = createAdminSupabaseClient();
  const { data: sub, error } = await sb
    .from("scunt_submissions")
    .select("task_id,submitter_name,media")
    .eq("id", id)
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!sub) return jsonError("Not found.", 404);

  const media = (sub.media ?? []) as MediaItem[];
  if (!media.length) return jsonError("This submission only has an external link.", 404);

  let code = "NOPROMPT";
  if (sub.task_id) {
    const [sections, tasks] = await Promise.all([
      sb.from("scunt_sections").select("*"),
      sb.from("scunt_tasks").select("id,section_key,text,note,points,sort_order"),
    ]);
    const prompt = buildPrompts(
      (sections.data ?? []) as ScuntSection[],
      (tasks.data ?? []) as ScuntTask[],
    ).find((p) => p.id === sub.task_id);
    if (prompt) code = prompt.code;
  }

  const files = media.map((m, i) => ({
    key: m.key,
    fileName: submissionFileName(code, sub.submitter_name, m.contentType, i, media.length),
  }));

  try {
    if (req.nextUrl.searchParams.get("format") === "json") {
      const out = await Promise.all(
        files.map(async (f) => ({
          fileName: f.fileName,
          url: await createPresignedDownload(f.key, f.fileName),
        })),
      );
      return NextResponse.json({ files: out });
    }
    const index = Math.min(Math.max(0, int(req.nextUrl.searchParams.get("i"), 0)), files.length - 1);
    const url = await createPresignedDownload(files[index].key, files[index].fileName);
    return NextResponse.redirect(url, 302);
  } catch (err) {
    console.error(err);
    return jsonError("R2 is not configured.", 500);
  }
}
