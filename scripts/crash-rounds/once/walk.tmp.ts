// Draws a page picture by picture on GitHub (gh-film.sh copies this into the checkout and runs it there). Settings: one JSON file, see gh-film.sh.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
const o = JSON.parse(readFileSync(process.argv[2]!, "utf8")), nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const v = spawn(o.serve.split(" ")[0], o.serve.split(" ").slice(1), { stdio: ["ignore", "pipe", "pipe"] }); let log = ""; for (const x of [v.stdout, v.stderr]) x.on("data", (d) => (log += d));
for (let i = 0; i < 300; i++) { try { if ((await fetch(o.url)).ok) break; } catch {} await nap(400); }
const c = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio", "--remote-debugging-port=9225", `--user-data-dir=/tmp/gf-${Date.now()}`, "about:blank"], { stdio: "ignore" });
let tab: any; for (let i = 0; i < 80 && !tab; i++) { try { tab = await (await fetch("http://127.0.0.1:9225/json/new?about:blank", { method: "PUT" })).json(); } catch { await nap(500); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map<number, (x: any) => void>(), said: string[] = []; let id = 0; await new Promise((r) => (ws.onopen = r));
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m); else if (m.method === "Runtime.exceptionThrown") said.push(String(m.params.exceptionDetails.exception?.description).slice(0, 400)); };
const send = (method: string, params: object = {}) => new Promise<any>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params })), setTimeout(() => r({ result: { result: {} } }), 30000)));
const js = async (x: string) => { const r = (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result; return r?.exceptionDetails ? "ERR " + String(r.exceptionDetails.exception?.description).slice(0, 500) : r?.result?.value; };
await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: o.w, height: o.h, deviceScaleFactor: 1, mobile: !!o.phone }); if (o.phone) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000); await send("Page.navigate", { url: o.url }); while ((await js(`!!(${o.ready})`)) !== true && sec() < 600) await nap(700); await nap(o.rest ?? 0); console.log("SAY stands after", sec(), "s");
// Its own clock: the page only goes on when it is told to (__tick, in ms), and between two pictures nothing is painted: that is what makes it quick.
if (o.clock) await js(`(()=>{const real=performance.now.bind(performance);let now=real(),q=[];performance.now=()=>now;window.requestAnimationFrame=(f)=>(q.push(f),q.length);window.__tick=(ms)=>{now+=ms;const l=q;q=[];for(const f of l)f(now)};window.__dark=false;const G=WebGL2RenderingContext.prototype;for(const k of ["drawElements","drawArrays","drawElementsInstanced","drawArraysInstanced"]){const f=G[k];G[k]=function(...a){if(!window.__dark)f.apply(this,a)}}})()`), await nap(500);
await js(o.setup); await send("Page.navigate", { url: new URL(o.go ?? "/rebuild?at=career", o.url).href }); await nap(20000);
if (o.before) console.log("SAY before:", await js(o.before));
const every = o.every ?? 1; let n = 0;
for (let f = 0; f < o.pictures; f++) { const see = f % every === 0; if (o.clock) await js(`__dark=true;__tick(16.67);__dark=${!see};__tick(16.67);1`); if (o.step) await js(o.step.replaceAll("$F", String(f))); if (!see) continue;
  const q = (await send("Page.captureScreenshot", { format: "jpeg", quality: 70 })).result; if (!q?.data) { await nap(1500); continue; } console.log(`PIC ${o.name} ${String(++n).padStart(5, "0")} ${q.data}`); }
if (o.after) console.log("SAY after:", await js(o.after)); console.log("SAY", o.name, n, "pictures,", sec(), "s in all"); if (said.length) console.log("SAY page errors:", said.slice(0, 3).join(" | ")); if (!n) console.log("SAY", log.slice(-800));
c.kill(); v.kill(); process.exit(0);
