"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { decodeShare } from "@/lib/share";
import type { Release } from "@/lib/types";
import { Nav } from "./Nav";
import { ReleaseView } from "./ReleaseView";

export function Shared() {
  const [release, setRelease] = useState<Release | null | undefined>(undefined);
  useEffect(() => {
    const read = () => setRelease(decodeShare(location.hash.slice(1)));
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  return (
    <>
      <Nav />
      <main>
        {release ? <ReleaseView release={release} shared /> : (
          <div className="message pad">
            <h1>{release === undefined ? "Loading" : "This link is incomplete"}</h1>
            {release === null && <p>Ask for it to be copied again, or <Link href="/">go to the call sheet</Link>.</p>}
          </div>
        )}
      </main>
    </>
  );
}
