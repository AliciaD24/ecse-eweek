import { NextRequest } from "next/server";
import { timingSafeEqualStr } from "@/lib/captains-auth";

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

// Sliding-window in-memory rate limit per route + IP.
// Protects public endpoints against bursts within a warm Vercel instance.
export function checkRateLimit(
  scope: string,
  ip: string,
  maxRequests: number,
  windowMs: number,
): boolean {
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
  if (entry.timestamps.length >= maxRequests) {
    buckets.set(key, entry);
    return false;
  }
  entry.timestamps.push(now);
  buckets.set(key, entry);
  return true;
}

export function isHoneypotTripped(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function verifyTeamAccessCode(code: unknown): boolean {
  const expected = process.env.TEAM_ACCESS_CODE;
  if (!expected) return false;
  if (typeof code !== "string") return false;
  return timingSafeEqualStr(code.trim().toLowerCase(), expected.trim().toLowerCase());
}
