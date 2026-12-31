// WHEN the hitch of a kick by hand falls, against pull, release and the first camera cut (real frames throughout). Also: a watched deep pass (live and new), the old watched kick (live), the kick by hand (new).
//   PW=<playwright> bun kickrate.ts <port of live's film server> <port of the new one> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [, neu, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const all: Record<string, number[][]> = {}, found: Record<string, any> = {};
async function page(port: string, size = { width: 844, height: 390 }) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
  await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
  const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
  return { b, p, ev };
}
for (const [how, size] of [["sideways", { width: 844, height: 390 }], ["upright", { width: 390, height: 844 }]] as const)
  for (const [name, open] of [["short", { pos: "QB", hand: "fg", seed: 5 }], ["53 yards", { pos: "WR", hand: "fg", seed: 11 }]] as const)
    for (let n = 1; n <= 3; n++) {
      let x: any;
      try {
        x = await page(neu!, size);
        let s = await x.ev("open", open);
        if (s.none) throw new Error("no such kick");
        for (let i = 0; i < 3; i++) { const b = s.buttons.find((b: any) => /^(ok|got it|kick|let.s|start|go)/i.test(b[0] ?? "")); if (!b) break; await x.p.mouse.click(b[1], b[2]); s = await x.ev("wait", 400); }
        await x.ev("adv", 60);
        await x.p.evaluate(() => {
          const w = window as any, st = w.st, aim0 = st.aim;
          w.F = []; w.C = []; let was: any = null, snapped = true;
          st.aim = function (want: any, dt: number, snap: boolean) { const jump = was && (Math.abs(want.fy - was.fy) + Math.abs(want.fx - was.fx) + Math.abs(want.height - was.height) + Math.abs(want.back - was.back) > 6 || want.flip !== was.flip); if ((snap && !snapped) || jump) w.C.push(performance.now()); snapped = snap; was = { ...want }; return aim0.apply(this, arguments as any); };
          w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f);
          let last = 0; const f = () => { const t = performance.now(); if (last) w.F.push([t, t - last]); last = t; if (w.F.length < 2000) requestAnimationFrame(f); }; requestAnimationFrame(f);
        });
        const now = () => x.p.evaluate(() => performance.now()) as Promise<number>;
        await x.p.waitForTimeout(1500);
        const x0 = size.width * (how === "sideways" ? 0.72 : 0.6), y0 = size.height * (how === "sideways" ? 0.55 : 0.72);
        await x.p.mouse.move(x0, y0);
        const pull = await now();
        await x.p.mouse.down();
        for (let i = 1; i <= 6; i++) { await x.p.mouse.move(x0, y0 + 25 * i); await x.p.waitForTimeout(16); }
        await x.p.waitForTimeout(1350);
        const release = await now();
        await x.p.mouse.up();
        await x.p.waitForTimeout(4000);
        const { F, C } = await x.p.evaluate(() => ({ F: (window as any).F as [number, number][], C: (window as any).C as number[] }));
        const cut = C.find((t: number) => t > release);
        const when = (t: number) => (t < pull ? `${((pull - t) / 1000).toFixed(2)} s BEFORE the pull` : t < release ? `while the ring closes, ${((t - pull) / 1000).toFixed(2)} s after the pull starts (release at ${((release - pull) / 1000).toFixed(2)})` : `${((t - release) / 1000).toFixed(2)} s AFTER release`);
        const long = F.filter(([, d]: [number, number]) => d > 80).map(([t, d]: [number, number]) => `${d.toFixed(0)} ms ${when(t - d)}`);
        console.log(`SUMMARY when ${how} ${name} ${n}: ${long.length ? long.join("; ") : "no frame over 80 ms"} | first camera cut ${cut ? `${((cut - release) / 1000).toFixed(2)} s after release` : "none seen"}; ${F.length} frames`);
      } catch (e: any) { console.log(`SUMMARY when ${how} ${name} ${n} FAILED: ${String(e.message).slice(0, 200)}`); }
      finally { await x?.b.close().catch(() => undefined); }
    }
process.exit(0);
