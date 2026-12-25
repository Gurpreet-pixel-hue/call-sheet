"use client";

import { useState } from "react";
import { toIcs } from "@/lib/ics";
import { embedSrc } from "@/lib/safe";
import { encodeShare } from "@/lib/share";
import { STATUS_LABEL, type Release } from "@/lib/types";
import { Art } from "./Art";
import { longDate } from "./text";

export function ReleaseView({ release: r, shared }: { release: Release; shared?: boolean }) {
  const [copied, setCopied] = useState("");
  const player = embedSrc(r.playerUrl);
  const ics = toIcs(r);

  async function copy() {
    // sample releases have their own address; others travel inside the link
    const url = r.sample && !shared ? `${location.origin}/releases/${r.id}` : `${location.origin}/r#${encodeShare(r)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Link copied.");
    } catch {
      setCopied(url);
    }
  }

  return (
    <article className="release pad">
      <div className="top">
        <div>
          <h1>{r.title}</h1>
          <p className="facts">
            {r.kind || (r.type === "film" ? "Film" : "Song")}.{" "}
            {r.status === "released" ? "Out now." : STATUS_LABEL[r.status] + "."}
            {r.date && <><br />{longDate(r.date)} {r.date.slice(0, 4)}</>}
            {r.sample && <><br />A sample release.</>}
          </p>
          <div className="actions">
            {ics && <a className="go" href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download={`${r.id}.ics`}>Add to calendar</a>}
            <button type="button" className="go" onClick={copy}>Copy link</button>
          </div>
          <p className="copied" role="status">{copied}</p>
        </div>
        <Art cover={r.cover} className="art" />
      </div>
      {player && (
        <iframe className="player" src={player} title={`Player for ${r.title}`} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      )}
      <div className="details">
        <section>
          <h2>Credits</h2>
          {r.credits.length ? <dl>{r.credits.map((c, i) => <div key={i}><dt>{c.role}</dt><dd>{c.name}</dd></div>)}</dl> : <p>No credits added yet.</p>}
        </section>
        <section>
          <h2>Links</h2>
          {r.links.length ? <ul>{r.links.map((l, i) => <li key={i}><a href={l.url} rel="noopener noreferrer" target="_blank">{l.label}</a></li>)}</ul> : <p>No links added yet.</p>}
        </section>
      </div>
    </article>
  );
}
