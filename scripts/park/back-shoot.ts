// Park with friends, a look: a jump shot that began on a phone at once and is taken back a moment later (net/park-kit.ts EARLY).
// The drawing is the same on any phone: his man goes into the shot, and after `back` steps the shot is gone and he stands.
// Staged on the one-phone Park page, where the man and his shot can be set by hand. Through the queue:
//   bash pics.sh bun scripts/park/back-shoot.ts [steps before it is taken back = 18]
// Pictures go to BB Players/source/shots/park-online/early. Its own server and browser, both gone when it ends.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
/* eslint-disable @typescript-eslint/no-explicit-any */
const BACK = Number(process.argv[2] ?? 18);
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
setTimeout(() => void stop("time is up"), 200_000);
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
// His ball, twenty feet out, standing; then SHOOT, and after BACK steps the shot is taken back as the copy does it.
console.log("staged:", await ask(`(() => { const g = __park, s = __hoop, me = g.manOf(0); if (!me) return 'no man';
  for (const e of s.ents) if (e !== me && Math.hypot(e.x - 25, e.y - 25) < 7) e.y -= 8;
  Object.assign(me, { x: 25, y: 25, vx: 0, vy: 0, act: 'idle', shot: null, mv: 0 }); Object.assign(s.ball, { state: 'held', holder: me.i }); if (s.park) s.park.clear = true;
  g.shootDown(0); window.__n0 = s.n; window.__me = me;
  const iv = setInterval(() => { if (s.n - __n0 >= ${BACK} && me.shot && me.shot.rel < 0) { me.shot = null; me.act = 'idle'; window.__back = s.n - __n0; clearInterval(iv); } }, 2);
  return me.shot ? me.shot.kind + ' begun at step ' + s.n : 'no shot: ' + me.act + ' side ' + me.side; })()`));
const got: string[] = [];
for (let i = 0; i < 40; i++) {
  const n = Number(await ask("__hoop.n - __n0"));
  const shot = await call("Page.captureScreenshot", { format: "jpeg", quality: 82 });
  const name = `back${BACK}-${String(i).padStart(2, "0")}-step${String(n).padStart(3, "0")}.jpg`;
  writeFileSync(`${out}/${name}`, Buffer.from(shot.data, "base64"));
  got.push(`${n}${await ask("__me.shot ? 's' : '-'")}`);
  if (n > BACK + 45) break;
}
console.log(`taken back at step ${await ask("window.__back")} | pictures at steps (s = in the shot): ${got.join(" ")}`);
await stop();
