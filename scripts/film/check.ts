/** The finished mp4 as a player gets it: bun check.ts <mp4> <list.json> <folder> t,t,t : pictures at those seconds, its length, and how far its sound is from the clips' own (ms). */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [file, listPath, out, times] = process.argv.slice(2) as [string, string, string, string]; mkdirSync(out, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch(r) { const p = new URL(r.url).pathname; if (p === "/v.mp4") { const f = Bun.file(file), m = /bytes=(\d+)-(\d*)/.exec(r.headers.get("range") ?? ""); if (!m) return new Response(f, { headers: { "accept-ranges": "bytes" } }); const a = Number(m[1]), b = m[2] ? Number(m[2]) : f.size - 1; return new Response(f.slice(a, b + 1), { status: 206, headers: { "content-range": `bytes ${a}-${b}/${f.size}`, "accept-ranges": "bytes", "content-type": "video/mp4" } }); } return new Response("<video id=v muted src=/v.mp4 preload=auto></video>", { headers: { "content-type": "text/html" } }); } });
const dbg = 9600 + Math.floor(Math.random() * 90), chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-check-${dbg}`, "--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = () => { Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" }); process.exit(0); }; setTimeout(stop, 150_000);
for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?http://127.0.0.1:${srv.port}/`, { method: "PUT" })).json()) as any, ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waits = new Map<number, (v: any) => void>(); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); };
const js = async (expression: string) => { const r = await new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } })))); if (r?.exceptionDetails) console.log("JS", String(r.exceptionDetails.exception?.description).slice(0, 300)); return r?.result?.value; };
for (let i = 0; i < 40 && !(await js("document.getElementById('v')?.readyState >= 3")); i++) await Bun.sleep(300);
console.log("video", await js("JSON.stringify([v.duration, v.videoWidth, v.videoHeight, v.readyState, v.error?.message])"));
for (const t of times.split(",")) { const u = await js(`(async () => { v.currentTime = ${t}; await new Promise((ok) => v.addEventListener("seeked", ok, { once: true })); await Promise.race([new Promise((ok) => v.requestVideoFrameCallback(ok)), new Promise((ok) => setTimeout(ok, 500))]); const c = document.createElement("canvas"); c.width = 874; c.height = 402; c.getContext("2d").drawImage(v, 0, 0, 874, 402); return c.toDataURL("image/jpeg", .85); })()`); if (u) writeFileSync(`${out}/t${t.padStart(5, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64")); }
console.log("plays", await js(`(async () => { v.currentTime = 0; await v.play(); const t = performance.now(); await new Promise((ok) => setTimeout(ok, 4000)); const q = v.getVideoPlaybackQuality(); return JSON.stringify([v.currentTime, (performance.now() - t) / 1000, q.totalVideoFrames, q.droppedVideoFrames]); })()`));
const n = await js(`(async () => { const b = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await (await fetch("/v.mp4")).arrayBuffer()); window.L = b.getChannelData(0); return b.length; })()`);
const list = JSON.parse(readFileSync(listPath, "utf8")) as { dir: string; from: number; to: number }[]; let at = 0;
for (const c of list) {
  const w = readFileSync(`${c.dir}/sound.wav`), N = (c.to - c.from + 1) * 1600 - 14400, off = 4800, mine = new Float32Array(N); for (let i = 0; i < N; i++) mine[i] = w.readInt16LE(44 + ((c.from - 1) * 1600 + off + i) * 4) / 32768;
  const his = JSON.parse(await js(`JSON.stringify(Array.from(L.subarray(${at + off - 4800}, ${at + off + N + 4800}), (x) => Math.round(x * 1e4) / 1e4))`)) as number[];
  let best = -1, lag = 0; for (let k = 0; k <= 9600; k += 8) { let s = 0; for (let i = 0; i < N; i += 7) s += mine[i]! * (his[i + k] ?? 0); if (s > best) (best = s), (lag = k); }
  console.log(`sound of ${c.dir.split("/").pop()}: ${(((lag - 4800) / 48000) * 1000).toFixed(1)} ms late`); at += (c.to - c.from + 1) * 1600;
}
console.log("sound", n / 48000, "s"); stop();
