// Frames while the ball is about, sideways, in turns: a watched deep pass (live and new), the old watched kick (live), the kick by hand (new).
//   PW=<playwright> bun kickrate.ts <port of live's film server> <port of the new one> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [live, neu, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const all: Record<string, number[][]> = {}, found: Record<string, any> = {};
async function page(port: string) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
  await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
  const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
  return { b, p, ev };
}
// (Real frames from here for 4 s.)
const rate = (p: any) => p.evaluate(() => new Promise<number[]>((ok) => { const w = window as any; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f); const d: number[] = []; let last = 0; const began = performance.now(); const f = (t: number) => { if (last) d.push(t - last); last = t; if (performance.now() - began < 4000) requestAnimationFrame(f); else ok(d); }; requestAnimationFrame(f); }));
const WATCH = [["deep pass, live", () => live!, "deep"], ["deep pass, new", () => neu!, "deep"], ["old kick, live", () => live!, "fg"]] as const;
for (let round = 1; round <= 4; round++) {
  for (const name of ["deep pass, live", "deep pass, new", "old kick, live", "hand kick, new", "hand kick 53, new"]) {
    let x: any;
    try {
      const w = WATCH.find((v) => v[0] === name);
      x = await page(w ? w[1]() : neu!);
      let d: number[];
      if (w) {
        const want = w[2];
        if (!found[want]) for (const seed of [5, 7, 9, 11, 13, 15, 3, 21]) { const r = await x.ev("find", { pos: "CB", seed, want }); if (!r.none) { found[want] = { pos: "CB", seed, i: r.i }; console.log(`SUMMARY ${want}: seed ${seed}, down ${r.i}: ${r.txt}`); break; } }
        if (!found[want]) throw new Error("none found");
        await x.ev("open", found[want]);
        d = await rate(x.p);
      } else {
        let s = await x.ev("open", name.includes("53") ? { pos: "WR", hand: "fg", seed: 11 } : { pos: "QB", hand: "fg", seed: 5 });
        if (s.none) throw new Error("no such kick");
        for (let i = 0; i < 3; i++) { const b = s.buttons.find((b: any) => /^(ok|got it|kick|let.s|start|go)/i.test(b[0] ?? "")); if (!b) break; await x.p.mouse.click(b[1], b[2]); s = await x.ev("wait", 400); }
        await x.ev("adv", 60);
        const x0 = 844 * 0.72, y0 = 390 * 0.55;
        await x.p.mouse.move(x0, y0); await x.p.mouse.down();
        for (let i = 1; i <= 6; i++) { await x.p.mouse.move(x0, y0 + 25 * i); await x.ev("adv", 1); }
        for (let n = 0; n + 6 < 84; n += 2) await x.ev("adv", 2);
        await x.p.mouse.up();
        d = await rate(x.p);
      }
      await x.p.screenshot({ path: `${out}/${name.replace(/\W+/g, "-")}-${round}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
      (all[name] ??= []).push(d);
      const o = [...d].sort((a, b) => a - b), av = d.reduce((a, b) => a + b, 0) / (d.length || 1);
      console.log(`SUMMARY round ${round} ${name}: ${d.length} frames, average ${av.toFixed(1)} ms, slowest tenth ${o[Math.floor(o.length * 0.9)]?.toFixed(0)}, worst ${o.at(-1)?.toFixed(0)}`);
    } catch (e: any) { console.log(`SUMMARY round ${round} ${name} FAILED: ${String(e.message).slice(0, 200)}`); }
    finally { await x?.b.close().catch(() => undefined); }
  }
}
for (const [name, v] of Object.entries(all)) { const av = v.map((d) => d.reduce((a, b) => a + b, 0) / (d.length || 1)).sort((a, b) => a - b); console.log(`SUMMARY RATE ${name}: average by round ${av.map((a) => a.toFixed(1)).join(" / ")} ms`); }
process.exit(0);
