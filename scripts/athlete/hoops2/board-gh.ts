// The backboard counted and shown in a browser without a screen (GitHub):  bun scripts/athlete/hoops2/board-gh.ts "what=gl&n=14&rows=5"   Lines, and PICTURE <name> <jpeg in base64>
import { spawn } from "node:child_process";
const what = process.argv[2] ?? "what=gl&n=14", nap = (ms: number) => new Promise((r) => setTimeout(r, ms)), P = 5398, most = Number(process.env.MOST ?? 900);
const v = spawn("bun", ["--bun", "node_modules/vite/bin/vite.js", "--config", "scripts/athlete/vite.hoops2.config.ts"], { env: { ...process.env, PORT: String(P) }, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; for (const s of [v.stdout, v.stderr]) s.on("data", (d) => (log += d));
for (let i = 0; i < 120; i++) { try { await fetch(`http://127.0.0.1:${P}/hoops2/board.html`); break; } catch { await nap(500); } }
const c = spawn("google-chrome", ["--headless=new", "--mute-audio", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=844,390", "--remote-debugging-port=9223", `--user-data-dir=/tmp/fb-${Date.now()}`, "about:blank"], { stdio: "ignore" });
let tab: any; for (let i = 0; i < 80 && !tab; i++) { try { tab = await (await fetch("http://127.0.0.1:9223/json/new?about:blank", { method: "PUT" })).json(); } catch { await nap(500); } }
if (!tab) { console.log("no browser"); v.kill(); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl), wait = new Map<number, (x: any) => void>(), said: string[] = []; let id = 0; await new Promise((r) => (ws.onopen = r));
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m); else if (m.method === "Runtime.exceptionThrown") said.push(String(m.params.exceptionDetails.exception?.description).slice(0, 300)); };
const send = (method: string, params: object = {}) => new Promise<any>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params })))), ask = async (x: string) => (await send("Runtime.evaluate", { expression: x, returnByValue: true })).result?.result?.value;
await send("Runtime.enable"); await send("Page.enable"); const t0 = Date.now();
// (The first time round vite may still be getting its parts together: once more then.)
for (let go = 0; go < 2; go++) { await send("Page.navigate", { url: `http://127.0.0.1:${P}/hoops2/board.html?arcade=1&${what}` }); while ((await ask("document.title")) !== "done" && Date.now() - t0 < most * 1000 * (go + 1)) { await nap(1000); if (said.length) break; } if ((await ask("document.title")) === "done") break; if (!go) (said.length = 0), await nap(4000); }
const r = await ask("window.board ? JSON.stringify(window.board) : ''"); const d = r ? JSON.parse(r) : null; if (d) { console.log(`BOARD ${what}: ${d.found}\n${d.all.join("\n")}`); if (d.rows) console.log(`PICTURE board-${d.what} ${d.rows.split(",")[1]}`); } else console.log(`NOTHING ${what} ${said.join(" | ")} ${log.slice(-400)}`); console.log(`took ${Math.round((Date.now() - t0) / 1000)} s`); ws.close(); c.kill(); v.kill(); process.exit(r ? 0 : 1);
