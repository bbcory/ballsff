// A football career in high school on one build: two games simmed, opened again, and the colleges board on the Season tab.
//   PW=<playwright> bun board.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [aDist, aPub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const dirs = [aDist!, aPub!];
let saved = "";
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); if (p === "/made.json") return new Response(saved, { headers: { "content-type": "application/json" } }); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
const POS = process.env["SPORT"] === "nba" ? "PG" : "QB";
for (const sport of [process.env["SPORT"] || "nfl"]) for (let take = 1; take <= 1; take++) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: process.env["UPRIGHT"] ? { width: 390, height: 844 } : { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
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
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}&pos=${POS}`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    const ms = Date.now() - began;
    const who = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 90);
    console.log(`SUMMARY ${sport} take ${take} ${label}: career home in ${ms} ms | ${who}`);
    await p.waitForTimeout(4000);
  };
  const text = async () => (await p.evaluate(() => document.body.innerText).catch(() => "")).replace(/\s+/g, " ");
  // (This test page's own tabs do not turn, and a plain reload makes a new career: the kept save is read out and opened again, on the Season screen.)
  const board = async (label: string) => {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=season&sport=${sport}&pos=${POS}&old=/made.json`, { timeout: 200000 });
    await p.waitForTimeout(9000);
    await shot(`${label}-games`);
    if (!(await press(button(/^\s*Team\s*$/), 15000))) throw new Error(`no Team button; buttons: ${await buttons()}`);
    await p.waitForTimeout(2500);
    for (let i = 0; i < 9; i++) {
      await shot(`${label}-${i}`);
      await p.evaluate(() => { for (const e of [document.scrollingElement, ...Array.from(document.querySelectorAll("*"))] as HTMLElement[]) if (e && e.scrollHeight > e.clientHeight + 40) e.scrollTop += 280; }).catch(() => {});
      await p.waitForTimeout(900);
    }
    const t = await text(), at0 = t.search(/Your spot/i), rest = t.slice(Math.max(0, at0)), colleges = rest.search(/No offer yet|\d+ offers?\b/i);
    console.log(`SUMMARY ${label}: colleges board on Team ${colleges < 0 ? "NOT FOUND" : "found"} | ${rest.slice(Math.max(0, colleges), Math.max(0, colleges) + 800)}`);
  };
  try {
    at = "starting"; await home("first start"); await shot("home");
    at = "two games";
    let steps = "", sims = 0;
    const began = Date.now();
    while (sims < 2 || !/Week 3/i.test(await text())) {
      if (Date.now() - began > 420000 || died) throw new Error(`not at week 3 (${sims} simmed, ${steps.slice(-40)}); buttons: ${await buttons()} | ${(await text()).slice(0, 200)}`);
      if (await press(button(/Sim it/), 800)) { sims++; steps += "S"; await p.waitForTimeout(3000); await shot(`sim-${sims}`); }
      else if (await press(button(/^\s*Game\s*$/), 800)) steps += "g";
      else if (await press(button(/^\s*Go in\s*$/i), 800)) steps += "i";
      else if (await press(button(/^\s*(Tap to go|Put the phone away)\s*$/i), 800)) steps += "r";
      else if (await press(p.locator("button:visible").filter({ hasText: /^\s*Skip\s*$/ }).last(), 800)) steps += "s";
      else if (await press(button(/^\s*(done|continue|got it|next|ok|back home|keep going)\s*$/i), 800)) steps += "d";
      else if (await press(button(/^(?!\s*Sim it).*(borrow|bring it|\?|\.)\s*$/is), 800)) steps += "a";
      else await p.mouse.click(437, 330).catch(() => {});
      await p.waitForTimeout(1500);
    }
    await shot("week3");
    console.log(`SUMMARY two games simmed, steps ${steps.slice(-30)} | ${(await text()).slice(0, 160)}`);
    at = "reading the kept career";
    saved = await p.evaluate(() => new Promise<string>((ok, no) => { const q = indexedDB.open("bb-career", 1); q.onerror = () => no(new Error("no store")); q.onsuccess = () => { const g = q.result.transaction("saves").objectStore("saves").get("nfl:0"); g.onsuccess = () => ok(JSON.stringify(g.result ?? null)); g.onerror = () => no(new Error("no read")); }; }));
    console.log(`SUMMARY kept career: ${saved.length} letters`);
    if (saved.length < 1000) throw new Error("no kept career");
    at = "the board"; await board("board");
    console.log(`SUMMARY the opened career: ${/Week 3/i.test(await text()) ? "says week 3" : "no week 3 words on the season screen"}`);
    console.log(`SUMMARY board done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY board FAILED at ${at}: ${String(e.message).slice(0, 500)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
