// Crash rounds on GitHub's machines: City > game > City five times on one page (the career test page, a fresh made-up
// career each time). Nothing but 127.0.0.1 is reached.   PW=<playwright> ENGINE=chrome? bun gate.ts <build> <public> <out> [rounds]
import { mkdirSync } from "node:fs";
import { freemem, totalmem } from "node:os";
import { execSync } from "node:child_process";
const { webkit, chromium } = await import(process.env["PW"]!);
const [dist, pub, out, rounds = "5"] = process.argv.slice(2);
const CHROME = process.env.ENGINE === "chrome";
const count = () => {
  const G = WebGL2RenderingContext.prototype as any, w = window as any;
  // Bytes a pixel, by the inside format (0x8058 RGBA8, 0x881A RGBA16F, 0x8814 RGBA32F, depth 24/32, one and two channels ...).
  const PX: Record<number, number> = { 0x8058: 4, 0x8c43: 4, 0x8051: 3, 0x8c41: 3, 0x881a: 8, 0x8814: 16, 0x881b: 6, 0x8815: 12, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x822e: 4, 0x8230: 8, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x8d62: 2, 0x8056: 2, 0x8057: 2, 0x8c3a: 4, 0x8c3d: 4, 0x8059: 4, 0x1908: 4, 0x1907: 3, 0x1909: 1, 0x1906: 1, 0x190a: 2, 0x1902: 4, 0x84f9: 4 };
  const NAMES: Record<number, string> = { 0x8058: "RGBA8", 0x8c43: "SRGB8_A8", 0x881a: "RGBA16F", 0x8814: "RGBA32F", 0x8229: "R8", 0x822b: "RG8", 0x822d: "R16F", 0x822f: "RG16F", 0x81a6: "DEPTH24", 0x8cac: "DEPTH32F", 0x88f0: "DEPTH24_STENCIL8", 0x8c3a: "R11F_G11F_B10F" };
  type T = { kind: "picture" | "3D" | "target" | "shapes"; bytes: Map<string, number>; size: string; mip?: boolean };
  let cur: any = null; const live = new Map<object, T>(), bound = new Map<string, object | null>();
  let unit = 0, peak = 0, odd = 0;
  const sum = () => { let n = 0; for (const t of live.values()) { let b = 0; for (const v of t.bytes.values()) b += v; n += b * (t.mip ? 4 / 3 : 1); } return n; };
  const note = (o: object | null | undefined, kind: T["kind"], key: string, bytes: number, size: string) => {
    if (!o) return;
    const t: any = live.get(o) ?? { kind, bytes: new Map(), size }; t.canvas = cur;
    if (kind === "target" || kind === "3D") t.kind = kind;
    if (key.startsWith("0:") || !t.size) t.size = size;
    t.bytes.set(key, bytes); live.set(o, t);
    peak = Math.max(peak, sum());
  };
  const hook = (fn: string, before: (...a: any[]) => void) => { const was = G[fn]; G[fn] = function (...a: any[]) { cur = this.canvas; try { before.apply(this, a); } catch { odd++; } return was.apply(this, a); }; };
  const face = (target: number) => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target);
  const tex = (target: number) => bound.get(`${unit}:${face(target)}`);
  const px = (f: number) => PX[f] ?? (odd++, 4);
  const fmt = (f: number) => NAMES[f] ?? "0x" + f.toString(16);
  hook("activeTexture", (u: number) => { unit = u; });
  hook("bindTexture", (t: number, o: object) => { bound.set(`${unit}:${t}`, o); });
  hook("bindRenderbuffer", (_t: number, o: object) => { bound.set("rb", o); });
  hook("bindBuffer", (t: number, o: object) => { bound.set("buf:" + t, o); });
  hook("texImage2D", (...a: any[]) => { const [target, level, f] = a, wh = a.length >= 9 ? [a[3], a[4]] : [a[5].width ?? a[5].videoWidth ?? 0, a[5].height ?? a[5].videoHeight ?? 0]; note(tex(target), "picture", `${level}:${target}`, wh[0] * wh[1] * px(f), `${wh[0]}x${wh[1]} ${fmt(f)}`); });
  hook("texImage3D", (target: number, level: number, f: number, W: number, H: number, D: number) => note(tex(target), "3D", `${level}:${target}`, W * H * D * px(f), `${W}x${H}x${D} ${fmt(f)}`));
  const levels = (n: number, W: number, H: number, D: number, shrink: boolean) => { let s = 0; for (let l = 0; l < n; l++) s += Math.max(1, W >> l) * Math.max(1, H >> l) * (shrink ? Math.max(1, D >> l) : D); return s; };
  hook("texStorage2D", (target: number, n: number, f: number, W: number, H: number) => note(tex(target), "picture", "0:all", levels(n, W, H, 1, false) * (target === 0x8513 ? 6 : 1) * px(f), `${W}x${H} ${fmt(f)}`));
  hook("texStorage3D", (target: number, n: number, f: number, W: number, H: number, D: number) => note(tex(target), "3D", "0:all", levels(n, W, H, D, target === 0x806f) * px(f), `${W}x${H}x${D} ${fmt(f)}`));
  hook("generateMipmap", (target: number) => { const t = live.get(tex(target)!); if (t && !t.bytes.has("0:all")) t.mip = true; });
  hook("framebufferTexture2D", (_f: number, _a: number, _t: number, o: object) => { const t = o && live.get(o); if (t) t.kind = "target"; });
  hook("renderbufferStorage", (_t: number, f: number, W: number, H: number) => note(bound.get("rb"), "target", "0:rb", W * H * px(f), `${W}x${H} ${fmt(f)}`));
  hook("renderbufferStorageMultisample", (_t: number, s: number, f: number, W: number, H: number) => note(bound.get("rb"), "target", "0:rb", W * H * px(f) * Math.max(1, s), `${W}x${H} ${fmt(f)} x${s}`));
  hook("bufferData", (target: number, data: any) => note(bound.get("buf:" + target), "shapes", "0:buf", typeof data === "number" ? data : (data?.byteLength ?? 0), ""));
  for (const fn of ["deleteTexture", "deleteRenderbuffer", "deleteBuffer"]) hook(fn, (o: object) => { live.delete(o); });
  const contexts: HTMLCanvasElement[] = [];
  const was = HTMLCanvasElement.prototype.getContext as any;
  (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, ...a: any[]) {
    const c = was.apply(this, a);
    if (c && String(a[0]).startsWith("webgl") && !((w.GLS ??= []) as any[]).includes(c)) w.GLS.push(c);
    if (c && String(a[0]).startsWith("webgl") && !contexts.includes(this)) { contexts.push(this); this.addEventListener("webglcontextlost", () => { for (const [o, t] of live) if ((t as any).canvas === this) live.delete(o); w.LOST = (w.LOST ?? 0) + 1; if (!w.WHY) w.WHY = { at: Math.round(performance.now() / 1000), title: document.title, step: w.TOWN?.town?.steps?.filter((x: any) => !x[0].startsWith("a piece")).at(-1)?.[0] ?? "none yet", last: performance.getEntriesByType("resource").slice(-2).map((e) => e.name.split("/").pop()) }; }); }
    return c;
  };
  w.MEMORY = () => {
    const mb = (n: number) => Math.round(n / 1048576);
    const of = (k: T["kind"]) => { let n = 0; for (const t of live.values()) if (t.kind === k) { for (const v of t.bytes.values()) n += v * (t.mip ? 4 / 3 : 1); } return mb(n); };
    const big = [...live.values()].filter((t) => t.kind !== "shapes").map((t) => ({ t, b: [...t.bytes.values()].reduce((a, b) => a + b, 0) })).sort((a, b) => b.b - a.b).slice(0, 10).map((x) => `${x.t.kind} ${x.t.size} ${mb(x.b)}`);
    return { pictures: of("picture"), three: of("3D"), targets: of("target"), shapes: of("shapes"), now: mb(sum()), peak: mb(peak), big, threeD: [...live.values()].filter((t) => t.kind === "3D").map((t) => t.size), canvases: contexts.filter((c) => c.isConnected || c.width > 1).map((c) => `${c.width}x${c.height}`), lost: w.LOST ?? 0, odd, why: w.WHY ? `lost ${w.WHY.at} s after start, title "${w.WHY.title}", last step "${w.WHY.step}", last fetched ${w.WHY.last.join(" ")}` : "" };
  };
};
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", async fetch(req) {
  const path = decodeURIComponent(new URL(req.url).pathname);
  for (const root of [dist, pub]) { const f = Bun.file(root + path); if (!path.includes("..") && (await f.exists())) return new Response(f); }
  return new Response("not found", { status: 404 });
} });
const b = CHROME ? await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }) : await webkit.launch({ headless: true });
mkdirSync(out!, { recursive: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await c.route("**/*", (r) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(count);
await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); } catch {} });
const p = await c.newPage();
// What the PC had free, sampled every second; the lowest since the last memory line.
const gb = () => (freemem() / 1073741824).toFixed(1);
let low = freemem(), lowest = freemem(), at = "start";
const T0 = Date.now(), sec = () => Math.round((Date.now() - T0) / 1000);
setInterval(() => { low = Math.min(low, freemem()); lowest = Math.min(lowest, freemem()); }, 1000);
console.log(`machine: ${process.platform}, ${(totalmem() / 1073741824).toFixed(0)} GB, free at the start ${gb()} GB`);
{ const q = await (await b.newPage()); console.log("WEBGL: " + await q.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); if (!g) return "none"; const x = g.getExtension("WEBGL_debug_renderer_info"); return x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "yes"; })); await q.close(); }
if (CHROME) {
  const bs = await b.newBrowserCDPSession();
  bs.on("Target.targetCrashed" as any, (e: any) => console.log(`CHROME SAYS: ${e.status}, code ${e.errorCode} (0x${(e.errorCode >>> 0).toString(16)}), ${sec()} s, after "${at}", free ${gb()} GB`));
  await bs.send("Target.setDiscoverTargets", { discover: true });
}
p.on("crash", () => console.log(`CRASH EVENT ${sec()} s, after "${at}", free now ${gb()} GB, lowest since the last line ${(low / 1073741824).toFixed(1)} GB, lowest of the run ${(lowest / 1073741824).toFixed(1)} GB`));
if (CHROME && process.env.SLOW) await (await c.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });
const said: string[] = [];
p.on("crash", () => { said.push("CRASH"); console.log("DIED"); });
p.on("pageerror", (e) => said.push("pageerror " + e.message.slice(0, 200)));
p.on("console", (m) => { if (/too many active|context already lost|TOWN FAILED/i.test(m.text())) console.log(`WARN ${m.text().slice(0, 200)}`); if (m.type() === "error") said.push("console " + m.text().slice(0, 160)); });
const procs = () => { try { return execSync("ps -axo rss=,command=").toString().split("\n").map((l) => l.trim()).filter((l) => /WebKit(Web|GPU)Process|com\.apple\.WebKit\.(WebContent|GPU)|type=(renderer|gpu-process)/.test(l)).map((l) => `${/GPU|gpu-process/.test(l) ? "graphics-process" : "web"}:${Math.round(Number(l.split(" ")[0]) / 1024)}`).join(" "); } catch { return "?"; } };
const mem = async (when: string) => {
  let own = 0, peak = 0, live = 0, lost = 0;
  for (const f of p.frames()) {
    const m = await f.evaluate(() => (window as any).MEMORY?.()).catch(() => null); if (m) (own += m.now), (peak += m.peak);
    const g = await f.evaluate(() => ((window as any).GLS ?? []).map((x: any) => x.isContextLost())).catch(() => []) as boolean[];
    live += g.filter((x) => !x).length; lost += g.filter((x) => x).length;
  }
  at = when;
  const free = `3D contexts ${live} live + ${lost} closed, free ${gb()} GB (lowest since last ${(low / 1073741824).toFixed(1)}), ${sec()} s`;
  low = freemem();
  console.log(`MEM ${when}: our graphics ${own} MB (peak ${peak}), ${procs()}, frames ${p.frames().length}, ${free}`);
};
const press = async (re: RegExp, wait = 60000) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: wait }); await x.click({ timeout: 60000 }); };
const buttons = () => Promise.all(p.frames().map((f) => f.evaluate(() => [...document.querySelectorAll("button")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => (e.getAttribute("aria-label") || e.textContent || "?").trim().slice(0, 30))).catch(() => []))).then((x) => x.flat().join(" | "));
const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png`, scale: "css", timeout: 240000 });
const town = async (label: string) => {
  const t0 = Date.now();
  let f: any = null;
  for (let i = 0; i < 600; i++) { f = p.frames().find((x) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).WALK).catch(() => false))) break; f = null; await p.waitForTimeout(200); }
  if (!f) throw new Error(`${label}: the town never stood`);
  console.log(`LOAD ${label}: ${((Date.now() - t0) / 1000).toFixed(1)} s to walking`);
  await p.waitForTimeout(3500);
  await walk(f, label).catch((e: any) => console.log(`WALKED ${label}: could not (${String(e.message).slice(0, 100)})`));
  return f;
};
// He really walks: a thumb pushed up on the left half, with an ordinary finger number and with one below zero (an iPhone's can be).
const walk = async (f: any, label: string) => {
  const went: string[] = [];
  for (const id of [3, -1482736651]) {
    const m = await f.evaluate(async (id: number) => {
      const w = (window as any).WALK, cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!;
      // (A made-up finger can't be captured.)
      cv.setPointerCapture = () => {};
      const say = (type: string, x: number, y: number) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y }));
      const x0 = w.x, z0 = w.z, x = window.innerWidth * 0.2, y = window.innerHeight * 0.65;
      say("pointerdown", x, y); say("pointermove", x, y - 60);
      await new Promise((r) => setTimeout(r, 2500));
      say("pointerup", x, y - 60);
      return Math.hypot(w.x - x0, w.z - z0);
    }, id);
    went.push(`finger ${id}: ${m.toFixed(1)} m`);
  }
  console.log(`WALKED ${label}: ${went.join(", ")}`);
};
const CITY = /^(Go to the City|Back to the City|City|Back to City)$/, BACK = /^(Back to the City|Back to City)$/;
try {
  await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
  await p.getByRole("button", { name: CITY }).first().waitFor({ timeout: 240000 });
  await p.waitForTimeout(2500);
  await shot("home");
  if (process.env.PROBE) {
    const seq = (process.env.PROBE || "").split("|");
    console.log(`PROBE home: ${await buttons()}`);
    for (const name of seq) {
      const x = p.getByRole("button", { name: new RegExp(name) }).first();
      await x.click({ timeout: 8000 }).catch(() => console.log(`PROBE no button ${name}`));
      await p.waitForTimeout(2500);
      console.log(`PROBE after ${name}: ${await buttons()}`);
    }
    await shot("probe"); await b.close(); srv.stop(); process.exit(0);
  }
  // (A new career first has the week's card to pick; after it the City's mark leads to the field.)
  await press(/^Decide$/);
  await press(/^Extra reps/);
  await p.waitForTimeout(2500);
  await press(CITY);
  let f = await town("first");
  await shot("city");
  await mem("in the City, first");
  for (let n = 1; n <= Number(rounds); n++) {
    await f.evaluate(() => Object.assign((window as any).WALK, { x: 17, z: -108, heading: Math.PI / 2, yaw: Math.PI / 2 }));
    await p.waitForTimeout(2000);
    await f.getByRole("button", { name: /^(Play the game|Start practice|Decide)$/ }).click({ timeout: 60000 });
    await p.waitForTimeout(3000);
    // (Game day asks first how to play it: the whole game, so the field is really built.)
    // Story scenes can stand in front of the game: skip them, answer what asks, then take the whole game, until Pause is there.
    for (let k = 0; k < 14 && !(await p.getByRole("button", { name: /^Pause$/ }).first().isVisible().catch(() => false)); k++) {
      let done = "";
      for (const name of [/^Skip the story for now/, /^Play the game/, /^Put the phone away/, /^(Continue|Done|Next|Got it|OK|Skip)/]) {
        const x = p.getByRole("button", { name }).first();
        if (await x.isVisible().catch(() => false)) { if (await x.click({ timeout: 4000 }).then(() => true, () => false)) { done = String(name); break; } }
      }
      if (!done) { const x = p.locator("button:visible"); const names = await x.allInnerTexts(); const at = names.findIndex((t) => /^Legacy/.test(t.trim())); if (at >= 0 && at + 1 < names.length) { await x.nth(at + 1).click({ timeout: 4000 }).catch(() => {}); done = names[at + 1]!.slice(0, 30); } }
      if (n === 1) console.log(`STORY step ${k}: ${done || "nothing to press"}`);
      await p.waitForTimeout(3000);
    }
    // (The game opens under its how-to card: put it away, or Pause is covered.)
    const kick = p.getByRole("button", { name: /^Kick off/ }).first();
    if (await kick.isVisible().catch(() => false)) await kick.click({ timeout: 8000 }).catch(() => console.log("NOT CLICKED Kick off"));
    await p.waitForTimeout(9000);
    if (n === 1) { await shot("practice"); console.log(`BUTTONS in practice: ${await buttons()}`); }
    await mem(`round ${n}, in the practice`);
    // (Dispatched, not tapped: the field never holds still long enough for the tool's own tap.)
    const hit = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 90000 }); await x.dispatchEvent("click"); };
    await hit(/^Pause$/);
    await p.waitForTimeout(1200);
    if (n === 1) console.log(`BUTTONS paused: ${await buttons()}`);
    if (n === 1) console.log(`PAUSED: ${await buttons()}`);
    await hit(/leave|quit|end practice|end game|exit|done for|save/i);
    await p.waitForTimeout(800);
    await p.getByRole("button", { name: /leave|quit|yes/i }).first().dispatchEvent("click", undefined, { timeout: 2000 }).catch(() => undefined);
    await p.getByRole("button", { name: BACK }).first().waitFor({ timeout: 120000 });
    await p.waitForTimeout(3000);
    await mem(`round ${n}, City closed`);
    await press(BACK);
    f = await town(`return ${n}`);
    await mem(`round ${n}, back in the City`);
  }
  await shot("back");
} catch (e) {
  console.log("STOPPED:", String((e as Error).message).slice(0, 300));
  await shot("stopped").catch(() => {});
  console.log(`BUTTONS then: ${await buttons().catch(() => "?")}`);
}
console.log(`END: ${[...new Set(said)].slice(0, 6).join(" | ") || "no crash, no error"}`);
await b.close().catch(() => {}); srv.stop(); process.exit(0);
