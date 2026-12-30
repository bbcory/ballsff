// Takes the picture of cage-men.html or lot-men.html, on the PC through pics.sh or on GitHub through gh-run.sh (without a folder it prints them): bun scripts/park/cage-men-shot.ts <folder> "cage-men.html?men=1,2,3"
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const v = await createServer({ configFile: false, root: at("."), publicDir: at("../../public"), optimizeDeps: { entries: [at("./cage-men.html"), at("./lot-men.html")] }, resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") }, { find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("../athlete/no-server.ts") }, { find: /^@\//, replacement: `${at("../../src")}/` }] }, server: { host: "127.0.0.1", port: 5377, strictPort: true, fs: { strict: false } }, cacheDir: `${tmpdir()}/vite-cage-men`, logLevel: "error" });
await v.listen();
process.on("unhandledRejection", (e) => (console.log(String(e).slice(0, 600)), process.exit(1)));
const [folder, here] = [process.argv[2], process.platform === "win32"];
const c = spawn(here ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome", ["--headless=new", "--mute-audio", ...(here ? ["--no-first-run"] : ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]), "--window-size=1500,1000", "--remote-debugging-port=9237", `--user-data-dir=${tmpdir()}/chrome-cage-men`, "about:blank"], { stdio: "ignore" });
type Tab = { webSocketDebuggerUrl: string };
let tab: Tab | undefined;
for (let i = 0; i < 60 && !tab; i++) try { tab = (await (await fetch("http://127.0.0.1:9237/json/new?about:blank", { method: "PUT" })).json()) as Tab; } catch { await Bun.sleep(500); }
const ws = new WebSocket(tab!.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map<number, (x: { result?: { result?: { value?: unknown } } }) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) wait.get(m.id)?.(m);
  else if (m.method === "Runtime.exceptionThrown") console.log("page:", m.params.exceptionDetails.exception?.description?.slice(0, 500));
  else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log("says:", JSON.stringify(m.params.args.map((a: { value?: unknown; description?: string }) => a.value ?? a.description)).slice(0, 600));
};
const send = (method: string, params: object = {}) => new Promise<{ result?: { result?: { value?: unknown } } }>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
await send("Runtime.enable");
await send("Page.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('bb-arcade','1')}catch{}" });
const page = async () => { await send("Page.navigate", { url: `http://127.0.0.1:5377/${process.argv[3] ?? "cage-men.html?arcade=1"}` }); };
await page();
let shot = "";
for (let i = 0; i < (here ? 400 : 1500) && !shot; i++) { await Bun.sleep(1000); shot = String((await send("Runtime.evaluate", { expression: "window.SHEETS||''" })).result?.result?.value ?? ""); }
if (!shot) console.log("no picture");
for (const [n, one] of (shot ? shot.split("|") : []).entries()) {
  if (folder) {
    writeFileSync(`${folder}/pic${n + 1}.jpg`, Buffer.from(one.slice(one.indexOf(",") + 1), "base64"));
    continue;
  }
  console.log(`PICTURE ${/^([\w-]+):/.exec(one)?.[1] ?? n + 1}`.replace("PICTURE data", `PICTURE ${n + 1}`));
  for (let i = one.indexOf(",") + 1; i < one.length; i += 2000) console.log(one.slice(i, i + 2000));
  console.log("END");
}
ws.close();
if (here) spawnSync("taskkill", ["/F", "/T", "/PID", String(c.pid)]);
else c.kill();
await v.close();
process.exit(shot ? 0 : 1);
