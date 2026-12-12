import type { EventAlcohol, EventSetting } from "@/lib/types";

export const SETTING_LABEL: Record<Exclude<EventSetting, "">, string> = {
  indoor: "Indoor",
  outdoor: "Outdoor",
  both: "Indoor + Outdoor",
};

export const ALCOHOL_LABEL: Record<Exclude<EventAlcohol, "">, string> = {
  drinking: "Alcohol will be present",
  non_drinking: "Non-drinking",
};

const SETTING_ICON: Record<Exclude<EventSetting, "">, string> = {
  indoor: "🏢",
  outdoor: "🌲",
  both: "🏢🌲",
};

/** Accessibility & environment badges (setting + alcohol presence). */
export function EventTags({
  setting,
  alcohol,
  className = "",
}: {
  setting: EventSetting;
  alcohol: EventAlcohol;
  className?: string;
}) {
  if (!setting && !alcohol) return null;
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {setting && (
        <span className="chip border-steel/60 text-muted">
          <span aria-hidden>{SETTING_ICON[setting]}</span> {SETTING_LABEL[setting]}
        </span>
      )}
      {alcohol === "drinking" && (
        <span className="chip border-rust/60 bg-rust/10 text-rust-soft">
          <span aria-hidden>🍺</span> {ALCOHOL_LABEL.drinking}
        </span>
      )}
      {alcohol === "non_drinking" && (
        <span className="chip border-accent/50 text-accent">
          <span aria-hidden>🧃</span> {ALCOHOL_LABEL.non_drinking}
        </span>
      )}
    </div>
  );
}

/** Compact icons for dense layouts (week grid). */
export function eventTagIcons(setting: EventSetting, alcohol: EventAlcohol): string {
  return [setting === "outdoor" || setting === "both" ? "🌲" : "", alcohol === "drinking" ? "🍺" : ""]
    .filter(Boolean)
    .join(" ");
}
