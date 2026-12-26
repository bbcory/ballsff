/**
 * Career builder review: a picture of the three drawn screens (builder-mock.html).
 *   bun scripts/career-review/mock.ts      (through heavy.sh), to places/source/shots/builder-mock.png
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
// `open` draws the open builder (builder-open-mock.html) instead.
const name = process.argv[2] === "open" ? "builder-open-mock" : "builder-mock", wide = process.argv[2] === "open" ? 2106 : 1274, tall = process.argv[2] === "open" ? 1840 : 896, sport = process.argv[3] ?? "";
const port = 5293, out = "../source/shots";
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/athlete/vite.career.config.ts", server: { port, strictPort: true }, logLevel: "error", optimizeDeps: { entries: [`${name}.html`] } });
await lab.listen();
const dbg = 9700 + Math.floor(Math.random() * 90), dir = `${tmpdir()}/bb-walk-${dbg}`;
const chrome = Bun.spawn([process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go of it */ }
  process.exit(why ? 1 : 0);
};
const boss = process.ppid;
setTimeout(() => void stop("ninety seconds are up"), 90000);
setInterval(() => { try { process.kill(boss, 0); } catch { void stop("whoever started it is gone"); } }, 1000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); else if (m.method === "Runtime.exceptionThrown") console.log("page error:", String(m.params.exceptionDetails.exception?.description ?? "").slice(0, 400)); };
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
await call("Runtime.enable");
await call("Emulation.setDeviceMetricsOverride", { width: wide, height: tall, deviceScaleFactor: 1.5, mobile: false });
await call("Page.navigate", { url: `http://127.0.0.1:${port}/${name}.html?arcade=1&sport=${sport}` });
for (let i = 0; i < 200 && (await call("Runtime.evaluate", { expression: "document.title" }))?.result?.value !== "up"; i++) await Bun.sleep(300);
await Bun.sleep(1500);
writeFileSync(`${out}/${name}${sport && `-${sport}`}.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
console.log("done");
await stop();
