// (Jarvis, Dec 30: what round helmets and round hands cost with 22 men on the field: live against next-9. Frame times and memory, in turns.)
//   PW=<playwright> bun men22.ts <built old> <public> <built new> <public> <out> [<built third> <public>]
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB, out, distC, pubC] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const serve = (dirs: string[]) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
const SIDES: (readonly [string, any])[] = [["live", serve([distA!, pubA!])], ["next9", serve([distB!, pubB!])], ...(distC ? [["near6", serve([distC, pubC!])] as const] : [])];
const sum: Record<string, number[][]> = { live: [], next9: [], near6: [] };
const sport = "nfl";
for (let take = 1; take <= Number(process.env["GOES"] || 3); take++) for (const [side, srv] of SIDES.map((_, i) => SIDES[(i + take - 1) % SIDES.length]!)) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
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
  const shot = (n: string) => p.screenshot({ path: `${out}/${side}${take}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  const button = (re: RegExp) => p.locator("button:visible").filter({ hasText: re }).first();
  const press = (l: any, ms = 4000) => l.click({ timeout: ms }).then(() => true, () => false);
  const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 20).join(" / ");
  const inIt = p.locator('button[aria-label="Pause"]:visible, button[aria-label="Leave"]:visible').first();
  // (Frame times over a stretch: how many, the middle one, the average, the slowest tenth, the longest.)
  const frames = async (label: string, ms: number) => {
    const T: number[] = await p.evaluate((ms: number) => new Promise<number[]>((ok) => { const T: number[] = []; const began = performance.now(); let was = began; const go = () => { const n = performance.now(); T.push(n - was); was = n; if (n - began >= ms) ok(T); else requestAnimationFrame(go); }; requestAnimationFrame(go); }), ms);
    const o = [...T].sort((a, b) => a - b), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1), m = await reader(null)();
    const held = await p.evaluate(() => ((window as any).CTX || []).map((g: any) => g.HELD).reduce((a: any, h: any) => ({ Texture: a.Texture + h.Texture, Buffer: a.Buffer + h.Buffer }), { Texture: 0, Buffer: 0 })).catch(() => ({ Texture: -1, Buffer: -1 }));
    console.log(`SUMMARY ${side} ${take} ${label}: ${T.length} frames, middle ${o[o.length >> 1]!.toFixed(1)} ms, average ${mean(T).toFixed(1)}, slowest tenth ${mean(o.slice(Math.floor(o.length * 0.9))).toFixed(1)}, longest ${o.at(-1)!.toFixed(0)}; web ${m.web} MB, graphics ${m.gpu} MB; textures ${held.Texture}, buffers ${held.Buffer}`);
    return [mean(T), o[o.length >> 1]!, m.web + m.gpu, mean(o.slice(Math.floor(o.length * 0.9))), o.at(-1)!];
  };
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl&pos=QB`, { timeout: 200000 });
    await button(/^\s*Game\s*$/).waitFor({ timeout: 150000 });
    await p.waitForTimeout(4000);
      let steps = "";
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
      // (Before the snap: everybody standing at the line, the camera behind the quarterback.)
      // (The card before the game has its own "Kick off".)
      const ready = button(/^\s*(snap|break)/i);
      for (let i = 0; i < 60 && !(await ready.count()); i++) { if (!(await press(button(/^\s*(kick ?off|got it|continue|next snap)\s*$/i), 1000))) await p.waitForTimeout(500); await p.waitForTimeout(1000); }
      await ready.waitFor({ timeout: 30000 });
      await p.waitForTimeout(6000);
      await shot("line");
      const stand = await frames("at the line", 10000);
      await press(button(/^\s*break/i), 3000); await p.waitForTimeout(2500);
      if (!(await press(button(/^\s*snap/i), 3000))) await p.mouse.click(437, 190).catch(() => {});
      const play = await frames("the play", 6000);
      await shot("play");
      sum[side]!.push([stand[0]!, stand[1]!, stand[2]!, play[0]!, play[1]!, play[2]!, stand[3]!, stand[4]!, play[3]!, play[4]!]);
    console.log(`SUMMARY ${side} ${take} done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY ${side} ${take} FAILED: ${String(e.message).slice(0, 300)}; buttons: ${await buttons()}${died}`);
    await shot("failed");
  }
  await b.close().catch(() => undefined);
}
for (const [side, rows] of Object.entries(sum)) if (rows.length) { const mid = (k: number) => [...rows.map((r) => r[k]!)].sort((a, b) => a - b)[rows.length >> 1]!.toFixed(1); console.log(`SUMMARY ${side} middle of ${rows.length}: at the line average ${mid(0)} ms, middle ${mid(1)} ms, memory ${mid(2)} MB; in the play average ${mid(3)} ms, middle ${mid(4)} ms, memory ${mid(5)} MB; slowest tenth line ${mid(6)} play ${mid(8)}, longest line ${mid(7)} play ${mid(9)} ms`); }
for (const [, srv] of SIDES) srv.stop(true);
process.exit(0);
