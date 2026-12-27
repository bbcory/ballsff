/**
 * The corner's sound in a real browser: one button, one finger, and everything that goes to the speaker is kept. By day, the tram in and out, then night, then off.
 *   bash pics.sh bun scripts/city/corner-listen.ts <folder>
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const out = process.argv[2] ?? ".";
mkdirSync(out, { recursive: true });
const dbg = 9860 + Math.floor(Math.random() * 60), src = fileURLToPath(new URL("../../src", import.meta.url));
const page = `<!doctype html><body style="margin:0"><button id="b" style="width:300px;height:200px">sound</button><script type="module">
import { CornerSound } from "/scripts/city/corner-sound.ts"; const s = (window.S0 = new CornerSound()); document.getElementById("b").addEventListener("click", () => (s.playing ? s.off() : s.on({ night: false }))); window.up = 1;</script>`;
const lab = await createServer({ configFile: false, root: fileURLToPath(new URL("../..", import.meta.url)), cacheDir: `${tmpdir()}/bb-corner-vite`, resolve: { alias: [{ find: /^@\//, replacement: `${src}/` }] }, server: { host: "127.0.0.1", port: 5890, strictPort: false, hmr: false }, optimizeDeps: { noDiscovery: true }, logLevel: "error", plugins: [{ name: "page", configureServer: (v) => void v.middlewares.use("/corner", (_q, r) => (r.setHeader("content-type", "text/html"), r.end(page))) }] });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
// (One profile, used again each time.)
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-corner-chrome`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), 200_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
const t = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const waits = new Map<number, (v: any) => void>();
const errors: string[] = [];
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description).slice(0, 300));
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const ask = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
await call("Runtime.enable");
await call("Page.enable");
await call("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { window.__corner = []; const S = (window.T = { l: [], r: [], n: 0, slow: [], long: [] }); const C = window.AudioContext, conn = AudioNode.prototype.connect;
  window.AudioContext = function (...a) { const c = new C(...a); S.n++; S.c = c; S.rate = c.sampleRate; const p = c.createScriptProcessor(4096, 2, 2); p.onaudioprocess = (e) => { S.l.push(e.inputBuffer.getChannelData(0).slice()); S.r.push(e.inputBuffer.getChannelData(1).slice()); }; conn.call(p, c.destination); S.p = p; return c; };
  AudioNode.prototype.connect = function (to, ...a) { if (S.p && to === this.context.destination && this !== S.p) conn.call(this, S.p); return conn.call(this, to, ...a); };
  let was = 0; const f = (t) => { if (was) S.slow.push(t - was); was = t; requestAnimationFrame(f); }; requestAnimationFrame(f); new PerformanceObserver((l) => l.getEntries().forEach((e) => S.long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); })()` });
await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await call("Page.navigate", { url: `http://127.0.0.1:${port}/corner` });
for (let i = 0; i < 50 && !(await ask("window.up")); i++) await Bun.sleep(200);
await Bun.sleep(1500);
console.log("before the tap: engines", await ask("T.n"), "sounds", await ask("__corner.length"));
for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: 100, y: 100 }] : [] });
const at = async (what: string, js: string) => console.log(`${await ask("T.c ? T.c.currentTime.toFixed(1) : 0")} s ${what}`, (await ask(js)) ?? "");
const STATE = "JSON.stringify({ made: S0.made.size + S0.bufs.size, waiting: S0.line.length, MB: +([...S0.made.values(), ...S0.bufs.values()].reduce((a, o) => a + o.length * 4, 0) / 1e6).toFixed(1) })";
await Bun.sleep(400);
if (!(await ask("S0.playing"))) console.log("THE FINGER DIDN'T START IT"), await call("Runtime.evaluate", { expression: "document.getElementById('b').click()", userGesture: true });
await Bun.sleep(3000);
await at("first sounds", "JSON.stringify(__corner.slice(0, 4))");
await Bun.sleep(12000);
await at("made", STATE);
await at("the tram sets off", "void S0.tram(-1, 12)");
await Bun.sleep(20000);
await at("it leaves", "void S0.tramGoes(1, 8)");
await Bun.sleep(14000);
await at("night", "void S0.night(true)");
await Bun.sleep(45000);
await at("made for the night", STATE);
await at("off", "void S0.off()");
await Bun.sleep(1500);
await at("after it", "T.c.state");
console.log(await ask("JSON.stringify({ engines: T.n, longTasks: T.long, frameHalf: T.slow.sort((a, b) => a - b)[T.slow.length >> 1], frame99: T.slow[Math.floor(T.slow.length * 0.99)], worst: T.slow.at(-1) })"));
writeFileSync(`${out}/corner.json`, String(await ask("JSON.stringify(__corner)")));
const b64 = String(await ask(`(() => { const k = Math.round(T.rate / 24000), n = T.l.length * 4096, o = new Int16Array(Math.floor(n / k) * 2); let i = 0, a = 0, b = 0, m = 0; for (let q = 0; q < T.l.length; q++) for (let j = 0; j < 4096; j++) { a += T.l[q][j]; b += T.r[q][j]; if (++m === k) { o[i++] = Math.max(-1, Math.min(1, a / k)) * 32767; o[i++] = Math.max(-1, Math.min(1, b / k)) * 32767; a = b = m = 0; } } let s = ""; const u = new Uint8Array(o.buffer); for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); return btoa(s); })()`));
const raw = Buffer.from(b64, "base64"), h = Buffer.alloc(44);
h.write("RIFF", 0), h.writeUInt32LE(36 + raw.length, 4), h.write("WAVEfmt ", 8), h.writeUInt32LE(16, 16), h.writeUInt16LE(1, 20), h.writeUInt16LE(2, 22), h.writeUInt32LE(24000, 24), h.writeUInt32LE(96000, 28), h.writeUInt16LE(4, 32), h.writeUInt16LE(16, 34), h.write("data", 36), h.writeUInt32LE(raw.length, 40);
writeFileSync(`${out}/corner.wav`, Buffer.concat([h, raw]));
if (errors.length) console.log("page errors", [...new Set(errors)].slice(0, 4).join(" / "));
await stop();
