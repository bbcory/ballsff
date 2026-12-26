// The meters in a browser without a screen (GitHub): bun scripts/gameday/_gh_meters.ts <folder>   Everything but the film.
import { spawn } from "node:child_process";
const root = process.argv[2] ?? ".", nap = (ms: number) => new Promise((r) => setTimeout(r, ms)), P = 5393;
const v = spawn("bun", ["--bun", "node_modules/vite/bin/vite.js", "--config", "scripts/gameday/_ap.config.ts"], { cwd: root, env: { ...process.env, CATCH_CACHE: "/tmp/vite-ap", CATCH_OUT: "/tmp/films/" }, stdio: ["ignore", "inherit", "inherit"] });
for (let i = 0; i < 90; i++) { try { await fetch(`http://localhost:${P}/arcade-play.html`); break; } catch { await nap(500); } }
const c = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=844,390", "--remote-debugging-port=9222", "--user-data-dir=/tmp/chrome-m", "about:blank"], { stdio: "ignore" });
let tab: any; for (let i = 0; i < 60 && !tab; i++) { try { tab = await (await fetch("http://127.0.0.1:9222/json/new?about:blank", { method: "PUT" })).json(); } catch { await nap(500); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = new Map<number, (x: any) => void>(), said: string[] = [];
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m); else if (m.method === "Runtime.exceptionThrown") said.push(m.params.exceptionDetails.exception?.description?.slice(0, 300) ?? "?"); };
const send = (method: string, params: object = {}) => new Promise<any>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
const run = async (x: string) => { const m = await send("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description ?? "?"); return m.result?.result?.value; };
await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: false });
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__blind=true;try{localStorage.setItem('bb-arcade','1')}catch{}" });
const open = async () => { await send("Page.navigate", { url: `http://localhost:${P}/arcade-play.html?arcade=1&go=air&flow=1` }); await nap(6000); };
await open(); let r0: any; try { r0 = await run("window.M=await import('/_meters.ts');return await M.ready(60000)"); } catch (e) { console.log("again:", String(e).slice(0, 160)); }
if (!r0?.stage) { await open(); r0 = await run("window.M=await import('/_meters.ts');return await M.ready(60000)"); }
console.log("READY", JSON.stringify(r0), said.slice(0, 3).join(" | "));
for (const [name, x] of [["PRESSES 60", "M.presses(200,11,60)"], ["PRESSES 30", "M.presses(200,11,30)"], ["BALLS", "M.balls(200)"], ["COVER PRESSES", "M.presses(100,11,60,true)"], ["COVER BALLS", "M.balls(100,'first',7,true)"]] as const) { const t0 = Date.now(); try { console.log(name, JSON.stringify(await run(`return await ${x}`))); } catch (e) { console.log(name, "FAILED", String(e).slice(0, 400)); } console.log("  took", Math.round((Date.now() - t0) / 1000), "s"); }
ws.close(); c.kill(); v.kill(); process.exit(0);
