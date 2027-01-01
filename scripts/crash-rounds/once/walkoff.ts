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
    await p.goto(`http://127.0.0.1:5398/zz-walk.html?arcade=1&sport=${sport}&won=1`, { timeout: 300000 });
    const press = async (re: RegExp) => p.getByText(re).first().click({ timeout: 2500, force: true }).then(() => true, () => false);
    // (The Break button pulses, so it is never "still": found as a button and pressed anyway.)
    const snapKey = async () => p.locator("button:visible").filter({ hasText: /^\s*(break|ready)/i }).first().click({ timeout: 2500, force: true }).then(() => true, () => false);
    const began = Date.now();
    let final = false;
    while (!final && Date.now() - began < 900000) {
      if (!(await press(/tap to skip/i)) && !(await press(/^\s*kick ?off\s*$/i)) && !(await press(/^\s*next snap\s*$/i)) && !(sport === "nfl" && (await snapKey())) && sport === "nfl") await p.mouse.click(422, 195).catch(() => undefined);
      await p.waitForTimeout(600);
      final = await p.evaluate(() => !!(window as any).__final).catch(() => false);
    }
    const t = Date.now();
    const scene = await p.locator("[data-opening]").first().waitFor({ state: "attached", timeout: 120000 }).then(() => true, () => false);
    if (scene) { await p.waitForTimeout(2000); await shot("1-walk-off"); }
    const done = await p.getByRole("button", { name: sport === "nba" ? /see what it earned you/i : /^\s*done\s*$/i }).first().waitFor({ timeout: 180000 }).then(() => true, () => false);
    await shot("2-card");
    console.log(`SUMMARY walk off ${sport}: game ended ${final}; scene on ${scene}; card ${done}${done ? ` ${Math.round((Date.now() - t) / 1000)} s after the end` : ""}; ${errs.length ? "ERR " + errs[0] : "no errors"}`);
  } catch (e: any) { console.log(`SUMMARY walk off ${sport} FAILED: ${String(e.message).slice(0, 200)}`); }
  await b.close().catch(() => undefined);
}
process.exit(0);
