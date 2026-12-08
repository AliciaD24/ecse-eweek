/**
 * Normalise a Messenger profile link or bare handle into an https://m.me/ URL.
 * Accepts: "m.me/jane.doe", "https://www.facebook.com/jane.doe",
 * "facebook.com/profile.php?id=123", "@jane.doe", "jane.doe".
 */
export function messengerUrl(input: string): string {
  const raw = input.trim();
  if (!raw) return "";
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "m.me") {
      const handle = u.pathname.replace(/^\/+|\/+$/g, "");
      if (/^[A-Za-z0-9.\-_]+$/.test(handle)) return `https://m.me/${handle}`;
    }
    if (host.endsWith("facebook.com") || host.endsWith("messenger.com")) {
      const id = u.searchParams.get("id");
      if (id && /^\d+$/.test(id)) return `https://m.me/${id}`;
      const seg = u.pathname
        .replace(/^\/+|\/+$/g, "")
        .replace(/^t\//, "")
        .split("/")[0];
      if (seg && /^[A-Za-z0-9.\-_]+$/.test(seg)) return `https://m.me/${seg}`;
    }
  } catch {
    // fall through to handle parsing
  }
  const handle = raw.replace(/^@/, "").replace(/\s+/g, "");
  if (/^[A-Za-z0-9.\-_]+$/.test(handle)) return `https://m.me/${handle}`;
  // Never echo arbitrary input as a link target (no javascript:/off-site URLs).
  return `https://www.facebook.com/search/top?q=${encodeURIComponent(raw)}`;
}
