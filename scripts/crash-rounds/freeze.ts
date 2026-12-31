// The first 10 s after the next call comes up in one franchise game, release and live in turns: after a touchdown, an extra
// point, a punt, a field goal and an ordinary (simmed) play. Nothing is touched or photographed during the 10 s.
//   PW=<playwright> bun freeze.ts <port new> <port live>
const { webkit } = await import(process.env["PW"]!);
import { readFileSync } from "node:fs";
const [pNew, pLive] = process.argv.slice(2);
const HOOK = readFileSync(`${import.meta.dir}/td/td-now.js`, "utf8");
const CALLS = 14;
for (const go of [1, 2, 3])
  for (const [side, port] of [["new", pNew], ["live", pLive]] as const) {
    const b = await webkit.launch({ headless: true });
    const tag = `frz ${side} game ${go}`;
    try {
      const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      await c.addInitScript((off: boolean) => { const w = window as any; if (off) w.__LOOK = 0; w.LOOKS = []; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k: string, v: string) { if (k === "bb-field-look-2") w.LOOKS.push([performance.now(), String(v).slice(0, 40)]); return set.call(this, k, v); }; }, !!process.env["LOOK0"]);
      const p = await c.newPage(), errs: string[] = [];
      p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
      await p.goto(`http://127.0.0.1:${port}/td.html`, { timeout: 240000 });
      await p.waitForTimeout(15000);
      await p.evaluate(() => { const w = window as any; w.F = []; let last = 0; const f = () => { const t = performance.now(); if (last && t - last > 200) w.F.push([t, t - last]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await p.evaluate(HOOK);
      const td = (await p.evaluate(() => (window as any).tdNow(180000).then((r: any) => JSON.stringify({ ok: r.ok, why: r.why })))) as string;
      console.log(`SUMMARY ${tag}: touchdown ${td}`);
      const list = () => p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null && !x.disabled).map((x) => (x.getAttribute("aria-label") || x.innerText).replace(/\s+/g, " ").trim())) as Promise<string[]>;
      const tap = async (all: string[], re: RegExp) => { const i = all.findIndex((t) => re.test(t)); if (i < 0) return false; return p.locator("button:visible:enabled").nth(i).click({ timeout: 8000 }).then(() => true, () => false); };
      let after = "touchdown", calls = 0, idle = 0;
      const began = Date.now();
      while (calls < CALLS && Date.now() - began < 420000) {
        const all = await list();
        const fourth = all.some((t) => /^punt$/i.test(t)) && all.some((t) => /^go for it/i.test(t));
        if (fourth || all.some((t) => /^sim play/i.test(t))) {
          const at = (await p.evaluate(() => performance.now())) as number;
          await p.waitForTimeout(10000);
          const F = (await p.evaluate((at: number) => (window as any).F.filter(([t]: number[]) => t! > at), at)) as [number, number][];
          calls++; idle = 0;
          const looks = (await p.evaluate(() => (window as any).LOOKS.splice(0))) as [number, string][];
          if (looks.length) console.log(`SUMMARY ${tag} call ${calls} quality steps: ${looks.map(([t, v]) => `${v} at ${((t - at) / 1000).toFixed(1)} s from the call`).join(", ")}`);
          console.log(`SUMMARY ${tag} call ${calls} (${fourth ? "fourth down" : "play call"}) after ${after}: ${F.map(([t, d]) => `${d.toFixed(0)} ms at +${((t - d - at) / 1000).toFixed(1)} s`).join(", ") || "no frame over 200 ms"}`);
          if (fourth) { const punt = calls % 5 !== 0 || !(await tap(all, /^field goal/i)); if (punt) await tap(all, /^punt$/i); after = punt ? "punt" : "field goal"; }
          else { await tap(all, /^sim play/i); after = "play"; }
          await p.waitForTimeout(1500);
          continue;
        }
        if (await tap(all, /^sim it/i)) { if (after !== "punt" && after !== "field goal") after = "extra point"; }
        else if (!(await tap(all, /^(next|go on|continue|kick off|ready|got it|ok\b)/i))) idle++;
        if (idle === 40) console.log(`SUMMARY ${tag} waiting on: ${all.join(" | ").slice(0, 200)}`);
        if (idle > 60) break;
        await p.waitForTimeout(1000);
      }
      const left = (await p.evaluate(() => (window as any).LOOKS)) as [number, string][];
      console.log(`SUMMARY ${tag} quality steps not yet told: ${left.length}; kept: ${await p.evaluate(() => localStorage.getItem("bb-field-look-2"))}`);
      console.log(`SUMMARY ${tag} done, ${calls} calls${errs.length ? " ERR " + errs[0] : " no errors"}`);
    } catch (e: any) { console.log(`SUMMARY ${tag} FAILED ${String(e.message).slice(0, 260)}`); }
    finally { await b.close().catch(() => undefined); }
  }
process.exit(0);
