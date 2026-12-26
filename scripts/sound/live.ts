/**
 * The two real screens with their real sound: what comes out of the audio engine is kept as a file, with how loud it was, whether
 * anything clipped, how many voices played, and what it cost. One browser, one server of its own, about a minute.
 *   bash pics.sh bun scripts/sound/live.ts <folder> [arcade: 1 or 0] [hoops foot duel away]
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { wav } from "./tape";
const [out = ".", arcade = "1", ...only] = process.argv.slice(2);
const dbg = 9760 + Math.floor(Math.random() * 60);
const dir = `${tmpdir()}/bb-sound-${dbg}`;
mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", server: { port: 5960 + Math.floor(Math.random() * 30), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* still letting go */
  }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), 270_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

/** Before the page's own code: everything that goes to the speaker goes to a tape too. */
const SPY = `(() => {
  performance.setResourceTimingBufferSize(8000);
  window.__heard = []; const S = (window.__snd = { voices: 0, live: 0, most: 0, tape: [], early: 0, touched: false, frames: [], ctx: 0 });
  const C = window.AudioContext;
  window.AudioContext = function (...a) { const c = new C(...a); S.ctx++; S.c = c; S.rate = c.sampleRate;
    const p = c.createScriptProcessor(4096, 2, 2); p.__tape = true;
    p.onaudioprocess = (e) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1); const o = new Float32Array(l.length); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) / 2; S.tape.push(o); };
    conn.call(p, c.destination); S.p = p; return c; };
  const conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination && S.p && this !== S.p) conn.call(this, S.p); return conn.call(this, to, ...a); };
  for (const K of [AudioBufferSourceNode, OscillatorNode]) { const st = K.prototype.start; K.prototype.start = function (...a) { S.voices++; if (!S.touched) S.early++; S.live++; S.most = Math.max(S.most, S.live); this.addEventListener("ended", () => S.live--); return st.apply(this, a); }; }
  addEventListener("pointerdown", () => (S.touched = true), true);
  let was = 0; const f = (t) => { if (was) S.frames.push(t - was); was = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
})()`;

