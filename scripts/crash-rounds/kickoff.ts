// Gameday's kickoff by hand in Safari's engine: Deep, Squib, Onside, sideways and upright.   PW=<playwright> bun kickoff.ts <port> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
for (const [how, w, h] of [["sideways", 844, 390], ["upright", 390, 844]] as const) {
  const up = how === "upright";
  for (const way of ["Deep", "Squib", "Onside"]) for (const seed of [3, 5]) {
    const tag = `${way} ${how} seed${seed}`, errs: string[] = [];
    const b = await webkit.launch({ headless: true });
    try {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      const p = await c.newPage();
      p.on("pageerror", (e: any) => errs.push(String(e.message).slice(0, 200)));
      await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
      await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
      const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
      const pic = (x: string) => p.screenshot({ path: `${out}/${way}-${how}-${seed}-${x}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
      let s: any = await ev("gko", { seed });
      if (s.none) { console.log(`SUMMARY ko ${tag}: NO kickoff of ours came (${s.n} calls, stopped at ${s.last})`); continue; }
      const click = async (re: RegExp) => { const l = p.locator("button:visible").filter({ hasText: re }).first(); const at = await l.boundingBox({ timeout: 4000 }).catch(() => null); if (!at) return false; await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2); await ev("wait", 600); return true; };
      for (let i = 0; i < 3; i++) if (!(await click(/^\s*(ok|got it|let.s|start|go\b)/i))) break;
      await pic("1");
      const chose = await click(new RegExp(`^\\s*${way}`, "i"));
      await ev("wait", 1500); await pic("2");
      const before: any[] = (await ev("look")).buttons.map((x: any) => x[0]);
      // (The same pull as every kick, in real time, with the frames counted while the ring closes and the ball flies.)
      await p.evaluate(() => { const w = window as any; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f); });
      const [x0, y0] = up ? [w * 0.6, h * 0.72] : [w * 0.72, h * 0.55];
      await p.mouse.move(x0, y0); await p.mouse.down();
      for (let i = 1; i <= 6; i++) await p.mouse.move(up ? x0 - (150 * i) / 6 : x0, up ? y0 : y0 + (150 * i) / 6);
      await p.evaluate(() => { const w = window as any, d: number[] = []; let last = 0; w.__stopRate = false; const f = (t: number) => { if (last) d.push(t - last); last = t; if (!w.__stopRate) requestAnimationFrame(f); }; w.__deltas = d; requestAnimationFrame(f); });
      await p.waitForTimeout(1400); await pic("3"); await p.mouse.up();
      const t0 = Date.now();
      await p.waitForTimeout(1200); await pic("4");
      let next = -1;
      for (let i = 0; i < 100; i++) { const x = await p.evaluate((ways) => [...document.querySelectorAll("button")].some((b) => (b as HTMLElement).offsetParent && !ways.includes((b as HTMLElement).innerText.trim().slice(0, 20)) && !/skip|sim it|menu|sound|✕|×/i.test((b as HTMLElement).innerText || b.getAttribute("aria-label") || "")), before); if (x) { next = Date.now() - t0; break; } await p.waitForTimeout(100); }
      const d: number[] = await p.evaluate(() => { const w = window as any; w.__stopRate = true; return w.__deltas; });
      await pic("5");
      const a = await ev("gkoAfter");
      console.log(`SUMMARY ko ${tag}: chose ${chose}; buttons at the pull ${JSON.stringify(before).slice(0, 120)}; frames ${d.length}, over 80 ms ${d.filter((x) => x > 80).length}, worst ${Math.max(...d, 0).toFixed(0)} ms; next buttons ${next} ms after release; after ${JSON.stringify(a)}; errors ${JSON.stringify([...errs, ...((await ev("look")).errs ?? [])].slice(0, 2))}`);
    } catch (e: any) { console.log(`SUMMARY ko ${tag} FAILED: ${String(e.message).slice(0, 260)} ${errs[0] ?? ""}`); }
    await b.close();
  }
}
