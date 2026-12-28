import { NextResponse } from "next/server";
import { jsonError, requireCaptain } from "@/lib/http";
import { getR2Usage } from "@/lib/r2";

export async function GET() {
  const denied = await requireCaptain();
  if (denied) return denied;
  try {
    return NextResponse.json(await getR2Usage());
  } catch (err) {
    console.error(err);
    return jsonError("Couldn't read storage. Check the Cloudflare R2 keys.", 502);
  }
}
