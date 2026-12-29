// The City with friends, measured (BB Players/CITY-FRIENDS.md). Builds the test page, hands it out, runs a little relay between the "phones"
// (with a delay and lost messages), opens real browsers as phones, and pretend friends that only send their walk (no picture, so no load).
//   bun scripts/city/friends-run.ts <built folder> [delayMs=75] [lostIn100=2] [screens=2]
// ONLYBUILD=1 builds and stops; NOBUILD=1 uses what was built; SKIP1=1 only the real phones; RIDE=1 one pretend friend on a board (with screens=1).
// This PC, not a phone and not the real service: bytes and counts carry over, milliseconds and megabytes only say "with a friend" against "without".
import { tmpdir } from "node:os";
import { rmSync, writeFileSync } from "node:fs";
import { buildTown, serveTown } from "./town-build";
import { LegPhone, type Truth } from "./legs";

const [out = "", delay = "75", lost = "2", screens = "2"] = process.argv.slice(2);
const SHOTS = process.env["SHOTS"] ?? tmpdir();
if (!process.env["NOBUILD"]) await buildTown(out, "./friends.html");
if (process.env["ONLYBUILD"]) process.exit(0);
const PORT = 5471, WIRE = 5472;
const { stop } = serveTown(out, PORT);

// ── the relay: who listens to what, delay, loss, and what goes over each phone's line ─────────────────────────────────
type Sock = { data: { id: number; on: Set<string> }; send(s: string): void };
const socks = new Set<Sock>();
const count = new Map<number, { up: number; down: number; msgsUp: number; msgsDown: number }>();
let ids = 0, lose = 0;
const rnd = () => ((lose = (Math.imul(lose ^ 0x5bd1e995, 1540483477) >>> 0)), (lose >>> 8) % 100);
const relay = Bun.serve<{ id: number; on: Set<string> }, never>({
  port: WIRE, hostname: "127.0.0.1",
  fetch: (req, s) => (s.upgrade(req, { data: { id: ++ids, on: new Set() } }) ? undefined : new Response("wire")),
  websocket: {
    open: (ws) => void (socks.add(ws as unknown as Sock), count.set(ws.data.id, { up: 0, down: 0, msgsUp: 0, msgsDown: 0 })),
    close: (ws) => void socks.delete(ws as unknown as Sock),
    message(ws, raw) {
      const text = String(raw), said = JSON.parse(text) as { join?: string; c?: string; m?: unknown };
      if (said.join) return void ws.data.on.add(said.join);
      const c = count.get(ws.data.id)!;
      c.up += text.length; c.msgsUp++;
      for (const to of socks)
        if (to !== (ws as unknown as Sock) && to.data.on.has(said.c!)) {
          // (Only the walking is lost: a lost "hello" is said again by the real link.)
          if (said.c!.endsWith("coral") && rnd() < Number(lost)) continue;
          setTimeout(() => {
            if (!socks.has(to)) return;
            to.send(JSON.stringify({ c: said.c, m: said.m }));
            const d = count.get(to.data.id)!;
            d.down += text.length; d.msgsDown++;
          }, Number(delay));
        }
    },
  },
});

