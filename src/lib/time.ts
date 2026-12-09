export const TORONTO_TZ = "America/Toronto";

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TORONTO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD in Toronto time. */
export function torontoDayKey(iso: string | Date): string {
  return dayKeyFmt.format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatDayHeading(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TZ,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatTime(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TZ,
    hour: "numeric",
    minute: "2-digit",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatDateTime(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatTimeRange(startIso: string, endIso: string): string {
  const sameDay = torontoDayKey(startIso) === torontoDayKey(endIso);
  return sameDay
    ? `${formatTime(startIso)} – ${formatTime(endIso)}`
    : `${formatDateTime(startIso)} – ${formatDateTime(endIso)}`;
}

/** Group items by Toronto calendar day, preserving input order. */
export function groupByTorontoDay<T>(
  items: T[],
  getIso: (item: T) => string,
): { dayKey: string; label: string; items: T[] }[] {
  const map = new Map<string, { dayKey: string; label: string; items: T[] }>();
  for (const item of items) {
    const iso = getIso(item);
    const key = torontoDayKey(iso);
    if (!map.has(key)) {
      map.set(key, { dayKey: key, label: formatDayHeading(iso), items: [] });
    }
    map.get(key)!.items.push(item);
  }
  return [...map.values()];
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "closed";
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  const s = Math.max(0, Math.floor((ms % 60000) / 1000));
  return `${m}m ${s}s`;
}

/**
 * Convert an ISO timestamp to the value of an <input type="datetime-local">
 * expressed in Toronto wall-clock time.
 */
export function isoToTorontoLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TORONTO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function torontoOffsetMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TORONTO_TZ,
    timeZoneName: "longOffset",
  }).formatToParts(date);
  const tz = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = tz.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** Interpret a datetime-local value as Toronto wall-clock time; return ISO (UTC). */
export function torontoLocalInputToIso(value: string): string | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Two passes handle DST boundaries correctly.
  let offset = torontoOffsetMinutes(new Date(asUtc));
  let ts = asUtc - offset * 60000;
  offset = torontoOffsetMinutes(new Date(ts));
  ts = asUtc - offset * 60000;
  return new Date(ts).toISOString();
}

export type LiveStatus<T extends { starts_at: string; ends_at: string }> = {
  happening: T[];
  next: T | null;
};

export function computeLiveStatus<T extends { starts_at: string; ends_at: string }>(
  events: T[],
  now: number,
): LiveStatus<T> {
  const sorted = [...events].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
  const happening = sorted.filter(
    (e) => Date.parse(e.starts_at) <= now && Date.parse(e.ends_at) > now,
  );
  const next = sorted.find((e) => Date.parse(e.starts_at) > now) ?? null;
  return { happening, next };
}
