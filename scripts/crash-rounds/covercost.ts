// What the career home's man costs while the City lies over it: the same walk, two builds in turns (A draws him behind, B not),
// then the way back. WebKit, one browser a go.
//   PW=<playwright> [PAIRS=12] bun covercost.ts <built A> <public A> <built B> <public B> <out>
import { existsSync, mkdirSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [distA, pubA, distB, pubB, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const sides = [{ name: "A", dirs: [distA!, pubA!] }, { name: "B", dirs: [distB!, pubB!] }].map((s) => ({ ...s, srv: Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } }) }));
const COUNT = `(()=>{const n=window.__n={draws:0,work:[],gaps:[],on:false};for(const P of [window.WebGLRenderingContext&&WebGLRenderingContext.prototype,window.WebGL2RenderingContext&&WebGL2RenderingContext.prototype]){if(!P)continue;for(const k of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced","drawRangeElements"]){const g=P[k];if(!g)continue;P[k]=function(...a){n.draws++;return g.apply(this,a)}}}const raf=window.requestAnimationFrame.bind(window);let at=-1,sum=0,was=0;window.requestAnimationFrame=(f)=>raf((t)=>{if(t!==at){if(n.on&&at>=0){n.work.push(sum);n.gaps.push(t-at)}at=t;sum=0}const a=performance.now();f(t);sum+=performance.now()-a})})()`;
const mem = () => Math.round(Bun.spawnSync(["sh", "-c", "ps -axo rss=,command= | grep -i '[w]ebkit'"]).stdout.toString().split("\n").reduce((a, l) => a + (parseInt(l.trim()) || 0), 0) / 1024);
const q = (x: number[], p: number) => { const s = [...x].sort((a, b) => a - b); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]! * 100) / 100 : -1; };
for (let k = 1; k <= Number(process.env["PAIRS"] || 12); k++)
  for (const s of k % 2 ? sides : [...sides].reverse()) {
    const b = await webkit.launch({ headless: true });
    try {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
      await c.addInitScript(COUNT);
      const p = await c.newPage(), errs: string[] = [];
      p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
      const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); const prev = p.getByRole("dialog", { name: "Previously" }); if (await prev.isVisible()) await prev.click(); await x.click({ timeout: 60000 }); };
      await p.goto(`http://127.0.0.1:${s.srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
      await p.getByRole("button", { name: /^Decide$/ }).first().waitFor({ timeout: 120000 });
      await p.waitForTimeout(5000);
      await press(/^(Go to the City|Back to the City|City|Back to City)$/);
      let f: any = null;
      for (let i = 0; i < 1800; i++) { f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) break; f = null; await p.waitForTimeout(100); }
      if (!f) throw new Error("the town never stood");
      await p.waitForTimeout(6000);
      await p.mouse.move(93, 700); await p.mouse.down(); await p.mouse.move(93, 655, { steps: 4 });
      await p.waitForTimeout(1000);
      const behind0 = (await p.evaluate(() => (window as any).__n.draws)) as number, front0 = (await f.evaluate(() => (window as any).__n.draws)) as number;
      await f.evaluate(() => ((window as any).__n.on = true));
      await p.waitForTimeout(8000);
      await f.evaluate(() => ((window as any).__n.on = false));
      const { work, gaps, draws } = (await f.evaluate(() => (window as any).__n)) as { work: number[]; gaps: number[]; draws: number };
      const behind = ((await p.evaluate(() => (window as any).__n.draws)) as number) - behind0, m = mem();
      await p.screenshot({ path: `${out}/${s.name}-${k}-city.png`, scale: "css" });
      await p.mouse.up();
      console.log(`SUMMARY cover ${s.name} ${k}: walk frames ${gaps.length}, frame ms middle ${q(gaps, 0.5)} slowest tenth ${q(gaps, 0.9)}, City work ms a frame middle ${q(work, 0.5)} slowest tenth ${q(work, 0.9)}, City draws ${draws - front0}, home draws behind ${behind}, memory ${m} MB`);
      // The way back: how long till the home's man is drawn again, and whether a picture of him stood there at once.
      const before = (await p.evaluate(() => (window as any).__n.draws)) as number, t0 = Date.now();
      await press(/back to your career|^back$/i);
      await p.waitForTimeout(60);
      const picture = await p.evaluate(() => !!document.querySelector(".cr-figure[data-before], .cr-figure canvas"));
      let ms = -1;
      for (let i = 0; i < 200 && ms < 0; i++) { if (((await p.evaluate(() => (window as any).__n.draws)) as number) > before + 5 && (await p.evaluate(() => !!document.querySelector(".cr-figure canvas") && !document.querySelector(".cr-figure[data-before]")))) ms = Date.now() - t0; else await p.waitForTimeout(25); }
      await p.screenshot({ path: `${out}/${s.name}-${k}-back.png`, scale: "css" });
      console.log(`SUMMARY back ${s.name} ${k}: something of him on screen at once ${picture}, drawn live again after ${ms} ms${errs.length ? " ERR " + errs[0] : ""}`);
    } catch (e: any) { console.log(`SUMMARY cover ${s.name} ${k} FAILED ${String(e.message).slice(0, 200)}`); }
    finally { await b.close().catch(() => undefined); }
  }
process.exit(0);
