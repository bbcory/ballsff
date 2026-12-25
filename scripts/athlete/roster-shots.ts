// Team sheets, one page after another: bun scripts/athlete/roster-shots.ts "sport=nba&team=DEN" "sport=nfl&team=KC&shot=head" ...
// (or a whole address of another lab page: "football/field.html?w=844&h=390"). Run it through heavy.sh. Pictures go to source/shots.
// The server lives inside this script and its browser is closed with it: when it is done, after three minutes, when whoever
// started it is gone, or when its turn in the queue is over. Killed outright, the next run closes the browser it left.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const list = process.argv.slice(2);
const port = 5291;
const left = `${tmpdir()}/bb-roster-browser.pid`;
if (existsSync(left)) Bun.spawnSync(["taskkill", "/F", "/T", "/FI", "IMAGENAME eq chrome.exe", "/PID", readFileSync(left, "utf8")], { stdout: "ignore", stderr: "ignore" });
const turn = () => { try { return readFileSync("../../.heavy/who", "utf8"); } catch { return ""; } };
const mine = turn(), boss = process.ppid;
const lab = await createServer({ configFile: "scripts/athlete/vite.lab.config.ts", server: { port, strictPort: true }, logLevel: "error", optimizeDeps: { entries: ["roster.html"] } });
await lab.listen();
let chrome: ReturnType<typeof Bun.spawn> | undefined, dir = "";
const stop = async (why: string, code: number) => {
  if (why) console.log("stopped:", why);
  if (chrome) (Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" }), await chrome.exited);
  try {
    rmSync(left, { force: true });
    if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go of it */
  }
  process.exit(code);
};
const t00 = Date.now();
setInterval(() => {
  let alive = true;
  try { process.kill(boss, 0); } catch { alive = false; }
  const why = Date.now() - t00 > 180000 ? "three minutes are up" : !alive ? "whoever started it is gone" : turn() !== mine ? "its turn in the queue is over" : "";
  if (why) void stop(why, 1);
}, 1000);
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => void stop(s, 1));
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${port}/roster.html`).then((r) => r.ok, () => false)) break; else await Bun.sleep(250);
const dbg = 9850 + Math.floor(Math.random() * 100);
dir = `${tmpdir()}/bb-roster-${dbg}`;
chrome = Bun.spawn([process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
writeFileSync(left, String(chrome.pid));
for (let i = 0; i < 60; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
const one = async (args: string) => {
  const t0 = Date.now();
  const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/${args.includes("?") ? args : `roster.html?${args}`}&arcade=1`)}`, { method: "PUT" })).json()) as { id: string; webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (v: any) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result);
    else if (m.method === "Runtime.exceptionThrown") console.log("  error:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400));
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  await call("Runtime.enable");
  let end = "";
  while (!end && Date.now() - t0 < 55000) {
    await Bun.sleep(300);
    const r = await call("Runtime.evaluate", { expression: "document.title==='done'?'done, '+window.TRIS+' triangles each':''" });
    end = r?.result?.value ?? "";
  }
  console.log(args, end || "TIMED OUT", `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await fetch(`http://127.0.0.1:${dbg}/json/close/${page.id}`);
};
for (const a of list) await one(a);
await stop("", 0);
