import { daysUntil } from "@/lib/release";

const at = (d: string) => new Date(`${d}T00:00:00Z`);
const format = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(at(d));

export const longDate = (d: string) => format(d, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
export const shortDate = (d: string, today: string) =>
  format(d, { day: "numeric", month: "short", ...(d.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }) });

export function countdown(date: string, today: string) {
  const days = daysUntil(date, today);
  if (days < 0) return "Past its date.";
  return days === 0 ? "Due today." : days === 1 ? "Out tomorrow." : `${days} days to go.`;
}

export function listWords(words: string[]) {
  return new Intl.ListFormat("en-GB", { type: "conjunction" }).format(words);
}
