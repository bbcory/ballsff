/**
 * The two real screens with their real sound: what comes out of the audio engine is kept as a file, with how loud it was, whether
 * anything clipped, how many voices played, and what it cost. One browser, one server of its own, about a minute.
 *   bash pics.sh bun scripts/sound/live.ts <folder> [arcade: 1 or 0] [hoops foot]
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { wav } from "./tape";
const [out = ".", arcade = "1", ...only] = process.argv.slice(2);
const dbg = 9760 + Math.floor(Math.random() * 60);
const dir = `${tmpdir()}/bb-sound-${dbg}`;
mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", server: { port: 5960 + Math.floor(Math.random() * 30), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go */
  }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), 200_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

/** Before the page's own code: everything that goes to the speaker goes to a tape too. */
const SPY = `(() => {
  const S = (window.__snd = { voices: 0, live: 0, most: 0, tape: [], early: 0, touched: false, frames: [], ctx: 0 });
  const C = window.AudioContext;
  window.AudioContext = function (...a) { const c = new C(...a); S.ctx++; S.c = c; S.rate = c.sampleRate;
    const p = c.createScriptProcessor(4096, 2, 2); p.__tape = true;
    p.onaudioprocess = (e) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1); const o = new Float32Array(l.length); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) / 2; S.tape.push(o); };
    conn.call(p, c.destination); S.p = p; return c; };
  const conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination && S.p && this !== S.p) conn.call(this, S.p); return conn.call(this, to, ...a); };
  for (const K of [AudioBufferSourceNode, OscillatorNode]) { const st = K.prototype.start; K.prototype.start = function (...a) { S.voices++; if (!S.touched) S.early++; S.live++; S.most = Math.max(S.most, S.live); this.addEventListener("ended", () => S.live--); return st.apply(this, a); }; }
  addEventListener("pointerdown", () => (S.touched = true), true);
  let was = 0; const f = (t) => { if (was) S.frames.push(t - was); was = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
})()`;

async function run(name: string, query: string, play: string, secs: number) {
  const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const waits = new Map<number, (v: any) => void>();
  const errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 300));
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const ask = async (expression: string) => {
    const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    return r?.exceptionDetails ? `failed: ${r.exceptionDetails.exception?.description?.slice(0, 200)}` : r?.result?.value;
  };
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/arcade-play.html?arcade=${arcade}&${query}` });
  for (let i = 0; i < 100 && !(await ask("!!(window.__hoop || window.__btn && document.querySelector('.jp-card, canvas'))")); i++) await Bun.sleep(300);
  await Bun.sleep(1500);
  const early = await ask("__snd.voices");
  for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: 420, y: 150 }] : [] });
  void ask(play);
  await Bun.sleep(secs * 1000);
  const said = await ask(`(() => { const S = __snd; const f = S.frames.slice(-900).sort((a, b) => a - b); const T = S.tape; const n = T.reduce((a, t) => a + t.length, 0);
    let top = 0, sum = 0, clip = 0; for (const t of T) for (const v of t) { const a = Math.abs(v); if (a > top) top = a; if (a >= 0.999) clip++; sum += v * v; }
    return JSON.stringify({ ctx: S.ctx, state: S.c && S.c.state, voices: S.voices, most: S.most, seconds: +(n / (S.rate || 1)).toFixed(1), top: +top.toFixed(3), clipped: clip, rmsDb: +(10 * Math.log10(sum / Math.max(1, n) + 1e-12)).toFixed(1), frameHalf: +f[f.length >> 1]?.toFixed(1), frame99: +f[Math.floor(f.length * 0.99)]?.toFixed(1) }); })()`);
  const b64 = await ask(`(() => { const S = __snd, k = Math.round(S.rate / 24000); const n = S.tape.reduce((a, t) => a + t.length, 0); const o = new Int16Array(Math.floor(n / k)); let i = 0, acc = 0, m = 0; for (const t of S.tape) for (const v of t) { acc += v; if (++m === k) { o[i++] = Math.max(-32767, Math.min(32767, (acc / k) * 32767)); acc = m = 0; } } let s = ""; const u = new Uint8Array(o.buffer); for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); return btoa(s); })()`);
  if (typeof b64 === "string" && !b64.startsWith("failed")) {
    const raw = Buffer.from(b64, "base64");
    writeFileSync(`${out}/${name}.wav`, wav(Float32Array.from({ length: raw.length >> 1 }, (_, i) => raw.readInt16LE(i * 2) / 32767)));
  } else console.log(name, b64);
  writeFileSync(`${out}/${name}.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
  console.log(`${name}: before the first touch ${early} | ${said}${errors.length ? ` | page errors: ${[...new Set(errors)].slice(0, 3).join(" / ")}` : ""}`);
  await fetch(`http://127.0.0.1:${dbg}/json/close/${page.webSocketDebuggerUrl.split("/").at(-1)}`).catch(() => undefined);
  ws.close();
}
const tag = arcade === "1" ? "real" : "before";
// (Both at once: half the time.)
const both: Promise<void>[] = [];
if (!only.length || only.includes("hoops")) both.push(run(`${tag}-basketball`, "go=hoops&mode=game", "(async () => { for (;;) { const h = window.__hoop; if (h) h.human[0] = h.human[1] = false; await new Promise((r) => setTimeout(r, 200)); } })()", 40));
if (!only.length || only.includes("foot")) both.push(run(`${tag}-football`, "go=franchise", "window.__go(() => false, 9)", 45));
await Promise.all(both);
await stop();
