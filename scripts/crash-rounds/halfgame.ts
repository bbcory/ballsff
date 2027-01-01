// A career GAME half played on the live build, carried on in the new one to its end (same address, so the save is the one kept in the browser): how long the
// career home takes, one game played on, pictures for the numbers on the backs and any kick.   PW=<playwright> bun oldsave.ts <live built> <live public> <new built> <new public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [aDist, aPub, bDist, bPub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let dirs = [aDist!, aPub!];
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
for (const sport of (process.env["SPORTS"] || "nfl,nba").split(",")) for (let take = 1; take <= (sport === "nba" ? 3 : 1); take++) {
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
  // Every tap after reopening is logged with what stood on the screen; `end` = sim or play on to the buzzer on purpose.
  const FINAL = /\b(win|loss|tie)\b\s*\u00b7\s*final|see what it earned you/i;
  const final = async () => FINAL.test(await p.evaluate(() => document.body.innerText).catch(() => "")) || FINAL.test(await buttons());
  const score = () => p.evaluate(() => { const t = document.body.innerText.replace(/\s+/g, " "); const m = /(?:[A-Z]{2,4} \d{1,3} .{0,12}\d{1,2}:\d\d.{0,16}\d{1,3}|\d{1,2}:\d\d)/.exec(t); return m ? m[0] : "no clock read"; }).catch(() => "?");
  const playOn = async (max: number, end: boolean, label: string) => {
    const began = Date.now(); let n = 0, over = false, taps = 0;
    while (Date.now() - began < max && !died) {
      if (await final()) { over = true; break; }
      let hit = "";
      for (const re of [...(end ? [/^\s*sim the rest/i] : []), /^\s*(sim|skip) (drive|play)\b/i, /^\s*(sim it|punt|ready|snap|hike|next snap|next|kick ?off|tip ?off|got it|go on|take the floor|continue|keep playing|kicker does the rest)/i]) {
        const l = button(re); const word = (await l.innerText({ timeout: 300 }).catch(() => "")).replace(/\s+/g, " ").trim();
        // (Never "Sim the rest" or a whole-game skip on live: the game must still be half played.)
        if (!word || (!end && /sim the rest|sim to|sim game/i.test(word))) continue;
        const was = await score();
        if (await press(l, 700)) { hit = word; console.log(`SUMMARY ${sport} take ${take} ${label} tap ${++taps} "${word.slice(0, 30)}" at ${was}`); break; }
      }
      if (!hit) await p.mouse.click(780, 320).catch(() => {});
      if (++n % 6 === 0) await shot(`take${take}-${label}-${String(n).padStart(3, "0")}`);
      await p.waitForTimeout(1800);
    }
    return { n: taps, over };
  };
  try {
    dirs = [aDist!, aPub!];
    at = "making the save on live"; await home("live, new save");
    at = "starting the game on live"; await into();
    const a = await playOn(45000, false, "live");
    await shot(`take${take}-1-live-midgame`);
    console.log(`SUMMARY ${sport} take ${take} half played on live (${a.n} steps, over ${a.over}): ${await state()}`);
    if (a.over || (await final())) throw new Error("the game was over already on live");
    dirs = [bDist!, bPub!];
    at = "opening the new one mid-game";
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await p.waitForTimeout(12000);
    await shot(`take${take}-2-new-home`);
    console.log(`SUMMARY ${sport} take ${take} NEW opens on: ${await state()} | buttons: ${await buttons()}`);
    at = "carrying on in the new one"; const steps = await into();
    await p.waitForTimeout(3000); await shot(`take${take}-3-new-back-in`);
    console.log(`SUMMARY ${sport} take ${take} NEW back in the game (${steps}): ${await state()}`);
    if (sport === "nfl") {
      // (Two downs by hand, then out of the game and "Sim it" on the career's own page: it finishes the game that was left.)
      at = "two downs by hand";
      let downs = 0;
      for (let i = 0; i < 90 && downs < 2; i++) {
        if (await press(button(/^\s*ready/i), 700)) console.log(`SUMMARY ${sport} by hand: down ${++downs} snapped at ${await score()}`);
        else if (!(await press(button(/^\s*(next snap|next|got it|continue|skip play)/i), 700))) await p.mouse.click(780, 320).catch(() => {});
        await p.waitForTimeout(2500);
      }
      await p.waitForTimeout(8000); await press(button(/^\s*next snap/i), 1500); await p.waitForTimeout(2000);
      await shot(`take${take}-4-two-downs`);
      console.log(`SUMMARY ${sport} NEW after ${downs} downs by hand: ${await score()}`);
      at = "leaving and simming it";
      await press(p.locator('button[aria-label="Leave"], button[aria-label="Close"]').first(), 5000);
      await p.waitForTimeout(1500); await press(button(/^\s*Leave/i), 1500); await p.waitForTimeout(3000);
      // (Still on the field: the cross beside the score, by where it is.)
      if (await button(/^\s*ready/i).count()) { await p.mouse.click(710, 22); await p.waitForTimeout(2500); console.log(`SUMMARY ${sport} after the cross: ${await buttons()}`); await press(button(/^\s*(Leave|Quit|Yes)/i), 2500); await p.waitForTimeout(3000); }
      for (let i = 0; i < 20; i++) { if (await press(button(/Sim it[\s\S]*(Finishes|ratings)/i), 1500)) break; if (await press(p.locator("button:visible").filter({ hasText: /^\s*Skip\s*$/ }).last(), 800)) { await p.waitForTimeout(1500); continue; } if (!(await press(button(/^\s*Go on\s*$/i), 800)) && !(await press(button(/^\s*Play\s*$/i), 1500))) await press(button(/^\s*Game\s*$/), 1500); await p.waitForTimeout(1000); }
      await p.waitForTimeout(6000); await shot(`take${take}-5-after-sim`);
      console.log(`SUMMARY ${sport} NEW after Sim it: ${await state()} | final shown ${await final()} | buttons: ${await buttons()}`);
    } else {
    at = "playing it to the end"; const z = await playOn(sport === "nfl" ? 1800000 : 900000, true, "new");
    await shot(`take${take}-4-end`);
    console.log(`SUMMARY ${sport} take ${take} NEW played on ${z.n} steps, reached the end ${z.over}: ${await state()}`);
    }
    console.log(`SUMMARY ${sport} take ${take} done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${sport} take ${take} FAILED at ${at}: ${String(e.message).slice(0, 400)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot(`take${take}-failed`);
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
