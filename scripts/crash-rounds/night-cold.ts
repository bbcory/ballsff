// The first draft night on a phone that has nothing kept: a fresh browser each time. Does the hug come, and when?
//   PW=<playwright> bun night-cold.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
for (let k = 1; k <= 3; k++)
  for (const sport of ["nfl", "nba"]) {
    const b = await webkit.launch({ headless: true });
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); } catch {} });
    const p = await c.newPage();
    const errs: string[] = [];
    p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=draft&sport=${sport}`, { timeout: 200000 });
    const began = Date.now();
    let mounted = 0, called = 0, shown = 0, gone = 0, end = 0;
    while (Date.now() - began < 60000) {
      const s = await p.evaluate(() => ({ box: !!document.querySelector(".cr-hug"), on: !!document.querySelector(".cr-hug[data-go]"), foot: document.querySelector(".cr-draft-foot")?.textContent ?? "", hit: !!document.querySelector(".cr-draft[data-hit]") })).catch(() => null);
      const t = Date.now() - began;
      if (s) { if (s.box && !mounted) mounted = t; if (s.hit && !called) called = t; if (s.on && !shown) shown = t; if (mounted && !s.box && !gone) gone = t; if (called && gone) { end = t; break; } }
      await p.waitForTimeout(150);
    }
    const sec = (x: number) => (x ? (x / 1000).toFixed(1) : "never");
    console.log(`SUMMARY cold ${sport} ${k}: hug made from ${sec(mounted)} s, name read ${sec(called)} s, hug on screen ${sec(shown)} s, gone ${sec(gone)} s${errs.length ? " ERR " + errs[0] : ""}${shown ? "" : "  <-- NO HUG"}`);
    void end;
    await p.screenshot({ path: `${out}/${sport}-${k}-after.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    await b.close().catch(() => undefined);
  }
srv.stop(true); process.exit(0);
