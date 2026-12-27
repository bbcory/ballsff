// Stills of TWO ON TWO, on GitHub (nothing runs on anybody's PC): its own server and browser, each picture printed as one line "PIC <name> <jpeg, base64>".
//   bun scripts/athlete/park/two-shoot.ts <behind|qb|ball> <stop[:me|:mate]>...     (the stops are two.tsx's)
/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServer } from "vite";
const [view = "behind", ...stops] = process.argv.slice(2);
const lab = await createServer({ configFile: "scripts/athlete/park/park.config.ts", server: { port: 5391, strictPort: false, host: "127.0.0.1" }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port, dbg = 9333;
const chrome = Bun.spawn(["google-chrome", "--headless=new", "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", `--remote-debugging-port=${dbg}`, "--user-data-dir=/tmp/two-shoot", "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
for (let i = 0; i < 100 && !(await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string }, ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") console.log("page error:", String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 300));
};
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true }))?.result?.value;
const shot = async (name: string) => console.log("PIC", name, (await call("Page.captureScreenshot", { format: "jpeg", quality: 82 })).data);
await call("Runtime.enable");
await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: false });
const url = `http://127.0.0.1:${port}/park/two.html?go=1&cam=${view}`, from = Date.now();
// (Twice: the first time the server finds out what it needs, and reloads.)
for (const wait of [60, 0]) await call("Page.navigate", { url }), await Bun.sleep(wait * 1000);
for (let i = 0; i < 300 && !(await js("!!window.sim")); i++) await Bun.sleep(1000);
console.log("up after", Math.round((Date.now() - from) / 1000), "s", await js("document.body.innerText.slice(0, 120).replace(/\\n/g, ' ')"));
await js("window.again = setInterval(() => { const b = [...document.querySelectorAll('button')].find((b) => /^Again$/i.test(b.textContent.trim())); if (b && !window.keep) b.click(); }, 500); 1");
for (const s of stops) {
  const [stop = "", who = ""] = s.split(":"), t = Date.now();
  await js(`go.stop = ${JSON.stringify(stop)}; go.for = ${JSON.stringify(who)}; go.frozen = false; window.keep = ${stop === "end"}; 1`);
  const there = stop === "end" ? "[...document.querySelectorAll('button')].some((b) => /^Again$/i.test(b.textContent.trim()))" : "go.frozen";
  while (!(await js(there)) && Date.now() - t < 240_000) await Bun.sleep(150);
  if (!(await js(there))) { console.log(s, "never came"); continue; }
  await Bun.sleep(1500);
  await shot(`${view}-${s.replace(/[: ]/g, "-")}`);
  console.log(s, Math.round((Date.now() - t) / 1000), "s", await js("JSON.stringify({ t: +sim.t.toFixed(2), passer: { does: sim.passer.does, looks: sim.passer.looks, throws: sim.passer.throws }, move: sim.move, down: document.querySelector('[role=status]')?.getAttribute('aria-label') })"));
}
chrome.kill();
await lab.close();
process.exit(0);
