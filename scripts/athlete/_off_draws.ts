// The fourth arcade OFF number: draw calls and triangles of one picture, Gameday's football line and a franchise
// basketball court, new look off.   bun scripts/athlete/_off_draws.ts <checkout> <label>
// Prints: OFF <label> football <calls> <triangles> | basketball <calls> <triangles>
import { spawnSync, spawn } from "node:child_process";
import { existsSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
const [root, label = ""] = process.argv.slice(2) as [string, string?];
const env = { ...process.env, VITE_SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_URL: "http://127.0.0.1:9", VITE_CAREER_OPEN: "1" };
const out = `${tmpdir()}/bb-off-${label}-${process.pid}`;
const built = (cfg: string, to: string) => {
  const r = spawnSync("bun", ["--bun", "node_modules/vite/bin/vite.js", "build", "--config", cfg, "--outDir", `${out}/${to}`], { cwd: root, env, encoding: "utf8", maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`build ${cfg}: ${(r.stderr || r.stdout).slice(-600)}`);
};
built("scripts/athlete/_off_vite.config.ts", "fb");
built("scripts/park/vite.build-career.config.ts", "bb");
// (__LOOK pins football's picture level: a slow test machine would otherwise lower it by itself, and hide what is finer or coarser.)
const COUNT = `(()=>{window.__LOOK=0;const n=window.__n={c:0,t:0,f:[]};const tri=(m,k,x=1)=>{n.c++;if(m===4)n.t+=k/3*x;else if(m===5||m===6)n.t+=Math.max(0,k-2)*x};for(const P of [WebGLRenderingContext.prototype,WebGL2RenderingContext.prototype]){const w=(name,f)=>{const g=P[name];if(g)P[name]=function(...a){f(a);return g.apply(this,a)}};w("drawArrays",a=>tri(a[0],a[2]));w("drawElements",a=>tri(a[0],a[1]));w("drawArraysInstanced",a=>tri(a[0],a[2],a[3]));w("drawElementsInstanced",a=>tri(a[0],a[1],a[4]));w("drawRangeElements",a=>tri(a[0],a[3]))}const tick=()=>{if(n.c)n.f.push([n.c,Math.round(n.t)]);if(n.f.length>40)n.f.shift();n.c=0;n.t=0;requestAnimationFrame(tick)};requestAnimationFrame(tick)})()`;
async function measure(dir: string, page: string) {
  const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(r) { const p = decodeURIComponent(new URL(r.url).pathname); for (const d of [dir, `${root}/public`]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
  const dbg = 9300 + Math.floor(Math.random() * 90), prof = `${tmpdir()}/bb-off-chrome-${dbg}`;
  const exe = process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome";
  const gl = process.platform === "win32" ? [] : ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  const chrome = spawn(exe, ["--headless=new", ...gl, `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, "--no-first-run", "--mute-audio", "about:blank"], { stdio: "ignore" });
  try {
    let tab: any;
    for (let i = 0; i < 120 && !tab; i++) { await Bun.sleep(250); tab = await fetch(`http://127.0.0.1:${dbg}/json`).then((r) => r.json()).then((l: any) => l.find((x: any) => x.type === "page")).catch(() => null); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
    let id = 0; const wait = new Map<number, (v: any) => void>();
    ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m.result); if (m.method === "Fetch.requestPaused") { const local = m.params.request.url.startsWith(`http://127.0.0.1:${srv.port}/`); void call(local ? "Fetch.continueRequest" : "Fetch.failRequest", local ? { requestId: m.params.requestId } : { requestId: m.params.requestId, errorReason: "Failed" }); } };
    const call = (method: string, params: any = {}) => new Promise<any>((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
    const run = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true }))?.result?.value;
    await call("Fetch.enable", { patterns: [{ urlPattern: "http*" }] });
    await call("Page.enable"); await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
    await call("Emulation.setTouchEmulationEnabled", { enabled: true });
    await call("Page.addScriptToEvaluateOnNewDocument", { source: `try{localStorage.setItem("bb-career-toured","1");localStorage.setItem("bb-career-intro","012345")}catch(e){};${COUNT}` });
    await call("Page.navigate", { url: `http://127.0.0.1:${srv.port}/${page}` });
    // Until the middle picture has been the same for three looks in a row, 5 s apart.
    let last = "", same = 0;
    for (let i = 0; i < 90; i++) {
      await Bun.sleep(5000);
      const f: [number, number][] = JSON.parse((await run("JSON.stringify(window.__n.f)")) ?? "[]");
      if (f.length < 8) continue;
      const mid = (k: 0 | 1) => f.map((x) => x[k]).sort((a, b) => a - b)[f.length >> 1];
      const now = `${mid(0)} ${mid(1)}`;
      same = now === last ? same + 1 : 0; last = now;
      if (same >= 2 && i >= 8) return now;
    }
    return `never-settled ${last}`;
  } finally { chrome.kill(); srv.stop(true); await Bun.sleep(500); try { rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
}
const fb = await measure(`${out}/fb`, "_off.html");
const bb = await measure(`${out}/bb`, "career.html?arcade=0&go=cpu");
console.log(`OFF ${label} football ${fb} | basketball ${bb}`);
try { rmSync(out, { recursive: true, force: true }); } catch {}
process.exit(0);
