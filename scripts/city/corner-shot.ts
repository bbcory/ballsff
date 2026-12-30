// Takes one picture of corner.html in a browser without a screen, on GitHub (gh-run.sh) or here:
//   bun scripts/city/corner-shot.ts <day|night> <width> <height> [more of the page's own settings, as a=b&c=d]
// The numbers come out as one line, the picture as text between two marks.
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const [hour = "day", w = "844", h = "390", more = ""] = process.argv.slice(2);
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const port = 5372 + (hour === "night" ? 1 : 0) + (Number(w) < Number(h) ? 2 : 0);
const v = await createServer({ configFile: false, plugins: [crowd], root: at("."), publicDir: at("../../public"), resolve: { alias: { "@": at("../../src") } }, server: { host: "127.0.0.1", port, strictPort: true, fs: { strict: false }, hmr: false }, cacheDir: `${tmpdir()}/vite-city-${port}`, logLevel: "error" });
await v.listen();
const debug = 9230 + (port - 5372);
const c = spawn(process.env.CHROME ?? "google-chrome", ["--headless=new", "--mute-audio", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars", `--window-size=${w},${h}`, `--remote-debugging-port=${debug}`, `--user-data-dir=${tmpdir()}/chrome-city-${port}`, "about:blank"], { stdio: "ignore" });
type Tab = { webSocketDebuggerUrl: string };
type Answer = { result?: { result?: { value?: unknown }; data?: string } };
let tab: Tab | undefined;
for (let i = 0; i < 60 && !tab; i++)
  try {
    tab = (await (await fetch(`http://127.0.0.1:${debug}/json/new?about:blank`, { method: "PUT" })).json()) as Tab;
  } catch {
    await Bun.sleep(500);
  }
const ws = new WebSocket(tab!.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map<number, (x: Answer) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) wait.get(m.id)?.(m);
  else if (m.method === "Runtime.exceptionThrown") console.log("page:", (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text ?? "?").slice(0, 900));
  else if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) console.log("says:", JSON.stringify(m.params.args.map((a: { value?: unknown; description?: string }) => a.value ?? a.description)).slice(0, 900));
};
const send = (method: string, params: object = {}) => new Promise<Answer>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: Number(w), height: Number(h), deviceScaleFactor: 2, mobile: false });
await send("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('bb-arcade','1')}catch{}" });
await send("Page.navigate", { url: `http://127.0.0.1:${port}/corner.html?arcade=1&hour=${hour}&w=${w}&h=${h}${more ? "&" + more : ""}` });
let done = false;
for (let i = 0; i < 900 && !done; i++) {
  await Bun.sleep(1000);
  done = (await send("Runtime.evaluate", { expression: "document.title" })).result?.result?.value === "done";
}
console.log("NUMBERS", String((await send("Runtime.evaluate", { expression: "JSON.stringify(window.STATS||{})" })).result?.result?.value ?? "{}"));
const shot = done ? ((await send("Page.captureScreenshot", { format: "jpeg", quality: 86 })).result?.data ?? "") : "";
console.log(shot ? `PICTURE ${hour}-${w}x${h}` : "no picture");
for (let i = 0; i < shot.length; i += 2000) console.log(shot.slice(i, i + 2000));
console.log("END");
ws.close();
c.kill();
await v.close();
process.exit(shot ? 0 : 1);
