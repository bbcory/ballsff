// The release's kicking in a franchise game (Gameday), by hand at real speed: extra point, field goal, punt. Long frames while
// the ring closes, what the screen shows when after release, then a few plays. No pictures until the next call stands.
//   PW=<playwright> bun kickrel.ts <port> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const SIZES = { sideways: { width: 844, height: 390 }, upright: { width: 390, height: 844 } } as const;
const CASES = [{ name: "xp", seed: 3, hand: "xp" }, { name: "fg", seed: 3, hand: "fg" }, { name: "punt", seed: 3, hand: "punt" }];
for (const how of ["sideways", "upright"] as const)
  for (const k of CASES)
    for (const n of process.env["PLAYS"] ? [1] : [1, 2]) {
      const tag = `${how} ${k.name} ${n}`;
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
            if (w.F.length < 3000) requestAnimationFrame(f);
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
        const [F, SEEN] = (await p.evaluate(() => [(window as any).F, (window as any).SEEN])) as [[number, number][], [number, string][]];
        const when = (t: number) => (t < pull ? `${((pull - t) / 1000).toFixed(2)}s before pull` : t < release ? `IN THE PULL ${((t - pull) / 1000).toFixed(2)}s` : `release+${((t - release) / 1000).toFixed(2)}s`);
        console.log(`SUMMARY rel ${tag} long frames over 80 ms: ${F.filter(([, d]) => d > 80).map(([t, d]) => `${d.toFixed(0)}ms ${when(t - d)}`).join("; ") || "none"}; over 40 ms in the pull: ${F.filter(([t, d]) => d > 40 && t - d > pull && t < release).length}`);
        console.log(`SUMMARY rel ${tag} screen after release: ${SEEN.filter(([t]) => t > release).map(([t, s]) => `+${((t - release) / 1000).toFixed(2)}s {${s}}`).join("  ")}`);
        const looks = (await p.evaluate(() => (window as any).LOOKS)) as [number, string][];
        console.log(`SUMMARY rel ${tag} quality steps: ${looks.map(([t, v]) => `${v} ${when(t)}`).join("; ") || "none"}`);
        const shot = (x: string) => p.screenshot({ path: `${out}/${how}-${k.name}-${n}-${x}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
        await shot("call");
        // A few plays on: whatever carries the game forward is tapped, and each screen is kept.
        if (n === 1) for (let i = 1; i <= 8; i++) {
          const list = (await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null).map((x) => (x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim()))) as string[];
          let at = list.findIndex((t) => /^(go on|next|continue|kick off|snap|hike|ready|play it)/i.test(t));
          if (at < 0) at = list.findIndex((t) => t.length > 6 && !/^(controls|pause|all |sim |go for it|field goal|punt|replay|how to|leave|close|back)/i.test(t));
          if (at >= 0) await p.locator("button:visible").nth(at).click({ timeout: 8000 }).catch(() => undefined);
          await p.waitForTimeout(3500);
          await shot(`play${i}`);
          console.log(`SUMMARY rel ${tag} play ${i}: tapped ${JSON.stringify(list[at] ?? null)} of ${list.length}`);
        }
        console.log(`SUMMARY rel ${tag} done${errs.length ? " ERR " + errs[0] : " no errors"}`);
      } catch (e: any) { console.log(`SUMMARY rel ${tag} FAILED ${String(e.message).slice(0, 260)}`); }
      finally { await b.close().catch(() => undefined); }
    }
process.exit(0);
