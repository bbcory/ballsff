import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

/**
 * Runs public/sw.js inside a fake worker and checks the rules that came out of the Nov 5 outage:
 * a page is never saved and never answered from the phone, a wrong reply is never kept as code,
 * and a worker that was not switched on answers nothing.
 */
const SOURCE = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const ORIGIN = "https://bbsports.app";

type Handler = (event: any) => void;

function makeWorker(network: (url: string) => Response | Promise<Response>) {
  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (r: any) => new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
    return {
      match: async (r: any) => m.get(keyOf(r))?.clone(),
      put: async (r: any, res: Response) => { m.set(keyOf(r), res); },
      delete: async (r: any) => m.delete(keyOf(r)),
      keys: async () => [...m.keys()].map((url) => ({ url })),
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (n: string) => stores.delete(n),
    match: async (r: any) => { for (const m of stores.values()) { const hit = m.get(keyOf(r)); if (hit) return hit.clone(); } return undefined; },
  };
  const handlers: Record<string, Handler> = {};
  const fetched: string[] = [];
  const fetchFn = async (r: any) => { const url = keyOf(r); fetched.push(url); return network(url); };
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, fn: Handler) => { handlers[type] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [] },
    registration: {},
  };
  new Function("self", "caches", "fetch", "importScripts", SOURCE)(self, caches, fetchFn, () => {});

  const waits: Promise<unknown>[] = [];
  const settle = async () => { while (waits.length) await waits.shift(); await new Promise((r) => setTimeout(r, 0)); };
  const message = async (data: unknown) => { handlers["message"]!({ data, waitUntil: (p: Promise<unknown>) => waits.push(p) }); await settle(); };
  /** Returns the worker's reply, or null when the worker left the request alone. */
  const request = async (path: string, mode = "no-cors", method = "GET") => {
    let reply: Promise<Response> | null = null;
    handlers["fetch"]!({ request: { url: `${ORIGIN}${path}`, mode, method }, respondWith: (p: Promise<Response>) => { reply = p; }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    const out = reply ? await (reply as Promise<Response>) : null;
    await settle();
    return out;
  };
  return { message, request, stores, fetched, settle };
}

const js = (body: string) => { const r = new Response(body, { status: 200, headers: { "content-type": "text/javascript" } }); Object.defineProperty(r, "type", { value: "basic" }); return r; };
const html = (body: string, status = 200) => { const r = new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } }); Object.defineProperty(r, "type", { value: "basic" }); return r; };

describe("app worker (public/sw.js)", () => {
  let build = 1;
  beforeEach(() => { build = 1; });
  const network = (url: string) => {
    const path = new URL(url).pathname;
    if (path.startsWith("/assets/missing")) return html("<html>app shell</html>");
    if (path.startsWith("/assets/gone")) return html("not found", 404);
    if (path.startsWith("/assets/")) return js(`code ${path}`);
    if (path === "/offline.html") return html("offline");
    return html(`page from publish ${build}`);
  };

  it("answers nothing until the page says on", async () => {
    const w = makeWorker(network);
    await w.settle();
    expect(await w.request("/assets/a-123.js")).toBeNull();
    expect(await w.request("/", "navigate")).toBeNull();
    expect([...w.stores.values()].every((m) => m.size === 0)).toBe(true);
  });

  it("never saves a page and never answers one from the phone", async () => {
    const w = makeWorker(network);
    await w.message({ type: "on" });
    const first = await w.request("/league", "navigate");
    expect(await first!.text()).toBe("page from publish 1");
    build = 2;
    const second = await w.request("/league", "navigate");
    expect(await second!.text()).toBe("page from publish 2");
    for (const [, m] of w.stores) for (const key of m.keys()) expect(new URL(key).pathname).not.toBe("/league");
  });

  it("keeps a code file and serves it from the phone next time", async () => {
    const w = makeWorker(network);
    await w.message({ type: "on" });
    await w.request("/assets/a-123.js");
    const before = w.fetched.length;
    const again = await w.request("/assets/a-123.js");
    expect(await again!.text()).toBe("code /assets/a-123.js");
    expect(w.fetched.length).toBe(before);
  });

  it("does not keep an HTML page or an error under a code-file address", async () => {
    const w = makeWorker(network);
    await w.message({ type: "on" });
    await w.request("/assets/missing-9.js");
    const gone = await w.request("/assets/gone-9.js");
    expect(gone!.status).toBe(404);
    const kept = [...(w.stores.get("bb-assets-v2")?.keys() ?? [])];
    expect(kept.some((k) => k.includes("missing-9") || k.includes("gone-9"))).toBe(false);
  });

  it("leaves data requests alone", async () => {
    const w = makeWorker(network);
    await w.message({ type: "on" });
    expect(await w.request("/_serverFn/abc")).toBeNull();
    expect(await w.request("/api/public/job")).toBeNull();
    expect(await w.request("/assets/a-123.js", "no-cors", "POST")).toBeNull();
  });

  it("off deletes what was kept and goes back to answering nothing; purge drops kept code", async () => {
    const w = makeWorker(network);
    await w.message({ type: "on" });
    await w.request("/assets/a-123.js");
    await w.message({ type: "purge" });
    expect(w.stores.get("bb-assets-v2")?.size ?? 0).toBe(0);
    await w.request("/assets/a-123.js");
    await w.message({ type: "off" });
    expect([...w.stores.values()].every((m) => m.size === 0)).toBe(true);
    expect(await w.request("/assets/a-123.js")).toBeNull();
  });

  it("shows the offline page only when the network cannot be reached", async () => {
    let down = false;
    const w = makeWorker((url) => { if (down && !url.endsWith("/offline.html")) throw new TypeError("offline"); return network(url); });
    await w.message({ type: "on" });
    down = true;
    const res = await w.request("/league", "navigate");
    expect(await res!.text()).toBe("offline");
  });
});