// ── a pretend friend: walks and stands and turns, says his legs, hears nothing that matters ───────────────────────────
function bot(who: number, x0: number, z0: number) {
  const ws = new WebSocket(`ws://127.0.0.1:${WIRE}`);
  let timer: ReturnType<typeof setInterval> | null = null;
  ws.onopen = () => {
    ws.send(JSON.stringify({ join: "city-TEST-who" }));
    const wire = { join: () => undefined, send: (c: string, m: unknown) => ws.send(JSON.stringify({ c, m })) };
    const hello = () => wire.send("city-TEST-who", { w: who, you: { ht: 70 + who * 2, wt: 200, num: String(who), wear: WEARS[who % WEARS.length] } });
    ws.onmessage = () => undefined;
    hello();
    const again = setInterval(hello, 2000);
    const phone = new LegPhone(who, wire as never, "city-TEST-coral", 0);
    const me: Truth = { x: x0, z: z0, h: 0, p: 0, door: -1, face: 0 };
    let t = 0, last = performance.now();
    timer = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000;
      last = now; t += dt;
      // Six seconds round: walk, run in a bend, stand and turn.
      const beat = t % 9;
      if (beat < 3) (me.p = 1.8), (me.h = Math.PI / 2 * (Math.floor(t / 9) % 2 ? -1 : 1)), (me.face = me.h);
      else if (beat < 6) (me.p = 4.5), (me.h += dt * 1.6), (me.face = me.h);
      else (me.p = 0), (me.face = (me.face ?? 0) + dt * 0.6);
      me.x += Math.cos(me.h) * me.p * dt; me.z += Math.sin(me.h) * me.p * dt;
      // (He keeps near where he began: the pretend street has no walls.)
      if (Math.hypot(me.x - x0, me.z - z0) > 4) me.h = Math.atan2(z0 - me.z, x0 - me.x);
      if (process.env["RIDE"]) (me.board = true), (me.p = 0), (me.x = 2.4), (me.z = z0), (me.face = 0);
      phone.say(now, me);
    }, 33);
    ws.onclose = () => (clearInterval(again), timer && clearInterval(timer));
  };
  return { gone: () => (timer && clearInterval(timer), ws.close()) };
}
let WEARS: unknown[] = [];

