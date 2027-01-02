// Coral Street: the first ten seconds after the cover, and the bubbles while one walks. Builds in turns.
//   PW=<playwright> [TIMES=8] SIDES="name|built|public;..." bun city-calm.ts
import { existsSync, statSync } from "node:fs";
const pw = await import(process.env["PW"]!);
const TIMES = Number(process.env["TIMES"] || 8);
const sides = process.env["SIDES"]!.split(";").map((x) => { const [name, ...dirs] = x.split("|"); return { name: name!, dirs }; });
const got: Record<string, { cover: number; lost: number; long: number; later: number; slow: number }[]> = Object.fromEntries(sides.map((s) => [s.name, []]));
for (let k = 0; k <= TIMES; k++)
  for (let j = 0; j < sides.length; j++) {
    const s = sides[(j + k) % sides.length]!;
    const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
    const b = await pw.webkit.launch({ headless: true });
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
    await c.addInitScript(() => { if (!location.pathname.includes("park-town")) return; const w = window as any; let was = performance.now(), up = 0; w.__g = []; const go = () => { const n = performance.now(); if (!up && document.title === "done" && w.TOWN) up = n; if (up && was < up + 10000) w.__g.push([was - up, n - was]); was = n; requestAnimationFrame(go); }; requestAnimationFrame(go); });
    const p = await c.newPage();
    try {
      await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
      await p.waitForTimeout(3000);
      const x = p.getByRole("button", { name: /^(Go to the City|Back to the City|City|Back to City)$/ }).first();
      await x.waitFor({ timeout: 120000 });
      const prev = p.getByRole("dialog", { name: "Previously" });
      if (await prev.isVisible()) await prev.click({ timeout: 2000 }).catch(() => undefined);
      const asked = Date.now();
      await x.click({ timeout: 20000 });
      let f: any = null;
      for (let i = 0; i < 1800; i++) { f = p.frames().find((y: any) => y.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) break; f = null; await p.waitForTimeout(50); }
      if (!f) throw new Error("the town never stood");
      const cover = Date.now() - asked;
      await p.waitForTimeout(10500);
      const g: [number, number][] = await f.evaluate(() => (window as any).__g);
      const first = g.filter(([at]) => at < 5000), rest = g.filter(([at]) => at >= 5000);
      const r = { cover, lost: Math.round(first.reduce((a, [, ms]) => a + (ms > 33 ? ms - 16.7 : 0), 0)), long: Math.round(Math.max(0, ...first.map(([, ms]) => ms))), later: Math.round(Math.max(0, ...rest.map(([, ms]) => ms))), slow: first.filter(([, ms]) => ms > 50).length };
      console.log(`SUMMARY ${s.name} ${k}${k ? "" : " (warm-up)"}: cover ${r.cover}, first 5 s lost ${r.lost} longest ${r.long} over50 ${r.slow}; 5-10 s longest ${r.later}`);
      if (k) got[s.name]!.push(r);
      if (k === 1 || k === TIMES) {
        // He walks up the street for eight seconds: how far does a bubble that is up get from where it was put?
        const m = await f.evaluate(() => new Promise<string>((done) => {
          const w = (window as any).WALK, from = new Map<string, [number, number]>(); let worst = 0, seen = 0, pictures = 0, moved = 0;
          const t0 = performance.now(); let was = t0;
          const go = () => {
            const n = performance.now(), dt = Math.min(0.1, (n - was) / 1000); was = n;
            w.z -= 5 * dt; w.heading = Math.PI;
            document.querySelectorAll<HTMLElement>(".bbs").forEach((el, i) => {
              if (el.style.display !== "block" || el.style.visibility === "hidden" || el.classList.contains("out")) return;
              const at = el.style.transform.match(/-?[\d.]+/g)?.map(Number); if (!at) return;
              const key = i + " " + el.textContent, had = from.get(key);
              if (!had) { from.set(key, [at[0]!, at[1]!]); seen++; return; }
              const far = Math.hypot(at[0]! - had[0], at[1]! - had[1]);
              pictures++; if (far > 1) moved++; worst = Math.max(worst, far);
            });
            if (n - t0 < 8000) requestAnimationFrame(go); else done(`${seen} bubbles, ${pictures} pictures of them up, moved over 1 px in ${moved}, farthest ${Math.round(worst)} px`);
          };
          requestAnimationFrame(go);
        }));
        console.log(`SUMMARY ${s.name} bubbles, walking: ${m}`);
        await p.screenshot({ path: `${process.env["RUNNER_TEMP"]}/walk-${s.name}-${k}.png` });
      }
    } catch (e: any) { console.log(`SUMMARY ${s.name} ${k}: FAILED ${String(e.message).slice(0, 200)}`); }
    finally { await b.close().catch(() => undefined); srv.stop(true); }
  }
const mid = (v: number[]) => { const m = [...v].sort((a, b) => a - b); return Math.round((m[(m.length - 1) >> 1]! + m[m.length >> 1]!) / 2); };
for (const s of sides) { const r = got[s.name]!; if (r.length) console.log(`SUMMARY ${s.name} of ${r.length}: cover ${mid(r.map((x) => x.cover))}; first 5 s lost ${mid(r.map((x) => x.lost))} longest ${mid(r.map((x) => x.long))} (${r.map((x) => x.long).join(" ")}) over50 ${mid(r.map((x) => x.slow))}; 5-10 s longest ${mid(r.map((x) => x.later))} (${r.map((x) => x.later).join(" ")})`); }
process.exit(0);
