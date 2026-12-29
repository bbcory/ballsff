// The tour from the football franchise game on, in one page. After each screen: a forced clean-up, then the memory that
// stays and what the page still holds.   PW=<playwright> [ENGINE=chrome] bun held.ts <built root> <public> <out> [seconds a game]
import { mkdirSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
const pw = await import(process.env["PW"]!), chrome = process.env["ENGINE"] === "chrome";
const [root, pub, out, secs = "40"] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let dir = "career";
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [`${root}/${dir}`, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = chrome ? await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--enable-precise-memory-info"] }) : await pw.webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
  const w = window as any;
  // Counted through weak references, so what a clean-up takes is no longer counted.
  const H = (w.H = { ctx: [] as any[], canvas: [] as WeakRef<any>[], sound: [] as WeakRef<any>[], tex: new Map<any, number>(), buf: new Map<any, number>(), decoded: 0 });
  const get = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as any).getContext = function (this: any, type: string, ...rest: any[]) { const g = (get as any).call(this, type, ...rest); if (g && /webgl/.test(type) && !H.ctx.includes(g)) H.ctx.push(g); if (g && !this.seen) (this.seen = true), H.canvas.push(new WeakRef(this)); return g; };
  for (const P of [(w.WebGL2RenderingContext || {}).prototype, (w.WebGLRenderingContext || {}).prototype]) {
    if (!P) continue;
    const bound = new WeakMap<any, any>(), at = (g: any, t: number) => bound.get(g)?.[t >= 0x8515 && t <= 0x851a ? 0x8513 : t];
    const wrap = (name: string, after: (g: any, a: any[], r: any) => void) => { const f = P[name]; if (f) P[name] = function (this: any, ...a: any[]) { const r = f.apply(this, a); try { after(this, a, r); } catch {} return r; }; };
    wrap("bindTexture", (g, a) => { const m = bound.get(g) ?? {}; m[a[0]] = a[1]; bound.set(g, m); });
    const add = (g: any, target: number, bytes: number) => { const t = at(g, target); if (t) H.tex.set(t, (H.tex.get(t) ?? 0) + bytes); };
    wrap("texImage2D", (g, a) => { if (a[1] !== 0) return; const src = a.length < 8 ? a[5] : null, wd = src ? src.videoWidth || src.width : a[3], ht = src ? src.videoHeight || src.height : a[4]; add(g, a[0], wd * ht * 4); });
    wrap("texImage3D", (g, a) => { if (a[1] === 0) add(g, a[0], a[3] * a[4] * a[5] * 4); });
    wrap("texStorage2D", (g, a) => add(g, a[0], a[3] * a[4] * 4 * (a[1] > 1 ? 4 / 3 : 1) * (a[0] === 0x8513 ? 6 : 1)));
    wrap("texStorage3D", (g, a) => add(g, a[0], a[3] * a[4] * a[5] * 4));
    wrap("compressedTexImage2D", (g, a) => add(g, a[0], a[6]?.byteLength ?? 0));
    wrap("deleteTexture", (_g, a) => H.tex.delete(a[0]));
  }
  const A = (w.BaseAudioContext || w.AudioContext || w.webkitAudioContext)?.prototype;
  if (A) {
    const dec = A.decodeAudioData, make = A.createBuffer;
    A.decodeAudioData = function (this: any, data: any, ok?: any, no?: any) { return dec.call(this, data, ok, no).then((buf: any) => (H.sound.push(new WeakRef(buf)), H.decoded++, buf)); };
    A.createBuffer = function (this: any, ...a: any[]) { const buf = make.apply(this, a); H.sound.push(new WeakRef(buf)); return buf; };
  }
  w.HELD = () => {
    const live = (l: WeakRef<any>[]) => l.map((r) => r.deref()).filter(Boolean), mb = (n: number) => Math.round(n / 1048576);
    const sounds = live(H.sound), cans = live(H.canvas);
    return {
      textures: H.tex.size, textureMB: mb([...H.tex.values()].reduce((a, b) => a + b, 0)),
      sounds: sounds.length, soundMB: mb(sounds.reduce((a, s) => a + s.length * s.numberOfChannels * 4, 0)),
      canvases: cans.length, canvasMB: mb(cans.reduce((a, x) => a + x.width * x.height * 4, 0)),
      contexts: H.ctx.filter((g) => !g.isContextLost()).length,
      pictures: document.images.length, pictureMB: mb([...document.images].reduce((a, i) => a + i.naturalWidth * i.naturalHeight * 4, 0)),
      loadedMB: mb(performance.getEntriesByType("resource").reduce((a: number, e: any) => a + (e.decodedBodySize || 0), 0)),
      heapMB: (performance as any).memory ? mb((performance as any).memory.usedJSHeapSize) : -1,
    };
  };
});
const p = await c.newPage();
let crashed = false, errs: string[] = [];
p.on("crash", () => (crashed = true));
p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 140)));
const cdp = chrome ? await b.newBrowserCDPSession() : null;
// The web and graphics processes' memory now, in MB.
const now = async () => {
  let web = 0, gpu = 0;
  try {
    if (cdp) {
      const list = (await cdp.send("SystemInfo.getProcessInfo")).processInfo.filter((x: any) => /renderer|gpu/i.test(x.type));
      const mem = new Map(execSync(`powershell -NoProfile -Command "Get-Process -Id ${list.map((x: any) => x.id).join(",")} -ErrorAction SilentlyContinue | % { '{0} {1}' -f $_.Id, $_.PrivateMemorySize64 }"`).toString().trim().split(/\r?\n/).map((l) => l.split(" ").map(Number) as [number, number]));
      for (const x of list) { const mb = Math.round((mem.get(x.id) ?? 0) / 1048576); if (/gpu/i.test(x.type)) gpu = Math.max(gpu, mb); else web = Math.max(web, mb); }
    } else for (const l of execSync("ps -axo rss=,command=").toString().split("\n")) { const mb = Math.round(Number(l.trim().split(" ")[0]) / 1024); if (/com\.apple\.WebKit\.WebContent|WebKitWebProcess/.test(l)) web = Math.max(web, mb); if (/com\.apple\.WebKit\.GPU|WebKitGPUProcess/.test(l)) gpu = Math.max(gpu, mb); }
  } catch {}
  return { web, gpu };
};
const SCREENS: [string, string, string][] = [
  ["football franchise", "play", "arcade-play.html?arcade=1&go=franchise"],
  ["basketball franchise", "career", "career.html?arcade=1&go=cpu&sport=nba"],
  ["2 on 2", "two", "park/two.html?go=1"],
  ["career home", "career", "career.html?arcade=1&go=home&sport=nba"],
];
const WORDS = /^(deuce|ready|again|kick ?off|tip ?off|start|play|resume|continue|got it|next|snap|hike|man|two-man|blitz|cover|zone|inside|outside|quick|deep|screen|slant|mesh|verts|four verts|run)\b/i;
for (const [name, d, path] of SCREENS) {
  if (crashed) break;
  dir = d; errs = [];
  let taps = 0, peak = 0, note = "";
  const sample = async () => (peak = Math.max(peak, (await now()).web));
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/${path}`, { timeout: 200000 });
    await p.locator("canvas, button:visible").first().waitFor({ state: "attached", timeout: 150000 });
  } catch (e: any) { note = " DID NOT OPEN: " + String(e.message).split("\n")[0]!.slice(0, 100); }
  const until = Date.now() + (name === "career home" ? 12 : Number(secs)) * 1000;
  while (!note && Date.now() < until && !crashed) {
    await p.waitForTimeout(1500);
    await sample();
    if (name === "career home" || (name === "2 on 2" && (await p.locator("canvas").count()))) continue;
    const list = p.locator("button:visible");
    const texts: string[] = await list.allInnerTexts().catch(() => []);
    const fits = texts.map((t, i) => [t.replace(/\s+/g, " ").trim(), i] as const).filter(([t]) => WORDS.test(t));
    if (fits.length) await list.nth(fits[taps % fits.length]![1]).click({ timeout: 3000 }).then(() => taps++, () => undefined);
    else await p.mouse.click(780, 320).then(() => taps++, () => undefined);
  }
  for (let i = 0; i < 2 && !crashed; i++) { await p.requestGC().catch(() => undefined); await p.waitForTimeout(3000); }
  const after = await now(), held = await p.evaluate(() => (window as any).HELD()).catch(() => null);
  console.log(`SUMMARY ${name}: peak ${Math.max(peak, after.web)} stays ${after.web} gpu ${after.gpu} MB; ${held ? Object.entries(held).map(([k, v]) => `${k} ${v}`).join(", ") : "no count"}${crashed ? " CRASH" : ""}${note}${errs.length ? " ERR " + errs[0] : ""}`);
  await p.screenshot({ path: `${out}/${name.replace(/\W+/g, "-")}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
}
console.log("SUMMARY END " + (crashed ? "CRASHED" : "no crash"));
await b.close().catch(() => undefined); srv.stop(true); process.exit(0);
