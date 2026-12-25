"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { embedSrc, parseRelease, safeUrl } from "@/lib/safe";
import { STATUSES, STATUS_LABEL, type Cover, type Release, type ReleaseType, type Status } from "@/lib/types";

const COVERS = [
  ["none", "No cover yet"], ["vinyl", "Record"], ["reel", "Film reel"], ["cassette", "Cassette"], ["image", "My own image (link)"],
] as const;

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const pair = (line: string) => {
  const i = line.indexOf(":");
  return i < 0 ? null : ([line.slice(0, i).trim(), line.slice(i + 1).trim()] as const);
};

export function Editor({ release, onClose, onSave, onDelete }: {
  release: Release | null; onClose: () => void; onSave: (r: Release) => void; onDelete: (r: Release) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [cover, setCover] = useState<string>(release ? (release.cover.kind === "art" ? release.cover.id : release.cover.kind) : "none");

  useEffect(() => dialog.current?.showModal(), []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    if (!get("title")) return setError("Give the release a title.");

    let art: Cover = { kind: "none" };
    if (cover === "image") {
      const url = safeUrl(get("image"));
      if (!url) return setError("The cover link must start with https:// or http://.");
      art = { kind: "image", url };
    } else if (cover !== "none") art = { kind: "art", id: cover as "vinyl" };

    const player = get("player");
    if (player && !embedSrc(player)) return setError("The player link must be from YouTube, Vimeo, Spotify or SoundCloud.");

    const credits = [];
    for (const line of lines(get("credits"))) {
      const p = pair(line);
      if (!p || !p[0] || !p[1]) return setError(`Write each credit as "Role: Name". Check "${line}".`);
      credits.push({ role: p[0], name: p[1] });
    }
    const links = [];
    for (const line of lines(get("links"))) {
      const p = pair(line);
      const url = p && safeUrl(p[1]);
      if (!p || !p[0] || !url) return setError(`Write each link as "Label: https://...". Check "${line}".`);
      links.push({ label: p[0], url });
    }

    const status = get("status") as Status;
    const next = parseRelease({
      ...release,
      id: release?.id ?? crypto.randomUUID(),
      title: get("title"),
      type: get("type") as ReleaseType,
      kind: get("kind"),
      date: get("date") || null,
      status,
      progress: status === "released" ? 100 : Math.round(Number(get("progress")) || 0),
      cover: art,
      playerUrl: player,
      credits,
      links,
      views: release?.views ?? null,
      sample: release?.sample ?? false,
    });
    if (!next) return setError("Progress must be a number from 0 to 100.");
    onSave(next);
  }

  return (
    <dialog ref={dialog} className="editor" onClose={onClose} aria-labelledby="editor-title">
      <form onSubmit={submit} noValidate>
        <header>
          <h2 id="editor-title">{release ? "Edit release" : "Add release"}</h2>
          <button type="button" onClick={onClose}>Close</button>
        </header>
        <label>Title<input name="title" defaultValue={release?.title} maxLength={120} autoFocus required /></label>
        <div className="two">
          <label>Type
            <select name="type" defaultValue={release?.type ?? "song"}><option value="song">Song</option><option value="film">Film</option></select>
          </label>
          <label>Kind<input name="kind" defaultValue={release?.kind} placeholder="Single, short film" maxLength={60} /></label>
          <label>Release date<input name="date" type="date" defaultValue={release?.date ?? ""} /></label>
          <label>Status
            <select name="status" defaultValue={release?.status ?? "idea"}>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
          </label>
          <label>Progress, percent<input name="progress" type="number" min={0} max={100} defaultValue={release?.progress ?? 0} /></label>
          <label>Cover
            <select value={cover} onChange={(e) => setCover(e.target.value)}>
              {release?.cover.kind === "art" && !COVERS.some(([v]) => v === cover) && <option value={cover}>Current artwork</option>}
              {COVERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
        {cover === "image" && <label>Image link<input name="image" type="url" defaultValue={release?.cover.kind === "image" ? release.cover.url : ""} /></label>}
        <label>Player or trailer link<input name="player" type="url" defaultValue={release?.playerUrl} placeholder="YouTube, Vimeo, Spotify or SoundCloud" /></label>
        <label>Credits, one per line<textarea name="credits" rows={3} placeholder="Role: Name" defaultValue={release?.credits.map((c) => `${c.role}: ${c.name}`).join("\n")} /></label>
        <label>Links, one per line<textarea name="links" rows={3} placeholder="Label: https://..." defaultValue={release?.links.map((l) => `${l.label}: ${l.url}`).join("\n")} /></label>
        <p className="error" role="alert">{error}</p>
        <footer>
          <button type="submit" className="go">Save release</button>
          {release && <button type="button" onClick={() => onDelete(release)}>Delete</button>}
        </footer>
      </form>
    </dialog>
  );
}
