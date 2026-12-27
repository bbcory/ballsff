/**
 * Long play, by itself: does anything grow? One game played again and again by a scripted thumb; each minute the memory that is left after a clean-up,
 * the things the graphics chip holds, the page's own parts and the frames drawn.
 *   bash pics.sh bun scripts/sound/soak.ts <folder> <cage|lot> [minutes=20]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const [out = ".", game = "cage", MIN = "20"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const dbg = 9750 + (game === "lot" ? 1 : 0) * 20 + Math.floor(Math.random() * 15);
// (The football thumb is one-live's own.)
const LOT = /const LOT = `([\s\S]*?)`;\r?\n/.exec(readFileSync(new URL("./one-live.ts", import.meta.url), "utf8"))![1]!.replace(/\\\\/g, "\\");
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", root: fileURLToPath(new URL(".", import.meta.url)), cacheDir: `${tmpdir()}/bb-soak-${game}`, optimizeDeps: { entries: ["one-page.html"] }, server: { port: (game === "lot" ? 5920 : 5940) + Math.floor(Math.random() * 15), strictPort: false, hmr: false, watch: null }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-soak-chrome-${game}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), (Number(MIN) + 5) * 60_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

/** Counts what the graphics chip is asked to make and to give back, the frames, and the long stalls. */
const SPY = `(() => { localStorage.clear(); const K = (window.K = { tex: 0, buf: 0, prog: 0, frames: 0, stalls: 0, engines: 0 });
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const [name, key] of [["Texture", "tex"], ["Buffer", "buf"], ["Program", "prog"]]) {
    const P = C.prototype, make = P["create" + name], drop = P["delete" + name];
    P["create" + name] = function (...a) { K[key]++; return make.apply(this, a); };
    P["delete" + name] = function (x) { if (x) K[key]--; return drop.call(this, x); }; }
  const A = window.AudioContext; window.AudioContext = function (...a) { K.engines++; return new A(...a); };
  const f = () => { K.frames++; requestAnimationFrame(f); }; requestAnimationFrame(f);
  new PerformanceObserver((l) => (K.stalls += l.getEntries().length)).observe({ entryTypes: ["longtask"] }); })()`;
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
  else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description ?? "").slice(0, 200));
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const ask = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true }))?.result?.value;
const tap = async (at: [number, number]) => { for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: at[0], y: at[1] }] : [] }); };
for (const m of ["Runtime.enable", "Page.enable", "Performance.enable", "HeapProfiler.enable"]) await call(m);
await call("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
const url = `http://127.0.0.1:${port}/one-page.html?${game === "lot" ? "game=lot&feel=B" : "game=cage&thumb=good&seed=5"}`;
await call("Page.navigate", { url });
await Bun.sleep(9000);
await call("Page.navigate", { url });
await Bun.sleep(4000);
if (game === "lot") await ask(`(() => { const L = { said: [] }, tape = () => 0; ${LOT} })()`);
await tap([420, 120]);
const press = `(() => { const b = [...document.querySelectorAll("button")].find((x) => /next man|run it back|again|play again|next/i.test(x.innerText.trim())); if (!b) return ""; const r = b.getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`;
const rows: Record<string, number>[] = [];
let games = 0, was = { frames: 0, stalls: 0 };
for (let minute = 1; minute <= Number(MIN); minute++) {
  const t0 = Date.now();
  while (Date.now() - t0 < 60_000) {
    await Bun.sleep(2000);
    const at = String((await ask(press)) ?? "");
    if (at) { await tap(JSON.parse(at)); games++; await Bun.sleep(1500); }
  }
  await call("HeapProfiler.collectGarbage");
  const m = Object.fromEntries(((await call("Performance.getMetrics")).metrics as { name: string; value: number }[]).map((x) => [x.name, x.value]));
  const k = JSON.parse(String(await ask("JSON.stringify(window.K)"))) as Record<string, number>;
  const row = { minute, games, heapMB: +(m["JSHeapUsedSize"]! / 1048576).toFixed(1), nodes: m["Nodes"]!, listeners: m["JSEventListeners"]!, textures: k["tex"]!, buffers: k["buf"]!, programs: k["prog"]!, engines: k["engines"]!, fps: +((k["frames"]! - was.frames) / 60).toFixed(1), stalls: k["stalls"]! - was.stalls };
  was = { frames: k["frames"]!, stalls: k["stalls"]! };
  rows.push(row);
  console.log(JSON.stringify(row));
  writeFileSync(`${out}/soak-${game}.json`, JSON.stringify({ rows, errors: [...new Set(errors)].slice(0, 5) }, null, 1));
}
writeFileSync(`${out}/soak-${game}-end.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
console.log("errors:", [...new Set(errors)].slice(0, 5));
await stop();
