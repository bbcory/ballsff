// The crowd and the benches just after a score, one career game per sport: it plays on until a number on the scoreboard goes up by a
// score's worth, then pictures.   PW=<playwright> bun scored.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist!, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("no", { status: 404 }); } });
for (const sport of ["nba", "nfl"]) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  const p = await c.newPage(), errs: string[] = [];
  let died = "";
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => (died = " PAGE DIED"));
  // (The bare numbers along the top: the two scores, and in basketball the shot clock, which mostly counts down.)
  const board = (): Promise<number[]> => p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => !e.childElementCount && /^\s*\d+\s*$/.test(e.textContent ?? "") && e.getBoundingClientRect().top < 80 && e.getClientRects().length > 0).map((e) => Number(e.textContent))).catch(() => []);
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=game&sport=${sport}`, { timeout: 200000 });
    await p.locator("canvas").first().waitFor({ state: "attached", timeout: 150000 });
    let was = await board(), shots = 0, taps = 0;
    const until = Date.now() + 240_000;
    while (Date.now() < until && shots < 3 && !died) {
      await p.waitForTimeout(400);
      const is = await board();
      const up = is.length === was.length && is.some((v, i) => [1, 2, 3, 6].includes(v - was[i]!) && was[i]! < 30);
      was = is;
      if (up) {
        shots++;
        for (const k of [1, 2]) { await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${sport}-score${shots}-${k}.png`, scale: "css", timeout: 60000 }).catch(() => undefined); }
        console.log(`SUMMARY ${sport} score ${shots}: board ${is.join(" ")}`);
        was = await board();
        continue;
      }
      if (++taps % 4 === 0) {
        const x = p.locator("button:visible").filter({ hasText: /^\s*(ready|snap|hike|kick ?off|tip ?off|got it|continue|next|done|deuce|inside|outside|quick|deep|slant|mesh|verts|run)\b/i }).first();
        await x.click({ timeout: 500 }).catch(() => p.mouse.click(780, 320).catch(() => {}));
      }
    }
    if (!shots) await p.screenshot({ path: `${out}/${sport}-no-score.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    console.log(`SUMMARY ${sport} crowd: ${shots} scores pictured${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${sport} crowd: FAILED ${String(e.message).slice(0, 200)}${died}`);
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
