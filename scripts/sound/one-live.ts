/**
 * Both ONE ON ONEs listened to from the first ball to the next man, on the real screens: every sound with its reason, and the tape of it.
 *   bash pics.sh bun scripts/sound/one-live.ts <folder> [win loss lot]
 * win, loss: a whole game to 7 at the Cage, its end, and the first seconds of what comes after. lot: a go of four balls, its end, and the next.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { wav } from "./tape";
const [out = ".", ...only] = process.argv.slice(2), want = (k: string) => !only.length || only.includes(k);
mkdirSync(out, { recursive: true });
const dbg = 9700 + Math.floor(Math.random() * 50);
const { fileURLToPath } = await import("node:url");
const lab = await createServer({ configFile: "scripts/gameday/arcade-play.config.ts", root: fileURLToPath(new URL(".", import.meta.url)), cacheDir: `${tmpdir()}/bb-one-live`, optimizeDeps: { entries: ["one-page.html"] }, server: { port: 5860 + Math.floor(Math.random() * 25), strictPort: false }, logLevel: "error" });
await lab.listen();
const port = (lab.httpServer!.address() as { port: number }).port;
const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-one-chrome`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("time is up"), 290_000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

const SPY = `(() => { localStorage.clear(); window.__heard = []; const S = (window.T = { tape: [], n: 0 }), C = window.AudioContext, conn = AudioNode.prototype.connect;
  window.AudioContext = function (...a) { const c = new C(...a); S.n++; S.c = c; S.rate = c.sampleRate; const p = c.createScriptProcessor(8192, 2, 2);
    p.onaudioprocess = (e) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1), o = new Float32Array(l.length); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) / 2; S.tape.push([c.currentTime, o]); }; conn.call(p, c.destination); S.p = p; return c; };
  AudioNode.prototype.connect = function (to, ...a) { if (S.p && to === this.context.destination && this !== S.p) conn.call(this, S.p); return conn.call(this, to, ...a); }; })()`;
/** Written down on both: every sound with its time on the tape, every new word on the screen, and what the game said. */
const LOG = `const L = (window.L = { said: [], heard: [], words: [] }), tape = () => (T.c ? +T.c.currentTime.toFixed(3) : 0), now = () => performance.now() / 1000; let had = 0, was = "";
  setInterval(() => { for (; had < __heard.length; had++) { const c = __heard[had]; L.heard.push([+(tape() + c.at - now()).toFixed(2), c.id, +c.vol.toFixed(2)]); }
    const t = [...document.querySelectorAll(".font-display, [role=status], button")].map((x) => x.innerText?.trim()).filter((x) => x && x.length < 40).join(" | ").slice(0, 300); if (t !== was) { was = t; L.words.push([tape(), t]); } }, 30);`;
const press = (re: string) => `(() => { const b = [...document.querySelectorAll("button")].find((x) => ${re}.test(x.innerText.trim() + " " + (x.getAttribute("aria-label") ?? "") + " " + x.closest("[aria-label]")?.getAttribute("aria-label"))); if (!b) return ""; const r = b.getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`;

