"use client";

import Link from "next/link";
import { Nav } from "./Nav";
import { ReleaseView } from "./ReleaseView";
import { useReleases } from "./useReleases";
import type { Release } from "@/lib/types";

export function ReleasePage({ id, initial, day }: { id: string; initial: Release[]; day: string }) {
  const { releases, ready } = useReleases(initial, day);
  const release = releases.find((r) => r.id === id) ?? (ready ? null : initial.find((r) => r.id === id));
  return (
    <>
      <Nav />
      <main>
        {release ? <ReleaseView release={release} /> : (
          <div className="message pad">
            <h1>{ready ? "No release here" : "Loading"}</h1>
            {ready && <p>It may have been deleted, or added in another browser. <Link href="/">Go to the call sheet</Link></p>}
          </div>
        )}
      </main>
    </>
  );
}
