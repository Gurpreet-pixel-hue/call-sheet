import type { Release, ReleaseType, Status } from "./types";

export function missing(r: Release): string[] {
  const out: string[] = [];
  if (!r.date && r.status !== "released") out.push("date");
  if (r.cover.kind === "none") out.push("cover");
  if (!r.playerUrl) out.push("player");
  if (!r.credits.length) out.push("credits");
  if (!r.links.length) out.push("links");
  return out;
}

const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const daysUntil = (date: string, today: string) => Math.round((utc(date) - utc(today)) / 864e5);

export function localDay(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const isLate = (r: Release, today: string) => r.status !== "released" && !!r.date && r.date < today;

/** Upcoming by date (late ones first, undated last); released newest first. */
export function split(list: Release[], today: string) {
  const upcoming = list
    .filter((r) => r.status !== "released")
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  const released = list
    .filter((r) => r.status === "released")
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const next = upcoming.find((r) => r.date && r.date >= today) ?? upcoming.find((r) => r.date) ?? null;
  return { upcoming, released, next };
}

export type Filter = { type: ReleaseType | ""; status: Status | ""; q: string };

export function filterReleases(list: Release[], { type, status, q }: Filter): Release[] {
  const needle = q.trim().toLocaleLowerCase();
  return list.filter(
    (r) =>
      (!type || r.type === type) &&
      (!status || r.status === status) &&
      (!needle || `${r.title} ${r.kind}`.toLocaleLowerCase().includes(needle)),
  );
}

/**
 * Merge by id. A newer incoming copy updates status, progress and views (the only
 * fields the endpoints change). An older one is ignored, so nothing rolls back.
 */
export function merge(current: Release[], incoming: Release[]): Release[] {
  const byId = new Map(current.map((r) => [r.id, r]));
  for (const r of incoming) {
    const have = byId.get(r.id);
    if (!have) byId.set(r.id, r);
    else if (r.updatedAt > have.updatedAt) {
      const { status, progress, views, updatedAt } = r;
      byId.set(r.id, { ...have, status, progress, views, updatedAt });
    }
  }
  return [...byId.values()];
}
