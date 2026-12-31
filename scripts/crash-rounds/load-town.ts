// The City's first opening with an empty cache, two builds in turns, only until the town stands.
//   PW=<playwright> [ENGINE=chrome] [TIMES=3] bun load-town.ts <built career A> <public A> <built career B> <public B> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const pw = await import(process.env["PW"]!), chrome = process.env["ENGINE"] === "chrome", TIMES = Number(process.env["TIMES"] || 3);
const [distA, pubA, distB, pubB, out] = process.argv.slice(2);
const OUT = process.env["OUT"] || out!;
mkdirSync(OUT, { recursive: true });
// (SIDES="name|built|public|query;..." compares up to four versions or page switches; then the first five arguments are not read, only <out> from $OUT.)
const sides: { name: string; dirs: string[]; query?: string }[] = process.env["SIDES"]
  ? process.env["SIDES"]!.split(";").filter(Boolean).map((x) => { const [name, dist, pub, query] = x.split("|"); return { name: name!, dirs: [dist!, pub!], query: query || "" }; })
  : [{ name: "A", dirs: [distA!, pubA!] }, { name: "B", dirs: [distB!, pubB!] }];
const all: Record<string, Record<string, number>[]> = Object.fromEntries(sides.map((s) => [s.name, []]));
// (WARM=1: one opening of each first that is not counted. The rounds start with A and with B in turn.)
const seenFiles: Record<string, Set<string>> = Object.fromEntries(sides.map((s) => [s.name, new Set<string>()]));
const bare = (f: string) => f.replace(/-[\w-]{8}(\.\w+)$/, "$1");
for (let k = process.env["WARM"] ? 0 : 1; k <= TIMES; k++)
  for (const s of k % 2 ? sides : [...sides].reverse()) {
    const got: [string, number, number][] = [];
    let asked = 0, files = 0, bytes = 0, code = 0, lastAt = 0;
    const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) { if (asked) { const n = statSync(d + p).size; files++; bytes += n; if (p.endsWith(".js")) code += n; lastAt = Date.now() - asked; got.push([p, lastAt, n]); } return new Response(Bun.file(d + p)); } return new Response("", { status: 404 }); } });
    // (A browser of its own each time: nothing kept from before.)
    const b = chrome ? await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist"] }) : await pw.webkit.launch({ headless: true });
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
    // (A page switch: words put on the town page's address.)
    if (s.query) await c.addInitScript((w: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); for (const [k, v] of new URLSearchParams(w)) q.set(k, v); history.replaceState(null, "", `${location.pathname}?${q}`); } }, s.query);
    // (Inside the town page, from its first picture on: the longest the screen stood still in the 5 s after the cover went.)
    await c.addInitScript((span: number) => { if (!location.pathname.includes("park-town")) return; const w = window as any; let was = performance.now(), up = 0; const go = () => { const n = performance.now(); if (!up && document.title === "done" && w.TOWN) up = n; if (up && was < up + span) w.__still = Math.max(w.__still || 0, n - was); was = n; requestAnimationFrame(go); }; requestAnimationFrame(go); }, Number(process.env["STILL"] || 5000));
    // (FAST=1: 6 s after the cover and no more; every standstill over half a second is told, with what the page was doing in it.)
    if (process.env["FAST"]) await c.addInitScript(() => {
      if (!location.pathname.includes("park-town")) return;
      const w = window as any, log: [string, number, number][] = [];
      const note = (k: string, a: number) => { const d = performance.now() - a; if (d > 4) log.push([k, a, d]); };
      const wrap = (name: string, orig: any) => function (this: any, fn: any, ...rest: any[]) { if (typeof fn !== "function") return orig.call(this, fn, ...rest); const from = String(fn).replace(/\s+/g, " ").slice(0, 50); return orig.call(this, function (this: any, ...args: any[]) { const a = performance.now(); try { return fn.apply(this, args); } finally { note(`${name} ${from}`, a); } }, ...rest); };
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = wrap("frame", raf) as any;
      window.setTimeout = wrap("timer", window.setTimeout.bind(window)) as any;
      for (const C of [(window as any).WebGL2RenderingContext, (window as any).WebGLRenderingContext]) if (C) for (const k of ["texImage2D", "texSubImage2D", "texImage3D", "texStorage2D", "compressedTexImage2D", "generateMipmap", "bufferData", "compileShader", "linkProgram", "getProgramParameter", "getShaderParameter", "getProgramInfoLog", "getUniformLocation", "drawElements", "drawArrays", "drawElementsInstanced", "readPixels", "finish", "getError"]) { const f = C.prototype[k]; if (f) C.prototype[k] = function (this: any, ...a: any[]) { const s = performance.now(); try { return f.apply(this, a); } finally { note(`gl ${k}`, s); } }; }
      let was = performance.now(), up = 0; const gaps: any[] = (w.__gaps = []);
      const go = () => { const n = performance.now(); if (!up && document.title === "done" && w.TOWN) up = n; if (up && was < up + 6000 && n - was > 500) { const by: Record<string, number> = {}; for (const [k, a, d] of log) { const o = Math.min(n, a + d) - Math.max(was, a); if (o > 0) by[k] = (by[k] || 0) + o; } const res = performance.getEntriesByType("resource").filter((r: any) => r.responseEnd >= was && r.responseEnd <= n).length; gaps.push({ at: Math.round(was - up), ms: Math.round(n - was), res, by: Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `${k} = ${Math.round(v)}`) }); } was = n; raf(go); };
      raf(go);
    });
    const p = await c.newPage();
    const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); const prev = p.getByRole("dialog", { name: "Previously" }); for (let i = 0; i < 12; i++) { if (await prev.isVisible()) await prev.click({ timeout: 2000 }).catch(() => undefined); if (await x.click({ timeout: 5000 }).then(() => true, () => false)) return; } throw new Error("could not press " + re); };
    try {
      await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${process.env["SPORT"] || "nfl"}`, { timeout: 200000 });
      if (process.env["START"] !== "coral" && process.env["SPORT"] !== "nba") { await press(/^Decide$/); await press(/^Extra reps/); }
      await p.waitForTimeout(3000);
      asked = Date.now();
      await press(/^(Go to the City|Back to the City|City|Back to City)$/);
      let f: any = null, frameAt = 0;
      for (let i = 0; i < 1800; i++) { f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && !frameAt) frameAt = Date.now() - asked; if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) break; f = null; await p.waitForTimeout(100); }
      if (!f) { console.log(`SUMMARY ${s.name} ${k}: the town never stood`); continue; }
      const stands = Date.now() - asked;
      console.log(`SUMMARY ${s.name} ${k}: the cover lifts ${stands} ms after City is tapped, on ${await f.evaluate(() => (window as any).TOWN.town.at)}`);
      if (process.env["FAST"]) {
        await p.waitForTimeout(6600);
        const g = await f.evaluate(() => ({ still: (window as any).__still ?? -1, gaps: (window as any).__gaps ?? [] })).catch(() => ({ still: -1, gaps: [] as any[] }));
        console.log(`SUMMARY ${s.name} ${k}: longest still in the first 5 s after the cover: ${Math.round(g.still)} ms`);
        for (const x of g.gaps) console.log(`SUMMARY ${s.name} ${k}: FREEZE ${x.ms} ms, began ${(x.at / 1000).toFixed(1)} s after the cover, files arriving in it ${x.res}; in it: ${x.by.join(" ; ") || "nothing of the page's own code (GC, graphics driver or the Mac)"}`);
        if (!g.gaps.length) console.log(`SUMMARY ${s.name} ${k}: no freeze over 0.5 s in the first 6 s`);
        continue;
      }
      // (From the tap on City to the first whole second in which no picture took over 50 ms.)
      // (Every picture's time for 20 s from here, and on to the first whole second with none over 50 ms, 45 s at most.)
      const got2 = await f.evaluate(() => new Promise<{ calm: number; T: number[] }>((ok) => { const began = performance.now(), T: number[] = []; let was = began, from = began, calm = -1; const go = () => { const n = performance.now(); T.push(n - was); if (n - was > 50) from = n; was = n; if (calm < 0 && n - from >= 1000) calm = n - began; if ((calm >= 0 && n - began >= 31000) || n - began > 45000) return ok({ calm, T: T.slice(1) }); requestAnimationFrame(go); }; requestAnimationFrame(go); })).catch(() => ({ calm: -1, T: [] as number[] }));
      const calm = got2.calm;
      // (What one picture draws, all passes of it together.)
      const drawn = await f.evaluate(() => new Promise<{ calls: number; tris: number } | null>((ok) => { const r = (window as any).TOWN?.town?.r; if (!r?.info) return ok(null); const was = r.info.autoReset; r.info.autoReset = false; requestAnimationFrame(() => { r.info.reset(); requestAnimationFrame(() => { ok({ calls: r.info.render.calls, tris: r.info.render.triangles }); r.info.autoReset = was; }); }); })).catch(() => null);
      console.log(`SUMMARY ${s.name} ${k}: one picture: ${drawn ? `${drawn.calls} draws, ${Math.round(drawn.tris / 1000)} thousand triangles` : "not given"}; cover gone ${stands} ms after the tap`);
      console.log(`SUMMARY ${s.name} ${k}: first smooth second ${calm < 0 ? "none within 45 s of standing" : `${stands + Math.round(calm)} ms after the tap (${Math.round(calm)} ms after the cover)`}`);
      let sum = 0; const first = got2.T.filter((x) => (sum += x) <= 20000), m = [...first].sort((a, b) => a - b), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
      console.log(`SUMMARY ${s.name} ${k}: pictures in the first 20 s: ${first.length}, ${(1000 / mean(first)).toFixed(1)} a second; average ${mean(first).toFixed(1)} ms, middle ${m[Math.floor(m.length / 2)]?.toFixed(0)}, slowest tenth ${mean(m.slice(Math.floor(m.length * 0.9))).toFixed(0)}, longest ${m[m.length - 1]?.toFixed(0)}, over 50 ms ${first.filter((x) => x > 50).length}`);
      const mem = chrome ? { web: 0, gpu: 0 } : await reader(null)();
      console.log(`SUMMARY ${s.name} ${k}: at the end of those 20 s: sharpness level ${await f.evaluate(() => (window as any).SHARP?.level ?? "not given").catch(() => "not given")}, web ${mem.web} MB, graphics ${mem.gpu} MB`);
      console.log(`SUMMARY ${s.name} ${k}: longest still in the first ${Number(process.env["STILL"] || 5000) / 1000} s after the cover: ${Math.round(await f.evaluate(() => (window as any).__still ?? -1).catch(() => -1))} ms`);
      // (The settled stretch: 10 to 30 s after the cover.)
      let run = 0; const late = got2.T.filter((x) => { run += x; return run > 10000 && run <= 30000; }), o = [...late].sort((a, b) => a - b);
      console.log(`SUMMARY ${s.name} ${k}: 10 to 30 s after the cover: ${late.length} pictures, middle ${o[Math.floor(o.length / 2)]?.toFixed(0)} ms, average ${mean(late).toFixed(1)}, slowest tenth ${mean(o.slice(Math.floor(o.length * 0.9))).toFixed(0)}`);
      console.log(`frames ${s.name} ${k}: ${first.map((x) => Math.round(x)).join(",")}`);
      const t = await f.evaluate(() => { const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[]; const steps = (window as any).TOWN.town.steps as [string, number][]; return { steps, last: Math.round(Math.max(0, ...res.map((r) => r.responseEnd))) }; });
      const step = (what: string) => t.steps.find((x: [string, number]) => x[0] === what)?.[1] ?? -1;
      const row = { stands, frame: frameAt, lastFile: lastAt, codeHere: step("the code is here"), painted: step("walls and signs are painted"), built: step("the street is built"), shaders: step("shaders"), picture: step("first picture drawn"), MB: +(bytes / 1048576).toFixed(2), codeMB: +(code / 1048576).toFixed(2), files };
      if (k) all[s.name]!.push(row);
      for (const g of got) seenFiles[s.name]!.add(bare(g[0]));
      console.log(`files ${s.name} ${k}: last eight sent: ${got.slice(-8).map((g) => `${bare(g[0])} ${g[1]} ms ${Math.round(g[2] / 1024)} KB`).join(" | ")}`);
      if (k === 1) for (const g of got) console.log(`file ${s.name} ${g[1]} ms ${Math.round(g[2] / 1024)} KB ${g[0]}`);
      console.log(`SUMMARY ${s.name} ${k}${k ? "" : " (warm-up, not counted)"}: stands ${stands} ms; town page asked ${frameAt}, last file sent ${lastAt}; inside the town page: code ready ${row.codeHere}, walls painted ${row.painted}, street built ${row.built}, shaders ${row.shaders}, first picture ${row.picture}; ${row.MB} MB (code ${row.codeMB}) in ${files} files`);
      console.log(`steps ${s.name} ${k}: ${t.steps.map((x: [string, number]) => `${x[0]} ${x[1]}`).join(" | ")}`);
      if (k === 1) await p.screenshot({ path: `${OUT}/${s.name}-stands.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    } catch (e: any) { console.log(`SUMMARY ${s.name} ${k}: FAILED ${String(e.message).slice(0, 160)}`); }
    finally { await b.close().catch(() => undefined); srv.stop(true); }
  }
for (const { name: me } of sides) console.log(`SUMMARY files only ${me} asks for: ${[...seenFiles[me]!].filter((f) => sides.every((o) => o.name === me || !seenFiles[o.name]!.has(f))).join(", ") || "none"}`);
for (const s of sides) {
  const rows = all[s.name]!;
  if (rows.length) console.log(`SUMMARY ${s.name} median of ${rows.length}: ${Object.keys(rows[0]!).map((key) => `${key} ${[...rows.map((r) => r[key]!)].sort((a, b) => a - b)[Math.floor(rows.length / 2)]}`).join(", ")}`);
}
process.exit(0);
