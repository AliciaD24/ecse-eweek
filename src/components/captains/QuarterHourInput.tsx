"use client";

/** 15-minute slots: 00:00, 00:15 … 23:45 */
const SLOTS = Array.from({ length: 96 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const label = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return { value, label };
});

/** Round a "YYYY-MM-DDTHH:mm" value to the nearest quarter hour. */
export function snapToQuarterHour(value: string): string {
  const m = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!m) return value;
  let total = Math.round((+m[2] * 60 + +m[3]) / 15) * 15;
  let date = m[1];
  if (total >= 1440) {
    total -= 1440;
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    date = d.toISOString().slice(0, 10);
  }
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${date}T${hh}:${mm}`;
}

/**
 * Date + time picker whose time snaps to :00/:15/:30/:45.
 * Value/onChange use the datetime-local format ("YYYY-MM-DDTHH:mm").
 */
export function QuarterHourInput({
  id,
  value,
  onChange,
  required,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const [date = "", time = ""] = value ? value.split("T") : [];
  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <input
        id={id}
        type="date"
        required={required}
        value={date}
        onChange={(e) => onChange(e.target.value ? `${e.target.value}T${time || "12:00"}` : "")}
      />
      <select
        aria-label="Time"
        required={required}
        value={time.slice(0, 5)}
        onChange={(e) => date && onChange(`${date}T${e.target.value}`)}
        disabled={!date}
        className="w-32"
      >
        {!time && <option value="">Time</option>}
        {SLOTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}
