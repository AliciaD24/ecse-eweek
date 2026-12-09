import { NextRequest, NextResponse } from "next/server";
import {
  captainCookieOptions,
  createCaptainSessionToken,
  isCaptainAuthenticated,
  verifyCaptainPin,
} from "@/lib/captains-auth";
import { jsonError, readJson } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  return NextResponse.json({ authenticated: await isCaptainAuthenticated() });
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit("captain-auth", getClientIp(req), 8, 15 * 60_000)) {
    return jsonError("Too many attempts. Try again in a few minutes.", 429);
  }
  const body = await readJson(req);
  const pin = typeof body?.pin === "string" ? body.pin : "";
  if (!pin || !verifyCaptainPin(pin)) return jsonError("Incorrect PIN.", 401);

  let token: string;
  try {
    token = createCaptainSessionToken();
  } catch (err) {
    console.error(err);
    return jsonError("Server is missing CAPTAIN_SESSION_SECRET.", 500);
  }
  const res = NextResponse.json({ ok: true });
  const { name, ...opts } = captainCookieOptions();
  res.cookies.set(name, token, opts);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  const { name, ...opts } = captainCookieOptions();
  res.cookies.set(name, "", { ...opts, maxAge: 0 });
  return res;
}
