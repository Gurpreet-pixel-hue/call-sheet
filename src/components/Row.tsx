import Link from "next/link";
import { isLate, missing } from "@/lib/release";
import { STATUSES, STATUS_LABEL, type Release, type Status } from "@/lib/types";
import { Art } from "./Art";
import { shortDate } from "./text";

export function Row({ release: r, today, onStatus, onEdit }: {
  release: Release; today: string; onStatus: (r: Release, s: Status) => void; onEdit: (r: Release) => void;
}) {
  const gaps = missing(r);
  const out = r.status === "released";
  return (
    <li className="row">
      <Art cover={r.cover} className="thumb" decorative />
      <div className="who">
        <Link className="name" href={`/releases/${r.id}`}>{r.title}</Link>
        <p className="kind">
          {r.kind || (r.type === "film" ? "Film" : "Song")}
          {r.sample && ", sample"}
        </p>
      </div>
      <span className="when">
        {r.date ? shortDate(r.date, today) : out ? "" : "No date yet"}
        {isLate(r, today) && <strong> Past its date</strong>}
      </span>
      <select className="status" aria-label={`Status of ${r.title}`} value={r.status} onChange={(e) => onStatus(r, e.target.value as Status)}>
        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
      </select>
      <span className="gap">
        {out ? (r.views !== null ? `${r.views.toLocaleString("en-GB")} ${r.sample ? "demo views" : "views"}` : "Out now")
          : `${r.progress}% done. ${gaps.length ? `No ${gaps.join(", ")}` : "Nothing missing"}`}
      </span>
      <button type="button" className="edit" onClick={() => onEdit(r)}>
        Edit<span className="sr"> {r.title}</span>
      </button>
    </li>
  );
}
