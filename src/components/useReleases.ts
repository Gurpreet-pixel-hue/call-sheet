"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { localDay, merge } from "@/lib/release";
import { parseRelease } from "@/lib/safe";
import type { Release } from "@/lib/types";

const KEY = "callsheet.v1";
type Mine = { edited: Release[]; removed: string[]; samplesCleared: boolean };
const EMPTY: Mine = { edited: [], removed: [], samplesCleared: false };

/** null means the stored data is unreadable; we then leave it alone. */
function load(): Mine | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const v = JSON.parse(raw);
    if (v?.v !== 1 || !Array.isArray(v.edited) || !Array.isArray(v.removed)) return null;
    return {
      edited: v.edited.map(parseRelease).filter(Boolean) as Release[],
      removed: v.removed.filter((x: unknown) => typeof x === "string"),
      samplesCleared: v.samplesCleared === true,
    };
  } catch {
    return null;
  }
}

/** The server's demo feed, plus what this browser has added or changed. */
export function useReleases(initial: Release[], serverDay: string, every = 10_000) {
  const [feed, setFeed] = useState(initial);
  const [mine, setMine] = useState<Mine>(EMPTY);
  const [ready, setReady] = useState(false);
  const [storageBroken, setStorageBroken] = useState(false);
  const [today, setToday] = useState(serverDay);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const stored = load();
    if (stored) setMine(stored);
    else setStorageBroken(true);
    setToday(localDay());
    setReady(true);
    const sync = (e: StorageEvent) => {
      if (e.key === KEY) setMine((now) => load() ?? now);
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/releases", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const list = (data.releases as unknown[]).map(parseRelease).filter(Boolean) as Release[];
      setFeed((current) => merge(current, list));
      setCheckedAt(new Date());
      setToday(localDay());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), every);
    return () => clearInterval(timer);
  }, [refresh, every]);

  const change = useCallback(
    (make: (m: Mine) => Mine) => {
      setMine((current) => {
        const next = make(current);
        if (!storageBroken) {
          try {
            localStorage.setItem(KEY, JSON.stringify({ v: 1, ...next }));
          } catch {
            setStorageBroken(true);
          }
        }
        return next;
      });
    },
    [storageBroken],
  );

  const releases = useMemo(() => {
    const demo = mine.samplesCleared ? [] : feed;
    const own = mine.samplesCleared ? mine.edited.filter((r) => !r.sample) : mine.edited;
    // local edits first, then anything newer from the feed on top
    return merge(own, demo).filter((r) => !mine.removed.includes(r.id));
  }, [feed, mine]);

  return {
    releases, feed, today, ready, storageBroken, checkedAt, offline, refresh,
    samplesCleared: mine.samplesCleared,
    save: (r: Release) =>
      change((m) => ({
        ...m,
        removed: m.removed.filter((id) => id !== r.id),
        edited: [...m.edited.filter((e) => e.id !== r.id), { ...r, updatedAt: new Date().toISOString() }],
      })),
    remove: (id: string) => change((m) => ({ ...m, removed: [...m.removed, id] })),
    restore: (id: string) => change((m) => ({ ...m, removed: m.removed.filter((x) => x !== id) })),
    clearSamples: () =>
      change((m) => ({ edited: m.edited.filter((r) => !r.sample), removed: m.removed, samplesCleared: true })),
    restoreSamples: () =>
      change((m) => ({ edited: m.edited.filter((r) => !r.sample), removed: [], samplesCleared: false })),
  };
}
