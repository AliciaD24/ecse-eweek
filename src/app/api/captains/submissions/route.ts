import { NextRequest, NextResponse } from "next/server";
import { isUuid, jsonError, requireCaptain } from "@/lib/http";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { SUBMISSION_STATUSES, type SubmissionStatus } from "@/lib/types";

export async function GET(req: NextRequest) {
  const denied = await requireCaptain();
  if (denied) return denied;

  const status = req.nextUrl.searchParams.get("status");
  const taskId = req.nextUrl.searchParams.get("task_id");

  const sb = createAdminSupabaseClient();
  let q = sb
    .from("scunt_submissions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (status && SUBMISSION_STATUSES.includes(status as SubmissionStatus)) {
    q = q.eq("status", status);
  }
  if (taskId && isUuid(taskId)) q = q.eq("task_id", taskId);

  const { data, error } = await q;
  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ submissions: data ?? [] });
}
