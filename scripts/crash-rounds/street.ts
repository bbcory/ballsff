// A game started from the City's street (its "Next" line), played a little, left, and whether he is back on the street.
//   PW=<playwright> bun street.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
for (const sport of ["nfl", "nba"]) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  const p = await c.newPage();
  const errs: string[] = [];
  let died = "";
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => (died = " PAGE DIED"));
  const shot = (name: string) => p.screenshot({ path: `${out}/${sport}-${name}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 25).join(" / ");
  const button = (re: RegExp) => p.locator("button:visible").filter({ hasText: re }).first();
  const press = (l: any, ms = 4000) => l.click({ timeout: ms }).then(() => true, () => false);
  const town = async () => { const f = p.frames().find((x: any) => x.url().includes("park-town.html")); return f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false)) ? f : null; };
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await press(p.getByRole("button", { name: /^Decide$/ }).first(), 60000); await press(p.getByRole("button", { name: /^Extra reps/ }).first(), 30000); await p.waitForTimeout(2500);
    await press(p.getByRole("button", { name: /^(Go to the City|Back to the City|City|Back to City)$/ }).first(), 30000);
    let f: any = null;
    for (let i = 0; i < 900 && !f; i++) { f = await town(); if (!f) await p.waitForTimeout(200); }
    if (!f) throw new Error("the town never stood");
    await p.waitForTimeout(6000);
    const line = await f.evaluate(() => { const x = [...document.querySelectorAll("button")].find((q) => q.textContent!.startsWith("Next") && q.getClientRects().length > 0) as HTMLElement | undefined; if (!x) return null; const t = x.textContent; x.click(); return t; });
    console.log(`SUMMARY ${sport} street line: ${line ?? "NONE (" + (await f.evaluate(() => [...document.querySelectorAll("button")].map((q) => q.textContent).join(" / "))) + ")"}`);
    if (!line) throw new Error("no Next line in the town");
    const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
    const began = Date.now();
    let steps = "";
    while (!(await inIt.count()) && Date.now() - began < 150000) {
      if (await press(button(/^\s*Go in\s*$/i), 800)) steps += "i";
      else if (await press(button(/^\s*(Tap to go|Put the phone away)\s*$/i), 800)) steps += "r";
      else if (await press(button(/(borrow|bring it|\?|\.)\s*$/i), 800)) steps += "a";
      else if (await press(button(/Play the game/), 2000)) steps += "p";
      else if (await press(button(/^\s*(put the phone away|go in|kick ?off|tip ?off|got it|continue|start|play)\s*$/i), 1000)) steps += "k";
      else if (await press(button(/^\s*(Tap|Full game|Play it)\s*$/), 1000)) steps += "g";
      // (A story scene: its first choice sits here, and a tap anywhere reads on.)
      else await p.mouse.click(201, 711).catch(() => {});
      await p.waitForTimeout(1500);
    }
    if (!(await inIt.count())) { await shot("never-in"); throw new Error(`never got into the game (${steps}); buttons: ${await buttons()}`); }
    console.log(`SUMMARY ${sport} in the game after ${((Date.now() - began) / 1000).toFixed(0)} s (steps ${steps || "none"})`);
    for (let i = 0; i < 12; i++) { await press(button(/^\s*(ready|snap|hike|kick ?off|tip ?off|got it)/i), 800); await p.waitForTimeout(1500); }
    await shot("game");
    await inIt.click({ timeout: 8000, force: true }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await shot("asked");
    const yes = await press(button(/^\s*(leave|quit|exit|yes|leave game|quit game|save and leave|leave the game)/i), 4000);
    let back = false;
    await p.waitForTimeout(4000);
    const offered = await press(button(/^\s*Back to City\s*$/i), 8000);
    console.log(`SUMMARY ${sport} after leaving: "Back to City" ${offered ? "offered and pressed" : "NOT THERE"}`);
    for (let i = 0; i < 90 && !back; i++) { await p.waitForTimeout(1000); back = !!(await town()) && !(await inIt.count()); }
    await shot("after");
    console.log(`SUMMARY ${sport} left: ${yes ? "" : "no yes-button found; "}${back ? "BACK ON THE STREET" : "not on the street; buttons: " + (await buttons())}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${sport}: ${String(e.message).slice(0, 300)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
