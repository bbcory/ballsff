/**
 * Somebody from the open builder has two takeovers that take turns on one meter: seen in a real game, in both sports.
 *   bun scripts/career-review/turns.ts <width>x<height> nba|nfl   (through heavy.sh)
 * Pictures: places/source/shots/turns-<sport>-<size>-1-ready|1-on|2-ready|2-on.jpg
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
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/arcade-play.html?arcade=1&mode=full&open=1${query}` });
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
  for (let i = 0; i < 200 && !(await js("document.querySelectorAll('button').length")); i++) await Bun.sleep(300);
  await Bun.sleep(1800);
  const shot = async (name: string) => writeFileSync(`${out}/turns-${sport}-${W}x${H}-${name}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 85 })).data, "base64"));
  return { js, shot };
}
const nba = sport === "nba";
const p = await open(nba ? "&go=hoopcareer" : "&go=career&pos=WR&hot=1");
const onward = () => p.js("([...document.querySelectorAll('button')].find((b) => /^(take the floor|tip|start|skip|ready|kick off|next snap|next$|continue|back in)/i.test(b.innerText.trim())) ?? document.querySelector('button.bg-primary.flex-1'))?.click()");
const name = () => p.js("document.querySelector('button.cr-meter')?.getAttribute('aria-label') ?? ''");
const tap = () => p.js("document.querySelector('button.cr-meter')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))");
if (nba) for (let i = 0; i < 60 && !(await p.js("window.__hoop?.phase === 'live' && window.__hoop.n > 200")); i++) (await onward(), await Bun.sleep(700));
const seen: string[] = [];
for (const turn of [1, 2, 3]) {
  if (nba) await p.js("window.__hoop.sigHeat = 100");
  // (Football's meter fills with a down of his: play on until it asks for a tap.)
  for (let i = 0; i < 14 && !(await name()); i++) (nba ? await Bun.sleep(300) : (await p.js("window.__go(() => false, 1)"), await Bun.sleep(500), await onward(), await Bun.sleep(900)));
  seen.push(await name());
  console.log(`turn ${turn}:`, seen.at(-1) || "no button", "|", nba ? await p.js("JSON.stringify([window.__hoop?.phase, window.__hoop?.n, window.__hoop?.sigHeat, !!window.__hoop?.career?.tap, window.__hoop?.me()?.pl.cx?.sig, [...document.querySelectorAll('button')].map((b) => b.innerText || b.className.slice(0, 20)).join(',')])") : "", await p.js("document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)"));
  if (!seen.at(-1)) break;
  await p.shot(`${turn}-ready`);
  await tap();
  await Bun.sleep(700);
  await p.shot(`${turn}-on`);
  console.log("  on:", await p.js(nba ? "window.__hoop.sigLeft + ' trips, lit ' + window.__hoop.me()?.pl.cx?.sig" : "window.__career?.hotLeft + ' snaps, lit ' + window.__career?.sig?.name"));
  // Its last trip, or its last snap: let it go out the way it does in a game.
  await p.js(nba ? "window.__hoop.sigLeft = 1" : "window.__career && (window.__career.hotLeft = 1)");
  if (nba) for (let i = 0; i < 150 && (await p.js("window.__hoop.sigLeft > 0")); i++) (await onward(), await Bun.sleep(400));
}
console.log(seen[0] && seen[1] && seen[0] !== seen[1] && seen[2] === seen[0] ? "THEY TAKE TURNS" : "NOT YET", seen.join(" / "));
await stop();