async function run(name: string, query: string, play: string, secs: number, at = "arcade-play.html", on = port) {
  const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const waits = new Map<number, (v: any) => void>();
  const errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 300));
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const ask = async (expression: string) => {
    const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    return r?.exceptionDetails ? `failed: ${r.exceptionDetails.exception?.description?.slice(0, 200)}` : r?.result?.value;
  };
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await call("Page.navigate", { url: `http://127.0.0.1:${on}/${at}?arcade=${arcade}&${query}` });
  for (let i = 0; i < 100 && !(await ask("!!(window.__hoop || window.__btn && document.querySelector('.jp-card, canvas'))")); i++) await Bun.sleep(300);
  await Bun.sleep(1500);
  const early = await ask("__snd.voices");
  console.log(`${name}: the page is up`);
  for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: 420, y: 150 }] : [] });
  void ask(play).then((v) => String(v).startsWith("failed") && console.log(`${name}: ${v}`));
  for (let i = 0; i < secs * 2; i++) {
    await Bun.sleep(500);
    if (await ask("window.__wantTap === true && !(window.__wantTap = false)")) for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: 420, y: 90 }] : [] });
  }
  const said = await ask(`(() => { const S = __snd; const f = S.frames.slice(-900).sort((a, b) => a - b); const T = S.tape; const n = T.reduce((a, t) => a + t.length, 0);
    let top = 0, sum = 0, clip = 0; for (const t of T) for (const v of t) { const a = Math.abs(v); if (a > top) top = a; if (a >= 0.999) clip++; sum += v * v; }
    return JSON.stringify({ ctx: S.ctx, state: S.c && S.c.state, voices: S.voices, most: S.most, seconds: +(n / (S.rate || 1)).toFixed(1), top: +top.toFixed(3), clipped: clip, rmsDb: +(10 * Math.log10(sum / Math.max(1, n) + 1e-12)).toFixed(1), frameHalf: +f[f.length >> 1]?.toFixed(1), frame99: +f[Math.floor(f.length * 0.99)]?.toFixed(1), more: window.__more && !window.__more.feet ? window.__more : null }); })()`);
  const b64 = await ask(`(() => { const S = __snd, k = Math.round(S.rate / 24000); const n = S.tape.reduce((a, t) => a + t.length, 0); const o = new Int16Array(Math.floor(n / k)); let i = 0, acc = 0, m = 0; for (const t of S.tape) for (const v of t) { acc += v; if (++m === k) { o[i++] = Math.max(-32767, Math.min(32767, (acc / k) * 32767)); acc = m = 0; } } let s = ""; const u = new Uint8Array(o.buffer); for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); return btoa(s); })()`);
  if (typeof b64 === "string" && !b64.startsWith("failed")) {
    const raw = Buffer.from(b64, "base64");
    writeFileSync(`${out}/${name}.wav`, wav(Float32Array.from({ length: raw.length >> 1 }, (_, i) => raw.readInt16LE(i * 2) / 32767)));
  } else console.log(name, b64);
  writeFileSync(`${out}/${name}.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const log = await ask("window.__log2 || window.__more ? JSON.stringify(window.__log2 ?? window.__more) : null");
  if (log) writeFileSync(`${out}/${name}.json`, String(log));
  console.log(`${name}: before the first touch ${early} | ${said}${errors.length ? ` | page errors: ${[...new Set(errors)].slice(0, 3).join(" / ")}` : ""}`);
  await fetch(`http://127.0.0.1:${dbg}/json/close/${page.webSocketDebuggerUrl.split("/").at(-1)}`).catch(() => undefined);
  ws.close();
}
const tag = arcade === "1" ? "real" : "before";
// (Both at once: half the time.)
const both: Promise<void>[] = [];
if (!only.length || only.includes("hoops")) both.push(run(`${tag}-basketball`, "go=hoops&mode=game", "(async () => { for (;;) { const h = window.__hoop; if (h) h.human[0] = h.human[1] = false; await new Promise((r) => setTimeout(r, 200)); } })()", 40));
if (!only.length || only.includes("foot")) both.push(run(`${tag}-football`, "go=franchise", "window.__go(() => false, 9)", 45));
// Receiver against corner on the career screen: he flicks away from where the corner stands, then away from his hips. What the game
// said and what was heard for it, with when.
const DUEL = `(async () => { const M = window.__more = { said: [], heard: [] }; const F = {};
  const mark = (x) => { const o = x.oo; if (!o) return; const f = (F[x.__id ??= Math.random()] ??= {}); if (x.phase !== "live") return;
    if (!f.line && x.t > 0.3) { f.line = 1; x.flick(o.stance.side === 1 ? "left" : "right"); }
    if (o.hips && x.t > 1.3 && x.t - o.since > 0.2 && !f.br) { f.br = 1; x.flick(o.hips === 1 ? "left" : "right"); }
    for (let i = f.n ?? 0; i < x.events.length; i++) {} };
  let had = 0; const P = Array.prototype.push;
  const each = (x) => { mark(x); if (!x.__tap) { x.__tap = 1; const e = x.events; e.push = function (...a) { for (const w of a) if (/^(oo:|catch$|snap|inc|pass|td)/.test(w)) M.said.push([+(performance.now() / 1000).toFixed(2), w]); return P.apply(this, a); }; } };
  const t = setInterval(() => { for (; had < __heard.length; had++) { const c = __heard[had]; M.heard.push([+c.at.toFixed(2), c.id, +c.vol.toFixed(2), __snd.c ? __snd.c.state : "none"]); } }, 50);
  setTimeout(() => (window.__wantTap = true), 4000);
  await window.__go(() => false, 6, "", each); clearInterval(t); })()`;
