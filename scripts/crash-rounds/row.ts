// Eight career games in a row on one page, the way a player does it (no page load between): the Game tile, "Just the moments", a little play,
// Pause, leave, back home. After each: web and graphics memory, and what WebGL still holds.   PW=<playwright> bun row.ts <built career> <public> <out> [games]
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out, N = "8"] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist!, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("no", { status: 404 }); } });
for (const sport of (process.env["SPORTS"] || "nfl nba").split(" ")) {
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
  let died = "";
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => (died = " PAGE DIED"));
  const now = reader(null), shot = (n: string) => p.screenshot({ path: `${out}/${sport}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  const button = (re: RegExp) => p.locator("button:visible").filter({ hasText: re }).first();
  const press = (l: any, ms = 4000) => l.click({ timeout: ms }).then(() => true, () => false);
  const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 20).join(" / ");
  const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
  const held = () => p.evaluate(() => {
    const all = (window as any).CTX.filter((g: any) => !g.isContextLost()), sum: Record<string, number> = {};
    for (const g of all) for (const [k, v] of Object.entries(g.HELD as Record<string, number>)) sum[k] = (sum[k] ?? 0) + v;
    return `contexts ${all.length} of ${(window as any).CTX.length} made, textures ${sum["Texture"] ?? 0}, buffers ${sum["Buffer"] ?? 0}, programs ${sum["Program"] ?? 0}, framebuffers ${sum["Framebuffer"] ?? 0}, renderbuffers ${sum["Renderbuffer"] ?? 0}, canvases on the page ${document.querySelectorAll("canvas").length}`;
  });
  let n = 0, steps = "";
  // (PICS=1: the pictures nobody has seen. The loading cover and the message on the way are caught as they pass.)
  const PICS = !!process.env["PICS"], got = new Set<string>();
  const once = async (name: string) => { if (got.has(name)) return; got.add(name); await shot(name); console.log(`SUMMARY ${sport} picture: ${name}`); };
  const watch = PICS ? setInterval(async () => {
    const text = await p.evaluate(() => document.body.innerText).catch(() => "");
    if (/Loading the (field|court|game)/i.test(text)) await once("loading");
    if (await p.locator('[aria-label*="A message on your phone"]').count().catch(() => 0)) await once("ride-message");
    else if (await button(/^\s*(Tap to go|Put the phone away|Go in)\s*$/i).count().catch(() => 0)) await once("on-the-way");
  }, 350) : undefined;
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    await p.waitForTimeout(5000);
    let m = await now();
    console.log(`SUMMARY ${sport} before any game: web ${m.web} gpu ${m.gpu} MB; ${await held()}`);
    for (n = 1; n <= Number(N) && !died; n++) {
      steps = "";
      const began = Date.now();
      if (!(await press(button(/^\s*Game\s*$/), 30000))) throw new Error("no Game tile");
      while (!(await inIt.count()) && Date.now() - began < 150000) {
        if (await press(button(/Just the moments/), 800)) steps += "m";
        else if (await press(button(/^\s*Go in\s*$/i), 800)) steps += "i";
        else if (await press(button(/^\s*(Tap to go|Put the phone away)\s*$/i), 800)) steps += "r";
        else if (await press(button(/^(?!\s*Sim it).*(borrow|bring it|\?|\.)\s*$/is), 800)) steps += "a";
        // (A scene on the way, its answers in quotes: past it by its own Skip, the last one on the page.)
        else if (await press(p.locator("button:visible").filter({ hasText: /^\s*Skip\s*$/ }).last(), 800)) steps += "s";
        else if (await press(button(/^\s*(kick ?off|tip ?off|got it|continue|start|play|resume|keep playing)\s*$/i), 800)) steps += "k";
        else await p.mouse.click(437, 330).catch(() => {});
        await p.waitForTimeout(1500);
      }
      if (!(await inIt.count())) throw new Error(`never got into the game (${steps}); buttons: ${await buttons()}`);
      const after = ((Date.now() - began) / 1000).toFixed(0);
      if (PICS) await once("kick-off");
      for (let i = 0; i < (PICS ? 30 : 12); i++) { if (PICS && i % 3 === 2) await shot(`play-${(i + 1) / 3}`); if (!(await press(button(/^\s*(ready|snap|hike|kick ?off|tip ?off|got it)/i), 800))) await p.mouse.click(780, 320).catch(() => {}); await p.waitForTimeout(1500); }
      if (n === 1 || n === Number(N)) await shot(`game-${n}`);
      await inIt.click({ timeout: 8000, force: true }).catch(() => undefined);
      await p.waitForTimeout(1500);
      // ("Leave game" of the pause box first: a plain "Leave" may lie under it, on a break's board.)
      const out1 = () => button(/^\s*(leave game|quit game|save and leave|leave the game|leave for now)\s*$/i).dispatchEvent("click", undefined, { timeout: 4000 }).then(() => true, () => false);
      // (A break's board lies over the Pause button: its own "Leave" opens the box, and "Leave game" is pressed in that.)
      let left = await out1();
      if (!left) { left = await press(button(/^\s*(leave|quit|exit|yes)/i), 4000); await p.waitForTimeout(1000); if (await out1()) left = true; }
      if (!left) throw new Error(`no way out of the game; buttons: ${await buttons()}`);
      // (Out means the game is gone, not only that the home page shows under it.)
      for (let i = 0; i < 20 && (await inIt.count()); i++) { await p.waitForTimeout(1000); if (i % 5 === 4 && !(await press(button(/^\s*leave game\s*$/i), 1500))) await press(button(/^\s*leave\s*$/i), 1500); }
      if (await inIt.count()) throw new Error(`still in the game; buttons: ${await buttons()}`);
      await button(/^\s*Game\s*$/).waitFor({ timeout: 30000 });
      await p.waitForTimeout(6000);
      m = await now();
      console.log(`SUMMARY ${sport} after game ${n}: web ${m.web} gpu ${m.gpu} MB; ${await held()} (in after ${after} s, ${steps || "none"})`);
    }
    console.log(`SUMMARY ${sport} row done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${sport} game ${n}: FAILED ${String(e.message).slice(0, 400)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot("failed");
  }
  clearInterval(watch);
  await b.close().catch(() => undefined);
}
srv.stop(true); process.exit(0);
