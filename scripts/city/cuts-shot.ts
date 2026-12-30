// Pictures of cuts.html as a phone shows it: bun scripts/city/cuts-shot.ts <folder>  (on this PC through pics.sh)
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const [folder = "."] = process.argv.slice(2), port = 5436, dbg = 9296, here = process.platform === "win32";
const v = await createServer({ configFile: false, plugins: [crowd], root: at("."), publicDir: at("../../public"), resolve: { alias: { "@": at("../../src") } }, server: { host: "127.0.0.1", port, strictPort: true, fs: { strict: false }, hmr: false }, cacheDir: `${tmpdir()}/vite-city-${port}`, logLevel: "error" });
await v.listen();
const c = spawn(here ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome", ["--headless=new", "--mute-audio", "--no-first-run", "--hide-scrollbars", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/chrome-cuts`, "about:blank"], { stdio: "ignore" });
let tab: { webSocketDebuggerUrl: string } | undefined;
for (let i = 0; i < 60 && !tab; i++) try { tab = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as never; } catch { await Bun.sleep(500); }
const ws = new WebSocket(tab!.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map<number, (x: any) => void>(); // eslint-disable-line @typescript-eslint/no-explicit-any
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m); else if (m.method === "Runtime.exceptionThrown") console.log("page:", m.params.exceptionDetails.exception?.description?.slice(0, 400)); };
const send = (method: string, params: object = {}) => new Promise<any>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params })))); // eslint-disable-line @typescript-eslint/no-explicit-any
const js = async (e: string) => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send("Runtime.enable");
await send("Page.enable");
for (const [name, w, h] of [["side", 844, 390], ["up", 390, 844]] as const) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/cuts.html?still=1&arcade=1` });
  for (let i = 0; i < 300 && !(await js("!!window.READY")); i++) await Bun.sleep(500);
  const shot = async (label: string) => { await Bun.sleep(700); writeFileSync(`${folder}/${name}-${label}.png`, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64")); };
  await shot("1-sits");
  await js("window.cuts.put('hair','afro')");
  await js("window.cuts.put('beard','full')");
  await shot("2-afro");
  await js("window.cuts.spin(2.4)");
  await shot("3-turned");
  if (name === "side") { await js("window.cuts.spin(0)"); await js("window.cuts.put('hair','rows')"); await shot("4-rows"); }
}
ws.close();
if (here) spawnSync("taskkill", ["/F", "/T", "/PID", String(c.pid)]);
else c.kill();
await v.close();
process.exit(0);
