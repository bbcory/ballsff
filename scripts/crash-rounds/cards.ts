// Basketball's end of a quarter, halftime and final on the new build (same address, so the save is the one kept in the browser): how long the
// career home takes, one game played on, pictures for the numbers on the backs and any kick.   PW=<playwright> bun oldsave.ts <live built> <live public> <new built> <new public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [aDist, aPub, bDist, bPub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let dirs = [aDist!, aPub!];
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
for (const sport of ["nba"]) for (let take = 1; take <= 1; take++) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => {
    try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
    // (What each 3D context has made and not thrown away.)
    const all: any[] = ((window as any).CTX = []), real = HTMLCanvasElement.prototype.getContext;
    (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
      const g = (real as any).call(this, type, ...rest);
      if (g && /webgl/.test(type) && !all.includes(g)) {
        all.push(g);
        const held: Record<string, number> = (g.HELD = { Texture: 0, Buffer: 0, Program: 0, Framebuffer: 0, Renderbuffer: 0 });
        for (const k of Object.keys(held)) {
          const make = g["create" + k].bind(g), drop = g["delete" + k].bind(g), live = new WeakSet();
          g["create" + k] = () => { const o = make(); if (o) live.add(o), held[k]!++; return o; };
          g["delete" + k] = (o: object) => { if (o && live.delete(o)) held[k]!--; drop(o); };
        }
      }
      return g;
    };
  });
  const p = await c.newPage(), errs: string[] = [];
  let died = "", at = "start";
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => (died = " PAGE DIED"));
  const shot = (n: string) => p.screenshot({ path: `${out}/${sport}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  const button = (re: RegExp) => p.locator("button:visible").filter({ hasText: re }).first();
  const press = (l: any, ms = 4000) => l.click({ timeout: ms }).then(() => true, () => false);
  const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 20).join(" / ");
  const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
  const home = async (label: string) => {
    const began = Date.now();
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    const ms = Date.now() - began;
    const who = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 90);
    console.log(`SUMMARY ${sport} take ${take} ${label}: career home in ${ms} ms | ${who}`);
    await p.waitForTimeout(4000);
  };
  // Into the game by whatever stands in the way (a talk, a sheet, a scene), then down after down.
  const into = async () => {
    let steps = "";
    const began = Date.now();
    while (!(await inIt.count()) && Date.now() - began < 180000) {
      if (await press(button(/^\s*Go on\s*$/i), 600)) steps += "g";
      else if (await press(button(/Carry on|Resume/i), 600)) steps += "C";
      else if (await press(button(/^\s*Game\s*$/), 600)) steps += "G";
      else if (await press(button(/Just the moments/), 600)) steps += "m";
      else if (await press(button(/^\s*Go in\s*$/i), 600)) steps += "i";
      else if (await press(button(/^\s*(Tap to go|Put the phone away)\s*$/i), 600)) steps += "r";
      else if (await press(button(/^(?!\s*Sim it).*(borrow|bring it|\?|\.)\s*$/is), 600)) steps += "a";
      else if (await press(p.locator("button:visible").filter({ hasText: /^\s*Skip\s*$/ }).last(), 600)) steps += "s";
      else if (await press(button(/^\s*(kick ?off|tip ?off|got it|continue|start|play|keep playing)\s*$/i), 600)) steps += "k";
      else await p.mouse.click(437, 330).catch(() => {});
      await p.waitForTimeout(1200);
    }
    if (!(await inIt.count())) throw new Error(`never got into the game (${steps}); buttons: ${await buttons()}`);
    return steps;
  };
  // What the screen says of score and clock, for the line.
  const state = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 130)).catch(() => "");
  // One career game played by hand to the buzzer, never simmed: every card the game stops on is pictured once.
  const card = () => p.evaluate(() => { const t = document.body.innerText.replace(/\s+/g, " "); const m = /(halftime|half time|end of (the )?(q\d|first|second|third|fourth|regulation|overtime)[^.]{0,20}|(win|loss|tie) \u00b7 final|left in the \w+)/i.exec(t); return m ? m[0] : ""; }).catch(() => "");
  try {
    dirs = [bDist!, bPub!];
    await home("NEW, new save");
    at = "into the game"; await into();
    const began = Date.now(); const seen = new Set<string>(); let n = 0;
    while (Date.now() - began < 2400000 && !died) {
      const what = await card();
      if (what) {
        const key = what.toLowerCase().replace(/\d+:\d\d/, "");
        if (!seen.has(key)) { seen.add(key); await p.waitForTimeout(1200); await shot(`card-${seen.size}-${key.replace(/\W+/g, "-").slice(0, 30)}`); console.log(`SUMMARY card ${seen.size} "${what}" after ${Math.round((Date.now() - began) / 1000)} s: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 200)} | buttons: ${await buttons()}`); }
        if (/final/i.test(what)) break;
      }
      if (!(await press(button(/^\s*take the floor/i), 1500)) && !(await press(button(/^\s*(got it|continue|keep playing|tip ?off|resume)\b/i), 600))) await p.mouse.click(780, 320).catch(() => {});
      if (++n % 40 === 0) await shot(`play-${String(n).padStart(4, "0")}`);
      await p.waitForTimeout(1500);
    }
    console.log(`SUMMARY cards seen: ${[...seen].join(" ; ") || "none"}; ${Math.round((Date.now() - began) / 1000)} s${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY cards FAILED at ${at}: ${String(e.message).slice(0, 300)}${died}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
