"use client";

import { useEffect, useState } from "react";
import type { Design } from "@/lib/design";
import { filterReleases, split, type Filter } from "@/lib/release";
import { STATUSES, STATUS_LABEL, type Release, type Status } from "@/lib/types";
import { Editor } from "./Editor";
import { Hero } from "./Hero";
import { Nav } from "./Nav";
import { Row } from "./Row";
import { useReleases } from "./useReleases";

const NONE: Filter = { type: "", status: "", q: "" };
type Toast = { text: string; undo: () => void } | null;

export function Home({ initial, day, design }: { initial: Release[]; day: string; design: Design }) {
  const store = useReleases(initial, day);
  const [filter, setFilter] = useState<Filter>(NONE);
  const [editing, setEditing] = useState<Release | "new" | null>(null);
  const [toast, setToast] = useState<Toast>(null);

  // filters live in the address bar, so a filtered view can be shared
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const type = p.get("type");
    const status = p.get("status") as Status;
    setFilter({
      type: type === "film" || type === "song" ? type : "",
      status: STATUSES.includes(status) ? status : "",
      q: p.get("q") ?? "",
    });
  }, []);
  function update(next: Filter) {
    setFilter(next);
    const p = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    history.replaceState(null, "", `${p.size ? `?${p}` : location.pathname}${location.hash}`);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const { next } = split(store.releases, store.today);
  const shown = split(filterReleases(store.releases, filter), store.today);
  const filtered = !!(filter.type || filter.status || filter.q);

  function setStatus(r: Release, status: Status) {
    store.save({ ...r, status, progress: status === "released" ? 100 : r.progress });
    setToast({ text: `${r.title} moved to ${STATUS_LABEL[status]}.`, undo: () => store.save(r) });
  }
  const rows = (list: Release[]) => (
    <ul className="rows">
      {list.map((r) => <Row key={r.id} release={r} today={store.today} onStatus={setStatus} onEdit={setEditing} />)}
    </ul>
  );

  return (
    <>
      <Nav onAdd={() => setEditing("new")} />
      <main className="home">
        <Hero release={next} today={store.today} design={design} onAdd={() => setEditing("new")} />
        <div className="sched pad">
          {store.storageBroken && <p className="warn" role="status">This browser is not letting us read or save changes. They will be lost when you close the page.</p>}
          <section id="coming" aria-labelledby="coming-title">
            <div className="bar">
              <h2 id="coming-title">Coming up</h2>
              <div className="filters">
                <div role="group" aria-label="Filter by type">
                  {([["", "All"], ["film", "Films"], ["song", "Songs"]] as const).map(([v, label]) => (
                    <button key={label} type="button" aria-pressed={filter.type === v} onClick={() => update({ ...filter, type: v })}>{label}</button>
                  ))}
                </div>
                <select aria-label="Filter by status" value={filter.status} onChange={(e) => update({ ...filter, status: e.target.value as Status | "" })}>
                  <option value="">Any status</option>
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                <input type="search" aria-label="Search releases" placeholder="Search" value={filter.q} onChange={(e) => update({ ...filter, q: e.target.value })} />
              </div>
            </div>
            {shown.upcoming.length ? rows(shown.upcoming) : (
              <p className="none">
                {filtered ? <>No upcoming release matches. <button type="button" onClick={() => update(NONE)}>Show everything</button></>
                  : <>Your slate is empty. <button type="button" onClick={() => setEditing("new")}>Add your first release</button></>}
              </p>
            )}
          </section>
          <section id="released" aria-labelledby="released-title">
            <h2 id="released-title">Released</h2>
            {shown.released.length ? rows(shown.released) : <p className="none">{filtered ? "No released work matches." : "Releases move here once they are out."}</p>}
          </section>
          <p className="note">
            {store.samplesCleared ? (
              <>Samples are hidden. <button type="button" onClick={store.restoreSamples}>Bring them back</button></>
            ) : (
              <>These are sample releases with demo numbers. Big Buck Bunny is a real open film by the Blender Foundation; the others are invented. <button type="button" onClick={store.clearSamples}>Clear samples</button></>
            )}
          </p>
        </div>
      </main>
      {editing && (
        <Editor
          release={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(r) => { store.save(r); setEditing(null); }}
          onDelete={(r) => {
            store.remove(r.id);
            setEditing(null);
            setToast({ text: `${r.title} deleted.`, undo: () => store.restore(r.id) });
          }}
        />
      )}
      <div className="toast" role="status">
        {toast && <p>{toast.text} <button type="button" onClick={() => { toast.undo(); setToast(null); }}>Undo</button></p>}
      </div>
    </>
  );
}
