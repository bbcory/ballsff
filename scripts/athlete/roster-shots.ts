// Several team sheets at once, two pages at a time: bun scripts/athlete/roster-shots.ts "sport=nba&team=DEN" "sport=nfl&team=KC&shot=head" ...
// Starts the lab's server for itself (or uses LAB=port), waits for each page to say it is done; pictures go to source/shots.
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
const list = process.argv.slice(2);
const own = !process.env["LAB"];
const port = Number(process.env["LAB"] ?? 5291);
const lab = own ? Bun.spawn(["bun", "x", "vite", "--config", "scripts/athlete/vite.lab.config.ts", "--port", String(port), "--strictPort"], { stdout: "ignore", stderr: "ignore" }) : null;
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${port}/roster.html`).then((r) => r.ok, () => false)) break; else await Bun.sleep(250);
const dbg = 9850 + Math.floor(Math.random() * 100);
const dir = `${tmpdir()}/bb-roster-${dbg}`;
const chrome = Bun.spawn([process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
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
const todo = [...list];
await Promise.all([0, 1].map(async () => { while (todo.length) await one(todo.shift()!); }));
chrome.kill();
lab?.kill();
await chrome.exited;
try {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
} catch {
  /* still letting go of it */
}
process.exit(0);
