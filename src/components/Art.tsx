/* eslint-disable @next/next/no-img-element -- small local WebP renders and user-supplied covers */
import type { Release } from "@/lib/types";

const SIZE = {
  vinyl: [1606, 1171], "slow-static": [1606, 1171], reel: [1019, 1078], cassette: [1303, 847], "night-bus": [1303, 847],
} as const;
const ALT = {
  vinyl: "A record sliding out of its sleeve", "slow-static": "A record sliding out of its sleeve",
  reel: "A film reel with a strip of frames unwinding",
  cassette: "An amber cassette", "night-bus": "An amber cassette",
} as const;

export function Art({ cover, className, decorative }: { cover: Release["cover"]; className: string; decorative?: boolean }) {
  if (cover.kind === "art") {
    const [width, height] = SIZE[cover.id];
    return <img className={className} src={`/art/${cover.id}.webp`} width={width} height={height} alt={decorative ? "" : ALT[cover.id]} />;
  }
  if (cover.kind === "image")
    return <img className={`${className} flat`} src={cover.url} alt={decorative ? "" : "Cover"} referrerPolicy="no-referrer" />;
  return decorative ? <span className={`${className} nocover`} /> : null;
}
