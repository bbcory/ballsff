// Slow pictures while he walks Coral Street in the first half minute of the City, as the rest is built behind the game: two builds in turns.
//   PW=<playwright> [TIMES=3] bun slow.ts <built career A> <public A> <built career B> <public B>
import { existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB] = process.argv.slice(2);
const sides = [{ name: "A", dirs: [distA!, pubA!] }, { name: "B", dirs: [distB!, pubB!] }];
const all: Record<string, number[][]> = { A: [], B: [] };
for (let k = 1; k <= Number(process.env["TIMES"] || 3); k++)
  for (const s of sides) {
    const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
    const b = await webkit.launch({ headless: true });
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
    const p = await c.newPage();
    const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.click({ timeout: 60000 }); };
    try {
      await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
      await press(/^(Go to the City|Back to the City|City|Back to City)$/);
      let f: any = null;
      for (let i = 0; i < 1800; i++) { f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN && !!(window as any).WALK).catch(() => false))) break; await p.waitForTimeout(100); }
      if (!f) { console.log(`SUMMARY ${s.name} ${k}: the town never stood`); continue; }
      // In the frame itself: every picture's time, and the thumb walking him up and down the street he is in (or to Coral first).
      const r = await f.evaluate(async () => {
        const w = window as any, cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!;
        cv.setPointerCapture = () => {};
        const tx = innerWidth * 0.2, ty = innerHeight * 0.65;
        const send = (type: string, x: number, y: number) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y }));
        const T = w.TOWN.town, start = T.at, began = performance.now();
        let last = began, goal = start === "coral" ? -30 : 45, frames = 0, over25 = 0, over50 = 0, worst = 0, coralAt = start === "coral" ? 0 : -1, built = -1, b25 = 0, bf = 0;
        send("pointerdown", tx, ty);
        await new Promise<void>((done) => {
          const beat = () => {
            const now = performance.now(), d = now - last, me = w.WALK;
            last = now;
            if (coralAt < 0 && T.at === "coral") { coralAt = now - began; goal = -30; }
            if (coralAt >= 0) {
              frames++; if (d > 25) over25++; if (d > 50) over50++; worst = Math.max(worst, d);
              if (built < 0) { bf++; if (d > 25) b25++; }
              if (T.at === "coral" && Math.abs(me.z - goal) < 4) goal = goal < 0 ? 5 : -30;
            }
            if (built < 0 && T.there?.hoops?.() && T.there?.field?.()) built = now - began;
            const dx = 0 - me.x, dz = goal - me.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw);
            send("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
            if (now - began < (start === "coral" ? 30000 : 60000) && !(coralAt >= 0 && now - began - coralAt > 30000)) requestAnimationFrame(beat); else done();
          };
          requestAnimationFrame(beat);
        });
        send("pointerup", tx, ty);
        return { start, coralAt: Math.round(coralAt), frames, over25, over50, worst: Math.round(worst), built: Math.round(built), bf, b25 };
      });
      all[s.name]!.push([r.over25, r.over50, r.worst, r.frames]);
      console.log(`SUMMARY ${s.name} ${k}: began in ${r.start}, on Coral after ${r.coralAt} ms; walking Coral: ${r.frames} pictures, over 25 ms ${r.over25}, over 50 ms ${r.over50}, worst ${r.worst} ms; other streets there after ${r.built} ms (until then ${r.b25} of ${r.bf} over 25 ms)`);
    } catch (e: any) { console.log(`SUMMARY ${s.name} ${k}: FAILED ${String(e.message).slice(0, 200)}`); }
    finally { await b.close().catch(() => undefined); srv.stop(true); }
  }
for (const s of sides) { const x = all[s.name]!; if (x.length) console.log(`SUMMARY ${s.name} median: ${["over 25", "over 50", "worst ms", "pictures"].map((n, j) => `${n} ${x.map((r) => r[j]!).sort((a, b) => a - b)[x.length >> 1]}`).join(", ")}`); }
process.exit(0);
