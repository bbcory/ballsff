// (Does "Leave game" get out at a break? Three fresh pages a side, up to three games a page, live and new in turns.)
//   PW=<playwright> bun leaveout.ts <live built> <live public> <new built> <new public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB, out] = process.argv.slice(2);
const N = 3;
mkdirSync(out!, { recursive: true });
const serve = (dist: string, pub: string) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("no", { status: 404 }); } });
const SIDES = [["new", serve(distB!, pubB!)], ["live", serve(distA!, pubA!)]] as const;
for (const rep of [1, 2, 3])
for (const [side, srv] of SIDES) {
  const sport = "nba", tag = `${side}${rep}`;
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
  const now = reader(null), shot = (n: string) => p.screenshot({ path: `${out}/${tag}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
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
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    await p.waitForTimeout(5000);
        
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
      // (Play until the board of a break is up, or he has played a long while.)
      const board = button(/^\s*Take the floor\s*$/i);
      let at = false;
      for (let i = 0; i < 80 && !(at = !!(await board.count())); i++) { if (!(await press(button(/^\s*(ready|tip ?off|got it)/i), 500))) await p.mouse.click(780, 320).catch(() => {}); await p.waitForTimeout(1000); }
      // (First page: at once, as the board comes. The others: after it has stood.)
      await p.waitForTimeout(rep === 1 ? 100 : 2500);
      await p.evaluate(() => { const w = window as any; w.__taps = []; document.addEventListener("click", (e) => w.__taps.push(`${(e.target as HTMLElement).innerText?.trim().slice(0, 20) || (e.target as HTMLElement).getAttribute?.("aria-label")}`), true); });
      const state = () => p.evaluate(() => { const t = [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null).map((x) => x.innerText.trim()); return `paused box ${t.includes("Leave game") ? "up" : "gone"}, board ${t.includes("Take the floor") ? "up" : "gone"}, taps [${(window as any).__taps.join(",")}]`; }).catch((e) => "page not answering " + e.message.slice(0, 80));
      await inIt.click({ timeout: 8000, force: true }).catch(() => undefined);
      await p.waitForTimeout(1500);
      // (A break's board lies over the Pause button: there the board's own "Leave" opens the same box.)
      if (!(await button(/^\s*Leave game\s*$/i).count())) { const by = await press(button(/^\s*Leave\s*$/i), 4000); console.log(`SUMMARY ${tag} game ${n}: opened by the board's Leave: ${by ? "yes" : "no"}`); await p.waitForTimeout(1500); }
      console.log(`SUMMARY ${tag} game ${n}: break ${at ? "board up" : "NO BOARD"}; after pause: ${await state()}`);
      const tapped = await button(/^\s*Leave game\s*$/i).click({ timeout: 8000 }).then(() => "taken", (e: any) => "NOT TAKEN " + String(e.message).replace(/\s+/g, " ").slice(0, 200));
      console.log(`SUMMARY ${tag} game ${n}: Leave game ${tapped}`);
      for (const s2 of [1, 3, 10]) { await p.waitForTimeout(s2 === 1 ? 1000 : s2 === 3 ? 2000 : 7000); console.log(`SUMMARY ${tag} game ${n}: ${s2} s later: in the game ${(await inIt.count()) ? "YES" : "no"}; ${await state()}`); if (!(await inIt.count())) break; }
      if (await inIt.count()) {
        await shot(`stuck`);
        const again = await button(/^\s*Leave game\s*$/i).click({ timeout: 8000 }).then(() => "taken", () => "not taken");
        await p.waitForTimeout(5000);
        console.log(`SUMMARY ${tag} game ${n}: second tap ${again}; in the game ${(await inIt.count()) ? "YES" : "no"}; ${await state()}`);
        if (await inIt.count()) throw new Error("still in the game");
      }
      await button(/^\s*Game\s*$/).waitFor({ timeout: 30000 });
      await p.waitForTimeout(4000);
    }
    console.log(`SUMMARY ${tag} done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${tag} game ${n}: FAILED ${String(e.message).slice(0, 400)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
process.exit(0);