if (only.includes("duel")) both.push(run(`${tag}-duel`, "go=career&pos=WR", DUEL, 50));
// The catch practice, played by a thumb that runs under the ball and presses at about the right moment (now and then too early). Written down: what the game said,
// what was heard, both on the tape's own clock, and which of his feet the picture has on the grass around a landing.
const AIR = `(async () => { const M = window.__more = { said: [], heard: [], feet: [] }; let S0 = null, of = null, n = 0, pressed = false, had = 0, seen = 0, near = -9; const tape = () => (__snd.c ? +__snd.c.currentTime.toFixed(3) : 0), now = () => performance.now() / 1000;
  const OFF = [0.26, 0.26, 0.32, 0.26, 0.26, 0.46]; M.words = []; let told = "", way = 0, legs = -1, cut = 9e9, until = 0, dodge = 0, turned = false;
  const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (/PERFECT|MOSS|TOUCH/.test(t) && t !== told) { told = t; M.words.push([tape(), t]); clearTimeout(window.__tw); } window.__tw && clearTimeout(window.__tw); window.__tw = setTimeout(() => (told = ""), 200); return ft.call(this, t, ...a); };
  const frame = (st, s) => { if (!s || !s.free || !s.me) return; const w = s.free, m = s.me, b = w.ball, W = s.way ?? 1;
    if (s !== S0) { S0 = s; seen = 0; }
    for (; seen < w.events.length; seen++) { const e = w.events[seen]; M.said.push([tape(), e, e.split(":")[1] === m.id ? 1 : 0]); if (e.startsWith("land:" + m.id)) near = w.t; }
    if (b && b.aim !== of && s.flying && !w.held) { of = b.aim; pressed = false; n++; M.said.push([tape(), "ball " + s.kind + " " + (b.needs ?? "") + " there in " + (b.aim.t - w.t).toFixed(2), 1]); }
    if (m.leap || w.t - near < 0.3) M.feet.push([tape(), +m.up.toFixed(2), st.feetOf(m.id)]);
    if (!s.flying) { if (s.mode === "corner" && !s.end) { const x = s.wr.x - m.x, y = s.wr.y + 2.2 - m.y, d = Math.hypot(x, y) || 1; s.run((x / d) * Math.min(1, d), (y / d) * Math.min(1, d)); } else { const c = s.carry && !s.carry.over; if (c && m.down <= 0 && !m.leap) { const e = w.events.findLastIndex((x) => x.startsWith("lunge:")); if (e >= 0 && e !== legs) { legs = e; way = way > 0 ? -1 : 1; cut = w.t + (++dodge % 3 ? 0.2 : 9); until = cut + 0.45; }
      const a = w.t >= cut && w.t < until ? way * 1.35 : 0; if (a && !turned) M.said.push([tape(), "TURN", 1]); turned = !!a; s.run(Math.sin(a), Math.cos(a) * W); } else { s.run(0, 0.95 * W); } } }
    else if (!b.loose) { const left = b.aim.t - w.t, dx = b.aim.x - m.x, dy = b.aim.y - (b.needs === "jump" ? 0.35 * W : 0) - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
      if (!m.leap && m.down <= 0) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k); if (left <= OFF[n % 6] && !pressed && b.needs !== "feet") { pressed = true; s.press(b.needs === "dive" ? "dive" : "jump"); } }
    for (; had < __heard.length; had++) { const c = __heard[had]; M.heard.push([+(tape() + c.at - now()).toFixed(3), c.id, +c.vol.toFixed(2)]); } };
  window.__drawn = frame; setTimeout(() => (window.__wantTap = true), 500); })()`;
if (only.includes("air")) for (const m of ["alone", "covered"]) both.push(run(`${tag}-air-${m}`, `go=air&mode=${m}`, AIR, 42));
if (only.includes("catch")) for (const m of ["alone", "covered", "corner"]) both.push(run(`${tag}-catch-${m}`, `go=air&mode=${m}`, AIR, 55));
if (only.includes("feel")) for (const [n, x] of [["stadium-b", "mode=covered&feel=B"], ["lot-b", "mode=covered&place=lot&feel=B"], ["lot-c", "mode=covered&place=lot&feel=C"]] as const) both.push(run(`${tag}-${n}`, `go=air&${x}`, AIR, 55));
if (only.includes("lot")) for (const m of ["covered", "corner"]) both.push(run(`${tag}-lot-${m}`, `go=air&place=lot&mode=${m}`, AIR, 50));
// The engine taken away in a real browser, twice: put to sleep behind the game's back, then closed. Is it heard again?
const AWAY = `(async () => { const nap = (n) => new Promise((r) => setTimeout(r, n)); (async () => { for (;;) { const h = window.__hoop; if (h) h.human[0] = h.human[1] = false; await nap(200); } })();
  const M = window.__more = {}; const S = __snd; await nap(9000); let v = S.voices; await S.c.suspend(); await nap(6000); M.asleep = { state: S.c.state, voicesAfter: S.voices - v };
  const was = S.c; await S.c.close(); await nap(3000); v = S.voices; M.closedFor3s = { engines: S.ctx, state: S.c.state };
  window.__wantTap = true; await nap(9000); M.afterTap = { engines: S.ctx, isNew: S.c !== was, state: S.c.state, voicesAfter: S.voices - v }; })()`;
