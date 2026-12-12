import { NextRequest, NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { MAX_IMAGE_MB, MAX_VIDEO_MB } from "@/lib/media-limits";
import { createPresignedUpload, maxBytesForKind, mediaKindFor } from "@/lib/r2";
import {
  checkRateLimit,
  getClientIp,
  isHoneypotTripped,
  verifyTeamAccessCode,
} from "@/lib/rate-limit";

/**
 * Shared gate for public writes: honeypot + rate limit + TEAM_ACCESS_CODE.
 * Returns an error response, or the parsed body when the request may proceed.
 */
export async function gatePublicWrite(
  req: NextRequest,
  scope: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ error: NextResponse } | { body: Record<string, unknown> }> {
  const body = await readJson(req);
  if (!body) return { error: jsonError("Invalid JSON body.") };
  if (isHoneypotTripped(body.website)) {
    // Pretend success-ish without doing work so bots don't adapt.
    return { error: jsonError("Request rejected.", 400) };
  }
  if (!checkRateLimit(scope, getClientIp(req), maxRequests, windowMs)) {
    return { error: jsonError("Slow down — too many uploads. Try again in a few minutes.", 429) };
  }
  if (!verifyTeamAccessCode(body.accessCode)) {
    return { error: jsonError("Incorrect team access code.", 403) };
  }
  return { body };
}

/** POST handler body for /api/{scunts,gallery}/upload-url. */
export async function handleUploadUrl(req: NextRequest, folder: "scunts" | "gallery") {
  const gate = await gatePublicWrite(req, `${folder}-upload-url`, 60, 10 * 60_000);
  if ("error" in gate) return gate.error;
  const { body } = gate;

  const contentType = typeof body.contentType === "string" ? body.contentType : "";
  const size = typeof body.size === "number" ? body.size : 0;
  const kind = mediaKindFor(contentType);
  if (!kind) return jsonError("Unsupported file type. Use JPEG/PNG/WebP photos or MP4/MOV video.");
  if (size <= 0 || size > maxBytesForKind(kind)) {
    return jsonError(
      kind === "video"
        ? `Video is too large (${MAX_VIDEO_MB} MB max). Paste a Google Drive/YouTube link instead.`
        : `Photo is too large (${MAX_IMAGE_MB} MB max).`,
    );
  }

  try {
    const presigned = await createPresignedUpload(folder, contentType);
    return NextResponse.json(presigned);
  } catch (err) {
    console.error(err);
    return jsonError("Media storage is not configured.", 500);
  }
}
