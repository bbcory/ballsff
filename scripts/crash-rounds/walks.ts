// The City on the joined version: 30 s past people from the Hoops and Gym starts (talking pairs, a see-through person
// in front of the camera: by the pictures), and a rain evening against a dry one on the same street, in turns.
//   PW=<playwright> bun walks.ts <built> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist!, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
async function town(query: string) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  await c.addInitScript((w: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); for (const [k, v] of new URLSearchParams(w)) q.set(k, v); history.replaceState(null, "", `${location.pathname}?${q}`); } }, query);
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
  return { b, p, f, errs, thumb, at, frames, tx, ty };
}
const say = (d: number[]) => { const o = [...d].sort((a, b) => a - b), av = d.reduce((a, b) => a + b, 0) / (d.length || 1); return `average ${av.toFixed(1)} ms, slowest tenth ${o[Math.floor(o.length * 0.9)]?.toFixed(0)}, worst ${o.at(-1)?.toFixed(0)}`; };
for (const [start, query] of [["hoops", "hour=day"], ["gym", "hour=day&place=gym"]] as const) {
  let t: any;
  try {
    t = await town(query);
    const q0 = await t.at();
    await t.p.screenshot({ path: `${out}/walk-${start}-0.png`, scale: "css", timeout: 60000 }).catch(() => {});
    const rec = t.frames(30000);
    await t.thumb("pointerdown", t.tx, t.ty);
    // (Four ways out from where he stands, and back: past whoever is about.)
    const spots = [[12, 0], [0, 0], [0, 12], [0, 0], [-12, 0], [0, 0], [0, -12], [0, 0]];
    const began = Date.now();
    let leg = 0, shots = 0, since = Date.now();
    while (Date.now() - began < 30000) {
      const q = await t.at(), gx = q0.x + spots[leg % 8]![0]!, gz = q0.z + spots[leg % 8]![1]!, dx = gx - q.x, dz = gz - q.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
      if (l < 2 || Date.now() - since > 4500) { leg++; since = Date.now(); }
      await t.thumb("pointermove", t.tx + ((dx * -fz + dz * fx) / l) * 56, t.ty - ((dx * fx + dz * fz) / l) * 56);
      if (Date.now() - began > (shots + 1) * 5000) await t.p.screenshot({ path: `${out}/walk-${start}-${++shots}.png`, scale: "css", timeout: 60000 }).catch(() => {});
      await t.p.waitForTimeout(100);
    }
    await t.thumb("pointerup", t.tx, t.ty);
    console.log(`SUMMARY walk ${start} (${q0.part}): ${say(await rec)}; ${shots} pictures${t.errs.length ? " ERR " + t.errs[0] : " no errors"}`);
  } catch (e: any) { console.log(`SUMMARY walk ${start} FAILED: ${String(e.message).slice(0, 200)}`); }
  await t?.b.close().catch(() => {});
}
for (let n = 1; n <= 3; n++) for (const [kind, query] of [["dry", "hour=day&evening=none"], ["rain", "hour=day&rain=1"]] as const) {
  let t: any;
  try {
    t = await town(query);
    const d = await t.frames(10000);
    await t.p.screenshot({ path: `${out}/${kind}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => {});
    console.log(`SUMMARY ${kind} ${n}: ${say(d)}${t.errs.length ? " ERR " + t.errs[0] : " no errors"}`);
  } catch (e: any) { console.log(`SUMMARY ${kind} ${n} FAILED: ${String(e.message).slice(0, 200)}`); }
  await t?.b.close().catch(() => {});
}
process.exit(0);