// ── a real phone: a browser of its own ───────────────────────────────────────────────────────────────────────────────
const CHROME = process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
async function phoneUp(who: number) {
  const DBG = 9700 + who, PROFILE = `${tmpdir()}/friends-${Date.now()}-${who}`;
  const chrome = Bun.spawn([CHROME, "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", `--remote-debugging-port=${DBG}`, `--user-data-dir=${PROFILE}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
  process.on("exit", () => chrome.kill());
  for (let i = 0; i < 400 && !(await fetch(`http://127.0.0.1:${DBG}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
  const tab = (await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (m: any) => void>(), errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === "Inspector.targetCrashed") errors.push("PAGE CRASHED");
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  await call("Runtime.enable"); await call("Page.enable"); await call("Inspector.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await call("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("bb-arcade","1"); (() => { const D = window.DRAWN = { calls: 0, frames: 0 }; const P = WebGL2RenderingContext.prototype;
    for (const k of ["drawElements","drawArrays","drawElementsInstanced","drawArraysInstanced"]) { const was = P[k]; P[k] = function (...a) { D.calls++; return was.apply(this, a); }; }
    const f = () => { D.frames++; requestAnimationFrame(f); }; requestAnimationFrame(f); })()` });
  await call("Page.navigate", { url: `http://127.0.0.1:${PORT}/friends.html?hour=day&board=1&who=${who}&wire=ws://127.0.0.1:${WIRE}` });
  let up = false;
  for (let i = 0; i < 240 && !(up = (await js(`document.title === "friends" || document.title === "done"`)) === true && (await js(`!!window.FRIENDS`)) === true); i++) await Bun.sleep(500);
  if (!up) console.log("phone", who, "did not come up:", errors.join(" | "));
  const key = (type: string, k: string) => js(`window.dispatchEvent(new KeyboardEvent("${type}", { key: "${k}" })), 1`);
  /** The working set of this browser's page processes and graphics process, MB. */
  const ram = async () => {
    const p = Bun.spawnSync(["powershell", "-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${PROFILE.split("/").pop()}*' -and $_.CommandLine -match 'type=(renderer|gpu-process)' } | ForEach-Object { "$($_.CommandLine -match 'type=gpu-process') $($_.PrivatePageCount)" }`]);
    const r = { page: 0, gpu: 0 };
    for (const line of p.stdout.toString().trim().split(/\r?\n/)) {
      const [isGpu, n] = line.split(" ");
      r[isGpu === "True" ? "gpu" : "page"] += Number(n || 0) / 1048576;
    }
    return { page: Math.round(r.page), gpu: Math.round(r.gpu) };
  };
  return {
    who, js, call, key, errors, ram,
    async shot(name: string) {
      const s = await call("Page.captureScreenshot", { format: "jpeg", quality: 80 });
      writeFileSync(`${SHOTS}/${name}.jpg`, Buffer.from(s.data, "base64"));
    },
    async close() {
      chrome.kill(); await chrome.exited;
      try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 10 }); } catch { /* still held */ }
    },
  };
}
type Phone = Awaited<ReturnType<typeof phoneUp>>;
/** Walk (Shift) or run a key for so long. */
async function go(p: Phone, k: string, ms: number, walk = false) {
  if (walk) await p.key("keydown", "Shift");
  await p.key("keydown", k);
  await Bun.sleep(ms);
  await p.key("keyup", k);
  if (walk) await p.key("keyup", "Shift");
}
async function pictures(p: Phone, ms: number) {
  await p.js(`(window.gc?.(), DRAWN.calls = 0, DRAWN.frames = 0, FRIENDS.LOG.work = 0, FRIENDS.LOG.frames = 0, 1)`);
  await Bun.sleep(ms);
  const d = await p.js(`({ calls: DRAWN.calls, frames: DRAWN.frames, work: FRIENDS.LOG.work, ours: FRIENDS.LOG.frames })`);
  return { draws: Math.round(d.calls / d.frames), fps: Math.round((d.frames * 1000) / ms), linkMs: +(d.work / Math.max(1, d.ours)).toFixed(2) };
}

// ── 1. one phone, and pretend friends coming one at a time: memory and draws ───────────────────────────────────────────
const one = await phoneUp(1);
WEARS = [await one.js(`JSON.parse(localStorage.getItem("bb-park-outfit"))`)];
const rows: object[] = [];
const bots: ReturnType<typeof bot>[] = [];
const heap = async () => (await one.call("HeapProfiler.collectGarbage"), Math.round((await one.call("Runtime.getHeapUsage")).usedSize / 1048576));
await Bun.sleep(8000);
for (let n = 0; n <= (process.env["SKIP1"] ? -1 : process.env["RIDE"] ? 1 : 3); n++) {
  if (n) bots.push(bot(n + 1, [-6, 6, 0][n - 1]! / 3.281 * 1.5, [14, 14, 20][n - 1]! / 3.281));
  await Bun.sleep(7000);
  const p = await pictures(one, 5000);
  rows.push({ friends: n, seen: await one.js(`[...FRIENDS.friends.values()].filter(Boolean).length`), heapMB: await heap(), ...(await one.ram()), ...p });
  console.log(rows.at(-1));
  await one.shot(`friends-${n}`);
}
console.log("friends made in (ms):", await one.js(`JSON.stringify(FRIENDS.LOG.made)`));
bots.forEach((b) => b.gone());

// ── 2. real phones seeing each other ──────────────────────────────────────────────────────────────────────────────────
if (Number(screens) > 1) {
  await one.close();
  socks.clear();
  const phones: Phone[] = [];
  for (let w = 1; w <= Number(screens); w++) phones.push(await phoneUp(w));
  await Bun.sleep(8000);
  const [a, b] = phones as [Phone, Phone];
  await go(b, "ArrowLeft", 500, true);
  const from = new Map([...count].map(([k, c]) => [k, { ...c }]));
  const t0 = Date.now();
  await Promise.all([go(a, "ArrowUp", 2500, true), go(b, "ArrowUp", 2000, true)]);
  await a.shot("walk-a"); await b.shot("walk-b");
  await Promise.all([go(a, "ArrowRight", 900, true), go(b, "ArrowUp", 900)]);
  await Bun.sleep(2500);
  await a.shot("stand-a"); await b.shot("stand-b");
  await Promise.all([go(a, "ArrowDown", 2500), go(b, "ArrowDown", 2500, true)]);
  await b.key("keydown", "b"); await b.key("keyup", "b");
  await Bun.sleep(1500);
  await Promise.all([go(b, "ArrowUp", 1200), go(a, "ArrowLeft", 600, true)]);
  await a.shot("skate-a");
  await go(b, "ArrowUp", 1500);
  await a.shot("skate-a2"); await b.shot("skate-b");
  // A minute of pottering about, for the data.
  while (Date.now() - t0 < 60_000) {
    await Promise.all([go(a, "ArrowUp", 1200, true), go(b, "ArrowRight", 900)]);
    await Bun.sleep(1500);
    await Promise.all([go(a, "ArrowDown", 1200, true), go(b, "ArrowLeft", 900)]);
    await Bun.sleep(1500);
  }
  const mins = (Date.now() - t0) / 60000;
  console.log("over the line, per phone per minute:", [...count].filter(([k]) => from.has(k)).map(([k, c]) => ({ phone: k, sent: Math.round((c.msgsUp - from.get(k)!.msgsUp) / mins), heard: Math.round((c.msgsDown - from.get(k)!.msgsDown) / mins), upKB: +((c.up - from.get(k)!.up) / mins / 1024).toFixed(1), downKB: +((c.down - from.get(k)!.down) / mins / 1024).toFixed(1) })));
  // How far from where he really was each friend was drawn (feet), and against where he was one delay ago.
  const logs = await Promise.all(phones.map((p) => p.js(`FRIENDS.LOG.at.filter((e) => e.t >= ${t0})`) as Promise<{ t: number; me: [number, number]; see: [number, number, number][] }[]>));
  const at = (w: number, t: number): [number, number] | null => {
    const l = logs[w - 1]!;
    const i = l.findIndex((e) => e.t >= t);
    if (i <= 0) return null;
    const [p, q2] = [l[i - 1]!, l[i]!], k = (t - p.t) / (q2.t - p.t || 1);
    return [p.me[0] + (q2.me[0] - p.me[0]) * k, p.me[1] + (q2.me[1] - p.me[1]) * k];
  };
  const far: number[] = [], behind: number[] = [];
  const worst: { s: number; ft: number; who: number; riding: boolean; from: number[]; drawn: number[] }[] = [];
  logs.forEach((l) => l.forEach((e) => e.see.forEach(([w, x, z]) => {
    const now = at(w, e.t), then = at(w, e.t - Number(delay));
    if (now) far.push(Math.hypot(now[0] - x, now[1] - z));
    if (now && Math.hypot(now[0] - x, now[1] - z) > 5) worst.push({ s: (e.t - t0) / 1000, ft: Math.round(Math.hypot(now[0] - x, now[1] - z)), who: w, riding: !!(logs[w - 1]!.find((o) => o.t >= e.t) as { on?: boolean } | undefined)?.on, from: now.map(Math.round), drawn: [Math.round(x), Math.round(z)] });
    if (then) behind.push(Math.hypot(then[0] - x, then[1] - z));
  })));
  const mid = (a: number[], q3: number) => +(a.sort((x, y) => x - y)[Math.floor(a.length * q3)] ?? 0).toFixed(2);
  console.log("drawn this far from where he is (ft): usual", mid(far, 0.5), "95 in 100", mid(far, 0.95), "| from where he was one delay ago:", mid(behind, 0.5), mid(behind, 0.95), `(${far.length} looks)`);
  console.log("more than 5 ft off:", worst.length, JSON.stringify(worst.filter((_, i) => i % Math.ceil(worst.length / 12 || 1) === 0)));
  for (const p of phones) (console.log("phone", p.who, "errors:", p.errors.length ? p.errors.slice(0, 3) : "none"), await p.close());
} else (console.log("errors:", one.errors), await one.close());
relay.stop(true);
stop();
process.exit(0);
