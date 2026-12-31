// Edge smoothing kept or not: a hand kick as a fresh game's first, then two minutes of play; freezes, and frame times by
// picture-quality level. Two builds in turns: bun edges.ts <port A> <port B> <out> <go number>
// (From kickrel.ts:) The release's kicking in a franchise game (Gameday), by hand at real speed: extra point, field goal, punt. Long frames while
// the ring closes, what the screen shows when after release, then a few plays. No pictures until the next call stands.
//   PW=<playwright> bun kickrel.ts <port> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [portA, portB, out, go] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const SIZES = { sideways: { width: 844, height: 390 }, upright: { width: 390, height: 844 } } as const;
const CASES = [{ name: "xp", seed: 3, hand: "xp" }, { name: "fg", seed: 3, hand: "fg" }, { name: "punt", seed: 3, hand: "punt" }];
for (const how of ["sideways", "upright"] as const)
  for (const k of CASES)
    for (const side of (CASES.indexOf(k) + Number(go)) % 2 ? [["without", portA], ["with", portB]] : [["with", portB], ["without", portA]]) {
      const n = Number(go), [name, port] = side as [string, string], tag = `${name} ${how} ${k.name} ${n}`;
      const b = await webkit.launch({ headless: true });
      try {
        const c = await b.newContext({ viewport: SIZES[how], hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
        await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
        await c.addInitScript((off: boolean) => { const w = window as any; if (off) w.__LOOK = 0; w.LOOKS = []; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k: string, v: string) { if (k === "bb-field-look-2") w.LOOKS.push([performance.now(), String(v).slice(0, 40)]); return set.call(this, k, v); }; }, !!process.env["LOOK0"]);
        const p = await c.newPage(), errs: string[] = [];
        p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
        await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
        await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
        let o: any = null;
        for (const seed of [k.seed, 5, 7, 9, 11, 14]) { o = await p.evaluate((c: any) => (window as any).gameday(c), { seed, hand: k.hand }); if (!o?.none) break; }
        if (o?.none) { console.log(`SUMMARY rel ${tag}: no such kick came up`); continue; }
        const there = () => p.evaluate(() => [...document.querySelectorAll("button")].some((x) => x.offsetParent !== null && /sim it/i.test(x.innerText))) as Promise<boolean>;
        if (k.hand !== "xp") { await p.locator("button:visible").filter({ hasText: k.hand === "fg" ? /^\s*field goal/i : /^\s*punt/i }).first().click({ timeout: 60000 }); }
        for (let i = 0; i < 100 && !(await there()); i++) await p.evaluate(() => (window as any).wait(300));
        if (!(await there())) throw new Error("no Sim it on screen");
        // (From here the page runs by itself; every frame is timed and what is on the screen is noted each time it changes.)
        await p.evaluate(() => {
          const w = window as any; w.F = []; w.SEEN = []; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f);
          let last = 0, was = "";
          const f = () => {
            const t = performance.now(); if (last) w.F.push([t, t - last]); last = t;
            const see = [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null).map((x) => (x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim().slice(0, 18)).join("|") + (/loading the field/i.test(document.body.innerText) ? " [LOADING THE FIELD]" : "");
            if (see !== was) (w.SEEN.push([t, see.slice(0, 160)]), (was = see));
            if (w.F.length < 60000) requestAnimationFrame(f);
          };
          requestAnimationFrame(f);
        });
        const now = () => p.evaluate(() => performance.now()) as Promise<number>;
        await p.waitForTimeout(1500);
        const { width: w, height: h } = SIZES[how], side = how === "sideways", x0 = w * (side ? 0.72 : 0.6), y0 = h * (side ? 0.55 : 0.72);
        await p.mouse.move(x0, y0);
        const pull = await now();
        await p.mouse.down();
        for (let i = 1; i <= 6; i++) { await p.mouse.move(side ? x0 : x0 - 25 * i, side ? y0 + 25 * i : y0); await p.waitForTimeout(16); }
        await p.waitForTimeout(1380);
        const release = await now();
        await p.mouse.up();
        await p.waitForTimeout(12000);
        // Two minutes of play, so there is time after any step.
        const list = () => p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null && !x.disabled).map((x) => (x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim())) as Promise<string[]>;
        const tap = async (all: string[], re: RegExp) => { const i = all.findIndex((t) => re.test(t)); if (i < 0) return false; return p.locator("button:visible:enabled").nth(i).click({ timeout: 8000 }).then(() => true, () => false); };
        const began = Date.now(); let plays = 0;
        while (Date.now() - began < 120000) {
          const all = await list();
          if (await tap(all, /^(sim|skip) play/i)) { plays++; await p.waitForTimeout(8000); continue; }
          if (!(await tap(all, /^punt$/i)) && !(await tap(all, /^sim it/i))) await tap(all, /^(next|go on|continue|kick off|ready|got it|ok\b)/i);
          await p.waitForTimeout(1500);
        }
        const [F, looks] = (await p.evaluate(() => [(window as any).F, (window as any).LOOKS])) as [[number, number][], [number, string][]];
        const sec = (t: number) => `release${t >= release ? "+" : ""}${((t - release) / 1000).toFixed(1)}s`;
        const late = F.filter(([t, d]) => d > 500 && t - d > release && t - d < release + 12000);
        console.log(`SUMMARY edges ${tag} freezes over 0.5 s in 12 s after the kick: ${late.map(([t, d]) => `${d.toFixed(0)}ms ${sec(t - d)}`).join(", ") || "none"}`);
        console.log(`SUMMARY edges ${tag} all freezes over 0.5 s after the kick: ${F.filter(([t, d]) => d > 500 && t - d > release).map(([t, d]) => `${d.toFixed(0)}ms ${sec(t - d)}`).join(", ") || "none"}; steps: ${looks.map(([t, v]) => `q${/"q":(\d)/.exec(v)?.[1]} ${sec(t)}`).join(", ") || "none"}; plays ${plays}`);
        const marks: [number, string][] = [[release, "0"], ...looks.map(([t, v]) => [t, /"q":(\d)/.exec(v)?.[1] ?? "?"] as [number, string])];
        // (A step before the kick counts from the kick on; 2 s after each step are left out.)
        for (let i = 0; i < marks.length; i++) {
          const from = Math.max(release, marks[i]![0]) + 2000, to = i + 1 < marks.length ? Math.max(release, marks[i + 1]![0]) : Infinity;
          const d = F.filter(([t]) => t > from && t < to).map(([, d]) => d).sort((x, y) => x - y);
          if (d.length > 100) console.log(`SUMMARY edges ${tag} level ${marks[i]![1]}: pictures ${d.length}, middle ${d[d.length >> 1]!.toFixed(1)} ms, slowest tenth ${d[Math.floor(d.length * 0.9)]!.toFixed(1)} ms, mean ${(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1)} ms`);
        }
        console.log(`SUMMARY rel ${tag} done${errs.length ? " ERR " + errs[0] : " no errors"}`);
      } catch (e: any) { console.log(`SUMMARY rel ${tag} FAILED ${String(e.message).slice(0, 260)}`); }
      finally { await b.close().catch(() => undefined); }
    }
process.exit(0);
