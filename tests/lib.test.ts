import { describe, expect, it } from "vitest";
import { toIcs } from "@/lib/ics";
import { daysUntil, filterReleases, isLate, merge, missing, split } from "@/lib/release";
import { embedSrc, parsePatch, parseRelease, safeUrl } from "@/lib/safe";
import { sampleReleases } from "@/lib/samples";
import { decodeShare, encodeShare } from "@/lib/share";
import type { Release } from "@/lib/types";

const base: Release = {
  id: "x", title: "Néon Ríver 夜", type: "song", kind: "Single", date: "2027-03-01", status: "post",
  progress: 40, cover: { kind: "art", id: "vinyl" }, playerUrl: "", credits: [], links: [],
  views: null, updatedAt: "2026-12-25T00:00:00.000Z", sample: false,
};
const rel = (o: Partial<Release>): Release => ({ ...base, ...o });
const today = "2027-01-01";

describe("release logic", () => {
  it("names what is missing", () => {
    expect(missing(base)).toEqual(["player", "credits", "links"]);
    expect(missing(rel({ date: null, cover: { kind: "none" } }))).toEqual(["date", "cover", "player", "credits", "links"]);
    expect(missing(rel({ playerUrl: "https://youtu.be/aqz-KE-bpKQ", credits: [{ role: "a", name: "b" }], links: [{ label: "a", url: "https://a.co" }] }))).toEqual([]);
  });
  it("counts whole days", () => {
    expect(daysUntil("2027-01-08", today)).toBe(7);
    expect(daysUntil("2027-01-01", today)).toBe(0);
    expect(daysUntil("2026-12-31", today)).toBe(-1);
  });
  it("orders upcoming by date with late first and undated last, released newest first", () => {
    const out = split([
      rel({ id: "none", date: null }), rel({ id: "later", date: "2027-05-01" }),
      rel({ id: "soon", date: "2027-02-01" }), rel({ id: "late", date: "2026-12-01" }),
      rel({ id: "old", date: "2025-01-01", status: "released" }), rel({ id: "new", date: "2026-01-01", status: "released" }),
    ], today);
    expect(out.upcoming.map((r) => r.id)).toEqual(["late", "soon", "later", "none"]);
    expect(out.released.map((r) => r.id)).toEqual(["new", "old"]);
    expect(out.next?.id).toBe("soon");
    expect(isLate(rel({ date: "2026-12-01" }), today)).toBe(true);
    expect(isLate(rel({ date: "2026-12-01", status: "released" }), today)).toBe(false);
  });
  it("filters by type, status and text", () => {
    const list = [rel({ id: "a" }), rel({ id: "b", type: "film", title: "Paper", status: "idea" })];
    expect(filterReleases(list, { type: "film", status: "", q: "" }).map((r) => r.id)).toEqual(["b"]);
    expect(filterReleases(list, { type: "", status: "post", q: "" }).map((r) => r.id)).toEqual(["a"]);
    expect(filterReleases(list, { type: "", status: "", q: " néon " }).map((r) => r.id)).toEqual(["a"]);
  });
  it("never lets an older copy roll back a newer one", () => {
    const mine = rel({ status: "scheduled", updatedAt: "2027-01-02T00:00:00.000Z" });
    expect(merge([mine], [rel({ status: "idea" })])[0].status).toBe("scheduled");
    expect(merge([base], [mine])[0].status).toBe("scheduled");
    const renamed = rel({ title: "My name for it" });
    expect(merge([renamed], [mine])[0]).toMatchObject({ title: "My name for it", status: "scheduled" });
  });
});

describe("safety", () => {
  it("only accepts http links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,x")).toBeNull();
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
  });
  it("turns known players into embeds and refuses others", () => {
    expect(embedSrc("https://www.youtube.com/watch?v=aqz-KE-bpKQ")).toBe("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ");
    expect(embedSrc("https://youtu.be/aqz-KE-bpKQ")).toBe("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ");
    expect(embedSrc("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
    expect(embedSrc("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC")).toBe("https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC");
    expect(embedSrc("https://soundcloud.com/a/b")).toContain("https://w.soundcloud.com/player/?url=");
    expect(embedSrc("https://evil.example/watch?v=aqz-KE-bpKQ")).toBeNull();
    expect(embedSrc("not a url")).toBeNull();
  });
  it("rebuilds a release from untrusted data, dropping unsafe links", () => {
    const r = parseRelease({ ...base, links: [{ label: "bad", url: "javascript:1" }, { label: "ok", url: "https://a.co" }], cover: { kind: "image", url: "javascript:1" }, extra: 1 });
    expect(r?.links).toEqual([{ label: "ok", url: "https://a.co/" }]);
    expect(r?.cover).toEqual({ kind: "none" });
    expect(r).not.toHaveProperty("extra");
    expect(parseRelease({ ...base, title: "" })).toBeNull();
    expect(parseRelease(null)).toBeNull();
    expect(parseRelease({ ...base, date: "tomorrow" })?.date).toBeNull();
  });
  it("allows only status, progress and views in a patch", () => {
    expect(parsePatch({ status: "released" })).toEqual({ ok: true, patch: { status: "released", progress: 100 } });
    expect(parsePatch({ progress: 55, views: 10 })).toEqual({ ok: true, patch: { progress: 55, views: 10 } });
    for (const bad of [{}, { title: "x" }, { status: "done" }, { progress: 101 }, { progress: 1.5 }, { views: -1 }, [], null, "x"])
      expect(parsePatch(bad).ok).toBe(false);
  });
});

describe("sharing and calendar", () => {
  it("round-trips a release through a link, including non-Latin text", () => {
    expect(decodeShare(encodeShare(base))).toEqual(base);
  });
  it("returns null for a damaged link", () => {
    for (const bad of ["", "###", "bm90IGpzb24", encodeShare(base).slice(0, 20)]) expect(decodeShare(bad)).toBeNull();
  });
  it("writes an all-day event with escaped text", () => {
    const ics = toIcs(rel({ title: "A, B; C" }));
    expect(ics).toContain("DTSTART;VALUE=DATE:20270301\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270302\r\n");
    expect(ics).toContain("SUMMARY:A\\, B\\; C comes out\r\n");
    expect(toIcs(rel({ date: null }))).toBeNull();
  });
  it("cannot be given extra calendar lines through a title", () => {
    const ics = toIcs(rel({ title: "A\rATTENDEE:x\r\nB\nC\u0007D" }))!;
    expect(ics).toContain("SUMMARY:A\\nATTENDEE:x\\nB\\nCD comes out\r\n");
    expect(ics.split("\r\n").some((line) => line.startsWith("ATTENDEE"))).toBe(false);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("strips control characters from untrusted text", () => {
    const r = parseRelease({ ...base, title: "A\r\nB\u0000C", credits: [{ role: "x\ry", name: "z" }] });
    expect(r?.title).toBe("A B C");
    expect(r?.credits[0].role).toBe("x y");
  });
  it("puts a film first for design b and a song first for design c", () => {
    expect(split(sampleReleases("b"), "2026-12-25").next?.type).toBe("film");
    expect(split(sampleReleases("c"), "2026-12-25").next?.type).toBe("song");
    for (const r of sampleReleases("c")) expect(r.sample).toBe(true);
  });
});
