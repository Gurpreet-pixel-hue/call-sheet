import { json } from "@/lib/server/http";
import { listReleases } from "@/lib/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const releases = listReleases();
  const updatedAt = releases.map((r) => r.updatedAt).sort().at(-1) ?? null;
  return json({ demo: true, updatedAt, releases });
}
