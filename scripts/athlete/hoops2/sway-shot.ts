// Runs one address of the bench in a Chrome of its own without a window, on this PC's graphics card, until its title says done:
//   PORT=5341 bun scripts/athlete/hoops2/sway-shot.ts "hoops2/sway.html?find=1" [seconds, 300]
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
const [page = "", secs = "300"] = process.argv.slice(2), debug = 9400 + (process.pid % 400), profile = `${tmpdir()}/bb-sway-${debug}`;
const chrome = Bun.spawn([process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--mute-audio", "--no-first-run", "--disable-background-timer-throttling", `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
let bad = 0;
try {
  let tab: { webSocketDebuggerUrl: string } | undefined;
  for (let i = 0; i < 80 && !tab; i++) (await Bun.sleep(250), (tab = await fetch(`http://127.0.0.1:${debug}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json() as Promise<{ webSocketDebuggerUrl: string }>, () => undefined)));
  const ws = new WebSocket(tab!.webSocketDebuggerUrl), waits = new Map<number, (a: { result?: { value?: unknown } }) => void>(); let id = 0;
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") (bad++, console.log("page:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 900)));
    else if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || String(m.params.args[0]?.value).startsWith("says:"))) console.log(m.params.args.map((a: { value?: unknown; description?: string }) => a.value ?? a.description).join(" ").slice(0, 6000));
  };
  const call = (method: string, params: object = {}) => new Promise<{ result?: { value?: unknown } }>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.navigate", { url: new URL(page, `http://127.0.0.1:${process.env.PORT ?? 5341}/`).href });
  const until = Date.now() + Number(secs) * 1000; let done = false;
  while (!done && !bad && Date.now() < until) (await Bun.sleep(500), (done = (await call("Runtime.evaluate", { expression: "document.title", returnByValue: true })).result?.value === "done"));
  console.log(done ? "DONE" : "NOT DONE");
  await call("Browser.close");
} finally {
  chrome.kill();
  await chrome.exited;
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* still letting go of it */ }
}
process.exit(0);
