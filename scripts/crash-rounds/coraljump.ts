// Start at the Gym or at the Cage, walk to Coral Street and on to Field, at once and after half a minute; old beside new, a picture at each place
// (black road, things missing, a long stand-still, a wall where he waits).   PW=<playwright> bun coralwalk.ts <built old> <public> <built new> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const serve = (dirs: string[]) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("no", { status: 404 }); } });
const SIDES = [["old", serve([distA!, pubA!])], ["new", serve([distB!, pubB!])]] as const;
// ("jump": the way Park courts saw it: 8 s after the cover, the town is told it is on Coral, then 6 s.)
const STARTS = [["gym-jump", "place=gym", "nba"], ["cage-jump", "at=cage", "nba"], ["gym", "place=gym", "nba"]] as const;
for (const [start, query, sport] of STARTS)
  for (const wait of [0, 30])
    for (const [side, srv] of SIDES) {
      const tag = `${side} ${start} ${wait ? "after30" : "atonce"}`, file = tag.replace(/ /g, "-");
      const b = await webkit.launch({ headless: true });
      const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
      await c.addInitScript((w: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); for (const [k, v] of new URLSearchParams(w)) q.set(k, v); history.replaceState(null, "", `${location.pathname}?${q}`); } }, `hour=day&${query}`);
      const p = await c.newPage(), errs: string[] = [];
      let died = "";
      p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
      p.on("crash", () => (died = " PAGE DIED"));
      const shot = (n: string) => p.screenshot({ path: `${out}/${file}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
      try {
        await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
        const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.click({ timeout: 60000 }); };
        await p.waitForTimeout(2500);
        await press(/^(Go to the City|Back to the City|City|Back to City)$/);
        let f: any = null;
        for (let i = 0; i < 900 && !f; i++) { const x = p.frames().find((y: any) => y.url().includes("park-town.html")); if (x && (await x.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) f = x; else await p.waitForTimeout(200); }
        if (!f) throw new Error("the town never stood");
        const at = (): Promise<{ part: string; x: number; z: number; yaw: number } | null> => f.evaluate(() => { const w = window as any; return { part: w.TOWN.town.at, x: w.WALK.x, z: w.WALK.z, yaw: w.WALK.yaw }; }).catch(() => null);
        const size = await f.evaluate(() => ({ w: innerWidth, h: innerHeight })), tx = size.w * 0.2, ty = size.h * 0.65;
        const thumb = (type: string, x: number, y: number) => f.evaluate(([type, x, y]: [string, number, number]) => { const cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!; cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y })); }, [type, x, y]).catch(() => undefined);
        // (The longest the screen stood still since the last asking.)
        await f.evaluate(() => { const w = window as any; let was = performance.now(); w.__worst = 0; const go = () => { const n = performance.now(); w.__worst = Math.max(w.__worst, n - was); was = n; requestAnimationFrame(go); }; requestAnimationFrame(go); });
        const worst = (): Promise<number> => f.evaluate(() => { const w = window as any, v = w.__worst; w.__worst = 0; return Math.round(v); }).catch(() => -1);
        await p.waitForTimeout(wait ? wait * 1000 : 500);
        const q0 = await at();
        await shot("0-start");
        console.log(`SUMMARY ${tag}: stands in ${q0?.part} at ${q0?.x.toFixed(0)}, ${q0?.z.toFixed(0)}; longest still while there ${await worst()} ms`);
        // (Points in order; a leg is done when he is near its point, or the street named has him.)
        const walk = async (points: (q: { part: string; x: number; z: number }, leg: number) => [number, number], next: (q: { x: number; z: number }, leg: number) => number, goal: string) => {
          const began = Date.now();
          let leg = 0, stuck = 0, was: [number, number] = [1e9, 0], waits = "", round = 0, flip = 1;
          await thumb("pointerdown", tx, ty);
          while (Date.now() - began < 90000 && !died) {
            const q = await at();
            if (!q) break;
            if (q.part === goal) return { ok: true, s: (Date.now() - began) / 1000, waits };
            if (goal.startsWith("nowhere")) { const [tx2, tz2] = points(q, leg); if (Math.hypot(q.x - tx2, q.z - tz2) < 4 || Date.now() - began > 20000) { await thumb("pointerup", tx, ty); return { ok: true, s: 0, waits }; } }
            const was_leg = leg;
            leg = next(q, leg);
            if (leg !== was_leg) { await thumb("pointerup", tx, ty); await thumb("pointerdown", tx, ty); }
            if (++round % 10 === 0) {
              if (Math.hypot(q.x - was[0], q.z - was[1]) < 0.7) { stuck++; if (!waits) waits = `held up at ${q.part} ${q.x.toFixed(0)}, ${q.z.toFixed(0)}`; if (stuck === 2) await shot(`held-${goal}`); flip = -flip; await thumb("pointermove", tx + flip * 56, ty); await p.waitForTimeout(600); }
              was = [q.x, q.z];
            }
            const [gx, gz] = points(q, leg), dx = gx - q.x, dz = gz - q.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
            await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
            await p.waitForTimeout(100);
          }
          await thumb("pointerup", tx, ty);
          return { ok: false, s: (Date.now() - began) / 1000, waits };
        };
        // (He is set down on his own street just short of the way to Coral, and the thumb takes him over: no long walk to get lost on.)
        const put = (x: number, z: number) => f.evaluate(([x, z]: number[]) => { const w = window as any; w.WALK.x = x; w.WALK.z = z; }, [x, z]);
        const go = async (tx2: number, tz2: number, ms: number, done: (q: { part: string; x: number; z: number }) => boolean) => {
          const began = Date.now();
          await thumb("pointerdown", tx, ty);
          while (Date.now() - began < ms && !died) {
            const q = await at();
            if (!q || done(q)) break;
            const dx = tx2 - q.x, dz = tz2 - q.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
            await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
            await p.waitForTimeout(100);
          }
          await thumb("pointerup", tx, ty);
          return at();
        };
        const say = (what: string, q: { part: string; x: number; z: number } | null) => console.log(`SUMMARY ${tag}: ${what}: ${q?.part} ${q?.x.toFixed(0)}, ${q?.z.toFixed(0)}`);
        let q = q0;
        if (start.endsWith("jump")) {
          await p.waitForTimeout(8000);
          await f.evaluate(() => { const t = (window as any).TOWN.town; t.at = "coral"; t.come.coral(NaN, null); });
          await p.waitForTimeout(6000);
          q = await at();
          say("jumped", q);
        } else for (const [sx, sz] of [[0, 40], [0, 55], [0, -10]] as const) {
          await put(sx, sz); await p.waitForTimeout(700);
          say(`set down for ${sx}, ${sz}`, await at());
          q = await go(0, sz < 0 ? 60 : 75, 20000, (n) => n.part === "coral");
          say("walked", q);
          if (q?.part === "coral") break;
        }
        const there = q?.part === "coral";
        console.log(`SUMMARY ${tag}: ${there ? "in Coral" : "NOT IN CORAL"}`);
        await shot("1-coral-arrived");
        await p.waitForTimeout(600); await shot("2-coral-half-second");
        await p.waitForTimeout(2500); await shot("3-coral-3s");
        if (there) for (const [i, z] of [-10, -35, -60].entries()) {
          const n = await go(0, z, 9000, (m) => Math.abs(m.z - z) < 4);
          await shot(`4-road-${i}`);
          say(`road picture ${i}`, n);
        }
        console.log(`SUMMARY ${tag}: longest still ${await worst()} ms`);
        console.log(`SUMMARY ${tag}: done${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
      } catch (e: any) {
        console.log(`SUMMARY ${tag}: FAILED ${String(e.message).slice(0, 250)}${died}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
        await shot("failed");
      }
      await b.close().catch(() => undefined);
    }
process.exit(0);
