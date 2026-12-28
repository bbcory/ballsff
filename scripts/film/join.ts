/**
 * Pictures and sound of shoot.ts, cut together with captions into one mp4 (H.264, AAC), by Chrome's own encoders; nothing is installed.
 *   bun scripts/film/join.ts <list.json> <out.mp4> [megabits]      list: [{ "dir", "from", "to", "say", "says"?: seconds it stands, "note"? }]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [listPath, out, mb = "2.3"] = process.argv.slice(2) as [string, string, string], list = JSON.parse(readFileSync(listPath, "utf8")) as { dir: string; from: number; to: number; say: string; says?: number }[];
const FPS = 30, RATE = 48000, W = 1748, H = 804, name = (d: string, i: number) => `${d}/p${String(i).padStart(5, "0")}.jpg`;
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch(r) { const u = new URL(r.url); if (u.pathname === "/") return new Response("<!doctype html><title>join</title>", { headers: { "content-type": "text/html" } }); const [, a, b] = u.pathname.split("/"); return new Response(Bun.file(name(list[Number(a)]!.dir, Number(b)))); } });
// Sound: every clip's own stretch, 30 ms in and 180 ms out, so no cut is heard as a click.
const total = list.reduce((n, c) => n + c.to - c.from + 1, 0), pcm = new Float32Array(Math.round((total / FPS) * RATE) * 2);
let at = 0;
for (const c of list) {
  const w = readFileSync(`${c.dir}/sound.wav`), n = ((c.to - c.from + 1) * RATE) / FPS, a = ((c.from - 1) * RATE) / FPS;
  for (let i = 0; i < n; i++) { const o = 44 + (a + i) * 4, k = Math.min(1, i / 1440, (n - i) / 8640); if (o + 4 <= w.length) for (let e = 0; e < 2; e++) pcm[(at + i) * 2 + e] = (w.readInt16LE(o + e * 2) / 32768) * k; }
  at += n;
}
let top = 0; for (const v of pcm) top = Math.max(top, Math.abs(v));
const gain = Math.min(1.6, 0.89 / Math.max(0.01, top));
for (let i = 0; i < pcm.length; i++) pcm[i]! *= gain;
console.log(`${(total / FPS).toFixed(1)} s, sound's top ${top.toFixed(2)}, times ${gain.toFixed(2)}`);
const dbg = 9500 + Math.floor(Math.random() * 90), chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${tmpdir()}/bb-join-${dbg}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = (why = "") => { if (why) console.log("stopped:", why); Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" }); process.exit(why ? 1 : 0); };
setTimeout(() => stop("time is up"), 540_000);
for (let i = 0; i < 80 && !(await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?http://127.0.0.1:${srv.port}/`, { method: "PUT" })).json()) as any, ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let id = 0; const waits = new Map<number, (v: any) => void>(); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id) waits.get(m.id)?.(m.result ?? m.error); };
const js = async (expression: string) => { const r = await new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } })))); if (r?.exceptionDetails) stop(String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 400)); return r?.result?.value; };
await Bun.sleep(600);
await js(`(() => { const X = (window.X = { v: [], a: [], fail: "" }), b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  X.cv = new OffscreenCanvas(${W}, ${H}); X.c = X.cv.getContext("2d"); X.n = 0;
  const take = (to) => (k, meta) => { const u = new Uint8Array(k.byteLength); k.copyTo(u); if (meta?.decoderConfig?.description) X[to + "cfg"] = b64(new Uint8Array(meta.decoderConfig.description.buffer ?? meta.decoderConfig.description)); X[to].push([b64(u), k.type === "key" ? 1 : 0, k.timestamp]); };
  X.ve = new VideoEncoder({ output: take("v"), error: (e) => (X.fail = String(e)) }); X.ve.configure({ codec: "avc1.640028", width: ${W}, height: ${H}, bitrate: ${Number(mb) * 1e6}, framerate: ${FPS}, avc: { format: "avc" }, latencyMode: "quality" });
  X.ae = new AudioEncoder({ output: take("a"), error: (e) => (X.fail = String(e)) }); X.ae.configure({ codec: "mp4a.40.2", sampleRate: ${RATE}, numberOfChannels: 2, bitrate: 160000 });
  X.pic = async (i, f, say, alpha) => { const b = await createImageBitmap(await (await fetch("/" + i + "/" + f)).blob()); const c = X.c; c.globalAlpha = 1; c.drawImage(b, 0, 0, ${W}, ${H});
    if (say && alpha > 0) { c.globalAlpha = alpha; c.font = "700 38px Arial"; const w = c.measureText(say).width + 60; c.fillStyle = "rgba(8,10,16,.82)"; c.beginPath(); c.roundRect(${W / 2} - w / 2, 706, w, 68, 20); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(say, ${W / 2}, 741); }
    const f2 = new VideoFrame(X.cv, { timestamp: Math.round(X.n * 1e6 / ${FPS}), duration: Math.round(1e6 / ${FPS}) }); X.ve.encode(f2, { keyFrame: X.n % 60 === 0 }); f2.close(); b.close(); X.n++; while (X.ve.encodeQueueSize > 8) await new Promise((ok) => setTimeout(ok, 4)); if (X.fail) throw new Error(X.fail); };
  X.snd = (s, at) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); const d = new AudioData({ format: "f32", sampleRate: ${RATE}, numberOfFrames: u.length / 8, numberOfChannels: 2, timestamp: Math.round(at * 1e6 / ${RATE}), data: u.buffer }); X.ae.encode(d); d.close(); };
  X.end = async () => { await X.ve.flush(); await X.ae.flush(); return [X.v.length, X.a.length, X.vcfg, X.acfg, X.fail]; }; })()`);
for (const [i, c] of list.entries()) for (let f = c.from; f <= c.to; f++) { const t = (f - c.from) / FPS, s = c.says ?? 4; await js(`X.pic(${i}, ${f}, ${JSON.stringify(c.say)}, ${Math.max(0, Math.min(1, (t - 0.1) / 0.2, (s - t) / 0.3)).toFixed(2)})`); }
for (let a = 0; a < pcm.length / 2; a += 48000) await js(`X.snd("${Buffer.from(pcm.buffer, a * 8, Math.min(48000, pcm.length / 2 - a) * 8).toString("base64")}", ${a})`);
const [nv, na, vcfg, acfg] = await js("X.end()");
const get = async (k: string, n: number) => { const o: [Buffer, number, number][] = []; for (let i = 0; i < n; i += 100) for (const x of await js(`X.${k}.slice(${i}, ${i + 100})`)) o.push([Buffer.from(x[0], "base64"), x[1], x[2]]); return o; };
const V = await get("v", nv), A = await get("a", na);
if (V.some((x, i) => i && x[2] < V[i - 1]![2])) stop("pictures out of order");
// The file: ftyp, moov (one picture track, one sound track), mdat.
const u32 = (...n: number[]) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v >>> 0, i * 4)); return b; }, u16 = (...n: number[]) => { const b = Buffer.alloc(n.length * 2); n.forEach((v, i) => b.writeUInt16BE(v, i * 2)); return b; };
const box = (t: string, ...d: (Buffer | string)[]) => { const b = Buffer.concat(d.map((x) => (typeof x === "string" ? Buffer.from(x, "latin1") : x))); return Buffer.concat([u32(b.length + 8), Buffer.from(t), b]); };
const MAT = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), ms = Math.round((total / FPS) * 1000);
const desc = (tag: number, d: Buffer) => Buffer.concat([Buffer.from([tag, 0x80, 0x80, 0x80, d.length]), d]);
const ac = Buffer.from(acfg ?? "EZA=", "base64");
const esds = box("esds", u32(0), desc(3, Buffer.concat([u16(2), Buffer.from([0]), desc(4, Buffer.concat([Buffer.from([0x40, 0x15, 0, 0, 0]), u32(160000, 160000), desc(5, ac)])), desc(6, Buffer.from([2]))])));
const avc1 = box("avc1", Buffer.alloc(6), u16(1), Buffer.alloc(16), u16(W, H), u32(0x480000, 0x480000, 0), u16(1), Buffer.alloc(32), u16(24, 0xffff), box("avcC", Buffer.from(vcfg, "base64")), box("colr", "nclx", u16(1, 1, 1), Buffer.from([0])));
const mp4a = box("mp4a", Buffer.alloc(6), u16(1), Buffer.alloc(8), u16(2, 16, 0, 0), u32(RATE * 65536), esds);
// (Samples in groups of a second, sound beside its pictures, so a phone can begin at once.)
const groups: { v: number[]; a: number[] }[] = Array.from({ length: Math.ceil(total / FPS) + 1 }, () => ({ v: [], a: [] }));
V.forEach((_, i) => groups[Math.floor(i / FPS)]!.v.push(i)), A.forEach((_, i) => groups[Math.min(groups.length - 1, Math.floor((i * 1024) / RATE))]!.a.push(i));
const build = (base: number) => {
  let p = base; const off: Record<"v" | "a", number[]> = { v: [], a: [] }, per: Record<"v" | "a", number[]> = { v: [], a: [] };
  for (const g of groups) for (const k of ["v", "a"] as const) if (g[k].length) off[k].push(p), per[k].push(g[k].length), (p += g[k].reduce((n, i) => n + (k === "v" ? V : A)[i]![0].length, 0));
  const table = (k: "v" | "a", entry: Buffer, step: number) => { const S = k === "v" ? V : A, keys = V.flatMap((x, i) => (x[1] ? [i + 1] : [])); return box("stbl", box("stsd", u32(0, 1), entry), box("stts", u32(0, 1, S.length, step)), ...(k === "v" ? [box("stss", u32(0, keys.length, ...keys))] : []), box("stsc", u32(0, per[k].length), ...per[k].map((n, i) => u32(i + 1, n, 1))), box("stsz", u32(0, 0, S.length), ...S.map((x) => u32(x[0].length))), box("stco", u32(0, off[k].length, ...off[k]))); };
  const track = (n: number, k: "v" | "a", scale: number, dur: number, entry: Buffer, step: number, start: number) => box("trak", box("tkhd", u32(3, 0, 0, n, 0, ms, 0, 0), u16(0, 0, k === "a" ? 0x100 : 0, 0), MAT, u32(k === "v" ? W * 65536 : 0, k === "v" ? H * 65536 : 0)), box("edts", box("elst", u32(0, 1, ms, start, 0x10000))), box("mdia", box("mdhd", u32(0, 0, 0, scale, dur), u16(0x55c4, 0)), box("hdlr", u32(0, 0), k === "v" ? "vide" : "soun", u32(0, 0, 0), k === "v" ? "Picture\0" : "Sound\0"), box("minf", k === "v" ? box("vmhd", u32(1, 0, 0)) : box("smhd", u32(0, 0)), box("dinf", box("dref", u32(0, 1), box("url ", u32(1)))), table(k, entry, step))));
  return box("moov", box("mvhd", u32(0, 0, 0, 1000, ms, 0x10000), u16(0x100, 0), u32(0, 0), MAT, Buffer.alloc(24), u32(3)), track(1, "v", 15360, V.length * 512, avc1, 512, 0), track(2, "a", RATE, A.length * 1024, mp4a, 1024, Number(process.env["LATE"] ?? 0)));
};
const ftyp = box("ftyp", "isom", u32(0x200), "isomiso2avc1mp41"), size = build(0).length, moov = build(ftyp.length + size + 8);
const body = Buffer.concat(groups.flatMap((g) => [...g.v.map((i) => V[i]![0]), ...g.a.map((i) => A[i]![0])]));
writeFileSync(out, Buffer.concat([ftyp, moov, u32(body.length + 8), Buffer.from("mdat"), body]));
console.log(`${V.length} pictures, ${A.length} pieces of sound, ${((ftyp.length + moov.length + body.length) / 1e6).toFixed(1)} MB, first sound at ${A[0]?.[2]}`);
stop();
