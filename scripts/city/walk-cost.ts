// What a picture of the town costs while walking: draws and triangles by where they are painted, what is sent to the chip, and the page's own time.
//   bun scripts/city/walk-cost.ts <built folder> [hour=day] [slower=4] [profile]
// The graphics chip is this PC's: counts carry over to a phone, milliseconds only say "before" against "after" on the same PC.
import { tmpdir } from "node:os";
import { rmSync } from "node:fs";
import { serveTown } from "./town-build";

const [out = "", hour = "day", slower = "4", profile = ""] = process.argv.slice(2);
const PORT = Number(process.env["PORT"] ?? 5463), DBG = 9600 + Math.floor(Math.random() * 90);
const { stop } = serveTown(out, PORT);
const PROFILE = `${tmpdir()}/walk-cost-${Date.now()}`;
const chrome = Bun.spawn([process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--mute-audio", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", `--remote-debugging-port=${DBG}`, `--user-data-dir=${PROFILE}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
process.on("exit", () => chrome.kill());
/** The browser's own folder goes with it, or every run leaves one on the disk. */
const tidy = async () => {
  chrome.kill();
  await chrome.exited;
  try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 10 }); } catch { /* still held: left for Windows to clear */ }
};
for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${DBG}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const tab = (await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const waits = new Map<number, (m: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id) waits.get(m.id)?.(m.result ?? m.error);
  else if (m.method === "Runtime.exceptionThrown") console.log("  page:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
};
const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
const touch = (type: string, x = 0, y = 0) => call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
await call("Runtime.enable");
await call("Page.enable");
await call("Emulation.setDeviceMetricsOverride", { width: 874, height: 402, deviceScaleFactor: 2, mobile: true });
await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await call("Emulation.setCPUThrottlingRate", { rate: Number(slower) });
await call("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("bb-arcade","1"); (() => {
  // (three.js tells a devtools hook of every scene it makes: how many things it works through each picture.)
  const seen = window.SEEN = []; const hook = window.__THREE_DEVTOOLS__ = new EventTarget(); hook.addEventListener("observe", (e) => seen.push(e.detail));
  const C = window.COST = { frames: 0, js: 0, by: {}, sent: 0 };
  const P = WebGL2RenderingContext.prototype;
  let fb = null, vw = 0, vh = 0;
  const wrap = (k, f) => { const was = P[k]; P[k] = function (...a) { f.apply(this, a); return was.apply(this, a); }; };
  wrap("bindFramebuffer", (t, b) => { if (t !== this?.READ_FRAMEBUFFER) fb = b; });
  wrap("viewport", (x, y, w, h) => { vw = w; vh = h; });
  const add = (mode, n, times) => { const k = (fb ? "" : "screen ") + vw + "x" + vh, e = C.by[k] ??= { draws: 0, tris: 0 }; e.draws++; if (mode === 4) e.tris += (n / 3) * times; else if (mode === 5) e.tris += (n - 2) * times; };
  wrap("drawElements", (m, n) => add(m, n, 1));
  wrap("drawArrays", (m, f, n) => add(m, n, 1));
  wrap("drawElementsInstanced", (m, n, t, o, i) => add(m, n, i));
  wrap("drawArraysInstanced", (m, f, n, i) => add(m, n, i));
  for (const k of ["bufferSubData", "bufferData", "texSubImage2D", "texImage2D"]) wrap(k, (...a) => { const d = a.find((x) => x && x.byteLength); if (d) C.sent += d.byteLength; });
  const raf = window.requestAnimationFrame.bind(window);
  let last = -1;
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); C.js += performance.now() - a; if (t !== last) (C.frames++, last = t); });
})();` });
await call("Page.navigate", { url: `http://127.0.0.1:${PORT}/town.html?hour=${hour}${process.env["Q"] ?? ""}` });
const until = async (test: string, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(test)) return true; await Bun.sleep(100); } return false; };
await until("document.title === 'done'", 240000);
await Bun.sleep(2000);
const [tx, ty] = [150, 280];
const at = async () => JSON.parse(await js("(() => { const w = TOWN.town.at === 'hoops' ? WALK_HOOPS : TOWN.town.at === 'field' ? WALK_FIELD : WALK; return JSON.stringify({ t: TOWN.town.at, x: w.x, z: w.z, y: w.eye ?? w.yaw }); })()"));
const to = async (gx: number, gz: number, most: number, street = "") => { const t = Date.now(); await touch("touchStart", tx, ty); while (Date.now() - t < most) { const p = await at(); if (street && p.t === street) break; const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (!street && d < 2) break; const [fx, fz] = [Math.sin(p.y), Math.cos(p.y)]; await touch("touchMove", tx + ((dx * -fz + dz * fx) / d) * 56, ty - ((dx * fx + dz * fz) / d) * 56); await Bun.sleep(80); } await touch("touchEnd"); };
const clear = () => js("(COST.frames = 0, COST.js = 0, COST.sent = 0, COST.by = {})");
const say = async (name: string) => {
  const c = JSON.parse(await js("JSON.stringify(COST)")) as { frames: number; js: number; sent: number; by: Record<string, { draws: number; tris: number }> };
  const n = Math.max(1, c.frames), rows = Object.entries(c.by).sort((a, b) => b[1].tris - a[1].tris);
  const sum = rows.reduce((s, [, v]) => [s[0]! + v.draws / n, s[1]! + v.tris / n], [0, 0]);
  console.log(`${name} (${(await at()).t}): ${sum[0]!.toFixed(0)} draws, ${(sum[1]! / 1000).toFixed(0)}k triangles, script ${(c.js / n).toFixed(1)} ms, ${(c.sent / n / 1024).toFixed(0)} KB sent a picture, ${n} pictures`);
  console.log("    " + rows.slice(0, 7).map(([k, v]) => `${k}: ${(v.draws / n).toFixed(0)} / ${(v.tris / n / 1000).toFixed(0)}k`).join(" | "));
};
const things = () => js(`JSON.stringify(SEEN.filter((s) => s.isScene && s.children.length > 3).map((s) => { const c = { all: 0, shown: 0, meshes: 0, bones: 0, hiddenStill: 0, auto: 0 }, by = {}; const walk = (o, on) => { on = on && o.visible; c.all++; if (on) c.shown++; if (o.isMesh) c.meshes++; if (o.isBone) c.bones++; if (o.matrixAutoUpdate) c.auto++; if (!on) c.hiddenStill++; for (const k of o.children) walk(k, on); }; walk(s, true); for (const k of s.children) { let n = 0; k.traverse(() => n++); const name = (k.name || k.type) + (k.visible ? "" : " hidden"); by[name] = (by[name] || 0) + n; } return { ...c, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8) }; }))`);
const measure = async (name: string) => { await Bun.sleep(1500); await clear(); await Bun.sleep(3000); await say(name); if (process.env["SHOTS"]) require("node:fs").writeFileSync(`${process.env["SHOTS"]}-${name.replace(/ /g, "-")}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 85 })).data, "base64")); };
console.log(`${hour}, processor ${slower} times slower`);
await measure("start, standing");
console.log("  scenes: " + (await things()));
// "what": what one picture at the start draws, biggest first (what-draws.js).
if (profile === "what") {
  await Bun.sleep(30000);
  const got = JSON.parse(await js(require("node:fs").readFileSync(import.meta.dir + "/what-draws.js", "utf8")));
  console.log("draws", got.calls, "tris", got.tris, "renderer says", await js("JSON.stringify(DRAWS())"));
  const kinds = {} as Record<string, number[]>, places = {} as Record<string, number[]>;
  for (const r of got.rows) {
    const k = (kinds[r.kind] ??= [0, 0]);
    (k[0] += 1), (k[1] += r.tris);
    for (const [p, [n, lost]] of Object.entries(r.where) as [string, number[]][]) {
      const at = (places[r.kind + " · " + p] ??= [0, 0]);
      (at[0] += n), (at[1] += lost!);
    }
  }
  console.log("kind: draws, triangles", JSON.stringify(kinds));
  for (const r of got.rows.filter((q) => q.kind !== "person (skinned)").slice(0, 24)) console.log(r.tris, r.kind, r.col ?? "", r.map ?? "", r.box, "off", r.off, "tiny", r.tiny);
  for (const n of ["TW", "TP"]) console.log(n, await js(`JSON.stringify(Object.entries(window.${n}||{}).sort((a,b)=>b[1][1]-a[1][1]).slice(0,28))`));
  console.log("place: triangles, unseen");
  for (const [p, [n, lost]] of Object.entries(places).sort((a, b) => b[1][0]! - a[1][0]!)) console.log(n, lost, p);
  ws.close(); await tidy(); stop(); process.exit(0);
}
// "one": a whole picture with the chip's share (drawn and waited for, `live.one`), at the start and up the street, with the draws; pictures of both.
if (profile === "one") {
  await Bun.sleep(20000);
  const here = async (name: string) => {
    await Bun.sleep(4000);
    const got = [] as number[];
    for (let i = 0; i < 3; i++) got.push(JSON.parse(await js("JSON.stringify(live.one(150))")).onePicture);
    console.log(name, "one picture ms", JSON.stringify(got), "draws/tris", await js("JSON.stringify(DRAWS())"));
    require("node:fs").writeFileSync(`${out}-${hour}-${name}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 85 })).data, "base64"));
  };
  await here("start");
  await to(0, -20, 9000); await here("up");
  ws.close(); await tidy(); stop(); process.exit(0);
}
// "parts": on Coral Street after walking up a little, each part of a picture timed on its own (corner.ts `live.parts`).
if (profile === "parts") {
  await Bun.sleep(20000); await to(0, -20, 9000); await Bun.sleep(8000);
  console.log(await js("JSON.stringify(live.parts(150))"));
  ws.close(); await tidy(); stop(); process.exit(0);
}
// "standing": only the pictures of standing on Coral Street, after everything has arrived, by function.
if (profile === "standing") {
  await Bun.sleep(20000); await to(0, -20, 9000); await Bun.sleep(8000);
  await call("Profiler.enable"); await call("Profiler.setSamplingInterval", { interval: 300 }); await call("Profiler.start"); await clear(); await Bun.sleep(8000); await say("standing on Coral Street");
  const p = (await call("Profiler.stop")).profile;
  const self = new Map<number, number>();
  p.samples.forEach((s: number, i: number) => self.set(s, (self.get(s) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
  const kids = new Map<number, any>(p.nodes.map((n: any) => [n.id, n])), whole = new Map<string, number>(), by = new Map<string, number>();
  const name = (n: any) => `${n.callFrame.functionName || "(no name)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber + 1}`;
  for (const n of p.nodes) by.set(name(n), (by.get(name(n)) ?? 0) + (self.get(n.id) ?? 0));
  const down = (n: any, above: Set<string>): number => { const k = name(n), fresh = !above.has(k), set = fresh ? new Set(above).add(k) : above; const t = (self.get(n.id) ?? 0) + (n.children ?? []).reduce((s: number, c: number) => s + down(kids.get(c), set), 0); if (fresh) whole.set(k, (whole.get(k) ?? 0) + t); return t; };
  down(p.nodes[0], new Set());
  const list = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 34).map(([k, v]) => `    ${v.toFixed(0).padStart(6)}  ${k}`).join("\n");
  console.log("  with all they call (ms of 8000):\n" + list(whole) + "\n  itself:\n" + list(by));
  ws.close(); await tidy(); stop(); process.exit(0);
}
if (profile) { await call("Profiler.enable"); await call("Profiler.setSamplingInterval", { interval: 500 }); await call("Profiler.start"); }
await clear(); await to(0, -40, 9000); await say("walking Coral Street");
if (profile) {
  const p = (await call("Profiler.stop")).profile;
  const self = new Map<number, number>();
  p.samples.forEach((s: number, i: number) => self.set(s, (self.get(s) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
  const by = new Map<string, number>();
  for (const n of p.nodes) { const f = n.callFrame, k = `${f.functionName || "(no name)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}:${f.columnNumber}`; by.set(k, (by.get(k) ?? 0) + (self.get(n.id) ?? 0)); }
  console.log("  script, itself (ms):\n" + [...by].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `    ${v.toFixed(0).padStart(6)}  ${k}`).join("\n"));
}
await measure("Coral top");
if (process.env["SHOTS"]) console.log("    one picture ms", await js("JSON.stringify([1,2,3].map(() => JSON.parse(JSON.stringify(live.one(150))).onePicture))"));
await to(7, 60, 25000, "hoops"); await measure("Hoops Street in");
await to(8, -60, 25000); await measure("Hoops middle");
await to(21.6, -88, 12000); await measure("the Cage");
ws.close(); await tidy(); stop();
process.exit(0);