async function run(name: string, query: string, play: string, over: string, next: string, most: number) {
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
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description ?? "").slice(0, 200));
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const ask = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true }))?.result?.value;
  const tap = async (at: [number, number]) => { for (const type of ["touchStart", "touchEnd"]) await call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchStart" ? [{ x: at[0], y: at[1] }] : [] }); };
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const url = `http://127.0.0.1:${port}/one-page.html?${query}`;
  // (Twice: a cold server makes its parts anew in the middle of the first load.)
  await call("Page.navigate", { url });
  await Bun.sleep(9000);
  await call("Page.navigate", { url });
  await Bun.sleep(1200);
  await ask(`(() => { ${LOG} ${play} })()`);
  for (let i = 0; i < 200 && !(await ask("window.__going === true")); i++) await Bun.sleep(200);
  await tap([420, 120]);
  const t0 = Date.now();
  let ended = false;
  while (Date.now() - t0 < most * 1000) {
    await Bun.sleep(300);
    if (await ask(over)) { ended = true; break; }
  }
  await Bun.sleep(3600);
  writeFileSync(`${out}/${name}-end.png`, Buffer.from((await call("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const at = String(await ask(press(next)));
  await ask("L.words.push([+T.c.currentTime.toFixed(2), 'TAPPED NEXT'])");
  if (at) await tap(JSON.parse(at));
  await Bun.sleep(7000);
  writeFileSync(`${out}/${name}.json`, String(await ask("JSON.stringify(L)")));
  // (Every piece where its own clock says: a tape that lost one stays in step.)
  const b64 = String(await ask(`(() => { const k = Math.round(T.rate / 24000), t0 = T.tape[0][0], N = Math.ceil((T.tape.at(-1)[0] - t0 + 0.4) * 24000), o = new Int16Array(N); for (const [t, a] of T.tape) { const n0 = Math.round((t - t0) * 24000); for (let i = 0; i + k <= a.length; i += k) { let s = 0; for (let j = 0; j < k; j++) s += a[i + j]; o[n0 + i / k] = Math.max(-1, Math.min(1, s / k)) * 32767; } } let s = ""; const u = new Uint8Array(o.buffer); for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode(...u.subarray(j, j + 32768)); return btoa(s); })()`));
  const raw = Buffer.from(b64, "base64");
  writeFileSync(`${out}/${name}.wav`, wav(Float32Array.from({ length: raw.length >> 1 }, (_, i) => raw.readInt16LE(i * 2) / 32767)));
  console.log(`${name}: ${ended ? "played to its end" : "NOT ENDED"} in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${await ask("L.heard.length")} sounds, engines ${await ask("T.n")}${errors.length ? `, page errors ${[...new Set(errors)].slice(0, 2).join(" / ")}` : ""}`);
  ws.close();
}
const CAGE = `let of = null, n = 0, sc = ""; window.__stepped = (g) => { window.__going = true; const h = g.sim; if (of !== h) { of = h; n = 0; } for (; n < h.events.length; n++) { const e = h.events[n]; const who = (i) => (i === undefined || i < 0 ? "" : h.ents[i].team === 0 ? "me" : "him"); if (/^(make|miss|steal|block|down|flip|final|clock|foul|period|check|hot|fire|tip|glass|dive|reb|wall|charge)$/.test(e.k)) L.said.push([tape(), e.k + ":" + who(e.e) + ":" + (e.call ?? e.how ?? e.kind ?? "")]); } const s = h.score.join("-"); if (s !== sc) { sc = s; L.said.push([tape(), "score " + s]); } };`;
// He runs under the ball, goes up at about the right moment, runs, and cuts when the corner lunges.
const LOT = `let of = null, S0 = null, seen = 0, n = 0, pressed = false, cut = 9e9, until = 0, way = 1, legs = -1; const OFF = [0.26, 0.27, 0.34, 0.25];
  window.__drawn = (st, s) => { if (!s || !s.free || !s.me) return; window.__going = true; const w = s.free, m = s.me, b = w.ball, D = s.way ?? 1; if (s !== S0) { S0 = s; seen = 0; legs = -1; cut = 9e9; }
    for (; seen < w.events.length; seen++) L.said.push([tape(), w.events[seen].replaceAll(m.id, "me").replace(/:00-\\d+/g, ":cb")]);
    if (b && b.aim !== of && s.flying && !w.held) { of = b.aim; pressed = false; n++; L.said.push([tape(), "BALL " + s.kind + " " + b.needs + " there in " + (b.aim.t - w.t).toFixed(2)]); }
    if (!s.flying) { const e = w.events.findLastIndex((x) => x.startsWith("lunge:")); if (e >= 0 && e !== legs) { legs = e; way = -way; cut = w.t + 0.2; until = cut + 0.45; } const a = w.t >= cut && w.t < until ? way * 1.35 : 0; if (m.down <= 0 && !m.leap) s.run(Math.sin(a), Math.cos(a) * D); }
    else if (!b.loose) { const left = b.aim.t - w.t, dx = b.aim.x - m.x, dy = b.aim.y - (b.needs === "jump" ? 0.35 * D : 0) - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); if (!m.leap && m.down <= 0) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k); if (left <= OFF[n % 4] && !pressed && b.needs !== "feet") { pressed = true; s.press(b.needs === "dive" ? "dive" : "jump"); } } };`;
const END = `/next man|run it back|again/i.test(document.body.innerText)`;
// (One after the other: three pages with a court each are more than one browser draws in time.)
if (want("win")) await run("cage-won", "game=cage&thumb=good&seed=5&row=2&best=4", CAGE, END, "/next man|run it back|again/i", 75);
if (want("loss")) await run("cage-lost", "game=cage&thumb=lazy&seed=6&row=7&best=9&theirs=5", CAGE, END, "/next man|run it back|again/i", 75);
if (want("lot")) await run("lot", "game=lot&feel=B", LOT, `/\\bagain\\b/i.test(document.body.innerText)`, "/again/i", 60);
await stop();