if (only.includes("away")) both.push(run(`${tag}-away`, "go=hoops&mode=game", AWAY, 32));
// Two minutes each of the real Park and career basketball, played by a thumb. Written down beside the sound: what the game said, where the
// ball was in the picture and whether it could be seen, every dribble the picture showed (scripts/sound/explain.ts reads it).
const HOOPS = (park: boolean, fouls = false) => `(async () => { const nap = (n) => new Promise((r) => setTimeout(r, n));
  const url = (re) => performance.getEntriesByType("resource").map((r) => r.name).find((n) => re.test(n));
  const L = (window.__log2 = { said: [], ball: [], bounce: [], heard: [], words: [] }); const now = () => +(performance.now() / 1000).toFixed(3); let had = 0, seen = 0, of = null, thumb = null, was = "";
  for (let i = 0; i < 100 && !(url(/nba\\/play\\/sim\\.ts/) && url(/gameday\\/court3d\\.ts/)); i++) await nap(200);
  const S = await import(url(/nba\\/play\\/sim\\.ts/)), C = await import(url(/gameday\\/court3d\\.ts/)), B = await import(url(/nba\\/play\\/sim\\.ts/).replace("sim.ts", "bot.ts"));
  let seed = 7; const rng = { next: () => (seed = (seed * 16807) % 2147483647) / 2147483647, int: (n) => Math.floor(rng.next() * n), normal: () => Math.sqrt(-2 * Math.log(rng.next())) * Math.cos(6.283 * rng.next()) };
  let mk = (h) => new B.WholeThumb(h, 0, rng, "ordinary", "ordinary");
  if (${park}) { const T = await import(url(/park\\/game\\/game\\.ts/).replace("game.ts", "thumbs.ts")); mk = () => new T.ParkThumb(window.__park, rng, "good"); }
  const step = S.HoopSim.prototype.step; let sim = null;
  S.HoopSim.prototype.step = function () { if (this !== sim) { sim = this; thumb = mk(this); } try { thumb.press(); } catch (e) { L.err = String(e); } return step.call(this); };
  const tb = C.Court3D.prototype.takeBounces; C.Court3D.prototype.takeBounces = function () { const n = tb.call(this); if (n) L.bounce.push([now(), n]); return n; };
  const fr = C.Court3D.prototype.frame; C.Court3D.prototype.frame = function (h, ...a) { const o = fr.call(this, h, ...a); const t = now();
    if (h !== of) { of = h; seen = 0; }
    for (; seen < h.events.length; seen++) { const e = h.events[seen]; L.said.push([t, e.k, e.how ?? e.kind ?? e.v?.toFixed?.(1) ?? e.shots ?? "", e.e ?? -1, e.lost ? 1 : 0]); }
    const p = this.ballOn(), w = innerWidth, me = h.ctrl[h.offTeam === 0 ? 0 : 1];
    L.ball.push([t, +this.ball.position.y.toFixed(2), p && p[0] > 0 && p[0] < Math.max(w, innerHeight) && p[1] > 0 && p[1] < Math.max(w, innerHeight) ? 1 : 0, h.ball.state[0], h.ball.state === "held" ? h.ball.holder : -1, me, h.phase[0]]);
    for (; had < __heard.length; had++) { const c = __heard[had]; L.heard.push([+c.at.toFixed(3), c.id, +c.vol.toFixed(2)]); } return o; };
  // (A foul every nine seconds of live play, by the man on the ball: on the floor, then with a free throw, in turn. The game's own call.)
  if (${fouls}) { let k = 0; setInterval(() => { const h = of; if (!h || h.phase !== "live" || h.ball.state !== "held") return; const on = h.ents[h.ball.holder], by = h.ents[on.man]; if (by) h.whistle(on, by, k++ % 2 ? 1 : 0); }, 9000); }
  setInterval(() => { const b = [...document.querySelectorAll("button")].find((x) => /^(take the floor|tip off|start|continue|next quarter|next half|keep going|play on|let.s go|keep playing|back to|got it|skip|check in|ready)/i.test(x.innerText.trim())); if (b) { L.words.push([now(), "pressed " + b.innerText.trim().slice(0, 30)]); b.click(); }
    const x = document.body.innerText.replace(/\\s+/g, " ").slice(0, 160); if (x !== was) { was = x; } }, 700); })()`;
if (only.includes("parkhoops")) {
  const yard = await createServer({ configFile: "scripts/park/vite.config.ts", server: { port: 5930 + Math.floor(Math.random() * 25), strictPort: false }, logLevel: "error" });
  await yard.listen();
  both.push(run(`${tag}-park-hoops`, "three=sunday&seed=11", HOOPS(true), 100, "play.html", (yard.httpServer!.address() as { port: number }).port));
}
if (only.includes("fouls")) both.push(run(`${tag}-fouls`, "go=hoops&mode=game", HOOPS(false, true), 75));
if (only.includes("career")) both.push(run(`${tag}-career-hoops`, "go=hoopcareer&mode=full", HOOPS(false), 100));
await Promise.all(both);
await stop();
