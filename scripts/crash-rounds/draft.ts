// Football's slow draft steps in Safari's engine: start at the draft, declare, the draft step (in the worker), then draft
// night's portraits through the real career screen.   PW=<playwright> bun draft.ts <build> <public> <out>
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let saved = "null";
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); if (p === "/made.json") return new Response(saved, { headers: { "Content-Type": "application/json" } }); for (const d of [dist, pub]) { const f = Bun.file(d + p); if (await f.exists()) return new Response(f); } return new Response("", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
  const w = window as any;
  // The longest the page stood still since it was last asked to start over.
  let last = performance.now(); w.LONG = 0;
  const beat = () => { const n = performance.now(); w.LONG = Math.max(w.LONG, n - last); last = n; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  w.WORKERS = []; const Real = window.Worker;
  (window as any).Worker = class extends Real { constructor(u: any, o?: any) { super(u, o); const x = { said: 0, error: "" }; w.WORKERS.push(x); this.addEventListener("message", () => x.said++); this.addEventListener("error", (e: any) => (x.error = String(e.message || "error").slice(0, 120))); } };
});
const p = await c.newPage();
const bad: string[] = [];
p.on("crash", () => bad.push("CRASH"));
p.on("pageerror", (e: any) => bad.push("pageerror " + e.message.slice(0, 160)));
let web = 0, gpu = 0;
const sample = setInterval(() => { try { for (const l of execSync("ps -axo rss=,command=").toString().split("\n")) { const mb = Math.round(Number(l.trim().split(" ")[0]) / 1024); if (/com\.apple\.WebKit\.WebContent|WebKitWebProcess/.test(l)) web = Math.max(web, mb); if (/com\.apple\.WebKit\.GPU|WebKitGPUProcess/.test(l)) gpu = Math.max(gpu, mb); } } catch {} }, 1000);
const mem = () => { const s = `web ${web} gpu ${gpu} MB`; web = gpu = 0; return s; };
const url = `http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`;
await p.goto(url, { timeout: 200000 });
await p.waitForFunction(() => (window as any).lab, null, { timeout: 200000 });
await p.waitForTimeout(6000);
const parallel = await p.evaluate(() => !!document.createElement("canvas").getContext("webgl2")?.getExtension("KHR_parallel_shader_compile"));
console.log(`SUMMARY parallel shader compile: ${parallel ? "yes" : "NO"}; career home: ${mem()}`);
// One step through the app's own off-page road, timed.
const step = async (name: string, how: "start" | "declare" | "league") => {
  const r = await p.evaluate(async (how: string) => {
    const w = window as any, L = w.lab, k = L.kit, T: any = (w.T ??= {});
    let job: any, here: () => any;
    if (how === "start") { job = { kind: "start", sport: "nfl", save: L.save, where: "draft" }; here = () => L.startAt(k, L.save, "draft"); }
    else {
      let s = how === "declare" ? L.startAt(k, L.save, "college") : T.save;
      for (let i = 0; i < 500; i++) {
        const now = k.world.now(s.world, s.player), todo = now.todos[0];
        if (!todo) return { missing: "no more steps" };
        const opts = todo.options ?? [], go = opts.find((o: any) => o.id === "declare" && !o.locked);
        if (how === "declare" ? todo.id === "c:declare" || (todo.id === "c:next" && go) : todo.id === "pre:draft") {
          const input = { option: go?.id ?? opts.find((o: any) => !o.locked)?.id, score: 70 };
          job = { kind: "act", sport: "nfl", save: s, todo: todo.id, input, show: true }; here = () => L.core.act(k, s, todo.id, input);
          if (how === "league") { T.before = s; T.title = todo.title; return { before: todo.title }; }
          break;
        }
        s = todo.kind === "game" ? L.core.simGame(k, s, todo.id).save : L.core.act(k, s, todo.id, { option: opts.find((o: any) => !o.locked && o.id !== "declare")?.id, score: 70 }).save;
      }
      if (!job) return { missing: "never reached" };
    }
    const made = w.WORKERS.length;
    w.LONG = 0;
    const t = performance.now(), o = await L.offPage(job, here!);
    const took = performance.now() - t;
    await new Promise((r) => setTimeout(r, 300));
    T.save = o.save ?? o;
    const x = w.WORKERS[made];
    return { took, stood: w.LONG, worker: x ? (x.error ? "failed: " + x.error : x.said ? "used" : "silent") : "NOT used" };
  }, how);
  console.log(`SUMMARY ${name}: ${JSON.stringify(r)}; ${mem()}${bad.length ? " " + bad.join(" ") : ""}`);
  return r as any;
};
await step("start at the draft", "start");
await step("declare", "declare");
const d = await step("to the draft step", "league");
if (d.before) {
  // Draft night, as he gets it: the real career screen with that save, one tap.
  saved = await p.evaluate(() => JSON.stringify((window as any).T.before));
  await p.goto(url + "&old=/made.json", { timeout: 200000 });
  await p.waitForFunction(() => (window as any).lab, null, { timeout: 200000 });
  await p.waitForTimeout(8000);
  mem();
  await p.evaluate(() => { (window as any).LONG = 0; });
  const btn = p.getByRole("button", { name: new RegExp(d.before.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).or(p.getByRole("button", { name: /draft/i })).first();
  const t0 = Date.now();
  const tapped = await btn.click({ timeout: 30000 }).then(() => true, () => false);
  let opened = 0;
  for (let i = 0; i < 60 && !bad.includes("CRASH"); i++) {
    await p.waitForTimeout(1000);
    if (!opened && (await p.getByRole("button", { name: "Skip ahead" }).count().catch(() => 0))) opened = Date.now() - t0;
    if (opened && i > 3 && Date.now() - t0 - opened > 20000) break;
  }
  const r = await p.evaluate(() => ({ stood: (window as any).LONG, workers: (window as any).WORKERS.map((x: any) => x.error || (x.said ? "used" : "silent")).join(","), pictures: document.querySelectorAll('img[src^="data:image"]').length })).catch(() => null);
  await p.screenshot({ path: `${out}/draft-night.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  console.log(`SUMMARY draft night ("${d.before}", tapped ${tapped}): opened after ${opened} ms, ${JSON.stringify(r)}; ${mem()}${bad.length ? " " + bad.join(" ") : ""}`);
}
clearInterval(sample);
console.log("SUMMARY END " + (bad.join(" ") || "no crash, no error"));
await b.close().catch(() => undefined); srv.stop(true); process.exit(0);
