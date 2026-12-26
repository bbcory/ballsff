/**
 * Every made sound as a file to listen to, with numbers and a picture of each (nobody who writes this can hear).
 *   bun scripts/sound/render.ts <folder> [only this one]
 * Numbers: how long until it has died down 20 and 40 dB, where its weight lies, what a phone's speaker keeps of it, its loudest tones.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { make, RATE, TAKES, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";
import { fft, wav } from "./tape";

const out = process.argv[2]!;
const only = process.argv[3];
mkdirSync(`${out}/pictures`, { recursive: true });

/** How loud each frequency is in `N` samples from `at` (N a power of two). */
function spectrum(o: Float32Array, at: number, N: number, flat = false): Float32Array {
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (o[at + i] ?? 0) * (flat ? 1 : 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  fft(re, im);
  return Float32Array.from({ length: N / 2 }, (_, k) => Math.hypot(re[k]!, im[k]!));
}
function png(w: number, h: number, px: (x: number, y: number) => readonly [number, number, number]): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(px(x, y), y * (w * 3 + 1) + 1 + x * 3);
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const chunk = (t: string, d: Buffer) => {
    const b = Buffer.concat([Buffer.from(t), d]);
    let c = 0xffffffff;
    for (const v of b) c = T[(c ^ v) & 255]! ^ (c >>> 8);
    const [l, e] = [Buffer.alloc(4), Buffer.alloc(4)];
    l.writeUInt32BE(d.length), e.writeUInt32BE((c ^ 0xffffffff) >>> 0);
    return Buffer.concat([l, b, e]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0), head.writeUInt32BE(h, 4), (head[8] = 8), (head[9] = 2);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const db = (v: number) => 20 * Math.log10(Math.max(1e-9, v));
/** Waveform above, frequencies (0 to 8 kHz, up) over time below. */
function picture(o: Float32Array): Buffer {
  const p = pixels(o);
  return png(p.W, p.H, p.px);
}
function pixels(o: Float32Array) {
  const [W, H1, H2] = [420, 90, 190];
  const N = o.length > RATE ? 1024 : 256;
  const cols = Array.from({ length: W }, (_, x) => spectrum(o, Math.floor((x / W) * o.length) - N / 2, N));
  const top = Math.max(...cols.map((c) => Math.max(...c)));
  const wave = Array.from({ length: W }, (_, x) => {
    const s = o.subarray(Math.floor((x / W) * o.length), Math.max(1, Math.floor(((x + 1) / W) * o.length)));
    return [Math.min(...s), Math.max(...s)] as const;
  });
  const px = (x: number, y: number): readonly [number, number, number] => {
    if (y < H1) {
      const v = 1 - (2 * y) / H1;
      return v >= wave[x]![0] - 0.01 && v <= wave[x]![1] + 0.01 ? [90, 200, 255] : [18, 22, 30];
    }
    const f = (1 - (y - H1) / H2) * 8000;
    const k = Math.max(0, Math.min(1, (db(cols[x]![Math.round((f / RATE) * N)]! / top) + 60) / 60));
    if (Math.abs(f % 1000) < 22 && x % 6 < 1) return [120, 120, 120];
    return [Math.round(255 * Math.min(1, k * 1.6)), Math.round(255 * k * k), Math.round(140 * (1 - k) * k * 3)];
  };
  return { W, H: H1 + H2, px };
}

const rows: string[] = [];
/** All of them on one page, in the order of the list, five across. */
const sheet: Float32Array[] = [];
for (const id of Object.keys(TAKES) as SoundId[]) {
  if (only && id !== only) continue;
  const t0 = performance.now();
  const takes = Array.from({ length: TAKES[id] }, (_, k) => make(id, k));
  const ms = (performance.now() - t0) / takes.length;
  // The file: every take, a moment between them (the short ones twice through).
  const list = takes[0]!.length < RATE * 0.5 ? [...takes, ...takes] : takes;
  const gap = Math.round(RATE * (takes[0]!.length < RATE * 0.5 ? 0.35 : 0.6));
  const all = new Float32Array(list.reduce((a, t) => a + t.length + gap, gap));
  let at = gap;
  for (const t of list) all.set(t.map((v) => v * 0.7), at), (at += t.length + gap);
  writeFileSync(`${out}/${id}.wav`, wav(all));
  const o = takes[0]!;
  writeFileSync(`${out}/pictures/${id}.png`, picture(o));
  sheet.push(o);
  // How fast it dies: the last moment it is within 20 and 40 dB of its loudest 5 ms.
  const win = Math.round(RATE * 0.005);
  const env: number[] = [];
  for (let i = 0; i + win <= o.length; i += win) env.push(Math.sqrt(o.subarray(i, i + win).reduce((a, v) => a + v * v, 0) / win));
  const top = Math.max(...env);
  const last = (d: number) => env.findLastIndex((v) => db(v / top) > -d) * 5;
  const N = 4096;
  // (A struck thing starts at once: no fading in, or its slap wouldn't be counted. A long one is looked at in its middle.)
  const long = o.length > RATE * 0.7;
  const s = spectrum(o, long ? Math.round(o.length * 0.3) : 0, N, !long).map((v) => v * v);
  const sum = s.reduce((a, v) => a + v, 0);
  const part = (a: number, b: number) => Math.round((100 * s.reduce((x, v, k) => { const f = (k * RATE) / N; return f >= a && f < b ? x + v : x; }, 0)) / sum);
  const mid = s.reduce((a, v, k) => a + (v * k * RATE) / N, 0) / sum;
  const peaks = [...s.keys()].filter((k) => k > 2 && s[k]! > s[k - 1]! && s[k]! >= s[k + 1]! && s[k]! > s[k - 3]! * 1.5).sort((a, b) => s[b]! - s[a]!).slice(0, 5).map((k) => Math.round((k * RATE) / N));
  const rms = Math.sqrt(o.reduce((a, v) => a + v * v, 0) / o.length);
  rows.push(`${id.padEnd(11)} ${String(TAKES[id]).padStart(2)} takes ${(o.length / RATE).toFixed(2)}s | -20 dB ${String(last(20)).padStart(4)} ms, -40 dB ${String(last(40)).padStart(4)} ms | centre ${String(Math.round(mid)).padStart(4)} Hz | under 250: ${String(part(0, 250)).padStart(2)}%  250-1000: ${String(part(250, 1000)).padStart(2)}%  1-4k: ${String(part(1000, 4000)).padStart(2)}%  over: ${String(part(4000, 12000)).padStart(2)}% | rms ${db(rms).toFixed(0)} dB | made in ${ms.toFixed(1)} ms | ${peaks.join(" ")}`);
}
const all = sheet.map(pixels);
const [CW, CH] = [430, 290];
writeFileSync(`${out}/pictures/all.png`, png((CW * 5) >> 1, (CH * Math.ceil(all.length / 5)) >> 1, (x, y) => {
  const [X, Y] = [x * 2, y * 2];
  const p = all[Math.floor(Y / CH) * 5 + Math.floor(X / CW)];
  const [a, b] = [X % CW, Y % CH];
  return p && a < p.W && b < p.H ? p.px(a, b) : [60, 60, 60];
}));
console.log(rows.join("\n"));
