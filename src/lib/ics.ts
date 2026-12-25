import type { Release } from "./types";

// every kind of line break becomes a literal \n; other control characters are dropped
const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n").replace(/[\x00-\x1f\x7f]/g, "");
const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/** An all-day calendar event, or null when there is no date. */
export function toIcs(r: Release): string | null {
  if (!r.date) return null;
  const start = new Date(`${r.date}T00:00:00Z`);
  const end = new Date(start.getTime() + 864e5);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Call Sheet//EN", "BEGIN:VEVENT",
    `UID:${r.id}@call-sheet`,
    `DTSTAMP:${new Date(r.updatedAt).toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${day(start)}`,
    `DTEND;VALUE=DATE:${day(end)}`,
    `SUMMARY:${esc(r.title)} comes out`,
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
