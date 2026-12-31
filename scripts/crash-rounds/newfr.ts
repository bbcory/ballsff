// One new franchise per sport through the app's own door: every step pictured and its buttons printed.   PW=<playwright> bun newfr.ts <built> <public> <out>
import { existsSync, mkdirSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [build, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const rel = decodeURIComponent(new URL(req.url).pathname); const f = [build + rel, pub + rel].find((x) => !rel.includes("..") && existsSync(x) && statSync(x).isFile()); return f ? new Response(Bun.file(f)) : new Response("no", { status: 404 }); } });
for (const sport of ["nfl", "nba"]) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  const shot = (n: string) => p.screenshot({ path: `${out}/${sport}-${n}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
  const words = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
  const say = async (what: string) => console.log(`SUMMARY new franchise ${sport} ${what}: ${(await words()).slice(0, 10).map((w) => w.slice(0, 40)).join(" / ")}`);
  const press = async (re: RegExp) => { const l = p.locator("button:visible").filter({ hasText: re }).first(); return l.click({ timeout: 8000 }).then(() => true, () => false); };
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/newfr.html?sport=${sport}`, { timeout: 200000 });
    await p.locator("button:visible").first().waitFor({ timeout: 150000 });
    await p.waitForTimeout(5000); await shot("1-door"); await say("door");
    // Forward one screen at a time, by whatever leads on.
    let step = 1;
    const WAYS = [/new franchise|start (a )?(new )?(franchise|rebuild)|new rebuild|new save|empty/i, /today|this season|current|opening/i, /\b(OVR|overall)\b|\d{2}\s|Hawks|Bills|Bears|Celtics|Jets/i, /take (over|the job)|start|run (this|the) team|take this team|lead|confirm|let.s go/i, /skip|continue|got it|go on|done|next/i];
    let at = 0;
    for (let i = 0; i < 12; i++) {
      let hit = -1;
      for (let k = at; k < WAYS.length; k++) if (await press(WAYS[k]!)) { hit = k; break; }
      if (hit < 0) break;
      at = hit >= 4 ? 4 : hit + 1;
      await p.waitForTimeout(6000); await shot(`${++step}-step`); await say(`step ${step} (after ${hit})`);
    }
    await p.waitForTimeout(3000); await shot("9-end");
    const text = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    console.log(`SUMMARY new franchise ${sport} ends on: ${text.slice(0, 260)}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " | no errors"}`);
    for (const tab of [/^\s*(team|roster)\s*$/i]) if (await press(tab)) { await p.waitForTimeout(5000); await shot("9-roster"); console.log(`SUMMARY new franchise ${sport} roster: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 300)}`); }
  } catch (e: any) {
    await shot("failed");
    console.log(`SUMMARY new franchise ${sport} FAILED: ${String(e.message).slice(0, 200)}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
