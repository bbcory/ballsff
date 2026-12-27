// How fast the joined town opens and runs, with the processor so many times slower and a phone's window (town-build.ts makes and serves the page):
//   bun scripts/city/town-speed.ts <built folder> [slower=4] [hour=day] [wide,tall] [profile]
// It walks from Coral Street to the Cage, goes in, and says: first picture, first step, all standing, the door, pictures a second on the way, MB loaded.
// profile: where the page's time went until it stands (by function). The graphics chip is this PC's, so only the processor's share is a phone's.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { serveTown } from "./town-build";

const [out = "", slower = "4", hour = "day", ways = "wide,tall", profile = ""] = process.argv.slice(2);
const PORT = Number(process.env["PORT"] ?? 5461), DBG = 9500 + Math.floor(Math.random() * 90);
type Msg = { id?: number; result?: any; error?: any; method?: string; params?: any };
for (const way of ways.split(",")) {
  const { sent, stop } = serveTown(out, PORT);
  const chrome = Bun.spawn([process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", `--remote-debugging-port=${DBG}`, `--user-data-dir=${tmpdir()}/town-speed-${Date.now()}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
  for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${DBG}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
  const tab = (await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  // (Whatever goes wrong: its Chrome goes too, or it would hold the port.)
  process.on("exit", () => chrome.kill());
  let id = 0;
  const waits = new Map<number, (m: any) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data)) as Msg;
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") console.log("  page:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400));
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  const touch = (type: string, x = 0, y = 0) => call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  const shot = async (name: string) => (mkdirSync(`${out}-shots`, { recursive: true }), writeFileSync(`${out}-shots/${way}-${hour}-${name}.jpg`, Buffer.from((await call("Page.captureScreenshot", { format: "jpeg", quality: 80 })).data ?? "", "base64")));
  const [w, h] = way === "tall" ? [390, 844] : [844, 390];
  await call("Runtime.enable");
  await call("Page.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await call("Emulation.setCPUThrottlingRate", { rate: Number(slower) });
  // (Marks set by the page's own title: "walk" once one can walk. The first picture is the first frame after the canvas has been drawn on.)
  await call("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("bb-arcade","1"); window.MARK = {}; window.GAPS = []; (() => { const t0 = performance.now(); const mark = (k) => (MARK[k] ??= Math.round(performance.now())); let last = 0;
    new MutationObserver(() => { if (document.title === "walk" || document.title === "done") mark("walk"); if (document.title === "done") mark("done"); }).observe(document, { subtree: true, childList: true, characterData: true });
    for (const C of [window.WebGL2RenderingContext]) for (const k of ["drawElements", "drawArrays"]) { const was = C.prototype[k]; C.prototype[k] = function (...a) { if (!MARK.picture && this.getParameter(this.FRAMEBUFFER_BINDING) === null) requestAnimationFrame(() => mark("picture")); return was.apply(this, a); }; }
    const f = (t) => { if (last) GAPS.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); })();` });
  // shaders: every one, when it was asked for and how long the chip's driver took.
  if (profile === "shaders") await call("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { window.LINKS = []; const P = WebGL2RenderingContext.prototype, link = P.linkProgram, src = new WeakMap(), ss = P.shaderSource, at = P.attachShader, of = new WeakMap();
    P.shaderSource = function (s, t) { src.set(s, t); return ss.call(this, s, t); }; P.attachShader = function (p, s) { (of.get(p) ?? of.set(p, []).get(p)).push(src.get(s) ?? ""); return at.call(this, p, s); };
    P.linkProgram = function (p) { const e = this.getExtension("KHR_parallel_shader_compile"), l = { at: performance.now(), took: -1, long: (of.get(p) ?? []).join("").length, name: ((of.get(p) ?? []).join("").match(/#define SHADER_NAME (.*)/) ?? [])[1] ?? "", hint: ((of.get(p) ?? [])[1] ?? "").split("\\n").filter((x) => /^uniform|^\\s*uniform/.test(x)).slice(-4).join(" ").slice(0, 150) }; LINKS.push(l); link.call(this, p); const w = () => { if (this.getProgramParameter(p, e.COMPLETION_STATUS_KHR)) l.took = performance.now() - l.at; else setTimeout(w, 10); }; setTimeout(w, 5); }; })();` });
  if (profile && profile !== "shaders") await call("Profiler.enable"), await call("Profiler.setSamplingInterval", { interval: 1000 }), await call("Profiler.start");
  await call("Page.navigate", { url: `http://127.0.0.1:${PORT}/town.html?hour=${hour}${process.env["Q"] ?? ""}` });
  const until = async (test: string, ms: number) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(test)) return Date.now() - t; await Bun.sleep(25); } return -1; };
  await until("!!MARK.walk", 180000);
  // The first step: from the thumb down to him having moved.
  const from = await js("JSON.stringify(WALK && { x: WALK.x, z: WALK.z })");
  const [tx, ty] = way === "tall" ? [110, 640] : [150, 280];
  const t1 = await js("performance.now()");
  await touch("touchStart", tx, ty); await touch("touchMove", tx, ty - 50);
  await until(`Math.hypot(WALK.x - ${JSON.parse(from ?? '{"x":0,"z":0}').x}, WALK.z - ${JSON.parse(from ?? '{"x":0,"z":0}').z}) > 0.3`, 20000);
  const step = Math.round((await js("performance.now()")) - t1);
  await touch("touchEnd");
  await until("document.title === 'done'", 180000);
  await Bun.sleep(1500);
  if (profile === "shaders") console.log((JSON.parse(await js("JSON.stringify(LINKS)")) as { at: number; took: number; long: number; name: string; hint: string }[]).sort((a, b) => b.took - a.took).slice(0, 24).map((l) => `    ${(l.took / 1000).toFixed(2)} s  asked at ${(l.at / 1000).toFixed(1)}  ${(l.long / 1000).toFixed(0)}k  ${l.name}  ${l.hint}`).join("\n"));
  else if (profile) {
    const p = (await call("Profiler.stop")).profile as { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number }; children?: number[] }[]; samples: number[]; timeDeltas: number[] };
    const self = new Map<number, number>();
    p.samples.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
    const by = new Map<string, number>();
    for (const n of p.nodes) { const f = n.callFrame, k = `${f.functionName || "(no name)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}:${f.columnNumber}`; by.set(k, (by.get(k) ?? 0) + (self.get(n.id) ?? 0)); }
    // With everything they call: what of ours is behind it.
    const kids = new Map(p.nodes.map((n) => [n.id, n] as const)), whole = new Map<string, number>();
    const down = (n: (typeof p.nodes)[number], above: Set<string>): number => { const f = n.callFrame, k = `${f.functionName || "(no name)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}`, fresh = !above.has(k), set = fresh ? new Set(above).add(k) : above; const t = (self.get(n.id) ?? 0) + (n.children ?? []).reduce((s2, c) => s2 + down(kids.get(c)!, set), 0); if (fresh) whole.set(k, (whole.get(k) ?? 0) + t); return t; };
    down(p.nodes[0]!, new Set());
    console.log("  with all they call (ms):\n" + [...whole].filter(([k]) => /\.js:/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => `    ${v.toFixed(0).padStart(6)}  ${k}`).join("\n"));
    console.log("  where the time went (ms, itself):\n" + [...by].sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => `    ${v.toFixed(0).padStart(6)}  ${k}`).join("\n"));
  }
  const mb = () => [...sent.values()].reduce((a, b) => a + b, 0) / 1048576;
  const town = mb(), marks = JSON.parse(await js("JSON.stringify(MARK)")), files = sent.size;
  const top = [...sent].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k.split("/").pop()} ${(v / 1048576).toFixed(2)}`).join(", ");
  await shot("coral");
  const at = async () => JSON.parse(await js("(() => { const w = TOWN.town.at === 'hoops' ? WALK_HOOPS : WALK; return JSON.stringify({ t: TOWN.town.at, x: w.x, z: w.z, y: w.yaw }); })()"));
  const rate = async (name: string) => { const g = JSON.parse(await js("JSON.stringify(GAPS.splice(0))")) as number[]; if (!g.length) return; const s = [...g].sort((a, b) => a - b), sum = g.reduce((a, b) => a + b, 0); console.log(`  ${name}: ${((g.length * 1000) / sum).toFixed(0)} pictures a second, middle ${s[s.length >> 1]!.toFixed(0)} ms, 95 of 100 under ${s[Math.floor(s.length * 0.95)]!.toFixed(0)}, worst ${s.at(-1)!.toFixed(0)}`); };
  const to = async (gx: number, gz: number, most: number, test = "") => { const t = Date.now(); await touch("touchStart", tx, ty); while (Date.now() - t < most) { const p = await at(); if (test && (await js(test))) break; const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (!test && d < 2) break; const [fx, fz] = [Math.sin(p.y), Math.cos(p.y)]; await touch("touchMove", tx + ((dx * -fz + dz * fx) / d) * 56, ty - ((dx * fx + dz * fz) / d) * 56); await Bun.sleep(80); } await touch("touchEnd"); };
  console.log(`${way} ${hour}, processor ${slower} times slower: first picture ${(marks.picture / 1000).toFixed(1)} s, one can walk after ${(marks.walk / 1000).toFixed(1)} s, first step ${step} ms after the thumb, all standing after ${(marks.done / 1000).toFixed(1)} s; ${town.toFixed(1)} MB in ${files} files (${top})`);
  console.log(`  opening: ${(JSON.parse(await js("JSON.stringify(TOWN.town.steps)")) as [string, number][]).map(([k, v]) => `${(v / 1000).toFixed(1)} ${k}`).join(" | ")}`);
  await js("GAPS.length = 0");
  await to(0, -40, 9000); await rate("Coral Street");
  await to(7, 60, 25000, "TOWN.town.at === 'hoops'");
  if ((await js("TOWN.town.at")) !== "hoops") throw new Error("not in Hoops Street: the door cannot be measured"); await rate("over to Hoops Street");
  await to(8, -60, 25000); await to(21.6, -88, 12000); await rate("Hoops Street to the Cage"); await shot("cage");
  console.log(`  the court was made ready in ${await js("window.WARMED ?? 'not yet'")} ms before the tap`);
  const t2 = await js("performance.now()");
  await js("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Go in' && b.style.display !== 'none')?.click()");
  // (The court says that it loads, and stops saying it: whichever way the screen is laid over the page.)
  const loads = "[...document.querySelectorAll('div')].some((e) => !e.childElementCount && /Loading the court/.test(e.textContent))";
  if ((await until(loads, 20000)) < 0) throw new Error("the Cage did not open: " + (await js("document.querySelectorAll('.rebuild.gmd').length")));
  await until(`!(${loads})`, 90000);
  const open = Math.round((await js("performance.now()")) - t2);
  await Bun.sleep(3000); await shot("game");
  console.log(`  the Cage's door: ${(open / 1000).toFixed(1)} s until the court is there, ${(mb() - town).toFixed(1)} MB more`);
  await js("GAPS.length = 0"); await Bun.sleep(4000); await rate("in the game");
  ws.close(); chrome.kill(); stop();
}
process.exit(0);
