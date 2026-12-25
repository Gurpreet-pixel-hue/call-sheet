import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as list } from "@/app/api/releases/route";
import { GET as one, PATCH } from "@/app/api/releases/[id]/route";
import { resetStore } from "@/lib/server/store";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (body?: string, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/releases/night-bus", { method: body === undefined ? "GET" : "PATCH", body, headers });

beforeEach(() => resetStore());
afterEach(() => vi.unstubAllEnvs());

describe("endpoints", () => {
  it("lists the demo releases without caching", async () => {
    const res = await list();
    const data = await res.json();
    expect(data.demo).toBe(true);
    expect(data.releases).toHaveLength(6);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("returns one release, or 404", async () => {
    expect((await (await one(req(), ctx("night-bus"))).json()).title).toBe("Night Bus");
    expect((await one(req(), ctx("nope"))).status).toBe(404);
  });
  it("applies a patch and shows it in the list", async () => {
    const res = await PATCH(req(JSON.stringify({ status: "released" })), ctx("night-bus"));
    const r = await res.json();
    expect([res.status, r.status, r.progress]).toEqual([200, "released", 100]);
    expect(r.updatedAt > "2026-01-02").toBe(true);
    const data = await (await list()).json();
    expect(data.releases.find((x: { id: string }) => x.id === "night-bus").status).toBe("released");
  });
  it("rejects bad input", async () => {
    expect((await PATCH(req("{"), ctx("night-bus"))).status).toBe(400);
    expect((await PATCH(req(JSON.stringify({ title: "x" })), ctx("night-bus"))).status).toBe(400);
    expect((await PATCH(req(" ".repeat(2000)), ctx("night-bus"))).status).toBe(413);
    expect((await PATCH(req(JSON.stringify({ progress: 1 })), ctx("nope"))).status).toBe(404);
  });
  it("stops reading an oversized body early, even with no declared length", async () => {
    let sent = 0;
    const body = new ReadableStream({
      pull(controller) {
        if (sent++ > 500) return controller.close();
        controller.enqueue(new TextEncoder().encode(" ".repeat(600)));
      },
    });
    const request = new Request("http://localhost/api/releases/night-bus", { method: "PATCH", body, duplex: "half" } as RequestInit);
    expect((await PATCH(request, ctx("night-bus"))).status).toBe(413);
    expect(sent).toBeLessThan(10);
  });
  it("needs the token once one is configured", async () => {
    vi.stubEnv("CALLSHEET_API_TOKEN", "test-only-token");
    const body = JSON.stringify({ progress: 70 });
    expect((await PATCH(req(body), ctx("night-bus"))).status).toBe(401);
    expect((await PATCH(req(body, { authorization: "Bearer wrong" }), ctx("night-bus"))).status).toBe(401);
    expect((await PATCH(req(body, { authorization: "Bearer test-only-token" }), ctx("night-bus"))).status).toBe(200);
  });
});
