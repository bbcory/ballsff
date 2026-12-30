// The Lot and the Cage once each, walked to from the street as a player would: in the game or not, how long, memory, a picture.
//   PW=<playwright> bun places.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist!, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("no", { status: 404 }); } });
// (Where each gate is: football-map.ts LOT_AT, hoops-walk.ts doors. The walk goes up the middle of the street first, then across.)
const PLACES = [
  { name: "the Lot", sport: "nfl", part: "field", way: [[0, -108], [19, -108]], push: [30, -108] },
  { name: "the Cage", sport: "nba", part: "hoops", way: [[0, -90], [18, -90]], push: [22.6, -90] },
] as const;
for (const place of PLACES) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  const p = await c.newPage(), errs: string[] = [];
  let died = "";
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => (died = " PAGE DIED"));
  const now = reader(null), shot = (n: string) => p.screenshot({ path: `${out}/${place.sport}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${place.sport}`, { timeout: 200000 });
    const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.click({ timeout: 60000 }); };
    if (place.sport === "nfl") { await press(/^Decide$/); await press(/^Extra reps/); } await p.waitForTimeout(2500);
    await press(/^(Go to the City|Back to the City|City|Back to City)$/);
    let f: any = null;
    for (let i = 0; i < 900 && !f; i++) { const x = p.frames().find((y: any) => y.url().includes("park-town.html")); if (x && (await x.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) f = x; else await p.waitForTimeout(200); }
    if (!f) throw new Error("the town never stood");
    await p.waitForTimeout(4000);
    const at = () => f.evaluate(() => { const w = window as any; return { part: w.TOWN.town.at, x: w.WALK.x, z: w.WALK.z, yaw: w.WALK.yaw }; });
    const size = await f.evaluate(() => ({ w: innerWidth, h: innerHeight })), tx = size.w * 0.2, ty = size.h * 0.65;
    const thumb = (type: string, x: number, y: number) => f.evaluate(([type, x, y]: [string, number, number]) => { const cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!; cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y })); }, [type, x, y]).catch(() => undefined);
    const start = await at();
    if (start.part !== place.part) throw new Error(`stands in ${start.part}, not ${place.part}`);
    // (A gate's button: "Go in", or any button of the page that shows only at the gate. The street's own are left alone.)
    const before: string[] = await f.evaluate(() => [...document.querySelectorAll("button")].filter((q) => q.getClientRects().length > 0 && getComputedStyle(q).visibility !== "hidden").map((q) => q.textContent!.trim()));
    const to = async (gx: number, gz: number, most: number) => {
      const began = Date.now();
      let round = 0, side = 1, was: [number, number] = [1e9, 0];
      await thumb("pointerdown", tx, ty);
      while (Date.now() - began < most) {
        const q = await at().catch(() => null);
        if (!q) break;
        const dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz);
        if (d < 2) break;
        if (++round % 12 === 0) { if (Math.hypot(q.x - was[0], q.z - was[1]) < 1) { side = -side; await thumb("pointermove", tx + side * 56, ty); await p.waitForTimeout(700); } was = [q.x, q.z]; }
        const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), l = d || 1;
        await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
        await p.waitForTimeout(100);
      }
      await thumb("pointerup", tx, ty);
    };
    for (const [x, z] of place.way) await to(x, z, 90000);
    let button: string | null = null;
    for (let i = 0; i < 6 && !button; i++) {
      await to(place.push[0], place.push[1], 2500);
      button = await f.evaluate((old: string[]) => { const all = [...document.querySelectorAll("button")].filter((q) => q.getClientRects().length > 0 && getComputedStyle(q).visibility !== "hidden") as HTMLElement[]; const x = all.find((q) => q.textContent!.trim() === "Go in") ?? all.find((q) => { const t = q.textContent!.trim(); return !old.includes(t) && t !== "Ride" && !t.startsWith("Next"); }); if (!x) return null; const t = x.textContent!.trim(); x.click(); return t; }, before);
    }
    const q = await at().catch(() => null);
    console.log(`SUMMARY ${place.name}: at the gate ${q ? `x ${q.x.toFixed(1)} z ${q.z.toFixed(1)}` : "(street gone)"}, pressed ${button ?? "nothing (walking in may have opened it)"}`);
    const t0 = Date.now(), inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible');
    let inside = false;
    while (!inside && Date.now() - t0 < 90000) {
      for (const fr of p.frames()) if (await fr.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').count().catch(() => 0)) inside = true;
      if (!inside) { await inIt.count().catch(() => 0); await p.locator("button:visible").filter({ hasText: /^\s*(play|start|tip ?off|kick ?off|got it|ready|go)\s*$/i }).first().click({ timeout: 800 }).catch(() => undefined); await p.waitForTimeout(1000); }
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    await p.waitForTimeout(12000);
    await shot(place.name.replace(/\W+/g, "-"));
    const m = await now();
    console.log(`SUMMARY ${place.name}: ${inside ? `in the game after ${secs} s` : "NOT seen in a game within 90 s (look at the picture)"}; web ${m.web} MB, graphics ${m.gpu} MB${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${place.name}: FAILED ${String(e.message).slice(0, 200)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
