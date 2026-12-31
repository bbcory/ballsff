// WHEN the long frames of a kickoff by hand fall (pull, flight, return, next call), two kickoffs in one page, upright and sideways;
// and an ordinary down upright on live for comparison.   PW=<playwright> bun kickwhen2.ts <port new> <port live> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, live, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
async function page(pt: string, w: number, h: number) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${pt}/hits-way.html`, { timeout: 240000 });
  await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
  const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
  return { b, p, ev };
}
const real = (p: any) => p.evaluate(() => { const w = window as any; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f); });
const count = (p: any) => p.evaluate(() => { const w = window as any, d: [number, number][] = []; let last = 0; w.__stopRate = false; const f = () => { const n = performance.now(); if (last) d.push([n, n - last]); last = n; if (!w.__stopRate) requestAnimationFrame(f); }; w.__d = d; requestAnimationFrame(f); });
const now = (p: any) => p.evaluate(() => performance.now()) as Promise<number>;
const read = (p: any) => p.evaluate(() => { const w = window as any; w.__stopRate = true; return w.__d; }) as Promise<[number, number][]>;
const part = (d: [number, number][], a: number, b: number) => { const x = d.filter(([t]) => t > a && t <= b).map((v) => v[1]); return `${x.filter((v) => v > 80).length} of ${x.length} over 80 (worst ${Math.max(0, ...x).toFixed(0)})`; };
for (const [how, w, h] of [["upright", 390, 844], ["sideways", 844, 390]] as const) for (const seed of [3, 5]) {
  const up = how === "upright";
  try {
    const { b, p, ev } = await page(port!, w, h);
    for (let go = 1; go <= 2; go++) {
      const s: any = await ev("gko", { seed: seed + (go - 1) * 4 });
      if (s.none) { console.log(`SUMMARY when ${how} seed${seed} kickoff ${go}: none came`); continue; }
      const way = p.locator("button:visible").filter({ hasText: /^\s*Squib/i }).first();
      await way.click({ timeout: 8000 }); await ev("wait", 1500); await real(p); await p.waitForTimeout(500);
      const before: string[] = (await ev("look")).buttons.map((x: any) => x[0]);
      await count(p);
      const [x0, y0] = up ? [w * 0.6, h * 0.72] : [w * 0.72, h * 0.55];
      const t0 = await now(p);
      await p.mouse.move(x0, y0); await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(up ? x0 - (150 * i) / 6 : x0, up ? y0 : y0 + (150 * i) / 6);
      await p.waitForTimeout(1400);
      const t1 = await now(p); await p.mouse.up(); await p.waitForTimeout(2000);
      const t2 = await now(p);
      for (let i = 0; i < 100; i++) { const x = await p.evaluate((ways) => [...document.querySelectorAll("button")].some((b) => (b as HTMLElement).offsetParent && !ways.includes((b as HTMLElement).innerText.trim().slice(0, 20)) && !/skip|sim it|menu|sound|✕|×/i.test((b as HTMLElement).innerText || b.getAttribute("aria-label") || "")), before); if (x) break; await p.waitForTimeout(100); }
      const t3 = await now(p); await p.waitForTimeout(2500); const t4 = await now(p);
      const d = await read(p);
      console.log(`SUMMARY when ${how} seed${seed} kickoff ${go} of the page: pull ${part(d, t0, t1)}; flight (first 2 s) ${part(d, t1, t2)}; return till next buttons ${part(d, t2, t3)}; as the call stands ${part(d, t3, t4)}`);
    }
    await b.close();
  } catch (e: any) { console.log(`SUMMARY when ${how} seed${seed} FAILED: ${String(e.message).slice(0, 200)}`); }
  for (const [which, pt] of [["new", port!], ["live", live!]] as const) {
    try {
      const { b, p, ev } = await page(pt, w, h);
      await ev("gplay", { seed }); await real(p); await p.waitForTimeout(1000);
      // (The first big play card on screen: a button with more than one line of words.)
      const card = p.locator("button:visible").filter({ hasText: /zone|man|run|pass|slant|post|dive|sweep|blitz|cover/i }).first();
      await count(p); const t0 = await now(p);
      await card.click({ timeout: 8000 }); await p.waitForTimeout(6000);
      const d = await read(p);
      console.log(`SUMMARY when ${how} seed${seed} ORDINARY down ${which}: 6 s from the call ${part(d, t0, t0 + 6000)}`);
      await b.close();
    } catch (e: any) { console.log(`SUMMARY when ${how} seed${seed} ORDINARY ${which} FAILED: ${String(e.message).slice(0, 200)}`); }
  }
}
