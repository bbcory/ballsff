/**
 * Films the real screen: its clock goes on 1/30 s for every picture, its sound engine writes on that same clock (an OfflineAudioContext), so both are in step.
 *   bun scripts/film/shoot.ts <folder> "game=two&seed=1" <pictures> [a-b,c-d]      no ranges: only the log. With ranges: those as p00000.jpg, and all the sound as sound.wav.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [out = ".", query = "", many = "900", list = ""] = process.argv.slice(2), N = Number(many), ranges = list.split(",").filter(Boolean).map((x) => x.split("-").map(Number) as [number, number]);
mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", root: fileURLToPath(new URL(".", import.meta.url)), cacheDir: `${tmpdir()}/bb-film-foot`, optimizeDeps: { entries: ["foot.html", "career.html", "rec.html"] }, server: { port: 5410 + Math.floor(Math.random() * 40), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port, dbg = 9400 + Math.floor(Math.random() * 90);
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-film-chrome-${dbg}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => { if (why) console.log("stopped:", why); Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" }); process.exit(why ? 1 : 0); };
setTimeout(() => void stop("time is up"), Number(process.env["SECS"] ?? 540) * 1000);
for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const SPY = `(() => {
  const V = (window.V = { on: false, t: 0, t0: 0, raf: [], timers: [], id: 1e6 }), real = performance.now.bind(performance), rAF = window.requestAnimationFrame.bind(window), sT = window.setTimeout.bind(window), cT = window.clearTimeout.bind(window), cR = window.cancelAnimationFrame.bind(window), D = Date.now.bind(Date), d0 = D();
  window.__sleep = (ms) => new Promise((ok) => sT(ok, ms));
  performance.now = () => (V.on ? V.t : real());
  Date.now = () => (V.on ? d0 + V.t : D());
  window.requestAnimationFrame = (f) => { if (!V.on) return rAF((t) => (V.on ? V.raf.push([0, f]) : f(t))); V.raf.push([++V.id, f]); return V.id; };
  window.cancelAnimationFrame = (i) => { V.raf = V.raf.filter((x) => x[0] !== i); cR(i); };
  window.setTimeout = (f, ms = 0, ...a) => { if (!V.on || !(ms > 4)) return sT(f, ms, ...a); V.timers.push([++V.id, V.t + ms, () => f(...a)]); return V.id; };
  const sI = window.setInterval.bind(window), cI = window.clearInterval.bind(window);
  window.setInterval = (f, ms = 0, ...a) => { if (!V.on) return sI(f, ms, ...a); const i = ++V.id, go = () => { V.timers.push([i, V.t + ms, go]); f(...a); }; V.timers.push([i, V.t + ms, go]); return i; };
  window.clearInterval = (i) => { V.timers = V.timers.filter((x) => x[0] !== i); cI(i); };
  window.clearTimeout = (i) => { V.timers = V.timers.filter((x) => x[0] !== i); cT(i); };
  let r = 12345; const next = () => { r = (r + 0x6d2b79f5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = next; const g0 = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => { if (a instanceof Uint32Array && a.length === 1) { a[0] = next() * 4294967296; return a; } return g0(a); };
  V.go = (seed) => { r = seed; V.t = V.t0 = real(); V.on = true; window.__on = true; window.__pic = 0; if (V.c) V.c.dispatchEvent(new Event("statechange")); };
  V.tick = async () => { V.t += 1000 / 30; window.__pic++; window.__tick?.();
    const due = V.timers.filter((x) => x[1] <= V.t); V.timers = V.timers.filter((x) => x[1] > V.t); for (const x of due) x[2]();
    const fs = V.raf; V.raf = []; for (const x of fs) x[1](V.t);
    await new Promise((ok) => sT(ok, 0));
    for (const a of document.getAnimations()) { if (!a.__v) (a.__v = 1), a.pause(), (a.currentTime = 0); const end = a.effect?.getComputedTiming().endTime ?? 0, to = Number(a.currentTime ?? 0) + 1000 / 30; if (to >= end) a.finish(); else a.currentTime = to; } };
  const O = window.OfflineAudioContext;
  window.AudioContext = function () { const c = new O(2, 48000 * ${Math.ceil(N / 30) + 4}, 48000); V.c = c;
    Object.defineProperty(c, "currentTime", { get: () => (V.on ? (V.t - V.t0) / 1000 : real() / 1e6) }); Object.defineProperty(c, "state", { get: () => (V.on ? "running" : "suspended") });
    c.resume = async () => {}; c.suspend = async () => {}; c.close = async () => {}; return c; };
  V.wav = async () => { if (!V.c) return null; const b = await O.prototype.startRendering.call(V.c); V.pcm = [b.getChannelData(0), b.getChannelData(1)]; return b.length; };
  V.part = (a, n) => { const o = new Int16Array(n * 2); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) o[i * 2 + k] = Math.max(-1, Math.min(1, V.pcm[k][a + i] || 0)) * 32767; let s = ""; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
})();`;
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as any, ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); else if (m.method === "Runtime.exceptionThrown") console.log("PAGE ERROR", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400)); };
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => { const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r?.exceptionDetails) console.log("JS", String(r.exceptionDetails.exception?.description).slice(0, 300)); return r?.result?.value; };
await call("Runtime.enable"), await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", { width: 874, height: 402, deviceScaleFactor: 2, mobile: true });
await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await call("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
await call("Page.navigate", { url: `http://127.0.0.1:${port}/${process.env["PAGE"] ?? "foot"}.html?${query}` });
for (let i = 0; i < 200 && !((await js("window.__drawn ?? 0")) > 20 || (await js("!!window.__tick && /kick off/i.test(document.body.innerText)"))); i++) await Bun.sleep(500);
for (let i = 0; i < 120 && (await js("document.body.innerText.includes('Loading the field')")); i++) await Bun.sleep(500);
await Bun.sleep(1500);
const tap = async (x: number, y: number) => { await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await Bun.sleep(50); await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
await tap(300, 200), await Bun.sleep(300), await tap(300, 200), await Bun.sleep(300);
console.log("up", await js("JSON.stringify({ drawn: window.__drawn, sound: !!V.c, text: document.body.innerText.slice(0, 200) })"));
await js(`V.go(${Number(new URLSearchParams(query).get("seed") ?? 1) * 7919})`);
for (let i = 0; i < 100 && !(await js("V.raf.length")); i++) await Bun.sleep(50);
await Bun.sleep(200);
const t0 = Date.now();
for (let i = 1; i <= N; i++) {
  await js("V.tick()");
  // (The recordings are asked for with the first picture.)
  if (i === 4) await Bun.sleep(3000);
  if (process.env["PAGE"] && i > 20 && i < 400 && !(await js("window.__stage?.up ?? false"))) await Bun.sleep(150);
  if (ranges.some(([a, b]) => i >= a && i <= b)) { const r = await call("Page.captureScreenshot", { format: "jpeg", quality: 93, optimizeForSpeed: true }); if (r?.data) writeFileSync(`${out}/p${String(i).padStart(5, "0")}.jpg`, Buffer.from(r.data, "base64")); }
}
console.log(`${N} pictures in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
writeFileSync(`${out}/log.json`, (await js("JSON.stringify(window.__log)")) ?? "[]");
const len = await js("V.wav()");
if (len) {
  const parts: Buffer[] = []; for (let a = 0; a < len; a += 480000) parts.push(Buffer.from(await js(`V.part(${a}, ${Math.min(480000, len - a)})`), "base64"));
  const d = Buffer.concat(parts), h = Buffer.alloc(44); h.write("RIFF", 0), h.writeUInt32LE(36 + d.length, 4), h.write("WAVEfmt ", 8), h.writeUInt32LE(16, 16), h.writeUInt16LE(1, 20), h.writeUInt16LE(2, 22), h.writeUInt32LE(48000, 24), h.writeUInt32LE(192000, 28), h.writeUInt16LE(4, 32), h.writeUInt16LE(16, 34), h.write("data", 36), h.writeUInt32LE(d.length, 40);
  writeFileSync(`${out}/sound.wav`, Buffer.concat([h, d]));
  let top = 0, sum = 0; for (let i = 0; i < d.length; i += 2) { const v = Math.abs(d.readInt16LE(i)); if (v > top) top = v; sum += v * v; } console.log("sound", len / 48000, "s, top", (top / 32767).toFixed(2), "rms", Math.sqrt(sum / (d.length / 2)).toFixed(0));
}
await stop();
