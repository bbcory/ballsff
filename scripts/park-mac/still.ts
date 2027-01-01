// City starts on Field and Hoops: the cover, and the longest still in the 10 s after it. Two builds in turns, an empty cache each time.
//   PW=<playwright> [PROBE=1] [TIMES=8] [PLACE=field|street] SIDES="live|built|public;new|built|public" bun still.ts
// (The same measure as the checking rounds' load-town.ts. PROBE=1 also says what ran inside every still over 250 ms.)
import { existsSync, statSync } from "node:fs";
const pw = await import(process.env["PW"]!);
const TIMES = Number(process.env["TIMES"] || 8), PLACE = process.env["PLACE"] || "field", PROBE = !!process.env["PROBE"];
const sides = process.env["SIDES"]!.split(";").map((x) => { const [name, ...dirs] = x.split("|"); return { name: name!, dirs: dirs.slice(0, 2), query: dirs[2] || "" }; });
const got: Record<string, { cover: number; still: number }[]> = Object.fromEntries(sides.map((s) => [s.name, []]));
for (let k = 0; k <= TIMES; k++)
  for (const s of k % 2 ? sides : [...sides].reverse()) {
    const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
    const b = await pw.webkit.launch({ headless: true });
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
    await c.addInitScript((w: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); for (const [k, v] of new URLSearchParams(w)) q.set(k, v); history.replaceState(null, "", `${location.pathname}?${q}`); } }, `${PLACE === "coral" ? "" : "place=" + PLACE}${PROBE ? "&pieces=1" : ""}&${s.query}`);
    await c.addInitScript(() => { if (!location.pathname.includes("park-town")) return; const w = window as any; let was = performance.now(), up = 0; const go = () => { const n = performance.now(); if (!up && document.title === "done" && w.TOWN) up = n; if (up && was < up + 10000) w.__still = Math.max(w.__still || 0, n - was); was = n; requestAnimationFrame(go); }; requestAnimationFrame(go); });
    if (PROBE) await c.addInitScript(() => {
      if (!location.pathname.includes("park-town")) return;
      const w = window as any, log: [string, number, number][] = [], said: [number, string][] = [], now = () => performance.now(); w.__said = said;
      const note = (k: string, a: number) => { const d = now() - a; if (d > 3) log.push([k, a, d]); };
      const wrap = (name: string, orig: any) => function (this: any, fn: any, ...rest: any[]) { if (typeof fn !== "function") return orig.call(this, fn, ...rest); const from = String(fn).replace(/\s+/g, " ").slice(0, 70); return orig.call(this, function (this: any, ...args: any[]) { const a = now(); try { return fn.apply(this, args); } finally { note(`${name} ${from}`, a); } }, ...rest); };
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = wrap("frame", raf) as any;
      window.setTimeout = wrap("timer", window.setTimeout.bind(window)) as any;
      if ((window as any).requestIdleCallback) (window as any).requestIdleCallback = wrap("idle", (window as any).requestIdleCallback.bind(window));
      const on = Object.getOwnPropertyDescriptor(MessagePort.prototype, "onmessage");
      if (on?.set) Object.defineProperty(MessagePort.prototype, "onmessage", { ...on, set(fn: any) { on.set!.call(this, typeof fn === "function" ? function (this: any, e: any) { const a = now(); try { return fn.call(this, e); } finally { note("message", a); } } : fn); } });
      const G = (window as any).WebGL2RenderingContext?.prototype, names = new WeakMap<object, string>(), src = new WeakMap<object, string>();
      if (G) {
        const attach = G.attachShader;
        G.attachShader = function (this: any, pr: object, sh: object) { const t = this.getShaderSource(sh) || ""; src.set(pr, (src.get(pr) || "") + t); const all = src.get(pr)!; names.set(pr, `${all.match(/#define SHADER_TYPE (\S+)/)?.[1] || "?"}${["USE_SKINNING", "USE_MAP", "USE_INSTANCING", "USE_COLOR", "USE_FOG", "USE_ENVMAP"].filter((f) => all.includes("#define " + f)).map((f) => f.slice(3)).join("")}`); return attach.call(this, pr, sh); };
        for (const k of ["texImage2D", "texSubImage2D", "texImage3D", "texSubImage3D", "texStorage2D", "texStorage3D", "compressedTexImage2D", "generateMipmap", "bufferData", "bufferSubData", "compileShader", "linkProgram", "getProgramParameter", "getShaderParameter", "getProgramInfoLog", "getUniformLocation", "getActiveUniform", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "readPixels", "finish", "getError", "clear", "bindFramebuffer", "blitFramebuffer", "renderbufferStorageMultisample", "getParameter", "fenceSync", "clientWaitSync"]) {
          const f = G[k]; if (!f) continue;
          G[k] = function (this: any, ...a: any[]) { const s = now(); try { return f.apply(this, a); } finally { note(k === "getProgramParameter" || k === "getUniformLocation" ? `gl ${k} ${names.get(a[0]) || ""}` : k.startsWith("draw") ? `gl ${k}` : `gl ${k}`, s); } };
        }
      }
      const say = console.log.bind(console);
      console.log = (...a: unknown[]) => { said.push([now(), a.map(String).join(" ").slice(0, 120)]); say(...a); };
      let was = now(), up = 0; const gaps: any[] = (w.__gaps = []);
      const go = () => {
        const n = now(); if (!up && document.title === "done" && w.TOWN) up = n;
        if (up && was < up + 10000 && n - was > 250) {
          const by: Record<string, [number, number]> = {};
          for (const [k, a, d] of log) { const o = Math.min(n, a + d) - Math.max(was, a); if (o > 0) { const v = (by[k] ||= [0, 0]); v[0] += o; v[1]++; } }
          gaps.push({
            from: Math.round(was), at: Math.round(was - up), ms: Math.round(n - was),
            by: Object.entries(by).sort((x, y) => y[1][0] - x[1][0]).slice(0, 10).map(([k, [t, m]]) => `${Math.round(t)} ms x${m} ${k}`),
            said: said.filter(([t]) => t > was - 150 && t < n + 50).map(([t, x]) => `${Math.round(t - was)}: ${x}`).slice(-14),
            steps: (w.TOWN.town.steps || []).filter((x: [string, number]) => x[1] > was - 600 && x[1] < n + 300).map((x: [string, number]) => `${x[0]} ${Math.round(x[1] - was)}`),
            files: performance.getEntriesByType("resource").filter((r: any) => r.responseEnd > was - 100 && r.responseEnd < n).map((r: any) => r.name.split("/").pop()).slice(0, 12),
          });
        }
        was = n; raf(go);
      };
      raf(go);
    });
    const p = await c.newPage();
    const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); const prev = p.getByRole("dialog", { name: "Previously" }); for (let i = 0; i < 12; i++) { if (await prev.isVisible()) await prev.click({ timeout: 2000 }).catch(() => undefined); if (await x.click({ timeout: 2000 }).then(() => true, () => false)) return; } await x.click({ timeout: 20000 }); };
    try {
      await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
      await p.waitForTimeout(3000);
      const asked = Date.now();
      await press(/^(Go to the City|Back to the City|City|Back to City)$/);
      let f: any = null;
      for (let i = 0; i < 1800; i++) { f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) break; f = null; await p.waitForTimeout(100); }
      if (!f) throw new Error("the town never stood");
      const cover = Date.now() - asked;
      await p.waitForTimeout(11500);
      if (PROBE) console.log(`ALL ${PLACE} ${s.name} ${k}: steps ${await f.evaluate(() => { const st = (window as any).TOWN.town.steps as [string, number][]; return st.filter((x) => x[0] !== "a piece").map((x) => `${x[0]} ${x[1]}`).join(" | ") + " || said " + ((window as any).__said || []).filter((x: [number, string]) => /street|chip/.test(x[1])).map((x: [number, string]) => `${x[1]} @${Math.round(x[0])}`).join(" | ") + " || now " + Math.round(performance.now()); })}`);
      const r = await f.evaluate(() => ({ at: (window as any).TOWN.town.at, still: Math.round((window as any).__still ?? -1), gaps: (window as any).__gaps ?? [] }));
      console.log(`SUMMARY ${PLACE} ${s.name} ${k}${k ? "" : " (warm-up, not counted)"}: on ${r.at}, cover ${cover} ms, longest still ${r.still} ms`);
      for (const g of r.gaps) console.log(`STILL ${PLACE} ${s.name} ${k}: ${g.ms} ms at ${g.at} after the cover\n    ran: ${g.by.join(" | ") || "nothing seen"}\n    said: ${g.said.join(" | ")}\n    steps: ${g.steps.join(" | ")}\n    files: ${g.files.join(" ")}`);
      if (k) got[s.name]!.push({ cover, still: r.still });
    } catch (e: any) { console.log(`SUMMARY ${PLACE} ${s.name} ${k}: FAILED ${String(e.message).slice(0, 200)}`); }
    finally { await b.close().catch(() => undefined); srv.stop(true); }
  }
const mid = (v: number[]) => { const m = [...v].sort((a, b) => a - b); return Math.round((m[(m.length - 1) >> 1]! + m[m.length >> 1]!) / 2); };
for (const s of sides) { const r = got[s.name]!; if (r.length) console.log(`SUMMARY ${PLACE} ${s.name} of ${r.length}: cover median ${mid(r.map((x) => x.cover))} ms (${r.map((x) => x.cover).join(" ")}); longest still ${r.map((x) => x.still).join(" ")}; at most 500 ms in ${r.filter((x) => x.still <= 500).length}`); }
process.exit(0);
