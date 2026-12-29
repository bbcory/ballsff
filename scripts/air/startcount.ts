// startcount.ts: the start of a football field in the real app, counted. env NET=mbit (slows the line), CPU=times slower.  was: bun ../appshot.ts <outdir> <arcade 0|1> <jobs.json> : the real app (dev server), one football save made in week 5, a picture per job.
// job: { n: name, p: path+query, do?: js run on the page (may await), tall?: true (whole page), w?, h? }
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os";
const [out = "", arcade = "1", jobsFile = ""] = process.argv.slice(2), jobs = JSON.parse(readFileSync(jobsFile, "utf8")) as any[];
try { mkdirSync(out, { recursive: true }); } catch { /* there already */ }
const port = 6100 + Math.floor(Math.random() * 300), dbg = 9950 + Math.floor(Math.random() * 40), dir = `${tmpdir()}/bb-appshot-${dbg}`;
const film = process.env.PAGE === "film";
const srv = Bun.spawn([process.execPath, "--bun", "node_modules/vite/bin/vite.js", ...(film ? ["scripts/film", "--config", "scripts/gameday/arcade-play.config.ts"] : ["dev"]), "--port", String(port), "--strictPort", "--host", "127.0.0.1"], { env: { ...process.env, VITE_REBUILD_OPEN: "1" }, stdout: "pipe", stderr: "pipe" });
let slog = ""; void (async () => { for await (const c of srv.stdout as any) slog += new TextDecoder().decode(c); })(); void (async () => { for await (const c of srv.stderr as any) slog += new TextDecoder().decode(c); })();
const chrome = Bun.spawn([process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome", "--headless=new", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--ignore-gpu-blocklist", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (c = 0) => { for (const p of [chrome.pid, srv.pid]) Bun.spawnSync(process.platform === "win32" ? ["taskkill", "/F", "/T", "/PID", String(p)] : ["kill", "-9", String(p)], { stdout: "ignore", stderr: "ignore" }); await chrome.exited; try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} process.exit(c); };
setTimeout(() => (console.log("time is up", slog.slice(-600)), void stop(1)), Number(process.env.STOP ?? 330000));
for (let i = 0; i < 100; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as any, ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waits = new Map<number, (v: any) => void>(); const errs: string[] = [];
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); else if (m.method === "Runtime.exceptionThrown") errs.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 250)); };
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => { const r = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r?.exceptionDetails) errs.push("js " + String(r.exceptionDetails.exception?.description).slice(0, 1500)); return r?.result?.value; };
const size = (w = 402, h = 874) => call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
await call("Runtime.enable"); await size();
await call("Page.enable"); await call("Network.enable");
await call("Page.addScriptToEvaluateOnNewDocument", { source: `(() => {
  const txt = new WeakMap(), both = new WeakMap(), P9 = (window.__P9 = []); const S = (window.__S = { links: [], ctx: [], long: [], errs: 0 }), src = new WeakMap(), parts = new WeakMap(), ids = new WeakMap(); let n = 0;
  const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) | 0; return h; };
  Error.stackTraceLimit = 80;
  const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = get.call(this, k, ...a); if (c && /webgl/.test(k) && !ids.has(c)) { ids.set(c, ++n); S.ctx.push({ id: n, t: performance.now(), by: (new Error().stack || "").split("\\n").slice(2).map((l) => (/at ([^ ]+)/.exec(l) || [])[1] + "@" + (/([^/?]+)[?:][^/]*$/.exec(l) || [])[1]).filter((l) => !/three|undefined@/.test(l)).slice(0, 5).join(" < ") }); } return c; };
  for (const P of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!P) continue; const p = P.prototype, ss = p.shaderSource, at = p.attachShader, ln = p.linkProgram;
    p.shaderSource = function (s, t) { src.set(s, hash(t)); txt.set(s, t); return ss.call(this, s, t); };
    p.attachShader = function (g, s) { both.set(g, (both.get(g) || "") + "\\n" + (txt.get(s) || "")); parts.set(g, (parts.get(g) || 0) * 31 + (src.get(s) || 0)); return at.call(this, g, s); };
    p.linkProgram = function (g) { P9.push({ t: performance.now(), src: both.get(g) || "", tier: localStorage.getItem("bb-field-look-2") }); S.links.push([performance.now(), ids.get(this) || 0, parts.get(g) || 0]); return ln.call(this, g); }; }
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => S.long.push([e.startTime, e.duration]))).observe({ entryTypes: ["longtask"] }); } catch {}
})()` });
const B = `http://127.0.0.1:${port}`;
for (let i = 0; i < 200; i++) if (await fetch(B + (film ? "/careerstart.html" : "/rebuild"), { signal: AbortSignal.timeout(20000) }).then((r) => r.ok, () => false)) break; else await Bun.sleep(400);
const settle = async (ms = 900) => { for (let i = 0; i < 80; i++) { if (await js(`document.readyState === "complete" && !/Loading( your save)?…/.test(document.body?.innerText ?? "Loading…") && (document.body?.innerText.length ?? 0) > 120`)) break; await Bun.sleep(250); } await Bun.sleep(ms); };
if (!film) {
await call("Page.navigate", { url: `${B}/rebuild?arcade=${arcade}` }); await settle(4000);
await js(`localStorage.setItem('bb-arcade','${arcade}'); localStorage.setItem('bb-rebuild-app', JSON.stringify({seen:true,toured:true,sport:'nfl',teams:{nfl:6}}))`);
var made = await js(`(async () => { const S = await import('/src/lib/rebuild/season.ts'), T = await import('/src/lib/rebuild/store.ts'); const pack = await T.loadPack(); const s = S.newSave(pack, 6, 0, 3); if (S.beginWeek) { } for (let w = 0; w < 30 && s.week < 5; w++) { S.simWeek(s); if (s.week < 5) S.advanceCalendar(s); } s.call = undefined; await T.writeSave(s, '3-2'); window.__s = 1; return s.week + ' ' + s.teams[s.team].nick; })()`);
console.log("save:", made, errs.splice(0).join(" | "));
}
if (process.env.NET) await call("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: (Number(process.env.NET) * 1e6) / 8, uploadThroughput: 1e6 });
if (process.env.CPU) await call("Emulation.setCPUThrottlingRate", { rate: Number(process.env.CPU) });
for (const j of jobs) {
  await size(j.w, j.h);
  if (j.p) for (let k = 0; k < 4; k++) { await call("Page.navigate", { url: B + j.p }); await settle(j.wait ?? 1200); if (!(await js(`/Something went wrong/.test(document.body.innerText)`))) break; }
  if (j.finger) { const at = await js(j.finger); if (!at) console.log('  no place to tap', j.n); else for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 }); await Bun.sleep(1100); }
  let film9 = !!process.env.FILM, k9 = 0; const roll = film9 ? (async () => { while (film9 && k9 < 400) { const at = Date.now(), r = await call("Page.captureScreenshot", { format: "jpeg", quality: 70, optimizeForSpeed: true }); if (r?.data) writeFileSync(`${out}/film-${String(k9++).padStart(3, "0")}.jpg`, Buffer.from(r.data, "base64")); await Bun.sleep(Math.max(0, Number(process.env.FILM) - (Date.now() - at))); } })() : null;
  if (j.do) { const r = await js(`(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const tap = async (re, n = 0) => { const b = [...document.querySelectorAll('button,a,[role=tab]')].filter((x) => re.test(((x.getAttribute('aria-label') ?? '') + ' ' + (x.textContent ?? '')).trim()) && x.offsetParent !== null)[n]; if (!b) return console.log('no ' + re), 'NO ' + re; b.click(); await wait(500); return 'ok'; }; ${j.do} })()`); if (r && r !== "ok") console.log("  ", j.n, JSON.stringify(r).slice(0, 1500)); await Bun.sleep(500); }
  film9 = false; await roll;
  if (j.tall) { const h = await js("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)"); await size(j.w, Math.min(5000, Math.max(874, h))); await js("window.scrollTo(0,0)"); await Bun.sleep(500); }
  if (!j.quiet) writeFileSync(`${out}/${j.n}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 85 })).data, "base64"));
  const w = await js("document.documentElement.scrollWidth + '/' + innerWidth + (/undefined|NaN|\\[object/.test(document.body.innerText) ? ' BAD WORDS' : '')");
  const S = await js("({ ...window.__S, files: performance.getEntriesByType('resource').filter((r) => /athlete|hero|rebuild-data/.test(r.name)).map((r) => [r.name.split('/').pop(), Math.round(r.startTime), Math.round(r.responseEnd)]) })");
  if (S) for (const c of S.ctx) { const l = S.links.filter((x: number[]) => x[1] === c.id), kinds = new Set(l.map((x: number[]) => x[2])), bursts: string[] = []; let b = -1e9, k = 0, t0 = 0; for (const x of [...l, [1e12]]) { if (x[0] - b > 150) { if (k) bursts.push(`${(t0 / 1000).toFixed(1)}s:${k}`); k = 0; t0 = x[0]; } k++; b = x[0]; } if (l.length) console.log(`  surface ${c.id} at ${(c.t / 1000).toFixed(1)}s: ${l.length} paints built, ${kinds.size} different | ${bursts.join(" ")} | ${c.by}`); }
  if (S) console.log("  standing still:", S.long.filter((x: number[]) => x[1] > 200).map((x: number[]) => `${(x[0] / 1000).toFixed(1)}s ${(x[1] / 1000).toFixed(2)}`).join(", "), "| together", (S.long.reduce((a: number, x: number[]) => a + x[1], 0) / 1000).toFixed(1), "s | files", S.files.filter((f: any[]) => /bin|glb|webp|png|jpg/.test(f[0])).map((f: any[]) => `${f[0]} ${f[2]}`).join(", ").slice(0, 700));
  const D = await js(`(() => { const P = window.__P9.map((p) => ({ t: p.t, tier: p.tier, name: (/#define SHADER_NAME (.*)/.exec(p.src) || [])[1] || "?", lines: new Set(p.src.split("\\n").map((l) => l.trim()).filter(Boolean)), size: p.src.length }));
    return P.map((p, i) => { let best = null; for (const q of P.slice(0, i)) { if (q.name !== p.name) continue; const plus = [...p.lines].filter((l) => !q.lines.has(l)), minus = [...q.lines].filter((l) => !p.lines.has(l)), d = plus.length + minus.length; if (!best || d < best.d) best = { d, plus, minus, of: P.indexOf(q) }; }
      return [i, (p.t / 1000).toFixed(1), p.name, p.tier ? JSON.parse(p.tier).q : "-", best ? "like " + best.of + " (" + best.d + "): +" + best.plus.slice(0, 5).join(" ; ").slice(0, 170) + " -" + best.minus.slice(0, 5).join(" ; ").slice(0, 170) : "new"].join(" | "); }); })()`);
  if (D) console.log(D.join("\n"));
  console.log(j.n, w, errs.splice(0).filter((e) => !/Failed to fetch|supabase/i.test(e)).join(" | "));
}
await stop();
