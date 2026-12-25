// Stands in for a real integration (a render farm, a distributor, a video platform):
// every few seconds it moves one demo release forward through the public endpoint.
//   node scripts/demo-tool.mjs https://your-deployment.vercel.app
// Set CALLSHEET_API_TOKEN if the deployment has one.
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const token = process.env.CALLSHEET_API_TOKEN;
const stages = ["idea", "production", "post", "scheduled", "released"];
const stageFor = (p) => stages[p >= 100 ? 4 : p >= 85 ? 3 : p >= 50 ? 2 : p >= 15 ? 1 : 0];

async function call(path, init) {
  const res = await fetch(base + path, init);
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

for (let round = 1; round <= 12; round++) {
  const { releases } = await call("/api/releases");
  const open = releases.filter((r) => r.status !== "released");
  if (!open.length) break;
  const r = open[round % open.length];
  const progress = Math.min(100, r.progress + 10);
  const body = JSON.stringify({ progress, status: stageFor(progress) });
  const after = await call(`/api/releases/${r.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body,
  });
  console.log(`${after.title}: ${after.status}, ${after.progress}%`);
  await new Promise((done) => setTimeout(done, 3000));
}
