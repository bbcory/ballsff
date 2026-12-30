// The first draft night on a phone that has nothing kept: a fresh browser each time. Does the hug come, and when?
//   PW=<playwright> bun night-cold.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
// (Once as it comes, once with "Skip ahead" pressed at the start. "button" is when the way on can be SEEN, not when it exists.)
for (const k of ["normal", "skip-ahead"])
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
    if (k === "skip-ahead") await p.getByRole("button", { name: "Skip ahead" }).click({ timeout: 60000 });
    let mounted = 0, called = 0, shown = 0, gone = 0;
    let button = 0, early = false;
    while (Date.now() - began < 60000) {
      const s = await p.evaluate(() => { const x = document.querySelector(".cr-draft-foot button"); return { box: !!document.querySelector(".cr-hug"), on: !!document.querySelector(".cr-hug[data-go]"), see: !!x && getComputedStyle(x).visibility !== "hidden", hit: !!document.querySelector(".cr-draft[data-hit]") }; }).catch(() => null);
      const t = Date.now() - began;
      if (s) { if (s.box && !mounted) mounted = t; if (s.hit && !called) called = t; if (s.on && !shown) shown = t; if (mounted && !s.box && !gone) gone = t; if (s.see && !button) { button = t; early = !gone; } if (called && gone && button) break; }
      await p.waitForTimeout(150);
    }
    const sec = (x: number) => (x ? (x / 1000).toFixed(1) : "never");
    console.log(`SUMMARY draft ${sport} ${k}: name read ${sec(called)} s, hug on screen ${sec(shown)} s, hug gone ${sec(gone)} s, button seen ${sec(button)} s${early ? "  <-- BUTTON BEFORE THE HUG WAS OVER" : ""}${shown ? "" : "  <-- NO HUG"}${errs.length ? " ERR " + errs[0] : ""}`);
    await p.waitForTimeout(6000);
    console.log(`SUMMARY draft ${sport} ${k}: six seconds later still on draft night: ${await p.evaluate(() => !!document.querySelector(".cr-draft"))}`);
    await p.screenshot({ path: `${out}/${sport}-${k}-after.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    await b.close().catch(() => undefined);
  }
srv.stop(true); process.exit(0);
