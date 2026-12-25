import { DESIGN } from "../design";
import { sampleReleases } from "../samples";
import type { Patch, Release } from "../types";

/**
 * Demo storage: held in this server's memory. It resets on restart and is not
 * shared between server copies. Replace these functions with a database to keep
 * updates for good; the route handlers only use what is exported here.
 */
const memory = globalThis as typeof globalThis & { callSheet?: Map<string, Release> };

function all() {
  memory.callSheet ??= new Map(sampleReleases(DESIGN).map((r) => [r.id, r]));
  return memory.callSheet;
}

export const listReleases = () => [...all().values()];
export const getRelease = (id: string) => all().get(id) ?? null;

export function patchRelease(id: string, patch: Patch): Release | null {
  const have = all().get(id);
  if (!have) return null;
  const next = { ...have, ...patch, updatedAt: new Date().toISOString() };
  all().set(id, next);
  return next;
}

export function resetStore() {
  memory.callSheet = undefined;
}
