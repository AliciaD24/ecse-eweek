/**
 * One-time seed: imports the E-Week schedule CSV into Supabase `events`
 * (and creates any missing `event_categories`).
 *
 * Usage (Node 22.18+ / 24 runs TypeScript directly):
 *   node scripts/seed-schedule.ts --start=2027-01-18 --dry-run
 *   node scripts/seed-schedule.ts --start=2027-01-18
 *
 * Options:
 *   --start=YYYY-MM-DD  Date of "Day 1" in America/Toronto (or EWEEK_START_DATE).
 *   --csv=path          CSV file (default: scripts/data/eweek_schedule_reference.csv).
 *   --dry-run           Print the rows that would be inserted; no network calls.
 *
 * Re-running is safe: an event with the same title and start time is skipped.
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { torontoLocalInputToIso, formatDateTime } from "../src/lib/time.ts";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const NEW_CATEGORIES: Record<string, string> = {
  "Day Events": "#facc15",
  "Night Events": "#a78bfa",
  Sports: "#2dd4bf",
  "Logic/Games": "#60a5fa",
  Rookie: "#f472b6",
  "Design Comp": "#d97706",
  Ongoing: "#4ade80",
  DTCI: "#f87171",
};

const SPORT_TYPES = new Set([
  "Dodgeball",
  "Broomball",
  "Water Polo",
  "Rookie Tug of War",
  "Mountain Run",
  "Chariot Races",
]);

/** Brain / table-game events. */
const LOGIC_GAME_PATTERN =
  /^(Spelling Bee|Trivia|Chess|Beer Die|Foosball|Aptitude Test|Are You Smarter|Video Games|Drunk Puzzling|3 Man)/i;

/** Locations that are outside (matched against the CSV location). */
const OUTDOOR_PATTERN =
  /lower field|iron rink|mont royal|courtyard|roddick|downtown|campus-wide/i;
const INDOOR_PATTERN =
  /common room|caf[eé] campus|pool|arena|bar|imagemotion|bain|gerts|lounge|office|lobby|eus mall/i;

/** Events at or after this hour are "Night Events". */
const NIGHT_START_HOUR = 21;
/** Times used when the CSV says "All Week" / "Daily ...". */
const ALL_WEEK_START = "09:00";
const ALL_WEEK_END = "23:59";
const WEEK_DAYS = 5;

// ---------------------------------------------------------------------------
// Args & env
// ---------------------------------------------------------------------------
const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.join("=") || "true"] as const;
  }),
);
const dryRun = args.get("dry-run") === "true";
const csvPath = resolve(
  args.get("csv") ?? "scripts/data/eweek_schedule_reference.csv",
);
const startDate = args.get("start") ?? process.env.EWEEK_START_DATE ?? "";

if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
  fail("Pass the Day 1 date: --start=YYYY-MM-DD (or set EWEEK_START_DATE).");
}

function fail(msg: string): never {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

function loadEnvLocal() {
  const file = resolve(".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

// ---------------------------------------------------------------------------
// CSV parsing (RFC 4180: quoted fields, escaped quotes, embedded newlines)
// ---------------------------------------------------------------------------
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  const keys = header.map((h) => h.trim().replace(/^﻿/, ""));
  return body.map((r) =>
    Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])),
  );
}

// ---------------------------------------------------------------------------
// Date helpers (all wall-clock times are America/Toronto)
// ---------------------------------------------------------------------------
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayDate(dayNumber: number): string {
  return addDays(startDate, dayNumber - 1);
}

/** "9:30 PM" -> "21:30" */
function to24h(t: string): string | null {
  const m = t.match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) return null;
  let h = +m[1] % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

function toIso(ymd: string, hhmm: string): string {
  const iso = torontoLocalInputToIso(`${ymd}T${hhmm}`);
  if (!iso) fail(`Bad date/time: ${ymd} ${hhmm}`);
  return iso;
}

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/** "Sunday 12:00 PM" -> that weekday on/after Day 1. */
function weekdayTime(value: string): { ymd: string; hhmm: string } | null {
  const m = value.match(/^(\w+)\s+(.+)$/);
  if (!m) return null;
  const target = WEEKDAYS.indexOf(m[1].toLowerCase());
  const hhmm = to24h(m[2]);
  if (target < 0 || !hhmm) return null;
  const start = new Date(`${startDate}T12:00:00Z`).getUTCDay();
  return { ymd: addDays(startDate, (target - start + 7) % 7), hhmm };
}

