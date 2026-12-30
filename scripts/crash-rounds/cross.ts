// The City's streets, crossed on foot again and again in one page, as the built app has them: memory after each crossing.
//   PW=<playwright> [ENGINE=chrome] [CROSSINGS=30] bun cross.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { count } from "./count-gl";
import { reader } from "./now";
const pw = await import(process.env["PW"]!), chrome = process.env["ENGINE"] === "chrome", MOST = Number(process.env["CROSSINGS"] || 30);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = chrome ? await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--enable-precise-memory-info", "--ignore-gpu-blocklist"] }) : await pw.webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(count);
await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
// (HOUR=day|night: the whole town stands at that hour. SHOTS=1: each street is walked to its far end, with a picture on the way.)
const HOUR = process.env["HOUR"] || "", SHOTS = !!process.env["SHOTS"];
// (BLINK=1: after every arrival on Coral Street, a picture each half second for five seconds: a black screen or black people would show there.)
const BLINK = !!process.env["BLINK"], seen: { name: string; ms: number; png: string }[] = [];
if (process.env["STEPS"]) await c.addInitScript((await import("./steps")).watchSteps);
if (HOUR) await c.addInitScript((h: string) => { if (location.pathname.includes("park-town")) { const q = new URLSearchParams(location.search); q.set(/^[0-9.]+$/.test(h) ? "clock" : "hour", h); history.replaceState(null, "", `${location.pathname}?${q}`); } }, HOUR);
const p = await c.newPage();
let dead = "", errs: string[] = [];
p.on("crash", () => (dead = "PAGE DIED"));
p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
p.on("console", (m: any) => { if (/too many active|context lost|TOWN FAILED|out of memory/i.test(m.text())) console.log("WARN " + m.text().slice(0, 160)); });
const now = reader(chrome ? await b.newBrowserCDPSession() : null);
const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.click({ timeout: 60000 }); };
await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=nfl`, { timeout: 200000 });
// (WALKTIME=coral: the day is left undecided, so City opens on Coral Street.)
if (process.env["WALKTIME"] !== "coral") { await press(/^Decide$/); await press(/^Extra reps/); }
await p.waitForTimeout(2500);
const t0 = Date.now();
await press(/^(Go to the City|Back to the City|City|Back to City)$/);
let f: any = null;
for (let i = 0; i < 900; i++) { f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).TOWN).catch(() => false))) break; f = null; await p.waitForTimeout(200); }
if (!f) { console.log("SUMMARY the town never stood"); process.exit(0); }
// (From the tap on City to the first whole second in which no picture took over 50 ms.)
const smooth = await f.evaluate(() => new Promise<number>((ok) => { const began = performance.now(); let was = began, from = began; const go = () => { const n = performance.now(); if (n - was > 50) from = n; was = n; if (n - from >= 1000) return ok(n - began); if (n - began > 60000) return ok(-1); requestAnimationFrame(go); }; requestAnimationFrame(go); })).catch(() => -1);
console.log(`SUMMARY tap to the first smooth second: ${smooth < 0 ? "none within a minute of standing" : `${((Date.now() - t0) / 1000).toFixed(1)} s (${(smooth / 1000).toFixed(1)} s after the street stood)`}`);
// Where he is and stands, by the street he is in; null while a page no longer answers.
const at = async (): Promise<{ part: string; x: number; z: number; yaw: number } | null> => Promise.race([
  f.evaluate(() => { const w = window as any, part = w.TOWN.town.at, me = w.WALK; return { part, x: me.x, z: me.z, yaw: me.yaw }; }).catch(() => null),
  new Promise<null>((r) => setTimeout(() => r(null), 30000)),
]);
const thumb = (type: string, x: number, y: number) => f.evaluate(([type, x, y]: [string, number, number]) => {
  const cv = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]!;
  cv.setPointerCapture = () => {};
  cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: y }));
}, [type, x, y]).catch(() => undefined);
const size = await f.evaluate(() => ({ w: innerWidth, h: innerHeight }));
const tx = size.w * 0.2, ty = size.h * 0.65;
// Walk toward a spot until he is there, or (with `until`) until he is in that street.
const to = async (gx: number, gz: number, most: number, until = "", stop?: (q: { x: number; z: number }) => boolean) => {
  const began = Date.now();
  await thumb("pointerdown", tx, ty);
  let was: [number, number] = [1e9, 0], round = 0, side = 1, part = (await at())?.part ?? "";
  while (Date.now() - began < most && !dead) {
    const q = await at();
    if (!q || (until && q.part === until) || stop?.(q)) break;
    let dx = gx - q.x, dz = gz - q.z;
    const d = Math.hypot(dx, dz);
    if (!until && d < 3) break;
    // (Against a wall or a bench: aside for a moment.)
    if (++round % 12 === 0) { if (Math.hypot(q.x - was[0], q.z - was[1]) < 1) { side = -side; await thumb("pointermove", tx + side * 56, ty); await p.waitForTimeout(700); } was = [q.x, q.z]; }
    const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), l = d || 1;
    await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
    await p.waitForTimeout(100);
  }
  await thumb("pointerup", tx, ty);
  return (await at())?.part ?? part;
};
let peak = { web: 0, gpu: 0 };
const sample = setInterval(async () => { const m = await now(); peak = { web: Math.max(peak.web, m.web), gpu: Math.max(peak.gpu, m.gpu) }; }, 2500);
const read = async () => {
  // (GC=1: a clean-up first, so only what is really held is left.)
  if (process.env["GC"]) { await p.requestGC().catch(() => undefined); await p.waitForTimeout(2000); await p.requestGC().catch(() => undefined); await p.waitForTimeout(1000); }
  const m = await now();
  const g = await Promise.race([f.evaluate(() => { const w = window as any, mem = w.MEMORY?.(), i = w.TOWN.town.r?.info.memory; return { ours: mem?.now, peak: mem?.peak, textures: i?.textures, geometries: i?.geometries, ctx: (w.GLS ?? []).filter((x: any) => !x.isContextLost()).length, canvases: document.getElementsByTagName("canvas").length, heap: (performance as any).memory ? Math.round((performance as any).memory.usedJSHeapSize / 1048576) : -1 }; }).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 30000))]) as any;
  const top = `web ${m.web} (peak ${Math.max(peak.web, m.web)}) gpu ${m.gpu} MB`;
  peak = { web: 0, gpu: 0 };
  return g ? `${top}, ours ${g.ours} (peak ${g.peak}), ctx ${g.ctx}, tex ${g.textures}, geo ${g.geometries}, canvases ${g.canvases}${g.heap >= 0 ? `, heap ${g.heap}` : ""}` : `${top}, the page does not answer`;
};
let snapN = 0;
const walked = async (name: string, walk: () => Promise<string>) => {
  if (!process.env["SNAP"]) return walk();
  let on = true;
  const began = Date.now(), pics = (async () => { while (on && !dead) { await p.screenshot({ path: `${out}/walk-${name}-${String(snapN++).padStart(3, "0")}-at${((Date.now() - began) / 1000).toFixed(0)}s.png`, scale: "css", timeout: 30000 }).catch(() => undefined); await p.waitForTimeout(1500); } })();
  const got = await walk();
  on = false; await pics;
  console.log(`SUMMARY walk ${name}: ${((Date.now() - began) / 1000).toFixed(1)} s, now in ${got}`);
  return got;
};
const start = await at();
// (STEPS=1: the street's frames made slow until it lowers its sharpness, then let go again; every picture around each change.)
if (process.env["STEPS"]) {
  const { tellSteps } = await import("./steps");
  // (The street judges itself only with a thumb on the screen, one step each five seconds of it, and only the fifth step on changes the
  // sharpness: so the thumb stays down, without moving, through a long slow stretch.)
  await f.evaluate(() => Object.assign((window as any).__steps2, { on: true, slow: 0 }));
  await p.waitForTimeout(4000);
  await thumb("pointerdown", size.w * 0.2, size.h * 0.65);
  await f.evaluate(() => Object.assign((window as any).__steps2, { slow: 55 }));
  await p.waitForTimeout(75000);
  await thumb("pointerup", size.w * 0.2, size.h * 0.65);
  console.log(`SUMMARY steps street ladder: ${await f.evaluate(() => JSON.stringify((window as any).SHARP ?? null))}`);
  const frames = await f.evaluate(() => { const S = (window as any).__steps2; S.on = false; S.slow = 0; return S.frames; });
  tellSteps("street", frames);
  await p.screenshot({ path: `${out}/after-steps.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
}
console.log(`SUMMARY in the City after ${((Date.now() - t0) / 1000).toFixed(1)} s, in ${start?.part}: ${await read()}`);
// Coral Street > Hoops Street > Coral > the football part > Coral, and round again.
if (start && start.part !== "coral") await walked(`${start.part}-coral`, () => to(0, 45, 90000, "coral"));
// (FACES=1: Coral Street's picture before the glow: dots that are no numbers, endless or far too bright, and which material makes them.)
const faces = async (spot: string) => {
  await p.waitForTimeout(5000);
  await p.screenshot({ path: `${out}/${spot}-${HOUR}.png`, scale: "device", timeout: 60000 }).catch(() => undefined);
  const said = await f.evaluate(async () => {
    const T = (window as any).TOWN.town, r = T.r, real = r.render, orig = real.bind(r), lines: string[] = [];
    let got: any = null;
    r.render = (s: any, cam: any) => { const t = r.getRenderTarget(); if (t && s.isScene) { let n = 0; s.traverse((o: any) => o.isMesh && n++); if (!got || n > got.n) got = { s, cam, t, n }; } orig(s, cam); };
    for (let i = 0; i < 20; i++) await new Promise((ok) => requestAnimationFrame(ok));
    r.render = real;
    if (!got) return ["no picture of the street into a buffer was seen (at " + T.at + ")"];
    const t = got.t, W = t.width, H = t.height, type = t.texture.type;
    const buf: any = type === 1016 ? new Uint16Array(W * H * 4) : type === 1015 ? new Float32Array(W * H * 4) : null;
    lines.push(`at ${T.at}, buffer ${W}x${H} type ${type} samples ${t.samples}, ${got.n} meshes`);
    if (!buf) return [...lines, "the buffer holds whole numbers only: nothing endless can be in it"];
    const measure = () => {
      const was = r.getRenderTarget();
      r.setRenderTarget(t); orig(got.s, got.cam); r.readRenderTargetPixels(t, 0, 0, W, H, buf); r.setRenderTarget(was);
      let bad = 0, big = 0, set = 0;
      const where: number[] = [];
      for (let i = 0; i < buf.length; i += 4) {
        let b = false, g = false;
        for (let k = 0; k < 3; k++) { const v = buf[i + k]; if (type === 1016) { if ((v & 0x7c00) === 0x7c00) b = true; else if (v < 0x8000 && v >= 0x4800) g = true; } else if (!Number.isFinite(v)) b = true; else if (v >= 8) g = true; }
        if (b) bad++; else if (g) big++;
        if (b || g) where.push(i / 4);
        if (buf[i] || buf[i + 1] || buf[i + 2]) set++;
      }
      return { bad, big, set, where };
    };
    const base = measure();
    // (Where they are: gathered in squares of the buffer, ringed in red on the page for a second picture. A buffer's first row is the bottom one.)
    const squares = new Map<string, number>();
    for (const i of base.where) { const k = `${(i % W) >> 5},${Math.floor(i / W) >> 5}`; squares.set(k, (squares.get(k) ?? 0) + 1); }
    const spots = [...squares].sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [gx, gy] = k.split(",").map(Number) as [number, number]; return { x: Math.round(((gx * 32 + 16) / W) * innerWidth), y: Math.round((1 - (gy * 32 + 16) / H) * innerHeight), n }; });
    if (spots.length) {
      lines.push(`where (points from the left and top of ${innerWidth}x${innerHeight}, and how many dots): ${spots.slice(0, 14).map((q) => `${q.x},${q.y}:${q.n}`).join(" ")}${spots.length > 14 ? ` and ${spots.length - 14} more places` : ""}`);
      const marks = document.createElement("div");
      marks.id = "bright-marks"; marks.style.cssText = "position:fixed;inset:0;z-index:99;pointer-events:none";
      marks.innerHTML = spots.map((q) => `<i style="position:absolute;left:${q.x - 11}px;top:${q.y - 11}px;width:18px;height:18px;border:2px solid #f00;border-radius:50%"></i>`).join("");
      document.body.append(marks);
    }
    lines.push(`dots not black ${base.set} of ${W * H}; NOT A NUMBER OR ENDLESS ${base.bad}; 8 times white or more ${base.big}`);
    if (base.bad + base.big === 0) return lines;
    const mats = new Map<any, string[]>();
    got.s.traverse((o: any) => { if (o.isMesh || o.isPoints || o.isSprite) for (const m of [o.material].flat()) if (m.visible) (mats.get(m) ?? mats.set(m, []).get(m)!).push(o.name || o.parent?.name || o.type); });
    const by: [number, string][] = [];
    for (const [m, meshes] of mats) {
      m.visible = false; const x = measure(); m.visible = true;
      const gone = base.bad + base.big - x.bad - x.big;
      if (gone > 0) by.push([gone, `${m.type} "${m.name}" key ${String(m.customProgramCacheKey()).replace(/\s+/g, " ").slice(0, 70)} vc ${m.vertexColors} map ${!!m.map} transparent ${m.transparent} blending ${m.blending}; on ${meshes.length}: ${[...new Set(meshes)].slice(0, 3).join(",")} (without it: bad ${x.bad}, bright ${x.big})`]);
    }
    for (const [n, what] of by.sort((a, b) => b[0] - a[0]).slice(0, 7)) lines.push(`${n} dots from ${what}`);
    return [...lines, `${mats.size} materials tried`];
  }).catch((e: any) => ["the reading failed: " + String(e.message).slice(0, 300)]);
  for (const l of said) console.log(`SUMMARY faces ${HOUR} ${spot}: ${l}`);
  await p.screenshot({ path: `${out}/${spot}-${HOUR}-marked.png`, scale: "device", timeout: 60000 }).catch(() => undefined);
  await f.evaluate(() => document.getElementById("bright-marks")?.remove()).catch(() => undefined);
};
if (process.env["FACES"]) {
  // Day and night the same spots: Coral, then on Hoops Street the ball rack and the Cage's gate, then two on Gym Street, close by the people there.
  await faces("coral");
  await to(0, -10, 12000); await to(-9, 12, 20000);
  if ((await to(-9, 60, 75000, "field")) === "field") { await faces("field"); await to(0, -25, 25000); await faces("field-far"); }
  else console.log(`SUMMARY faces ${HOUR} field: did not get there (${JSON.stringify(await at())})`);
  await to(0, -10, 20000); await to(0, 12, 20000); await to(0, 60, 75000, "coral");
  await to(0, -10, 20000); await to(9, 12, 20000); await to(9, 60, 75000, "hoops");
  await to(0, -12, 15000); await to(12, -31, 20000); await faces("rack");
  await to(0, -50, 20000); await to(13, -80, 25000); await faces("cage");
  await to(-6, -115, 25000); await to(-31, -115, 30000, "", (q) => q.z > 0);
  await to(-6, -115, 20000); await to(0, -90, 20000);
  await to(0, 10, 20000); await to(7, -6, 20000); await faces("gym-near");
  await to(0, -20, 20000); await to(11, -42, 20000); await faces("gym");
}
// (ROOMS=1: Coral Street's five rooms, in and out again, a picture inside each and its dots counted.)
if (process.env["ROOMS"]) {
  const outButton = async () => {
    for (const fr of p.frames()) if (await fr.evaluate(() => [...document.querySelectorAll("button")].some((x) => x.textContent!.trim() === "Out" && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden")).catch(() => false)) return fr;
    return null;
  };
  const goIn = () => f.evaluate(() => { const x = [...document.querySelectorAll("button")].find((q) => q.textContent === "Go in" && q.style.display !== "none" && q.getClientRects().length > 0); (x as HTMLElement | undefined)?.click(); return !!x; }).catch(() => false);
  for (const [room, near, door] of [["shoe-wall", [-15, 1.85], [-30, 1.85]], ["your-place", [-15, -22.3], [-30, -22.3]], ["drip-shop", [-15, -39.35], [-30, -39.35]], ["fresh-cuts", [-15, -61.9], [-30, -61.9]], ["pack-day", [-15, -68], [-15, -95]]] as const) {
    if (process.env["ROOMS"] !== "1" && !process.env["ROOMS"]!.split(",").includes(room)) continue;
    await to(0, near[1], 20000); await to(near[0], near[1], 15000);
    let inside: any = null;
    const began = Date.now();
    while (!inside && Date.now() - began < 30000 && !dead) { await to(door[0], door[1], 900); inside = await outButton(); if (!inside && (await goIn())) await p.waitForTimeout(3000); }
    if (!inside) { console.log(`SUMMARY room ${room} ${HOUR}: did not get in (${JSON.stringify(await at())})`); await p.screenshot({ path: `${out}/${room}-${HOUR}-not-in.png`, scale: "css", timeout: 60000 }).catch(() => undefined); continue; }
    console.log(`SUMMARY room ${room} ${HOUR}: in after ${((Date.now() - began) / 1000).toFixed(1)} s`);
    await faces(room);
    const left = await outButton();
    if (left) await left.evaluate(() => ([...document.querySelectorAll("button")].find((x) => x.textContent!.trim() === "Out" && x.getClientRects().length > 0) as HTMLElement).click()).catch(() => undefined);
    await p.waitForTimeout(6000);
    const q = await at(), still = await outButton();
    console.log(`SUMMARY room ${room} ${HOUR}: out ${left && !still && q ? "back on " + q.part : "FAILED"} ${JSON.stringify(q)}; ${await read()}${dead ? " " + dead : ""}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await p.screenshot({ path: `${out}/${room}-${HOUR}-after.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  }
}
// (WALKTIME=1: over to Field Street, then up and down it twice; the time between one drawn picture and the next while he walks.)
if (process.env["WALKTIME"] === "coral") {
  await p.waitForTimeout(6000);
  const from = await at(), ends: string[] = [];
  await f.evaluate(() => { const w = window as any, T: number[] = []; let was = performance.now(); w.__walk = T; const go = () => { const n = performance.now(); T.push(n - was); was = n; if (w.__walk === T) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  // (Up and down the main street twice.)
  for (let i = 0; i < 2; i++) for (const z of [-60, 5]) { await to(0, z, 30000); const q = await at(); ends.push(q ? `${q.part} ${q.x.toFixed(0)},${q.z.toFixed(0)}` : "no answer"); }
  const got = await f.evaluate(() => { const w = window as any, T: number[] = w.__walk; w.__walk = null; const m = [...T].sort((a, b) => a - b), q = (x: number) => Math.round(m[Math.floor((m.length - 1) * x)] ?? 0); return `${T.length} pictures, average ${(T.reduce((a, b) => a + b, 0) / T.length).toFixed(1)} ms, slowest tenth ${Math.round(m.slice(Math.floor(m.length * 0.9)).reduce((a, b) => a + b, 0) / (m.length - Math.floor(m.length * 0.9)))} ms, middle ${q(0.5)} ms, 1 in 100 over ${q(0.99)} ms, longest ${q(1)} ms, over 50 ms: ${T.filter((x) => x > 50).length}; sharpness ${JSON.stringify(w.SHARP ?? null)}`; });
  console.log(`SUMMARY walking: ${got}; from ${from?.part} ${from?.x.toFixed(0)},${from?.z.toFixed(0)}, leg ends ${ends.join(" | ")}; ${await read()}`);
  await p.screenshot({ path: `${out}/walked-coral.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
} else if (process.env["WALKTIME"]) {
  await to(0, -10, 12000); await to(-9, 12, 20000);
  if ((await to(-9, 60, 75000, "field")) !== "field") console.log(`SUMMARY walking: never got to Field (${JSON.stringify(await at())})`);
  else {
    await p.waitForTimeout(6000);
    await f.evaluate(() => { const w = window as any, T: number[] = []; let was = performance.now(); w.__walk = T; const go = () => { const n = performance.now(); T.push(n - was); was = n; if (w.__walk === T) requestAnimationFrame(go); }; requestAnimationFrame(go); });
    for (let i = 0; i < 2; i++) { await to(0, -45, 30000); await to(0, 5, 30000); }
    const got = await f.evaluate(() => { const w = window as any, T: number[] = w.__walk; w.__walk = null; const m = [...T].sort((a, b) => a - b), q = (x: number) => Math.round(m[Math.floor((m.length - 1) * x)] ?? 0); return `${T.length} pictures, average ${(T.reduce((a, b) => a + b, 0) / T.length).toFixed(1)} ms, slowest tenth ${Math.round(m.slice(Math.floor(m.length * 0.9)).reduce((a, b) => a + b, 0) / (m.length - Math.floor(m.length * 0.9)))} ms, middle ${q(0.5)} ms, 1 in 20 over ${q(0.95)} ms, 1 in 100 over ${q(0.99)} ms, longest ${q(1)} ms, over 50 ms: ${T.filter((x) => x > 50).length}; sharpness ${JSON.stringify(w.SHARP ?? null)}`; });
    console.log(`SUMMARY walking: ${got}; ${await read()}`);
  }
}
const ROUTE = ["hoops", "coral", "field", "coral"];
let done = 0;
// (He may start on Hoops Street, after the picture stops: the first crossing is then the one that leaves it.)
const skip = (await at())?.part === "hoops" ? 1 : 0;
for (let n = 1; n <= MOST && !dead; n++) {
  const want = ROUTE[(n - 1 + skip) % 4]!, from = (await at())?.part;
  if (from === undefined) { dead = "stopped answering"; break; }
  const began = Date.now();
  // Down the street he stands in (into it), then up to its top and over.
  await to(0, -10, 12000);
  const side = from === "coral" ? (want === "hoops" ? 9 : -9) : 0;
  await to(side, 12, 20000);
  let got = await walked(`${n}-${from}-${want}`, () => to(side, 60, 75000, want));
  if (got !== want) {
    // (Stuck on the straight line. Where, which way, and can a thumb walk him out: 2.5 s toward each side. Then round by the side of the street.)
    const q = (await at())!;
    console.log(`SUMMARY stuck ${n} ${from}>${want}: at x ${q.x.toFixed(2)} z ${q.z.toFixed(2)} yaw ${q.yaw.toFixed(2)} in ${q.part}; last way point x ${side} z 60 (before it: 0,-10 then ${side},12)`);
    await p.screenshot({ path: `${out}/stuck-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    for (const [name, dx, dz] of [["x+", 8, 0], ["z-", 0, -8], ["x-", -8, 0], ["z+", 0, 8]] as const) {
      const a0 = (await at())!; await to(a0.x + dx, a0.z + dz, 2500); const a1 = (await at())!;
      console.log(`SUMMARY stuck ${n}: walking ${name} moved him ${Math.hypot(a1.x - a0.x, a1.z - a0.z).toFixed(1)} to x ${a1.x.toFixed(1)} z ${a1.z.toFixed(1)}`);
    }
    for (const way of [9, -9]) {
      const a0 = (await at())!; await to(way, a0.z, 8000); await to(way, 12, 20000); got = await to(side, 60, 75000, want);
      console.log(`SUMMARY stuck ${n}: round by x ${way} ${got === want ? "got over" : "did not"}`);
      if (got === want) break;
    }
  }
  if (got !== want) { console.log(`SUMMARY ${n} ${from}>${want}: did not get over (${JSON.stringify(await at())})${dead ? " " + dead : ""}`); await p.screenshot({ path: `${out}/stuck.png`, scale: "css", timeout: 60000 }).catch(() => undefined); break; }
  const over = Date.now();
  if (BLINK && want === "coral")
    for (let i = 0; i < 10; i++) {
      const wait = over + i * 500 - Date.now();
      if (wait > 0) await p.waitForTimeout(wait);
      const ms = Date.now() - over, pic = await p.screenshot({ scale: "css", timeout: 60000 }).catch(() => null);
      if (pic) { const name = `${HOUR}-arrive-${n}-from-${from}-${i}`; await Bun.write(`${out}/${name}.png`, pic); seen.push({ name, ms, png: pic.toString("base64") }); }
    }
  // Until a push moves him again.
  const q0 = await at();
  await thumb("pointerdown", tx, ty); await thumb("pointermove", tx, ty - 56);
  let walks = -1;
  while (Date.now() - over < 60000 && !dead) { const q = await at(); if (q && q0 && Math.hypot(q.x - q0.x, q.z - q0.z) > 0.3) { walks = (Date.now() - over) / 1000; break; } await p.waitForTimeout(100); }
  await thumb("pointerup", tx, ty);
  await p.waitForTimeout(3000);
  done = n;
  if (SHOTS) {
    let k = 0;
    // (Coral Street only half way down: further on, the walk goes in at a shop door.)
    for (const z of want === "coral" ? [-10, -25, -40] : [-15, -55, -95]) {
      await to(0, z, 14000);
      await p.screenshot({ path: `${out}/${HOUR}-${n}-${want}-${++k}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    }
    console.log(`SUMMARY ${n} toured ${want}: to ${JSON.stringify(await at())}`);
  }
  console.log(`SUMMARY ${n} ${from}>${want}: there in ${((over - began) / 1000).toFixed(1)} s, walks after ${walks < 0 ? "NEVER" : walks.toFixed(1) + " s"}; ${await read()}${dead ? " " + dead : ""}`);
  if (n === 1 || n % 10 === 0) await p.screenshot({ path: `${out}/after-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
}
// (GYM=1: Gym Street with the Old Gym. It is reached from Hoops Street: down to its far end and round to the west, where he comes out at its top.)
if (process.env["GYM"] && !dead) {
  const turned = (q: { z: number }) => q.z > 0;
  if ((await at())?.part !== "hoops") await to(9, 60, 75000, "hoops");
  await to(0, -90, 30000);
  await to(-6, -115, 20000);
  await to(-31, -115, 30000, "", turned);
  const there = await at();
  if (!there || there.part !== "hoops" || there.z <= 0) console.log(`SUMMARY Gym Street: did not get there (${JSON.stringify(there)})`);
  else {
    console.log(`SUMMARY on Gym Street at ${there.x.toFixed(0)}, ${there.z.toFixed(0)}: ${await read()}`);
    let k = 0;
    for (const [x, z] of [[0, -10], [12, -44], [0, -80], [0, -125]]) {
      await to(x!, z!, 20000);
      const q = await at();
      await p.screenshot({ path: `${out}/${HOUR}-gym-${++k}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
      console.log(`SUMMARY Gym Street picture ${k} at ${q?.x.toFixed(0)}, ${q?.z.toFixed(0)}`);
    }
  }
}
// (With GYM: then from Gym Street to Hoops and straight on north to Coral at a run, the thumb never resting, a picture each half second.)
if (process.env["GYM"] && !dead && (await at())?.part === "hoops") {
  const WAY = [[0, 45], [-20, -119], [0, -95], [0, 60]] as const; // (Gym Street's top, where one comes out on Hoops, the middle of it, and on into Coral.)
  let leg = 0, shooting = true, k = 0;
  const began = Date.now();
  const pictures = (async () => { while (shooting && k < 80) { const ms = Date.now() - began, pic = await p.screenshot({ scale: "css", timeout: 60000 }).catch(() => null); if (pic) { const name = `${HOUR}-north-${String(k).padStart(2, "0")}`; await Bun.write(`${out}/${name}.png`, pic); const q = await at(); seen.push({ name: `${name} ${q?.part} ${q?.z.toFixed(0)}`, ms, png: pic.toString("base64") }); } k++; await p.waitForTimeout(Math.max(0, began + k * 500 - Date.now())); } })();
  await thumb("pointerdown", tx, ty);
  let coral = 0;
  while (Date.now() - began < 90000 && !dead) {
    const q = await at();
    if (!q) break;
    // (On Hoops once he is out at its west end; in Coral Street once the part says so.)
    if (leg === 0 && q.z < -90) { leg = 2; await thumb("pointerup", tx, ty); await thumb("pointerdown", tx, ty); }
    else if (leg === 2 && Math.hypot(q.x, q.z + 95) < 8) leg = 3;
    if (q.part === "coral") { if (!coral) { coral = Date.now(); console.log(`SUMMARY north: in Coral after ${((coral - began) / 1000).toFixed(1)} s`); await thumb("pointerup", tx, ty); } if (Date.now() - coral > 5000) break; await p.waitForTimeout(200); continue; }
    const [gx, gz] = WAY[leg === 0 ? 0 : leg]!, dx = gx - q.x, dz = gz - q.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
    await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
    await p.waitForTimeout(100);
  }
  await thumb("pointerup", tx, ty);
  shooting = false; await pictures;
  if (!coral) console.log(`SUMMARY north: never got to Coral (${JSON.stringify(await at())})`);
  // (Then each other crossing once at a run: the thumb held from start to arrival, a picture each half second through it and three seconds after.)
  for (const want of ["hoops", "coral", "field", "coral"]) {
    const from = (await at())?.part;
    if (!coral || dead || !from || from === want) continue;
    const t1 = Date.now(), side = from === "coral" ? (want === "hoops" ? 9 : -9) : 0, way = [[0, -10], [side, 12], [side, 60]] as const;
    let on = true, j = 0, leg = 0, over = 0;
    const film = (async () => { while (on && j < 60) { const ms = Date.now() - t1, pic = await p.screenshot({ scale: "css", timeout: 60000 }).catch(() => null); if (pic) { const name = `${HOUR}-run-${from}-${want}-${String(j++).padStart(2, "0")}`; await Bun.write(`${out}/${name}.png`, pic); seen.push({ name, ms: ms + 1000, png: pic.toString("base64") }); } await p.waitForTimeout(500); } })();
    await thumb("pointerdown", tx, ty);
    while (Date.now() - t1 < 90000 && !dead) {
      const q = await at();
      if (!q) break;
      if (q.part === want) { over = Date.now(); break; }
      const [gx, gz] = way[leg]!, dx = gx - q.x, dz = gz - q.z, l = Math.hypot(dx, dz) || 1, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw);
      if (leg < 2 && l < 5) leg++;
      await thumb("pointermove", tx + ((dx * -fz + dz * fx) / l) * 56, ty - ((dx * fx + dz * fz) / l) * 56);
      await p.waitForTimeout(100);
    }
    await thumb("pointerup", tx, ty);
    await p.waitForTimeout(3000);
    on = false; await film;
    console.log(`SUMMARY run ${from}>${want}: ${over ? `over after ${((over - t1) / 1000).toFixed(1)} s` : `never got over (${JSON.stringify(await at())})`}; ${await read()}`);
  }
}
// (All of them on one sheet, and how dark each is: the mean brightness of 255, and the share of nearly black dots.)
if (seen.length) {
  const sheet = await c.newPage();
  await sheet.setViewportSize({ width: 1310, height: 800 });
  await sheet.setContent(`<body style="margin:0;background:#f0f;display:grid;grid-template-columns:repeat(5,262px);gap:0;font:11px sans-serif">${seen.map((s) => `<div style="position:relative"><img style="width:262px;display:block" src="data:image/png;base64,${s.png}"><b style="position:absolute;left:0;bottom:0;background:#000;color:#ff0">${s.name} ${s.ms}ms</b></div>`).join("")}</body>`);
  const dark = (await sheet.evaluate(async () => Promise.all([...document.images].map(async (img) => { await img.decode(); const cv = document.createElement("canvas"); cv.width = 218; cv.height = 100; const g = cv.getContext("2d")!; g.drawImage(img, 0, 0, 218, 100); const d = g.getImageData(0, 0, 218, 100).data; let sum = 0, black = 0; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i]! + 0.6 * d[i + 1]! + 0.1 * d[i + 2]!; sum += l; if (l < 8) black++; } return [Math.round(sum / 21800), Math.round(black / 218)]; })))) as [number, number][];
  await sheet.screenshot({ path: `${out}/sheet-${HOUR}${process.env["GYM"] ? "-north" : ""}.png`, fullPage: true, timeout: 60000 }).catch(() => undefined);
  const bad = seen.map((s, i) => ({ ...s, mean: dark[i]![0], black: dark[i]![1] })).filter((s) => s.ms > 700 && (s.mean < 25 || s.black > 40));
  const means = dark.map((d) => d[0]).sort((a, b) => a - b), blacks = dark.map((d) => d[1]).sort((a, b) => a - b);
  console.log(`SUMMARY blink: ${seen.length} pictures, brightness lowest ${means[0]} middle ${means[means.length >> 1]}, most nearly-black ${blacks[blacks.length - 1]}%; dark after 0.7 s: ${bad.length}${bad.length ? " " + bad.slice(0, 6).map((s) => `${s.name}@${s.ms}ms mean ${s.mean}`).join(", ") : ""}`);
}
clearInterval(sample);
console.log(`SUMMARY END after ${done} of ${MOST} crossings: ${dead || "alive"}${errs.length ? " ERR " + errs.slice(0, 3).join(" | ") : ""}`);
await b.close().catch(() => undefined); srv.stop(true); process.exit(0);
