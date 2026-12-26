// The real basketball screen with a thumb on it, photographed: bash heavy.sh bun scripts/gameday/thumb-shots.ts <folder> "m=game=>844x390" "m=career=>390x844" "m=park=>844x390"
// It does what the lesson on the screen says, twice each, and keeps a picture of every lesson, every move's name, the ring and the SCREEN button. Its own server and browser, gone after four minutes.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const out = process.argv[2]!, dbg = 9880 + Math.floor(Math.random() * 60), dir = `${tmpdir()}/bb-thumb-${dbg}`;
mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/gameday/arcade-lab/vite.config.ts", server: { port: 5900 + Math.floor(Math.random() * 90), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go */ }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), Number(process.env["SECS"] ?? 290) * 1000);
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
const ask = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
await call("Runtime.enable");
const plays = process.argv.slice(3);
for (const a of plays) {
  const [query, size = "844x390"] = a.split("=>") as [string, string?];
  const [w, h] = size.split("x").map(Number) as [number, number];
  const tag = `${new URLSearchParams(query).get("m")}-${size}`;
  await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/?${query}&arcade=1` });
  const shot = async (name: string) => writeFileSync(`${out}/${tag}-${name}.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
  // (Held upright the game lies on its side: its own left-to-right is the phone's top-to-bottom.)
  const up = h > w;
  const at = (x: number, y: number) => (up ? { x: w - y, y: x } : { x, y });
  const [W, H] = up ? [h, w] : [w, h];
  const touch = (type: string, pts: { x: number; y: number }[]) => call("Input.dispatchTouchEvent", { type, touchPoints: pts });
  const swipe = async (dx: number, dy: number, x0 = W * 0.68, y0 = H * 0.55) => {
    await touch("touchStart", [at(x0, y0)]);
    for (let i = 1; i <= 5; i++) await touch("touchMove", [at(x0 + (dx * i) / 5, y0 + (dy * i) / 5)]);
    await touch("touchEnd", []);
  };
  const seen: Record<string, number> = {};
  const end = Date.now() + Math.floor((Number(process.env["SECS"] ?? 290) - 45) * 1000 / plays.length);
  let last = "";
  let [busy, turn] = [0, 0];
  while (Date.now() < end) {
    const s = await ask(`(() => { const o = (q) => document.querySelector(q); const who = o('.nbp-who'); const r = who && who.style.opacity === '1' ? who.getBoundingClientRect() : null; const go = [...document.querySelectorAll('button')].find((b) => /^(take the floor|play|start|let's go|continue|tip off|skip|ok|got it|next)/i.test(b.textContent.trim()) && b.offsetParent) ?? [...document.querySelectorAll('button')].find((b) => /rim rattlers/i.test(b.textContent)); return { live: !!o('[data-swipes]'), lesson: o('[data-lesson]')?.dataset.lesson ?? '', name: o('.nbp-named')?.textContent ?? '', screen: !!o('[aria-label="Set a screen"]'), ring: r ? [r.x + r.width / 2, r.y + r.height / 2] : null, go: go ? go.textContent.trim() : '', said: [...document.querySelectorAll('.nbp-pop')].map((e) => e.textContent).join(' | ') }; })()`);
    if (!s?.live || /^take the floor/i.test(s.go)) {
      if (s?.go) await ask(`(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(s.go)})?.click(); })()`);
      await Bun.sleep(300);
      continue;
    }
    const keep = async (k: string) => { if (!seen[k]) await shot(k); seen[k] = (seen[k] ?? 0) + 1; };
    if (s.ring) await keep("ring");
    if (s.screen) await keep("screen");
    if (await ask("!!document.querySelector('[data-clock-rule]')")) await keep("clock-rule");
    if (/CHARGE/.test(s.said)) await keep("charge");
    if (/heavy/i.test(s.name)) await keep("heavy");
    if (s.lesson && s.lesson !== last) {
      await Bun.sleep(350);
      await keep(`lesson-${s.lesson}`);
      if (["attack", "cut", "block"].includes(s.lesson)) await swipe(0, -60);
      else if (["cross", "stay"].includes(s.lesson)) await swipe(60, 0);
      else if (s.lesson === "back") await swipe(0, 60);
      else if (s.lesson === "glass") {
        const c = (i: number) => at(W * 0.68 + 26 * Math.sin((i * Math.PI) / 5), H * 0.55 - 26 * Math.cos((i * Math.PI) / 5));
        await touch("touchStart", [c(0)]);
        for (let i = 1; i <= 11; i++) await touch("touchMove", [c(i)]);
        await touch("touchEnd", []);
        await Bun.sleep(500);
        await shot("circled");
      }
      else {
        const p = s.lesson === "pass" && s.ring ? { x: s.ring[0], y: s.ring[1] } : at(W * 0.68, H * 0.55);
        await touch("touchStart", [p]);
        await touch("touchEnd", []);
      }
      let n = "";
      for (let i = 0; i < 12 && !n; i++) (await Bun.sleep(70)), (n = await ask("document.querySelector('.nbp-named')?.textContent ?? ''"));
      if (n) await keep(`name-${n.replace(/ /g, "-").toLowerCase()}`);
    }
    // (Nothing to learn just now: he goes on playing.)
    else if (Date.now() - busy > 900) {
      busy = Date.now();
      const k = turn++ % 5;
      await (k === 0 ? swipe(0, -60) : k === 1 ? swipe(60, 0) : k === 2 ? swipe(-60, 0) : k === 3 ? swipe(0, 60) : (touch("touchStart", [at(W * 0.68, H * 0.55)]), touch("touchEnd", [])));
      await Bun.sleep(150);
      const n = await ask("document.querySelector('.nbp-named')?.textContent ?? ''");
      if (n) await keep(`name-${n.replace(/ /g, "-").toLowerCase()}`);
      if (turn % 12 === 0) await shot(`play-${turn}`);
    }
    last = s.lesson;
    await Bun.sleep(90);
  }
  await shot("end");
  console.log(tag, JSON.stringify(seen), "learned", await ask("localStorage.getItem('bb-hoop-thumb')"));
}
await stop();
