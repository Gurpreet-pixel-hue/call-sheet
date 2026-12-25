import { parseRelease } from "./safe";
import type { Release } from "./types";

export function encodeShare(r: Release): string {
  const bytes = new TextEncoder().encode(JSON.stringify(r));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShare(text: string): Release | null {
  try {
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return parseRelease(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
