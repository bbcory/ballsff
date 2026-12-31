// A shower against a dry street, both towns in ONE browser taking turns (the other one's frames are held), 12 pairs of 10 s.
//   PW=<playwright> bun rainab.ts <built> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist!, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
async function town(query: string) {
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.addInitScript(() => { const w = window as any, raf = window.requestAnimationFrame.bind(window), held: FrameRequestCallback[] = []; w.__hold = false; window.requestAnimationFrame = (g) => (w.__hold ? (held.push(g), 0) : raf(g)); w.__go = () => { w.__hold = false; for (const g of held.splice(0)) raf(g); }; });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  await c.addInitScript((w: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); for (const [k, v] of new URLSearchParams(w)) q.set(k, v); history.replaceState(null, "", `${location.pathname}?${q}`); } }, query);
  // (What happens at a stall: every program linked, every GL call over 30 ms with the program in use, and every picture over 150 ms.)
  await c.addInitScript(() => {
    if (!location.pathname.includes("park-town")) return;
    const w = window as any, P = WebGL2RenderingContext.prototype as any, names = new WeakMap<object, string>();
    w.LOG = [];
    let used: object | null = null;
    const say = (what: string) => w.LOG.push(`${(performance.now() / 1000).toFixed(2)}s ${what}`);
    const link = P.linkProgram, use = P.useProgram;
    P.linkProgram = function (pr: WebGLProgram) {
      const src = (this.getAttachedShaders(pr) ?? []).map((sh: WebGLShader) => this.getShaderSource(sh)).join("\n");
      const type = /#define SHADER_TYPE (.*)/.exec(src)?.[1] ?? "?", defs = [...new Set([...src.matchAll(/#define USE_([A-Z_0-9]+)/g)].map((m: any) => m[1]))].join(",");
      names.set(pr, `${type} [${defs}] ${src.length}`);
      say(`link ${names.get(pr)}`);
      return link.call(this, pr);
    };
    P.useProgram = function (pr: WebGLProgram | null) { used = pr; return use.call(this, pr); };
    for (const fn of ["texImage2D", "texSubImage2D", "texStorage2D", "bufferData", "bufferSubData", "generateMipmap", "getProgramParameter", "getUniformLocation", "clear", "blitFramebuffer", "drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
      const was = P[fn];
      P[fn] = function (...a: any[]) { const t = performance.now(), r = was.apply(this, a), d = performance.now() - t; if (d > 30) say(`slow ${fn} ${d.toFixed(0)}ms${fn.startsWith("draw") && used ? " in " + names.get(used) : ""}`); return r; };
    }
    let last = performance.now();
    const tick = (n: number) => { const d = n - last; last = n; if (d > 150 && d < 3000) say(`STALL ${d.toFixed(0)}ms`); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nba`, { timeout: 200000 });
  const btn = p.getByRole("button", { name: /^(Go to the City|Back to the City|City|Back to City)$/ }).first();
  await btn.waitFor({ timeout: 120000 }); await p.waitForTimeout(2500); await p.getByRole("dialog", { name: "Previously" }).click({ timeout: 1500 }).catch(() => undefined); await btn.click({ timeout: 60000 });
  let f: any = null;
  for (let i = 0; i < 900 && !f; i++) { const x = p.frames().find((y: any) => y.url().includes("park-town.html")); if (x && (await x.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) f = x; else await p.waitForTimeout(200); }
  if (!f) throw new Error("the town never stood");
  await p.waitForTimeout(6000);
  const size = await f.evaluate(() => ({ w: innerWidth, h: innerHeight })), tx = size.w * 0.2, ty = size.h * 0.65;
  const thumb = (type: string, x: number, y: number) => f.evaluate(([type, x, y]: [string, number, number]) => { const cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!; cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y })); }, [type, x, y]).catch(() => undefined);
  const at = () => f.evaluate(() => { const w = window as any; return { part: w.TOWN.town.at, x: w.WALK.x, z: w.WALK.z, yaw: w.WALK.yaw }; });
  const frames = (ms: number) => f.evaluate((ms: number) => new Promise<number[]>((ok) => { const d: number[] = []; let was = performance.now(); const began = was; const go = () => { const n = performance.now(); d.push(n - was); was = n; if (n - began < ms) requestAnimationFrame(go); else ok(d.slice(1)); }; requestAnimationFrame(go); }), ms) as Promise<number[]>;
  return { p, f, errs, frames };
}
const say = (d: number[]) => { const o = [...d].sort((a, b) => a - b), av = d.reduce((a, b) => a + b, 0) / (d.length || 1); return `average ${av.toFixed(1)} ms, slowest tenth ${o[Math.floor(o.length * 0.9)]?.toFixed(0)}, worst ${o.at(-1)?.toFixed(0)}`; };
const dry = await town("hour=day&evening=none"), rain = await town("hour=day&rain=1");
const hold = (t: any, on: boolean) => t.f.evaluate((on: boolean) => { const w = window as any; if (on) w.__hold = true; else w.__go(); }, on);
await hold(dry, true); await hold(rain, true);
const stat = (d: number[]) => { const o = [...d].sort((a, b) => a - b); return { av: d.reduce((a, b) => a + b, 0) / (d.length || 1), slow: o[Math.floor(o.length * 0.9)] ?? 0, worst: o.at(-1) ?? 0, stalls: d.filter((x) => x > 150).length }; };
const pairs: any[] = [];
for (let n = 0; n < 12; n++) {
  const got: any = {};
  for (const [k, t] of (n % 2 ? [["rain", rain], ["dry", dry]] : [["dry", dry], ["rain", rain]]) as [string, any][]) {
    await t.p.bringToFront(); await hold(t, false); await t.p.waitForTimeout(1500);
    await t.f.evaluate(() => void ((window as any).LOG.length = 0));
    got[k] = stat(await t.frames(10000));
    // (What came before each stall in this turn, at the most 40 lines.)
    const log: string[] = await t.f.evaluate(() => (window as any).LOG.splice(0));
    if (log.length) console.log(`SUMMARY stalllog ${n + 1} ${k}:\n  ` + log.slice(-40).join("\n  "));
    if (n === 0 || n === 11) await t.p.screenshot({ path: `${out}/${k}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => {});
    await hold(t, true);
  }
  pairs.push(got);
  console.log(`SUMMARY rainpair ${n + 1}: dry ${got.dry.av.toFixed(1)}/${got.dry.slow.toFixed(0)}/${got.dry.worst.toFixed(0)} rain ${got.rain.av.toFixed(1)}/${got.rain.slow.toFixed(0)}/${got.rain.worst.toFixed(0)} (average/slowest tenth/worst ms; stalls over 150: ${got.dry.stalls}/${got.rain.stalls})`);
}
const mid = (v: number[]) => { const o = [...v].sort((a, b) => a - b); return (o[5]! + o[6]!) / 2; };
console.log(`SUMMARY RAIN middle difference: average ${mid(pairs.map((p) => p.rain.av - p.dry.av)).toFixed(2)} ms, slowest tenth ${mid(pairs.map((p) => p.rain.slow - p.dry.slow)).toFixed(1)} ms; rain slower in ${pairs.filter((p) => p.rain.av > p.dry.av).length} of 12; stalls over 150 ms dry ${pairs.reduce((a, p) => a + p.dry.stalls, 0)}, rain ${pairs.reduce((a, p) => a + p.rain.stalls, 0)}; longest rain ${Math.max(...pairs.map((p) => p.rain.worst)).toFixed(0)} ms${dry.errs[0] ?? rain.errs[0] ?? ""}`);
process.exit(0);
