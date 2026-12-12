import { NextRequest, NextResponse } from "next/server";
import { isUuid, jsonError, readJson, str } from "@/lib/http";
import { checkRateLimit, getClientIp, isHoneypotTripped } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

/**
 * Zero-account, name-only RSVP. Names are readable only via the service role
 * (captains); the response returns just the public RSVP count.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid event.");

  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  if (isHoneypotTripped(body.website)) return jsonError("Request rejected.");
  if (!checkRateLimit("event-signup", getClientIp(req), 20, 10 * 60_000)) {
    return jsonError("Too many sign-ups from this device. Try again later.", 429);
  }

  const name = str(body.participant_name, 80).replace(/\s+/g, " ");
  if (!name) return jsonError("Your name is required.");

  const sb = createAdminSupabaseClient();
  const { data: event } = await sb
    .from("events")
    .select("id,ends_at")
    .eq("id", id)
    .maybeSingle();
  if (!event) return jsonError("Event not found.", 404);
  if (Date.parse(event.ends_at) < Date.now()) return jsonError("This event has already ended.");

  // One RSVP per name per event (case-insensitive): re-submitting is a no-op.
  const { data: existing } = await sb
    .from("event_signups")
    .select("id")
    .eq("event_id", id)
    .ilike("participant_name", name.replace(/[%_\\]/g, (c) => `\\${c}`))
    .limit(1)
    .maybeSingle();

  const alreadySignedUp = Boolean(existing);
  if (!existing) {
    const { error } = await sb
      .from("event_signups")
      .insert({ event_id: id, participant_name: name });
    if (error) return jsonError(error.message, 500);
  }

  const { count } = await sb
    .from("event_signups")
    .select("id", { count: "exact", head: true })
    .eq("event_id", id);

  return NextResponse.json({ ok: true, alreadySignedUp, count: count ?? 0 });
}
