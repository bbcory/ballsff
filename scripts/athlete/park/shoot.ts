// Pictures of test pages, through the queue: bash heavy.sh bun scripts/athlete/park/shoot.ts "park/wear.html?..." ["park/menu.html?..=>1200x900@2=>name"]
// Its own server and its own browser, both gone when it ends (or after four minutes). A page says it is done with its title. With =>size@scale=>name it is
// photographed whole; without, it saves its own picture.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const out = "../../source/shots/park-menu", dbg = 9810 + Math.floor(Math.random() * 60), dir = `${tmpdir()}/bb-park-menu-${dbg}`;
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/athlete/park/park.config.ts", server: { port: 5600 + Math.floor(Math.random() * 300), strictPort: false }, logLevel: "error" });
await lab.listen();
// (Other chats have servers of their own: whatever port was free.)
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn([process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", ...(process.env["CHROME"] ? ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : []), `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  if (process.env["CHROME"]) chrome.kill(9); else Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited; try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go */ }
  process.exit(why ? 1 : 0);
};
const boss = process.ppid;
setTimeout(() => void stop("the time is up"), Number(process.env["STOP"] ?? 240000)); // (On GitHub, where there is no graphics card, everything takes longer: CHROME=google-chrome STOP=1500000.)
setInterval(() => { try { process.kill(boss, 0); } catch { void stop("whoever started it is gone"); } }, 1000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string }, ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
// (A page that breaks before it is done won't get done: on to the next one, others are waiting.)
let broken = false;
let id = 0; const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); else if (m.method === "Runtime.exceptionThrown") broken = true, console.log("page error:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 500)); else if (m.method === "Runtime.consoleAPICalled" && m.params.type !== "debug") console.log(m.params.type, m.params.args.map((a: any) => a.value ?? a.description).join(" ").slice(0, 900)); };
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
await call("Runtime.enable");
for (const a of process.argv.slice(2)) {
  const [url, size = "1200x900@1", name] = a.split("=>") as [string, string?, string?], [most, edge] = size.split("~"), [wh, sc] = most!.split("@"), [w, h] = wh!.split("x").map(Number);
  await call("Emulation.setDeviceMetricsOverride", { width: w, height: h || 1000, deviceScaleFactor: Number(sc ?? 1), mobile: false });
  // (What the phone keeps for itself, ~left,top,right,bottom: the page reads it as env(safe-area-inset-...).)
  const [il, it, ir, ib] = (edge ?? "0,0,0,0").split(",").map(Number); const told = await call("Emulation.setSafeAreaInsetsOverride", { insets: { left: il, top: it, right: ir, bottom: ib } }); if (edge && told?.message) console.log("page error: no margins:", told.message);
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/${url}${url.includes("?") ? "&" : "?"}arcade=1` });
  await Bun.sleep(700); let ok = false;
  broken = false; for (let i = 0; i < (process.env["CHROME"] ? 9000 : 900) && !ok && !broken; i++) { const t = (await call("Runtime.evaluate", { expression: "document.title" }))?.result?.value ?? ""; ok = /^(done|up$)/.test(t); if (t === "up") await Bun.sleep(5000);
    // (A page may ask for pictures on its way, with the title "snap:name", and goes on when it reads "snapped".)
    if (t.startsWith("snap:")) { writeFileSync(`${out}/${t.slice(5).replace(/[^\w-]/g, "")}.png`, Buffer.from((await call("Page.captureScreenshot", process.env["CHROME"] ? { format: "jpeg", quality: 82 } : { format: "png" })).data, "base64")); await call("Runtime.evaluate", { expression: "document.title = 'snapped'" }); } if (!ok) await Bun.sleep(t.startsWith("snap") ? 40 : 250); }
  // (0 high = as high as the page is.)
  if (name && !h) await call("Emulation.setDeviceMetricsOverride", { width: w, height: (await call("Runtime.evaluate", { expression: "document.querySelector('#root > div').offsetHeight" })).result.value, deviceScaleFactor: Number(sc ?? 1), mobile: false });
  if (name) { await Bun.sleep(400); writeFileSync(`${out}/${name}.png`, Buffer.from((await call("Page.captureScreenshot", process.env["CHROME"] ? { format: "jpeg", quality: 82 } : { format: "png" })).data, "base64")); }
  console.log(ok ? "done" : "NEVER FINISHED", name ?? url);
}
await stop();
