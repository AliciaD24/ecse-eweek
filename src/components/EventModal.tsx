"use client";

import { CaptainList } from "@/components/CaptainList";
import { EventSignupPanel } from "@/components/EventSignupPanel";
import { EventTags } from "@/components/EventTags";
import { Modal } from "@/components/Modal";
import { formatDayHeading, formatTimeRange } from "@/lib/time";
import { splitEventTitle } from "@/lib/event-title";
import type { EventCategory, EventWithCaptains } from "@/lib/types";

export function CategoryChips({
  names,
  categories,
}: {
  names: string[];
  categories: EventCategory[];
}) {
  if (!names.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {names.map((n) => {
        const color = categories.find((c) => c.name === n)?.color ?? "#94a0bd";
        return (
          <span key={n} className="chip" style={{ borderColor: `${color}80`, color }}>
            {n}
          </span>
        );
      })}
    </div>
  );
}

export function EventModal({
  event,
  categories,
  count,
  now,
  onClose,
  onCount,
}: {
  event: EventWithCaptains | null;
  categories: EventCategory[];
  count: number;
  now: number;
  onClose: () => void;
  onCount?: (eventId: string, count: number) => void;
}) {
  return (
    <Modal open={Boolean(event)} onClose={onClose} title={event ? splitEventTitle(event.title).name : ""} wide>
      {event && (
        <div className="space-y-4">
          <div className="space-y-1 text-sm">
            {splitEventTitle(event.title).themed && (
              <div className="text-base text-rust-soft">{splitEventTitle(event.title).themed}</div>
            )}
            <div className="font-semibold text-accent">
              {formatDayHeading(event.starts_at)} · {formatTimeRange(event.starts_at, event.ends_at)}
            </div>
            {event.location && <div className="text-muted">{event.location}</div>}
            <CategoryChips names={event.categories} categories={categories} />
            <EventTags setting={event.setting} alcohol={event.alcohol} />
          </div>
          {event.alcohol === "drinking" && (
            <div className="rounded-lg border border-rust/50 bg-rust/10 px-3 py-2 text-sm font-semibold text-rust-soft">
              Alcohol will be present at this event.
            </div>
          )}
          {event.short_description && <p className="font-medium">{event.short_description}</p>}
          {event.long_description && (
            <p className="whitespace-pre-line text-sm text-muted">{event.long_description}</p>
          )}
          {event.access_info && (
            <div className="rounded-lg border border-line p-3 text-sm">
              <div className="mb-1 text-sm font-semibold text-muted">
                Accessibility & what to bring
              </div>
              <p className="whitespace-pre-line">{event.access_info}</p>
            </div>
          )}
          <div>
            <h3 className="mb-2 font-bold">Captains at this event</h3>
            <CaptainList captains={event.captains} />
          </div>
          <EventSignupPanel
            key={event.id}
            eventId={event.id}
            initialCount={count}
            ended={Date.parse(event.ends_at) < now}
            onCount={(c) => onCount?.(event.id, c)}
          />
        </div>
      )}
    </Modal>
  );
}