/** Resolve one side of an Ongoing row ("All Week", "Day 4", "Daily Morning", ...). */
function ongoingPoint(
  value: string,
  side: "start" | "end",
): { ymd: string; hhmm: string } {
  const dayMatch = value.match(/^Day\s+(\d+)$/i);
  if (dayMatch) {
    return {
      ymd: dayDate(+dayMatch[1]),
      hhmm: side === "start" ? ALL_WEEK_START : ALL_WEEK_END,
    };
  }
  const wd = weekdayTime(value);
  if (wd) return wd;
  // "All Week", "Daily Morning", "Daily Before Night Event", ...
  return side === "start"
    ? { ymd: dayDate(1), hhmm: ALL_WEEK_START }
    : { ymd: dayDate(WEEK_DAYS), hhmm: ALL_WEEK_END };
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------
type CsvRow = Record<string, string>;
type EventInsert = {
  title: string;
  short_description: string;
  long_description: string;
  access_info: string;
  location: string;
  starts_at: string;
  ends_at: string;
  categories: string[];
  setting: "" | "indoor" | "outdoor" | "both";
  alcohol: "" | "drinking" | "non_drinking";
};

function settingFor(location: string): EventInsert["setting"] {
  if (/^everywhere/i.test(location)) return "both";
  const out = OUTDOOR_PATTERN.test(location);
  const inside = INDOOR_PATTERN.test(location);
  return out && inside ? "both" : out ? "outdoor" : inside ? "indoor" : "";
}

function alcoholFor(level: string): EventInsert["alcohol"] {
  if (/^(not present|non-drinking)$/i.test(level)) return "non_drinking";
  if (/present/i.test(level)) return "drinking";
  return "";
}

function yes(v: string) {
  return /^yes$/i.test(v);
}

function clip(s: string, max: number) {
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

function buildTitle(r: CsvRow) {
  const type = r.event_type;
  const themed = r.themed_title;
  if (!themed || themed === type || themed.startsWith(type))
    return clip(themed || type, 120);
  return clip(`${type}: ${themed}`, 120);
}

function categorize(r: CsvRow, startHour: number, ongoing: boolean): string[] {
  const cats = new Set<string>();
  if (ongoing) cats.add("Ongoing");
  else cats.add(startHour >= NIGHT_START_HOUR ? "Night Events" : "Day Events");
  if (SPORT_TYPES.has(r.event_type)) cats.add("Sports");
  if (LOGIC_GAME_PATTERN.test(r.event_type)) cats.add("Logic/Games");
  if (
    /rookie/i.test(r.event_type) ||
    /^(\d[\d-]*\s+)?(all\s+)?rookies\b/i.test(r.participants)
  ) {
    cats.add("Rookie");
  }
  if (
    /design comp/i.test(r.event_type) ||
    /design competition package/i.test(r.long_description)
  ) {
    cats.add("Design Comp");
  }
  if (yes(r.dtci)) cats.add("DTCI");
  return [...cats];
}

function mapRow(r: CsvRow): EventInsert {
  const ongoing = /^ongoing$/i.test(r.day);
  let startsAt: string;
  let endsAt: string;
  let startHour: number;
  let whenNote = "";

  if (ongoing) {
    const s = ongoingPoint(r.start_time, "start");
    const e = ongoingPoint(r.end_time, "end");
    startsAt = toIso(s.ymd, s.hhmm);
    endsAt = toIso(e.ymd, e.hhmm);
    startHour = +s.hhmm.slice(0, 2);
    whenNote = `When: ${r.start_time} → ${r.end_time}`;
  } else {
    const dayMatch = r.day.match(/^Day\s+(\d+)$/i);
    const start = to24h(r.start_time);
    const end = to24h(r.end_time);
    if (!dayMatch || !start || !end)
      fail(`Can't read day/time for "${r.themed_title}"`);
    const ymd = dayDate(+dayMatch[1]);
    startsAt = toIso(ymd, start);
    // An end time at or before the start (e.g. 9 PM → 1 AM) is the next morning.
    endsAt = toIso(end <= start ? addDays(ymd, 1) : ymd, end);
    startHour = +start.slice(0, 2);
  }

  const details = [
    whenNote,
    r.participants && `Participants: ${r.participants}`,
    r.points_system && `Points: ${r.points_system}`,
    `Double-sub: ${yes(r.double_sub) ? "Yes" : "No"}`,
    yes(r.dtci) && "Damn Thing Check-In (DTCI) event",
  ].filter(Boolean);

  const access = [
    r.accessibility_safety,
    r.alcohol_level &&
      r.alcohol_level !== "N/A" &&
      `Alcohol: ${r.alcohol_level}`,
    yes(r.dtci) && "Damn Thing check-in is only open during the first hour.",
  ].filter(Boolean);

  return {
    title: buildTitle(r),
    short_description: clip(r.short_description, 120),
    long_description: [r.long_description, details.join("\n")]
      .filter(Boolean)
      .join("\n\n"),
    access_info: access.join("\n"),
    location: r.location,
    starts_at: startsAt,
    ends_at: endsAt,
    categories: categorize(r, startHour, ongoing),
    setting: settingFor(r.location),
    alcohol: alcoholFor(r.alcohol_level),
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  if (!existsSync(csvPath)) fail(`CSV not found: ${csvPath}`);
  const rows = parseCsv(readFileSync(csvPath, "utf8"));
  const events = rows.map(mapRow);

  for (const e of events) {
    if (Date.parse(e.ends_at) <= Date.parse(e.starts_at)) {
      fail(
        `"${e.title}" ends before it starts (${e.starts_at} → ${e.ends_at})`,
      );
    }
  }

  console.log(
    `Parsed ${events.length} events from ${csvPath} (Day 1 = ${startDate}).\n`,
  );
  for (const e of events) {
    console.log(
      `• ${formatDateTime(e.starts_at)} → ${formatDateTime(e.ends_at)}  ${e.title}\n` +
        `    [${e.categories.join(", ")}] ${e.setting || "?"}/${e.alcohol || "?"} @ ${e.location}`,
    );
  }

  if (dryRun) {
    console.log("\nDry run: nothing written.");
    return;
  }

  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    fail(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local.",
    );
  }
  const sb = createClient(url, key, { auth: { persistSession: false } });

  // 1. Categories (create only the missing ones; existing colors are left alone).
  const used = new Set(events.flatMap((e) => e.categories));
  const { data: existingCats, error: catErr } = await sb
    .from("event_categories")
    .select("name");
  if (catErr) fail(`Reading categories: ${catErr.message}`);
  const have = new Set((existingCats ?? []).map((c) => c.name));
  const missing = [...used]
    .filter((n) => !have.has(n))
    .map((name) => ({ name, color: NEW_CATEGORIES[name] ?? "#999999" }));
  if (missing.length) {
    const { error } = await sb.from("event_categories").insert(missing);
    if (error) fail(`Creating categories: ${error.message}`);
  }
  console.log(
    `\nCategories created: ${missing.map((c) => c.name).join(", ") || "none"}`,
  );

  // 2. Events (skip ones already imported: same title + start).
  const { data: existing, error: evErr } = await sb
    .from("events")
    .select("title,starts_at");
  if (evErr) fail(`Reading events: ${evErr.message}`);
  const seen = new Set(
    (existing ?? []).map(
      (e) => `${e.title}|${new Date(e.starts_at).toISOString()}`,
    ),
  );
  const toInsert = events.filter((e) => !seen.has(`${e.title}|${e.starts_at}`));
  if (toInsert.length) {
    const { error } = await sb.from("events").insert(toInsert);
    if (error) fail(`Inserting events: ${error.message}`);
  }
  console.log(
    `Events inserted: ${toInsert.length} (skipped ${events.length - toInsert.length} already present).`,
  );
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
