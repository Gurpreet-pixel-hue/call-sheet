import { timingSafeEqual } from "node:crypto";
import { parsePatch } from "@/lib/safe";
import { json } from "@/lib/server/http";
import { getRelease, patchRelease } from "@/lib/server/store";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const release = getRelease((await params).id);
  return release ? json(release) : json({ error: "No release with that id." }, 404);
}

function allowed(request: Request) {
  const token = process.env.CALLSHEET_API_TOKEN;
  if (!token) return true; // open demo: only status, progress and views can change
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${token}`);
  return sent.length === want.length && timingSafeEqual(sent, want);
}

export async function PATCH(request: Request, { params }: Context) {
  if (!allowed(request)) return json({ error: "Missing or wrong token." }, 401);
  const text = await request.text();
  if (text.length > 1000) return json({ error: "Body too large." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Body is not valid JSON." }, 400);
  }
  const parsed = parsePatch(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const release = patchRelease((await params).id, parsed.patch);
  return release ? json(release) : json({ error: "No release with that id." }, 404);
}
