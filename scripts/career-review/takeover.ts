/**
 * The takeover button in a real basketball Career game: full and pulsing, then tapped.   bun scripts/career-review/takeover.ts <width>x<height>   (through heavy.sh)
 * Pictures: places/source/shots/takeover-<size>-ready|on.jpg
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const [size = "390x844", sport = "nba"] = process.argv.slice(2);
const [W, H] = size.split("x").map(Number) as [number, number];
const port = 5294, out = "../source/shots";
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", server: { port, strictPort: true }, logLevel: "error", optimizeDeps: { entries: ["arcade-play.html"] } });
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
setTimeout(() => void stop("four minutes are up"), 240000);
setInterval(() => { try { process.kill(boss, 0); } catch { void stop("whoever started it is gone"); } }, 1000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

async function open(query: string) {
  const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (v: any) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") console.log("  page error:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  await call("Runtime.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1.5, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/arcade-play.html?arcade=1&go=hoopcareer&mode=full&sig=1${query}` });
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
  for (let i = 0; i < 200 && !(await js("document.querySelectorAll('button').length")); i++) await Bun.sleep(300);
  await Bun.sleep(1800);
  const shot = async (name: string) => writeFileSync(`${out}/takeover-${W}x${H}-${name}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 85 })).data, "base64"));
  return { js, shot };
}
const p = await open("");
// Through whatever cards come first, until the ball is live.
for (let i = 0; i < 60 && !(await p.js("window.__hoop?.phase === 'live' && window.__hoop.n > 200")); i++) {
  await p.js("[...document.querySelectorAll('button')].find((b) => /take the floor|play|tip|start|skip|ready/i.test(b.innerText) && !/quit|leave|settings/i.test(b.innerText))?.click()");
  await Bun.sleep(700);
}
console.log("buttons:", await p.js("[...document.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.innerText).slice(0, 30)).join(' | ')"), "| step", await p.js("window.__hoop?.n"));
await p.js("window.__hoop.sigHeat = 100");
await Bun.sleep(700);
await p.shot("ready");
const where = await p.js(`(() => { const b = document.querySelector('button.cr-meter'); if (!b) return "no button"; const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  const over = [...document.querySelectorAll('button')].filter((x) => x !== b && !x.contains(b)).filter((x) => { const q = x.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map((x) => x.getAttribute('aria-label') || x.innerText);
  return JSON.stringify({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), onTop: b.contains(hit), over }); })()`);
console.log("the button:", where);
await p.js("document.querySelector('button.cr-meter')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))");
await Bun.sleep(600);
console.log("on after the tap:", await p.js("window.__hoop.sigLeft"));
await p.shot("on");
await stop();
