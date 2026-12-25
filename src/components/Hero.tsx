import Link from "next/link";
import type { CSSProperties } from "react";
import type { Design } from "@/lib/design";
import { missing } from "@/lib/release";
import type { Release } from "@/lib/types";
import { Art } from "./Art";
import { countdown, listWords, longDate } from "./text";

function fit(title: string) {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  return {
    "--word": Math.min(Math.max(longest, 6), 30),
    "--all": Math.min(Math.max(title.length, 10), 60),
  } as CSSProperties;
}

export function Hero({ release: r, today, design, onAdd }: { release: Release | null; today: string; design: Design; onAdd: () => void }) {
  if (!r)
    return (
      <div className="hero empty">
        <h1 style={fit("Nothing due")}>Nothing due</h1>
        <p className="facts">Add a release with a date and it takes this spot.</p>
        <button type="button" className="go" onClick={onAdd}>Add release</button>
      </div>
    );

  const gaps = missing(r);
  const when = (
    <>
      {r.kind || (r.type === "film" ? "Film" : "Song")}, out {longDate(r.date!)}.
      <br />
      <strong>{countdown(r.date!, today)}</strong>
    </>
  );
  const href = `/releases/${r.id}`;
  const long = r.title.length > 14 ? " long" : "";

  if (design === "b")
    return (
      <div className="hero">
        <div className={`stage${long}`}>
          <h1 style={fit(r.title)}>{r.title}</h1>
          <Art cover={r.cover} className="art" />
        </div>
        <div className="foot pad">
          <p className="facts">{when}</p>
          <Link className="go" href={href}>Open release</Link>
          <p className="facts">{gaps.length ? <>Still missing<br /><strong>{listWords(gaps)}</strong></> : <strong>Ready to go.</strong>}</p>
        </div>
      </div>
    );

  return (
    <div className="hero poster">
      <h1 style={fit(r.title)}>{r.title}</h1>
      <Art cover={r.cover} className="art" />
      <div>
        <p className="facts">{when} {gaps.length ? `Still missing ${listWords(gaps)}.` : "Ready to go."}</p>
        <Link className="go" href={href}>Open release</Link>
      </div>
    </div>
  );
}
