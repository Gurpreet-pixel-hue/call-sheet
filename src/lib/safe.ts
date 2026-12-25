import { ART_IDS, STATUSES, type ArtId, type Cover, type Patch, type Release, type Status } from "./types";

export function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

/** A player URL from a short list of services, or null. */
export function embedSrc(value: string): string | null {
  const href = safeUrl(value);
  if (!href) return null;
  const u = new URL(href);
  const host = u.hostname.replace(/^(www|m)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v");
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = /^\/(\d+)$/.exec(u.pathname)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "open.spotify.com") {
    const m = /^\/(track|album|playlist|episode)\/(\w+)$/.exec(u.pathname);
    return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
  }
  if (host === "soundcloud.com" && u.pathname.length > 1)
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(href)}`;
  return null;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\x00-\x1f\x7f]+/g, " ").trim().slice(0, max) : "";
const count = (v: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null;
const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true;

function cover(v: unknown): Cover {
  if (isObject(v) && v.kind === "art" && ART_IDS.includes(v.id as ArtId)) return { kind: "art", id: v.id as ArtId };
  if (isObject(v) && v.kind === "image") {
    const url = safeUrl(v.url);
    if (url) return { kind: "image", url };
  }
  return { kind: "none" };
}

/** Rebuild a release from data we did not write: storage, share links, forms. */
export function parseRelease(v: unknown): Release | null {
  if (!isObject(v)) return null;
  const title = str(v.title, 120);
  if (!title || typeof v.id !== "string" || !/^[\w-]{1,64}$/.test(v.id)) return null;
  if ((v.type !== "film" && v.type !== "song") || !STATUSES.includes(v.status as Status)) return null;
  const list = (x: unknown) => (Array.isArray(x) ? x.filter(isObject) : []);
  return {
    id: v.id,
    title,
    type: v.type,
    kind: str(v.kind, 60),
    date: isDay(v.date) ? v.date : null,
    status: v.status as Status,
    progress: count(v.progress, 100) ?? 0,
    cover: cover(v.cover),
    playerUrl: safeUrl(v.playerUrl) ?? "",
    credits: list(v.credits)
      .map((c) => ({ role: str(c.role, 60), name: str(c.name, 80) }))
      .filter((c) => c.role && c.name)
      .slice(0, 30),
    links: list(v.links)
      .map((l) => ({ label: str(l.label, 60), url: safeUrl(l.url) ?? "" }))
      .filter((l) => l.label && l.url)
      .slice(0, 12),
    views: count(v.views),
    updatedAt: typeof v.updatedAt === "string" && !Number.isNaN(Date.parse(v.updatedAt)) ? v.updatedAt : new Date(0).toISOString(),
    sample: v.sample === true,
  };
}

/** Outside tools may change only these three fields. No free text. */
export function parsePatch(body: unknown): { ok: true; patch: Patch } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  if (!isObject(body)) return no("Send a JSON object.");
  const keys = Object.keys(body);
  if (!keys.length) return no("Send at least one of status, progress, views.");
  const patch: Patch = {};
  for (const key of keys) {
    if (key === "status") {
      if (!STATUSES.includes(body.status as Status)) return no(`status must be one of ${STATUSES.join(", ")}.`);
      patch.status = body.status as Status;
    } else if (key === "progress") {
      const n = count(body.progress, 100);
      if (n === null) return no("progress must be a whole number from 0 to 100.");
      patch.progress = n;
    } else if (key === "views") {
      const n = count(body.views);
      if (n === null) return no("views must be a whole number, 0 or more.");
      patch.views = n;
    } else return no(`Unknown field "${key.slice(0, 40)}". Allowed: status, progress, views.`);
  }
  if (patch.status === "released") patch.progress = 100;
  return { ok: true, patch };
}
