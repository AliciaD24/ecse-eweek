import { int, isoOrNull, isUuid, str } from "@/lib/http";
import { messengerUrl } from "@/lib/messenger";
import {
  DELIVERABLE_STATUSES,
  EVENT_ALCOHOL,
  EVENT_SETTINGS,
  type DeliverableStatus,
  type EventAlcohol,
  type EventSetting,
} from "@/lib/types";

type Row = Record<string, unknown>;
type SanitizeResult = { row: Row } | { error: string };

export type ResourceConfig = {
  table: string;
  /** Build an insert/update row from untrusted JSON. `partial` = PATCH semantics. */
  sanitize: (body: Row, partial: boolean) => SanitizeResult;
};

function has(body: Row, key: string) {
  return Object.prototype.hasOwnProperty.call(body, key);
}

/** Copy `key` into `row` when present (or always when not partial). */
function pick(
  row: Row,
  body: Row,
  partial: boolean,
  key: string,
  map: (v: unknown) => unknown,
) {
  if (!partial || has(body, key)) row[key] = map(body[key]);
}

function requireText(row: Row, key: string, label: string): string | null {
  return typeof row[key] === "string" && (row[key] as string).length > 0
    ? null
    : `${label} is required.`;
}

export const RESOURCES: Record<string, ResourceConfig> = {
  events: {
    table: "events",
    sanitize(body, partial) {
      const row: Row = {};
      pick(row, body, partial, "title", (v) => str(v, 120));
      pick(row, body, partial, "short_description", (v) => str(v, 120));
      pick(row, body, partial, "long_description", (v) => str(v, 4000));
      pick(row, body, partial, "access_info", (v) => str(v, 1000));
      pick(row, body, partial, "captain_notes", (v) => str(v, 2000));
      pick(row, body, partial, "location", (v) => str(v, 200));
      pick(row, body, partial, "starts_at", isoOrNull);
      pick(row, body, partial, "ends_at", isoOrNull);
      pick(row, body, partial, "categories", (v) =>
        Array.isArray(v)
          ? v.map((c) => str(c, 24)).filter(Boolean).slice(0, 8)
          : [],
      );
      pick(row, body, partial, "setting", (v) =>
        EVENT_SETTINGS.includes(v as EventSetting) ? v : "",
      );
      pick(row, body, partial, "alcohol", (v) =>
        EVENT_ALCOHOL.includes(v as EventAlcohol) ? v : "",
      );
      if (!partial || has(body, "title")) {
        const err = requireText(row, "title", "Title");
        if (err) return { error: err };
      }
      if (!partial && (!row.starts_at || !row.ends_at)) {
        return { error: "Start and end times are required." };
      }
      if (
        row.starts_at &&
        row.ends_at &&
        Date.parse(row.ends_at as string) <= Date.parse(row.starts_at as string)
      ) {
        return { error: "End time must be after start time." };
      }
      if (partial && (row.starts_at === null || row.ends_at === null)) {
        return { error: "Invalid start/end time." };
      }
      return { row };
    },
  },
  captains: {
    table: "captains",
    sanitize(body, partial) {
      const row: Row = {};
      pick(row, body, partial, "name", (v) => str(v, 80));
      pick(row, body, partial, "role_label", (v) => str(v, 60) || "Captain");
      pick(row, body, partial, "messenger_url", (v) => messengerUrl(str(v, 200)).slice(0, 200));
      for (const [k, label] of [
        ["name", "Name"],
        ["messenger_url", "Messenger link"],
      ] as const) {
        if (!partial || has(body, k)) {
          const err = requireText(row, k, label);
          if (err) return { error: err };
        }
      }
      return { row };
    },
  },
  deliverables: {
    table: "ongoing_deliverables",
    sanitize(body, partial) {
      const row: Row = {};
      pick(row, body, partial, "title", (v) => str(v, 120));
      pick(row, body, partial, "description", (v) => str(v, 300));
      pick(row, body, partial, "owner_note", (v) => str(v, 120));
      pick(row, body, partial, "due_at", isoOrNull);
      pick(row, body, partial, "sort_order", (v) => int(v, 0));
      pick(row, body, partial, "status", (v) =>
        DELIVERABLE_STATUSES.includes(v as DeliverableStatus) ? v : "in_progress",
      );
      if (!partial || has(body, "title")) {
        const err = requireText(row, "title", "Title");
        if (err) return { error: err };
      }
      row.updated_at = new Date().toISOString();
      return { row };
    },
  },
  scores: {
    table: "score_entries",
    sanitize(body, partial) {
      const row: Row = {};
      pick(row, body, partial, "source_label", (v) => str(v, 120));
      pick(row, body, partial, "note", (v) => str(v, 500));
      pick(row, body, partial, "points", (v) => Math.max(-10000, Math.min(10000, int(v, 0))));
      pick(row, body, partial, "event_id", (v) => (isUuid(v) ? v : null));
      if (!partial || has(body, "awarded_at")) {
        row.awarded_at = isoOrNull(body.awarded_at) ?? new Date().toISOString();
      }
      if (!partial || has(body, "source_label")) {
        const err = requireText(row, "source_label", "Source");
        if (err) return { error: err };
      }
      return { row };
    },
  },
  "scunt-tasks": {
    table: "scunt_tasks",
    sanitize(body, partial) {
      const row: Row = {};
      pick(row, body, partial, "section_key", (v) => str(v, 40));
      pick(row, body, partial, "text", (v) => str(v, 500));
      pick(row, body, partial, "note", (v) => str(v, 500));
      pick(row, body, partial, "points", (v) => Math.max(0, int(v, 50)));
      pick(row, body, partial, "sort_order", (v) => int(v, 0));
      for (const [k, label] of [
        ["section_key", "Section"],
        ["text", "Prompt text"],
      ] as const) {
        if (!partial || has(body, k)) {
          const err = requireText(row, k, label);
          if (err) return { error: err };
        }
      }
      return { row };
    },
  },
};

export function sanitizeCaptainIds(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  return [...new Set(v.filter(isUuid))].slice(0, 40);
}
