// Both career games opened from the career's home, played a little, left and opened again, four times each, in one page.
//   PW=<playwright> bun leave.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
import { count } from "./count";
const pw = await import(process.env["PW"]!), chrome = process.env["ENGINE"] === "chrome";
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = chrome ? await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--enable-precise-memory-info"] }) : await pw.webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
});
await c.addInitScript(count);
const p = await c.newPage();
let crashed = false, errs: string[] = [];
p.on("crash", () => (crashed = true));
p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 140)));
const now = reader(chrome ? await b.newBrowserCDPSession() : null);
// The memory as it is at this moment.
const mem = async () => { const m = await now(); return `web ${m.web} gpu ${m.gpu}`; };
const button = (name: RegExp) => p.locator("button:visible").filter({ hasText: name }).first();
const press = async (l: any, ms = 8000) => l.click({ timeout: ms }).then(() => true, () => false);
for (const sport of (process.env["SPORTS"] || "nba,nfl").split(",")) {
  if (crashed) break;
  errs = [];
  await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
  await p.locator("button:visible").first().waitFor({ timeout: 150000 });
  await p.waitForTimeout(5000);
  console.log(`SUMMARY ${sport} home: ${await mem()}`);
  // Story off, in the career's own settings.
  await press(p.locator('button[aria-label="Career settings"]'));
  await press(button(/^\s*Off\s*$/));
  await press(p.locator('[role="dialog"] button[aria-label="Close"]').first());
  await p.waitForTimeout(1500);
  for (let i = 1; i <= Number(process.env["TIMES"] || 4) && !crashed; i++) {
    // Whatever screen is up, take the next step (story, phone, how to play, kick off), until the game's own leave button is there.
    let stopped = "", steps = "";
    const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
    const gate = Date.now() + 120000;
    while (!crashed && !(await inIt.count())) {
      if (Date.now() > gate) { stopped = "never got into the game"; await p.screenshot({ path: `${out}/${sport}-lost.png`, scale: "css" }).catch(() => undefined); break; }
      if ((await button(/^\s*Skip\s*$/).count()) && !(await button(/^\s*Game\s*$/).count())) {
        // (A story: its Skip goes back to the home screen, so it is read through; a choice takes the first answer.)
        const all = p.locator("button:visible").filter({ hasNotText: /^\s*(Skip|Tap)?\s*$/ });
        if (!(await press(button(/^\s*Tap\s*$/), 1000)) && !(await press(all.first(), 1000))) await p.mouse.click(437, 290).catch(() => {});
        steps += "s";
      }
      else if (await press(button(/Play the game/), 2000)) steps += "p";
      else if (await press(button(/^\s*(put the phone away|kick ?off|tip ?off|got it|continue)\s*$/i), 1000)) steps += "k";
      else if (await press(button(/^\s*Game\s*$/), 1000)) steps += "g";
      else await p.mouse.click(437, 300).catch(() => {});
      await p.waitForTimeout(1200);
      if (steps.length && (Date.now() - gate + 120000) % 20000 < 2500) await p.screenshot({ path: `${out}/${sport}-way.png`, scale: "css" }).catch(() => undefined);
    }
    await p.waitForTimeout(4000);
    await press(button(/^\s*(kick ?off|tip ?off|got it)\s*$/i), 3000);
    const until = Date.now() + 25000;
    while (!stopped && Date.now() < until && !crashed) { if (!(await press(button(/^\s*(ready|snap|hike)/i), 1500))) await p.mouse.click(780, 320).catch(() => {}); await p.waitForTimeout(1500); }
    const inGame = await p.evaluate(() => [...document.querySelectorAll("canvas")].some((x) => x.getBoundingClientRect().width > 700)).catch(() => false);
    if (i === 1) await p.screenshot({ path: `${out}/${sport}-game.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    const played = await mem();
    if (i === 1) await p.screenshot({ path: `${out}/${sport}-before-leave.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    // Out by the game's own button, and yes if it asks.
    const x = inIt;
    // (Football's x sits at the end of the score bar; basketball has a pause button.)
    const out1 = sport === "nfl" ? await p.mouse.click(711, 23).then(() => true, () => false) : await press(x, 5000);
    await p.waitForTimeout(1500);
    if (i === 1) await p.screenshot({ path: `${out}/${sport}-asked.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    await press(button(/^\s*(leave|quit|exit|yes|leave game|quit game)/i), 3000);
    await p.waitForTimeout(4000);
    const back = (await button(/^\s*Game\s*$/).count().catch(() => 0)) && !(await inIt.count().catch(() => 0));
    await p.requestGC().catch(() => undefined); await p.waitForTimeout(2000); await p.requestGC().catch(() => undefined);
    const held = await p.evaluate(() => (window as any).HELD()).catch(() => null);
    const cd = chrome ? await c.newCDPSession(p) : null, dom = cd ? await cd.send("Memory.getDOMCounters").catch(() => null) : null;
    const after = await mem();
    const ctx = `${held?.contexts}; ${held ? Object.entries(held).filter(([k]) => k !== "contexts").map(([k, v]) => `${k} ${v}`).join(", ") : "no count"}${dom ? `, dom nodes ${dom.nodes} listeners ${dom.jsEventListeners}` : ""}`;
    console.log(`SUMMARY ${sport} ${i}: ${inGame ? "in game" : "NO GAME"} ${played}; ${back ? "left, home" : "NOT HOME"} ${after}, ctx ${ctx}${stopped ? " " + stopped + " (" + steps + ")" : ""}${out1 ? "" : " no leave button"}${errs.length ? " ERR " + errs[0] : ""}${crashed ? " CRASH" : ""}`);
    if (!back) { await p.screenshot({ path: `${out}/${sport}-stuck.png`, scale: "css", timeout: 60000 }).catch(() => undefined); break; }
  }
}
console.log("SUMMARY END " + (crashed ? "CRASHED" : "no crash"));
process.exit(0);
