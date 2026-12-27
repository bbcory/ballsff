// One page of numbers in a browser without a screen. bun scripts/athlete/_gh_browser.ts <folder> <query>
import { spawn } from "node:child_process";
const [root, query] = process.argv.slice(2) as [string, string], PORT = 5318, nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
const v = spawn("bun", ["--bun", "node_modules/vite/bin/vite.js", "--config", "scripts/athlete/_gh_vite.config.ts"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "inherit", "inherit"] });
for (let i = 0; i < 90; i++) { try { await fetch(`http://127.0.0.1:${PORT}/football/check.html`); break; } catch { await nap(500); } }
const c = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--remote-debugging-port=9222", "--user-data-dir=/tmp/chrome-x", "about:blank"], { stdio: "ignore" });
let tab: any; for (let i = 0; i < 60 && !tab; i++) { try { tab = await (await fetch(`http://127.0.0.1:9222/json/new?${encodeURIComponent(`http://127.0.0.1:${PORT}/football/check.html?${query}`)}`, { method: "PUT" })).json(); } catch { await nap(500); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = new Map<number, (x: any) => void>(), said: string[] = [];
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) wait.get(m.id)?.(m.result); else if (m.method === "Runtime.exceptionThrown") said.push(m.params.exceptionDetails.exception?.description?.slice(0, 300) ?? "?"); };
const send = (method: string, params: object = {}) => new Promise<any>((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params })))); await send("Runtime.enable");
const ask = async (x: string) => (await send("Runtime.evaluate", { expression: x, returnByValue: true }))?.result?.value; let t = "", again = 0;
for (let i = 0; i < 600; i++) { t = await ask("document.title"); if (t === "done") break; if (said.length && !again && i > 40 && t !== "done" && !/play/.test(t)) { again = 1; said.length = 0; await send("Page.reload"); } await nap(500); }
const all = await ask("document.getElementById('t')?.textContent"); let out: any = {}; try { out = JSON.parse(all); } catch { console.log("no numbers:", t, said.join(" | "), String(all).slice(0, 300)); }
// (What it costs is the machine's, not the game's.)
const skip = /ms|cost|fps|time|draw|call|tri/i, kept = Object.fromEntries(Object.entries(out).filter(([k]) => !skip.test(k)));
const h = new Bun.CryptoHasher("sha256").update(JSON.stringify(kept)).digest("hex").slice(0, 16);
console.log("RESULT", query, "|", out.jumpsPer1000, "/", out.slide, "/", out.frames, "| all of it", h, "| left out", Object.keys(out).filter((k) => skip.test(k)).join(","));
ws.close(); c.kill(); v.kill(); process.exit(out.frames ? 0 : 1);
