// A page of this bench on GitHub (nothing runs on anybody's PC): its own server and browser. Prints what the page says in window.lot, and each picture it saved as one line "PIC <name> <base64>".
//   bun scripts/athlete/football/away.ts <minutes> "<page>.html?<query>" [saved picture, e.g. tk/sheet]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "vite";
const [minutes = "20", page = "", ...saved] = process.argv.slice(2);
process.env["PORT"] = "5391";
const lab = await createServer({ configFile: "scripts/athlete/football/vite.config.ts", logLevel: "error" });
await lab.listen();
const dbg = 9333, chrome = Bun.spawn(["google-chrome", "--headless=new", "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", `--remote-debugging-port=${dbg}`, "--user-data-dir=/tmp/away", "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
for (let i = 0; i < 100 && !(await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const tab = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string }, ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") console.log("page error:", String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 400));
};
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true }))?.result?.value;
await call("Runtime.enable");
await call("Page.enable");
const url = `http://127.0.0.1:5391/${page}`, from = Date.now();
// (Twice: the first time the server finds out what it needs, and reloads.)
await call("Page.navigate", { url });
await Bun.sleep(45_000);
await call("Page.navigate", { url });
await Bun.sleep(3000);
while ((await js("document.title")) !== "done" && Date.now() - from < Number(minutes) * 60_000) await Bun.sleep(2000);
console.log(`${await js("document.title")} after ${Math.round((Date.now() - from) / 1000)} s`);
console.log("LOT", await js("JSON.stringify(window.lot ?? null)"));
for (const n of saved) {
  const f = `../source/football/shots/${n}.png`;
  console.log("PIC", n.replace("/", "-"), existsSync(f) ? readFileSync(f).toString("base64") : "missing");
}
chrome.kill();
await lab.close();
process.exit(0);
