// Park with friends, a look: a pass whose arm begins on a phone at once, with the ball leaving his hands only when the game's
// word comes (net/park-kit.ts EARLY), and one that is taken back (the word never comes).
// Staged on the one-phone Park page: the arm is started by hand, the real pass is made WAIT steps later and its own arm held back.
//   bash pics.sh bun scripts/park/pass-shoot.ts
// Pictures go to BB Players/source/shots/park-online/early. Its own server and browser, both gone when it ends.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const out = "../../source/shots/park-online/early", dbg = 9810 + Math.floor(Math.random() * 50), dir = `${tmpdir()}/bb-park-early-${dbg}`;
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/park/vite.config.ts", server: { port: 5800 + Math.floor(Math.random() * 90), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  await Promise.race([lab.close(), Bun.sleep(3000)]);
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go */ }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), 270_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (v: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") console.log("page error:", String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 300));
};
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const ask = async (expression: string) => {
  const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  return r?.result?.value ?? r?.exceptionDetails?.exception?.description ?? r;
};
await call("Runtime.enable");
await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
// (The first load can come while the test server is still putting its parts together: then once more.)
for (let go = 0; go < 3; go++) {
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/play.html?three=sunday&seed=5&arcade=1` });
  for (let i = 0; i < 300; i++) if (await ask("(!!window.__hoop && __hoop.phase === 'live' && !__hoop.park?.check && __hoop.n > 120) || /went wrong/.test(document.body.innerText)")) break; else await Bun.sleep(100);
  if (await ask("!!window.__hoop")) break;
  await Bun.sleep(4000);
}
if (!(await ask("!!window.__hoop"))) await stop("the page never came up: " + String(await ask("document.body.innerText.slice(0, 200)")));
// Until his team has the ball in play.
for (let i = 0; i < 900; i++) if (await ask("__hoop.phase === 'live' && !__hoop.park?.check && __park.manOf(0)?.side === 0")) break; else await Bun.sleep(100);
// For each wait (steps the ball stays in his hands after the arm begins; -1 = the pass never comes, the arm is taken back):
for (const WAIT of [0, 9, 18, 27, -1]) {
  for (let i = 0; i < 900; i++) if (await ask("__hoop.phase === 'live' && !__hoop.park?.check && __park.manOf(0)?.side === 0 && __hoop.ball.state === 'held'")) break; else await Bun.sleep(100);
  console.log(`wait ${WAIT}: staged:`, await ask(`(() => { const g = __park, s = __hoop, me = g.manOf(0); if (!me) return 'no man';
    for (const e of s.ents) if (e !== me && e.side !== me.side && Math.hypot(e.x - 25, e.y - 25) < 9) e.y -= 9;
    Object.assign(me, { x: 25, y: 25, vx: 0, vy: 0, act: 'idle', shot: null, mv: 0, stun: 0 }); Object.assign(s.ball, { state: 'held', holder: me.i, fl: null }); if (s.park) s.park.clear = true;
    const to = s.passTarget(me); if (!to) return 'nobody to pass to';
    if (!window.__push) { window.__push = s.events.push.bind(s.events); s.events.push = (ev) => (ev.k === 'pass' && ev.e === window.__me?.i && window.__mute ? s.events.length : window.__push(ev)); }
    window.__n0 = s.n; window.__me = me; window.__left = -1; window.__mute = true;
    window.__push({ k: 'pass', n: s.n, e: me.i, to: to.i });
    if (${WAIT} >= 0) { const iv = setInterval(() => { if (s.n - __n0 >= ${WAIT}) { g.pass(0, to.i); window.__left = s.n - __n0; clearInterval(iv); } }, 2); }
    return 'arm begun at step ' + s.n + ' to man ' + to.i; })()`));
  const got: string[] = [];
  for (let i = 0; i < 16; i++) {
    const n = Number(await ask("__hoop.n - __n0"));
    const shot = await call("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    writeFileSync(`${out}/pass-wait${WAIT < 0 ? "never" : String(WAIT).padStart(2, "0")}-${String(i).padStart(2, "0")}-step${String(n).padStart(3, "0")}.jpg`, Buffer.from(shot.data, "base64"));
    got.push(`${n}${await ask("__hoop.ball.state === 'held' && __hoop.ball.holder === __me.i ? 'h' : '-'")}`);
    if (n > Math.max(WAIT, 0) + 34) break;
  }
  console.log(`  the ball left his hands at step ${await ask("window.__left")} | pictures at steps (h = still in his hands): ${got.join(" ")}`);
  await ask("window.__mute = false");
  await Bun.sleep(1500);
}
await stop();
