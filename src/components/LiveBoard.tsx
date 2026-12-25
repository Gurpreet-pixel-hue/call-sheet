"use client";

import { useState, useSyncExternalStore } from "react";
import { split } from "@/lib/release";
import { STATUS_LABEL, type Release } from "@/lib/types";
import { Nav } from "./Nav";
import { useReleases } from "./useReleases";

const useOrigin = () => useSyncExternalStore(() => () => {}, () => location.origin, () => "");

export function LiveBoard({ initial, day }: { initial: Release[]; day: string }) {
  const { feed, today, checkedAt, offline, refresh } = useReleases(initial, day, 3000);
  const [log, setLog] = useState("");
  const origin = useOrigin();
  const { upcoming, released } = split(feed, today);

  async function testUpdate() {
    const r = upcoming[0] ?? released[0];
    const body = JSON.stringify(upcoming[0] ? { progress: r.progress >= 100 ? 10 : Math.min(100, r.progress + 5) } : { views: (r.views ?? 0) + 25 });
    try {
      const res = await fetch(`/api/releases/${r.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
      setLog(`PATCH /api/releases/${r.id} ${body} answered ${res.status}${res.status === 401 ? ": this deployment needs a token." : ""}`);
      await refresh();
    } catch {
      setLog("The update could not be sent. Check your connection.");
    }
  }

  return (
    <>
      <Nav />
      <main className="live pad">
        <h1>Live</h1>
        <p className="facts">
          {offline ? "Cannot reach the server. Retrying." : checkedAt ? `Checked at ${checkedAt.toLocaleTimeString("en-GB")}.` : "Checking."}
          <br />This is the demo feed. It refreshes every 3 seconds.
        </p>
        <ul className="board">
          {[...upcoming, ...released].map((r) => (
            <li key={r.id}>
              <span className="name">{r.title}</span>
              <span>{STATUS_LABEL[r.status]}</span>
              <progress max={100} value={r.progress} aria-label={`${r.title} progress`} />
              <span className="num">{r.progress}%{r.views !== null && `, ${r.views.toLocaleString("en-GB")} demo views`}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="go" onClick={testUpdate}>Send a test update</button>
        <p className="copied" role="status">{log}</p>

        <section className="docs">
          <h2>Connect your own tool</h2>
          <p>A render farm, a distributor or a video platform can push status, progress and view counts here.</p>
          <h3>Read everything</h3>
          <pre tabIndex={0}>{`curl ${origin}/api/releases`}</pre>
          <h3>Update one release</h3>
          <pre tabIndex={0}>{`curl -X PATCH ${origin}/api/releases/night-bus \\
  -H "Content-Type: application/json" \\
  -d '{"status":"scheduled","progress":90}'`}</pre>
          <p>
            <code>status</code> is idea, production, post, scheduled or released. <code>progress</code> is 0 to 100.{" "}
            <code>views</code> is a whole number. Once a token is configured, send <code>Authorization: Bearer your-token</code>.
          </p>
          <p>Demo limit: updates are held in the server&apos;s memory, so they reset when it restarts. A database makes them permanent.</p>
        </section>
      </main>
    </>
  );
}
