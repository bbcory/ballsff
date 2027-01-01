// The walk off after his last home game, both sports, on Safari's engine (the page is Basketball animations' zz-walk, served on 5398).   PW=<playwright> bun walkoff.ts <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const out = process.argv[2]!; mkdirSync(out, { recursive: true });
for (const sport of ["nba", "nfl"]) {
  const b = await webkit.launch({ headless: true });
  try {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    const p = await c.newPage(), errs: string[] = [];
    p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
    const shot = (n: string) => p.screenshot({ path: `${out}/${sport}-${n}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
    // (The page itself notes when the game ended and when the scene came and went: a slow runner cannot miss it.)
    await p.addInitScript(() => { const W = window as any; setInterval(() => { const now = performance.now(); if (W.__final && !W.__finalAt) W.__finalAt = now; if (document.querySelector("[data-opening]")) { W.__sceneAt ||= now; W.__sceneLast = now; } }, 100); });
    await p.goto(`http://127.0.0.1:5398/zz-walk.html?arcade=1&sport=${sport}&won=1`, { timeout: 300000 });
    const over = () => p.evaluate(() => !!(window as any).__final).catch(() => false);
    // (The Break button pulses, so it is never "still": pressed anyway. Nothing is pressed once the game is over: a tap skips the scene.)
    const keys = [p.getByText(/tap to skip/i), p.getByText(/^\s*kick ?off\s*$/i), p.getByText(/^\s*next snap\s*$/i), ...(sport === "nfl" ? [p.locator("button:visible").filter({ hasText: /^\s*(break|ready)/i })] : [])];
    const began = Date.now();
    let final = false;
    while (!final && Date.now() - began < 900000) {
      let pressed = false;
      for (const k of keys) { if ((final = await over())) break; if (await k.count().catch(() => 0)) { pressed = await k.first().click({ timeout: 800, force: true }).then(() => true, () => false); if (pressed) break; } }
      if (!final && !pressed && sport === "nfl" && !(final = await over())) await p.mouse.click(422, 195).catch(() => undefined);
      await p.waitForTimeout(600);
      final ||= await over();
    }
    const scene = await p.waitForFunction(() => (window as any).__sceneAt, null, { timeout: 60000 }).then(() => true, () => false);
    if (scene) { await p.waitForTimeout(2000); await shot("1-walk-off"); }
    const done = await p.getByRole("button", { name: sport === "nba" ? /see what it earned you/i : /^\s*done\s*$/i }).first().waitFor({ timeout: 180000 }).then(() => true, () => false);
    await shot("2-card");
    const times = await p.evaluate(() => { const W = window as any; return W.__sceneAt ? `scene came ${((W.__sceneAt - W.__finalAt) / 1000).toFixed(1)} s after the end and stayed ${((W.__sceneLast - W.__sceneAt) / 1000).toFixed(1)} s` : "scene never in the page"; });
    console.log(`SUMMARY walk off ${sport}: game ended ${final}; scene on ${scene} (${times}); card ${done}; ${errs.length ? "ERR " + errs[0] : "no errors"}`);
  } catch (e: any) { console.log(`SUMMARY walk off ${sport} FAILED: ${String(e.message).slice(0, 200)}`); }
  await b.close().catch(() => undefined);
}
process.exit(0);
