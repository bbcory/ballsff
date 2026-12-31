// Two minutes on the skateboard in the City, dry and in rain, turned once on the way; how much is drawn while rolling and standing.
//   PW=<playwright> bun skate.ts <built> <public> <out>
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
  await c.addInitScript(COUNT);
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

// Draw calls of the City a second (0 to a third as many when it rests) and long pictures.
const COUNT = () => { if (!location.pathname.includes("park-town")) return; const w = window as any, P = WebGL2RenderingContext.prototype as any; w.DRAWS = 0; w.LONG = []; for (const fn of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { const was = P[fn]; P[fn] = function (...a: any[]) { w.DRAWS++; return was.apply(this, a); }; } let last = performance.now(); const tick = () => { const n = performance.now(); if (n - last > 250) w.LONG.push(Math.round(n - last)); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
for (const [how, query] of [["dry", "hour=day&evening=none"], ["rain", "hour=day&rain=1"]] as const) {
  try {
    const { p, f, errs } = await town(query);
    const draws = async (ms: number) => { const a = await f.evaluate(() => (window as any).DRAWS); await p.waitForTimeout(ms); return Math.round(((await f.evaluate(() => (window as any).DRAWS)) - a) / (ms / 1000)); };
    const size = () => f.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    const thumb = (type: string, x: number, y: number) => f.evaluate(([type, x, y]: [string, number, number]) => { const cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!; cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y })); }, [type, x, y] as [string, number, number]).catch(() => undefined);
    const where = () => f.evaluate(() => { const w = window as any; return { x: +w.WALK.x.toFixed(1), z: +w.WALK.z.toFixed(1), part: w.TOWN.town.at, speed: +(w.WALK.speed ?? 0).toFixed(2) }; });
    const pic = (x: string) => p.screenshot({ path: `${out}/${how}-${x}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
    const word = () => f.evaluate(() => document.querySelector('[aria-label*="skateboard"]')?.getAttribute("aria-label") ?? "no button");
    await pic("0");
    console.log(`SUMMARY skate ${how}: button "${await word()}"; standing, draws a second after 8 s: ${await (async () => { await p.waitForTimeout(6000); return draws(3000); })()}`);
    await f.locator('[aria-label="Ride the skateboard"]').click({ timeout: 8000 }); await p.waitForTimeout(1500); await pic("1");
    console.log(`SUMMARY skate ${how}: after Ride: "${await word()}" at ${JSON.stringify(await where())}`);
    let path = 0, was = await where(), stuck = 0;
    const WAYS = [[0, -80], [50, -60], [0, -80], [-50, -60], [0, -80], [80, 0], [0, -80], [-80, 0], [0, 80], [0, -80]] as const;
    for (let i = 0; i < 40; i++) {
      const s = await size(), x = s.w * 0.2, y = s.h * 0.65, [dx, dy] = WAYS[i % WAYS.length]!;
      await thumb("pointerdown", x, y); await thumb("pointermove", x + dx, y + dy); await p.waitForTimeout(3000); await thumb("pointerup", x + dx, y + dy);
      const at = await where(), d = Math.hypot(at.x - was.x, at.z - was.z); path += d; if (d < 0.5) stuck++; was = at;
      console.log(`SUMMARY skate ${how}: push ${i + 1} (${dx},${dy}) moved ${d.toFixed(1)} m, at ${at.x} ${at.z}, ${await word()}`);
      if (i % 5 === 4) await pic(`ride${(i + 1) / 5}`);
      // (Let go while rolling: the City must not fall into its rest before he stands.)
      if (i === 12 || i === 26) console.log(`SUMMARY skate ${how}: let go while rolling: draws a second ${await draws(1500)}, then ${await draws(1500)}; at ${JSON.stringify(await where())}`);
      // (The phone turned upright and back, on the move.)
      if (i === 18) { await p.setViewportSize({ width: 402, height: 874 }); await p.waitForTimeout(2500); await pic("turned"); console.log(`SUMMARY skate ${how}: upright: "${await word()}" ${JSON.stringify(await where())}, draws a second ${await draws(1500)}`); await p.setViewportSize({ width: 874, height: 402 }); await p.waitForTimeout(2500); await pic("back"); }
    }
    console.log(`SUMMARY skate ${how}: two minutes ridden, ${path.toFixed(0)} m in all, ${stuck} of 40 pushes moved him under 0.5 m, part now ${was.part}`);
    await p.waitForTimeout(9000);
    console.log(`SUMMARY skate ${how}: standing on the board, draws a second ${await draws(3000)}`);
    { const s = await size(), x = s.w * 0.2, y = s.h * 0.65; await thumb("pointerdown", x, y); await thumb("pointermove", x, y - 80); console.log(`SUMMARY skate ${how}: thumb down again, draws in the first second ${await draws(1000)}`); await thumb("pointerup", x, y - 80); }
    await p.waitForTimeout(2500);
    await f.locator('[aria-label="Hop off the skateboard"]').click({ timeout: 8000 }).catch(() => undefined); await p.waitForTimeout(1500); await pic("off");
    console.log(`SUMMARY skate ${how}: after Hop off "${await word()}"; long pictures over 250 ms: ${JSON.stringify((await f.evaluate(() => (window as any).LONG)).slice(-12))}; errors ${JSON.stringify(errs.slice(0, 3))}`);
    await p.context().close();
  } catch (e: any) { console.log(`SUMMARY skate ${how} FAILED: ${String(e.message).slice(0, 260)}`); }
}
await b.close(); srv.stop();
