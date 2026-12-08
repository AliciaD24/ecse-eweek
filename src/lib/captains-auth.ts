import crypto from "node:crypto";
import { cookies } from "next/headers";

export const CAPTAIN_COOKIE_NAME = "ecse_captain_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const secret = process.env.CAPTAIN_SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("CAPTAIN_SESSION_SECRET must be at least 16 characters.");
  }
  return secret;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    // Burn constant time against a dummy compare before returning false.
    crypto.timingSafeEqual(aBuf, aBuf);
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function verifyCaptainPin(pin: string): boolean {
  const expected = process.env.CAPTAIN_PIN;
  if (!expected) return false;
  return timingSafeEqualStr(pin.trim(), expected);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createCaptainSessionToken(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ role: "captain", exp })).toString(
    "base64url",
  );
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifyCaptainSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  try {
    const expectedSig = signPayload(payload);
    if (!timingSafeEqualStr(sig, expectedSig)) return false;
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { role?: string; exp?: number };
    if (decoded.role !== "captain" || typeof decoded.exp !== "number") {
      return false;
    }
    return decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function isCaptainAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(CAPTAIN_COOKIE_NAME)?.value;
    return verifyCaptainSessionToken(token);
  } catch {
    return false;
  }
}

export function captainCookieOptions() {
  return {
    name: CAPTAIN_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
