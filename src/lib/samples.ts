import type { Design } from "./design";
import type { Release } from "./types";

const BASE = "2026-01-01T00:00:00.000Z"; // older than any real edit

const make = (r: Pick<Release, "id" | "title" | "type" | "kind" | "date" | "status" | "progress" | "cover"> & Partial<Release>): Release => ({
  playerUrl: "", credits: [], links: [], views: null, updatedAt: BASE, sample: true, ...r,
});

/**
 * Demo data. Titles are invented, except Big Buck Bunny, a real open film.
 * Credits and links are left empty rather than made up.
 */
export function sampleReleases(design: Design): Release[] {
  const first = "2027-01-29";
  const later = "2027-03-05";
  return [
    make({ id: "slow-static", title: "Slow Static", type: "song", kind: "Single", date: design === "c" ? first : later, status: "scheduled", progress: 90, cover: { kind: "art", id: "slow-static" } }),
    make({ id: "paper-moons", title: "Paper Moons", type: "film", kind: "Short film", date: design === "b" ? first : later, status: "post", progress: 60, cover: { kind: "art", id: "reel" } }),
    make({ id: "night-bus", title: "Night Bus", type: "song", kind: "Single", date: "2027-02-12", status: "post", progress: 65, cover: { kind: "art", id: "night-bus" } }),
    make({ id: "glass-harbour", title: "Glass Harbour", type: "film", kind: "Short film", date: "2027-04-16", status: "idea", progress: 5, cover: { kind: "none" } }),
    make({ id: "low-tide", title: "Low Tide", type: "song", kind: "Single", date: "2026-11-20", status: "released", progress: 100, views: 1280, cover: { kind: "art", id: "cassette" } }),
    make({
      id: "big-buck-bunny", title: "Big Buck Bunny", type: "film", kind: "Open film, 2008", date: null, status: "released", progress: 100,
      cover: { kind: "art", id: "reel" },
      playerUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
      credits: [{ role: "Made by", name: "Blender Foundation" }, { role: "Licence", name: "Creative Commons Attribution 3.0" }],
      links: [{ label: "Project site", url: "https://peach.blender.org/" }],
    }),
  ];
}
