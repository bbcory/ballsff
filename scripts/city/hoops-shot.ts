// The basketball part of town, pictures of both places by day and by night, on this PC in a Chrome without a window:
//   bun scripts/city/hoops-shot.ts <folder> [place=street,gym] [hour=day,night] [wide,tall] [more of the page's own settings, as a=b&c=d]
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const [out = "", places = "street,gym", hours = "day,night", ways = "wide", more = ""] = process.argv.slice(2);
if (!out) throw new Error("which folder?");
mkdirSync(out, { recursive: true });
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const port = 5391;
const v = await createServer({ configFile: false, plugins: [crowd], root: at("."), publicDir: at("../../public"), resolve: { alias: { "@": at("../../src") } }, server: { host: "127.0.0.1", port, strictPort: true, fs: { strict: false } }, logLevel: "error" });
await v.listen();
const debug = 9391;
const chrome = Bun.spawn([process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", `--remote-debugging-port=${debug}`, `--user-data-dir=${out}/profile`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${debug}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
type Answer = { result?: { value?: unknown }; data?: string };
const tab = (await (await fetch(`http://127.0.0.1:${debug}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waits = new Map<number, (a: Answer) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") console.log("page:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 900));
  else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log("says:", JSON.stringify(m.params.args.map((a: { value?: unknown; description?: string }) => a.value ?? a.description)).slice(0, 600));
};
const call = (method: string, params: object = {}) => new Promise<Answer>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true }))?.result?.value;
await call("Runtime.enable");
await call("Page.enable");
for (const place of places.split(","))
  for (const hour of hours.split(","))
    for (const way of ways.split(",")) {
      const [w, h] = way === "tall" ? [390, 844] : [844, 390];
      await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: false });
      await call("Page.navigate", { url: `http://127.0.0.1:${port}/hoops.html?arcade=1&place=${place}&hour=${hour}&w=${w}&h=${h}${more ? "&" + more : ""}` });
      let done = false;
      for (let i = 0; i < 240 && !done; i++) (await Bun.sleep(500), (done = (await js("document.title")) === "done"));
      const name = `${place}-${hour}-${way}`;
      console.log(name, done ? "" : "NOT DONE", String(await js("JSON.stringify(window.STATS||{})")));
      if (done) writeFileSync(`${out}/${name}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 86 })).data ?? "", "base64"));
    }
ws.close();
chrome.kill();
await v.close();
process.exit(0);
