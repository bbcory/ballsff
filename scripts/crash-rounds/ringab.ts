// Upright kickoffs by hand, before and after the small ring, in turns; then field goals by hand on "before".
// Long frames (over 80 ms) in three stretches: finger down to letting go | ball in the air | landing to the next call.
//   PW=<playwright> bun ringab.ts <port before> <port after> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [before, after, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const w = 390, h = 844;
async function go(tag: string, port: string, kind: "ko" | "fg", seed: number) {
  const b = await webkit.launch({ headless: true });
  try {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
    await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
    const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
    const click = async (re: RegExp, ms = 8000) => { const l = p.locator("button:visible").filter({ hasText: re }).first(); await l.click({ timeout: ms }); await ev("wait", 800); };
    let s: any;
    if (kind === "ko") { s = await ev("gko", { seed }); if (s.none) return console.log(`SUMMARY ring ${tag}: no kickoff came`); await click(/^\s*Deep/i, 60000); }
    else { s = await ev("gameday", { seed, hand: "fg" }); if (s.none) return console.log(`SUMMARY ring ${tag}: no field goal came`); await click(/^\s*field goal/i, 60000); }
    await ev("wait", 1500);
    await p.evaluate(() => { const w = window as any; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f); });
    await p.waitForTimeout(800);
    const words: string[] = (await p.locator("button:visible").allInnerTexts()).map((t: string) => t.trim());
    await p.evaluate(() => { const w = window as any, d: [number, number][] = []; let last = 0; w.__stopRate = false; w.__landed = 0; const f = () => { const n = performance.now(); if (last) d.push([n, n - last]); last = n; if (!w.__landed && [...document.querySelectorAll(".font-display.text-4xl")].some((e) => (e as HTMLElement).offsetParent && /[A-Z]{3}/.test((e as HTMLElement).innerText))) w.__landed = n; if (!w.__stopRate) requestAnimationFrame(f); }; w.__d = d; requestAnimationFrame(f); });
    const x0 = w * 0.6, y0 = h * 0.72, now = () => p.evaluate(() => performance.now()) as Promise<number>;
    const t0 = await now();
    await p.mouse.move(x0, y0); await p.mouse.down();
    for (let i = 1; i <= 6; i++) await p.mouse.move(x0 - (150 * i) / 6, y0);
    await p.waitForTimeout(1400);
    const t1 = await now(); await p.mouse.up();
    let t3 = 0;
    for (let i = 0; i < 150; i++) { await p.waitForTimeout(100); const x = (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.trim()); if (i > 15 && x.some((t: string) => t && !words.includes(t) && !/skip|sim it|menu|sound|✕|×/i.test(t))) { t3 = await now(); break; } }
    await p.waitForTimeout(2000);
    const t4 = await now();
    const [d, landed] = (await p.evaluate(() => { const w = window as any; w.__stopRate = true; return [w.__d, w.__landed]; })) as [[number, number][], number];
    await p.screenshot({ path: `${out}/${tag.replace(/ /g, "-")}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    const part = (a: number, b: number) => { const v = d.filter(([t]) => t > a && t <= b).map((q) => q[1]); const L = v.filter((q) => q > 80); return `${L.length}/${v.length} (long ones ${L.reduce((x, y) => x + y, 0).toFixed(0)} ms, worst ${Math.max(0, ...v).toFixed(0)})`; };
    const land = landed || t1 + 2500;
    console.log(`SUMMARY ring ${tag}: pull ${part(t0, t1)}; in the air ${part(t1, land)}; landing to next call ${part(land, t4)}; landing ${landed ? "seen" : "NOT seen, taken as 2.5 s"} ${((land - t1) / 1000).toFixed(1)} s after letting go; next call ${t3 ? ((t3 - t1) / 1000).toFixed(1) : "?"} s`);
  } catch (e: any) { console.log(`SUMMARY ring ${tag} FAILED: ${String(e.message).slice(0, 220)}`); } finally { await b.close().catch(() => undefined); }
}
// (LAND=1: kickoff and field goal, both versions in turns, five each: what hitches after the ball lands.)
if (process.env["ONCE"]) { await go("ko once", after!, "ko", 3); await go("fg once", after!, "fg", 3); }
else if (process.env["LAND"]) for (let n = 1; n <= 5; n++) { const seed = n % 2 ? 3 : 5; await go(`ko before ${n}`, before!, "ko", seed); await go(`ko after ${n}`, after!, "ko", seed); await go(`fg before ${n}`, before!, "fg", 3); await go(`fg after ${n}`, after!, "fg", 3); }
else {
for (let n = 1; n <= Number(process.env["GOES"] || 6); n++) { const seed = n % 2 ? 3 : 5; await go(`ko before ${n}`, before!, "ko", seed); await go(`ko after ${n}`, after!, "ko", seed); }
for (let n = 1; n <= Number(process.env["GOES"] || 6); n++) await go(`fg before ${n}`, before!, "fg", 3);
}
