/** A stretch of a game mixed down to one file, the way mix.ts does on the phone (one ear: the sides are added up). */
import { RATE, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue, Venue } from "../../src/components/rebuild/gameday/audio/ear";
import { echo, ROOM } from "../../src/components/rebuild/gameday/audio/room";

export function wav(o: Float32Array, rate = RATE): Buffer {
  const b = Buffer.alloc(44 + o.length * 2);
  b.write("RIFF", 0), b.writeUInt32LE(36 + o.length * 2, 4), b.write("WAVEfmt ", 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24), b.writeUInt32LE(rate * 2, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write("data", 36), b.writeUInt32LE(o.length * 2, 40);
  for (let i = 0; i < o.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, o[i]!)) * 32767), 44 + i * 2);
  return b;
}
/** Fourier's transform in place (a power of two long). */
export function fft(re: Float64Array, im: Float64Array) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      const [a, c] = [re[i]!, im[i]!];
      (re[i] = re[j]!), (im[i] = im[j]!), (re[j] = a), (im[j] = c);
    }
  }
  for (let L = 2; L <= N; L <<= 1) {
    const h = L / 2;
    const [cs, sn] = [Float64Array.from({ length: h }, (_, k) => Math.cos((2 * Math.PI * k) / L)), Float64Array.from({ length: h }, (_, k) => -Math.sin((2 * Math.PI * k) / L))];
    for (let i = 0; i < N; i += L)
      for (let k = 0; k < h; k++) {
        const [p, q] = [i + k, i + k + h];
        const x = re[q]! * cs[k]! - im[q]! * sn[k]!;
        const y = re[q]! * sn[k]! + im[q]! * cs[k]!;
        (re[q] = re[p]! - x), (im[q] = im[p]! - y), (re[p]! += x), (im[p]! += y);
      }
  }
}
/** `x` in a place whose echo is `e`: a block at a time. */
function echoed(x: Float32Array, e: Float32Array): Float32Array {
  let N = 2;
  while (N < e.length * 2) N <<= 1;
  const step = N - e.length + 1;
  const [er, ei] = [new Float64Array(N), new Float64Array(N)];
  er.set(e);
  fft(er, ei);
  const out = new Float32Array(x.length);
  for (let at = 0; at < x.length; at += step) {
    const [re, im] = [new Float64Array(N), new Float64Array(N)];
    re.set(x.subarray(at, at + step));
    fft(re, im);
    // (Backwards: the same transform with the imaginary part turned over.)
    for (let k = 0; k < N; k++) {
      const a = re[k]! * er[k]! - im[k]! * ei[k]!;
      im[k] = -(re[k]! * ei[k]! + im[k]! * er[k]!);
      re[k] = a;
    }
    fft(re, im);
    for (let k = 0; k < N && at + k < out.length; k++) out[at + k]! += re[k]! / N;
  }
  return out;
}
export function mixdown(cues: readonly Cue[], T: number, sound: (id: SoundId, take: number) => Float32Array, venue: Venue): Float32Array {
  const dry = new Float32Array(T * RATE);
  const kept = new Map<string, Float32Array>();
  const get = (id: SoundId, take: number) => kept.get(`${id}${take}`) ?? (kept.set(`${id}${take}`, sound(id, take)), kept.get(`${id}${take}`)!);
  for (const c of cues) {
    const s = get(c.id, c.take);
    const n0 = Math.round(c.at * RATE);
    for (let i = 0; i * c.rate + (c.from ?? 0) * RATE < s.length - 1 && n0 + i < dry.length; i++) {
      const x = i * c.rate + (c.from ?? 0) * RATE;
      const k = Math.floor(x);
      dry[n0 + i]! += (s[k]! + (s[k + 1]! - s[k]!) * (x - k)) * c.vol;
    }
  }
  const o = Float32Array.from(dry);
  const room = ROOM[venue];
  const e = echo(venue, RATE);
  if (e) {
    const w = echoed(dry, e);
    for (let i = 0; i < o.length; i++) o[i]! += w[i]! * room.wet;
  }
  // (Silence between plays until there is a recorded murmur, as in the app. MURMUR=1 puts the made one in, to compare.)
  if (room.murmur && process.env["MURMUR"]) {
    const m = get("murmur", 0);
    for (let i = 0; i < o.length; i++) o[i]! += m[i % m.length]! * room.murmur * 2;
  }
  // The compressor: 3 to 1 over −18 dB, then everything up by 6 and a stop just under full.
  let env = 0;
  for (let i = 0; i < o.length; i++) {
    const a = Math.abs(o[i]!);
    env += (a - env) * (a > env ? 1 / (0.004 * RATE) : 1 / (0.2 * RATE));
    const over = Math.max(0, 20 * Math.log10(Math.max(1e-6, env)) + 18);
    o[i] = Math.tanh(o[i]! * Math.pow(10, (-over * (2 / 3)) / 20) * 1.8);
  }
  return o;
}
