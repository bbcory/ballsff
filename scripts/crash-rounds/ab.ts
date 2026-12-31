// Live against a new build, both in ONE browser, taking turns every 10 s at the same line: 12 pairs, counted pair by pair; draw calls and triangles.
//   PW=<playwright> bun ab.ts <built live> <public> <built new> <public> <out>
// (The one not being measured is held still: its frames wait.)
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const serve = (dirs: string[]) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
async function open(side: string, dist: string, pub: string) {
  const srv = serve([dist, pub]), sport = "nfl";
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => {
    try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
    const w = window as any, raf = window.requestAnimationFrame.bind(window), held: FrameRequestCallback[] = [];
    w.__raf = raf;
    w.__hold = false;
    window.requestAnimationFrame = (f) => (w.__hold ? (held.push(f), 0) : raf(f));
    w.__go = () => { w.__hold = false; for (const f of held.splice(0)) raf(f); };
    // (What is drawn: calls and triangles, added up.)
    const n = (w.__n = { calls: 0, tris: 0 });
    for (const P of [w.WebGLRenderingContext?.prototype, w.WebGL2RenderingContext?.prototype]) {
      if (!P) continue;
      const tri = (mode: number, count: number, times = 1) => { n.calls++; if (mode === 4) n.tris += (count / 3) * times; else if (mode === 5 || mode === 6) n.tris += Math.max(0, count - 2) * times; };
      const wrap = (name: string, f: (a: any[]) => void) => { const real = P[name]; if (real) P[name] = function (this: any, ...a: any[]) { f(a); return real.apply(this, a); }; };
      wrap("drawArrays", (a) => tri(a[0], a[2])); wrap("drawElements", (a) => tri(a[0], a[1]));
      wrap("drawArraysInstanced", (a) => tri(a[0], a[2], a[3])); wrap("drawElementsInstanced", (a) => tri(a[0], a[1], a[4]));
      wrap("drawRangeElements", (a) => tri(a[0], a[3]));
    }
  });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  const shot = (n: string) => p.screenshot({ path: `${out}/${side}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  const button = (re: RegExp) => p.locator("button:visible").filter({ hasText: re }).first();
  const press = (l: any, ms = 4000) => l.click({ timeout: ms }).then(() => true, () => false);
  const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 20).join(" / ");
  const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl&pos=QB`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    await p.waitForTimeout(4000);
      let steps = "";
      const began = Date.now();
      if (!(await press(button(/^\s*Game\s*$/), 30000))) throw new Error("no Game tile");
      while (!(await inIt.count()) && Date.now() - began < 150000) {
        if (await press(button(/Just the moments/), 800)) steps += "m";
        else if (await press(button(/^\s*Go in\s*$/i), 800)) steps += "i";
        else if (await press(button(/^\s*(Tap to go|Put the phone away)\s*$/i), 800)) steps += "r";
        else if (await press(button(/^(?!\s*Sim it).*(borrow|bring it|\?|\.)\s*$/is), 800)) steps += "a";
        // (A scene on the way, its answers in quotes: past it by its own Skip, the last one on the page.)
        else if (await press(p.locator("button:visible").filter({ hasText: /^\s*Skip\s*$/ }).last(), 800)) steps += "s";
        else if (await press(button(/^\s*(kick ?off|tip ?off|got it|continue|start|play|resume|keep playing)\s*$/i), 800)) steps += "k";
        else await p.mouse.click(437, 330).catch(() => {});
        await p.waitForTimeout(1500);
      }
      if (!(await inIt.count())) throw new Error(`never got into the game (${steps}); buttons: ${await buttons()}`);
      // (Before the snap: everybody standing at the line, the camera behind the quarterback.)
      // (The card before the game has its own "Kick off".)
      const ready = button(/^\s*(snap|break)/i);
      for (let i = 0; i < 60 && !(await ready.count()); i++) { if (!(await press(button(/^\s*(kick ?off|got it|continue|next snap)\s*$/i), 1000))) await p.waitForTimeout(500); await p.waitForTimeout(1000); }
      await ready.waitFor({ timeout: 30000 });
      await p.waitForTimeout(6000);
  await shot("line");
  await p.evaluate(() => { (window as any).__hold = true; });
  // (A snap, and afterwards on to the next line.)
  const snap = async () => {
    await p.evaluate(() => (window as any).__go());
    await press(button(/^\s*break/i), 3000); await p.waitForTimeout(2500);
    if (!(await press(button(/^\s*snap/i), 3000))) await p.mouse.click(437, 190).catch(() => {});
  };
  const next = async () => {
    await p.evaluate(() => (window as any).__go());
    await p.waitForTimeout(3000);
    const ready = button(/^\s*(snap|break)/i);
    for (let i = 0; i < 60 && !(await ready.count()); i++) { if (!(await press(button(/^\s*(kick ?off|got it|continue|next snap|skip)\s*$/i), 1000))) await p.waitForTimeout(500); await p.waitForTimeout(1000); }
    await ready.waitFor({ timeout: 30000 });
    await p.waitForTimeout(4000);
    await p.evaluate(() => { (window as any).__hold = true; });
  };
  return { side, p, errs, shot, snap, next };
}
// (10 s of frames, and what each drew.)
const measure = (p: any, ms = 10000) => p.evaluate((ms: number) => new Promise<{ T: number[]; calls: number; tris: number }>((ok) => {
  const w = window as any, T: number[] = [], began = performance.now(); let was = began;
  w.__go(); w.__n.calls = 0; w.__n.tris = 0;
  const go = () => { const n = performance.now(); T.push(n - was); was = n; if (n - began >= ms) { w.__hold = true; ok({ T: T.slice(1), calls: w.__n.calls / T.length, tris: w.__n.tris / T.length }); } else w.__raf(go); };
  w.__raf(go);
}), ms);
const sides = [await open("live", distA!, pubA!), await open("new", distB!, pubB!)];
const av = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
const rows: Record<string, { av: number; slow: number; max: number; calls: number; tris: number }>[] = [];
for (let pair = 1; pair <= 12; pair++) {
  const row: any = {};
  for (const s of pair % 2 ? sides : [...sides].reverse()) {
    await s.p.bringToFront();
    await s.p.waitForTimeout(500);
    const m = await measure(s.p), o = [...m.T].sort((a, b) => a - b);
    row[s.side] = { av: av(m.T), slow: av(o.slice(Math.floor(o.length * 0.9))), max: o.at(-1)!, calls: m.calls, tris: m.tris };
  }
  rows.push(row);
  console.log(`SUMMARY pair ${pair}: live ${row.live.av.toFixed(2)} ms (slow tenth ${row.live.slow.toFixed(0)}, worst ${row.live.max.toFixed(0)}, ${row.live.calls.toFixed(0)} calls, ${Math.round(row.live.tris)} tris) | new ${row.new.av.toFixed(2)} ms (slow tenth ${row.new.slow.toFixed(0)}, worst ${row.new.max.toFixed(0)}, ${row.new.calls.toFixed(0)} calls, ${Math.round(row.new.tris)} tris)`);
}
for (const s of sides) await s.shot("after");
// (The same again in play: snap after snap, each side in turn.)
const plays: any[] = [];
if (process.env["PLAY"]) {
  try {
    for (let pair = 1; pair <= 12; pair++) {
      const row: any = {};
      for (const s of pair % 2 ? sides : [...sides].reverse()) {
        await s.p.bringToFront();
        await s.p.waitForTimeout(500);
        await s.snap();
        const m = await measure(s.p, 5000), o = [...m.T].sort((a: number, b: number) => a - b);
        row[s.side] = { av: av(m.T), slow: av(o.slice(Math.floor(o.length * 0.9))), max: o.at(-1)!, calls: m.calls, tris: m.tris };
        if (pair === 1 || pair === 6) await s.shot(`play-${pair}`);
        await s.next();
      }
      plays.push(row);
      console.log(`SUMMARY play ${pair}: A ${row.live.av.toFixed(2)} ms (slow tenth ${row.live.slow.toFixed(0)}, worst ${row.live.max.toFixed(0)}, ${Math.round(row.live.tris)} tris) | B ${row.new.av.toFixed(2)} ms (slow tenth ${row.new.slow.toFixed(0)}, worst ${row.new.max.toFixed(0)}, ${Math.round(row.new.tris)} tris)`);
    }
  } catch (e: any) { console.log(`SUMMARY play stopped after ${plays.length} pairs: ${String(e.message).slice(0, 200)}`); for (const s of sides) await s.shot("stopped"); }
}
const middle = (v: number[]) => { const o = [...v].sort((a, b) => a - b); return o.length ? (o[(o.length - 1) >> 1]! + o[o.length >> 1]!) / 2 : 0; };
for (const [at, set] of [["line", rows], ["play", plays]] as const) if (set.length) console.log(`SUMMARY ${at.toUpperCase()}: B slower in ${set.filter((r: any) => r["new"].av > r["live"].av).length} of ${set.length}; middle difference ${middle(set.map((r: any) => r["new"].av - r["live"].av)).toFixed(2)} ms; worst frame middle A ${middle(set.map((r: any) => r["live"].max)).toFixed(0)} B ${middle(set.map((r: any) => r["new"].max)).toFixed(0)}, A top ${Math.max(...set.map((r: any) => r["live"].max)).toFixed(0)} B top ${Math.max(...set.map((r: any) => r["new"].max)).toFixed(0)} ms`);
const mid = (side: string, k: "av" | "calls" | "tris") => { const v = rows.map((r) => r[side]![k]).sort((a, b) => a - b); return (v[5]! + v[6]!) / 2; };
const lost = rows.filter((r) => r["new"]!.av > r["live"]!.av).length;
console.log(`SUMMARY RESULT: new slower in ${lost} of 12 pairs; middle pair difference ${(() => { const d = rows.map((r) => r["new"]!.av - r["live"]!.av).sort((a, b) => a - b); return ((d[5]! + d[6]!) / 2).toFixed(2); })()} ms; live ${mid("live", "av").toFixed(2)} ms ${mid("live", "calls").toFixed(0)} calls ${Math.round(mid("live", "tris"))} tris; new ${mid("new", "av").toFixed(2)} ms ${mid("new", "calls").toFixed(0)} calls ${Math.round(mid("new", "tris"))} tris${sides.some((s) => s.errs.length) ? " ERR " + sides.flatMap((s) => s.errs).slice(0, 2).join(" | ") : " no errors"}`);
await b.close().catch(() => undefined);
process.exit(0);
