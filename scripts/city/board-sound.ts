/**
 * City · what one hears of the skateboard: the wheels on the asphalt, the tail as it hits the street, the wheels as they come down, the tail dragging.
 * All made here, nothing loaded, close by him and a little under soft (the "Game" slider turns it, as his steps). Told once a picture how he rides
 * (board-him.ts); not told for a moment (a door, a room, a game), it is silent by itself.
 */
import { dice, RATE } from "@/components/rebuild/gameday/audio/bodies";
import { hopHeight, HOP } from "./board-body";
import type { Shot } from "./board-ride";

/** Where it goes in: the town's sound, near him (corner-sound.ts `own`). Null while it is off. */
export type Own = () => { ctx: AudioContext; out: AudioNode } | null;
export const hears: { it: Own | null } = { it: null };
/** How loud each is at the most (his steps: 0.07, a door: 0.11). */
export const LEVEL = { roll: 0.05, drag: 0.03, grind: 0.04, pop: 0.06, lands: 0.1, catches: 0.03, kerb: 0.055, foot: 0.03 } as const;
type Once = "pop" | "lands" | "catches" | "kerb" | "foot";

const topped = (o: Float32Array<ArrayBuffer>) => {
  const top = o.reduce((v, x) => Math.max(v, Math.abs(x)), 1e-9);
  for (let i = 0; i < o.length; i++) o[i]! /= top;
  return o;
};
/** Noise between two pitches, `long` seconds that go round without a seam. `grain`: small stones under the wheels (a second). */
export function rolling(low: number, high: number, long: number, grain: number, seed: number): Float32Array<ArrayBuffer> {
  const r = dice(seed), n = Math.floor(long * RATE), seam = Math.floor(0.12 * RATE), raw = new Float32Array(n + seam);
  const [a, b] = [high, low].map((hz) => 1 - Math.exp((-2 * Math.PI * hz) / RATE)) as [number, number];
  let [l1, l2, h1, tick, rough] = [0, 0, 0, 0, 1];
  for (let i = 0; i < raw.length; i++) {
    if (r() < grain / RATE) tick = 0.6 + r();
    tick *= 0.9965;
    // (No street is even: it swells and thins a few times a second.)
    if (i % 1200 === 0) rough = rough * 0.6 + (0.7 + r() * 0.6) * 0.4;
    l1 += (r() * 2 - 1 - l1) * a, (l2 += (l1 - l2) * a), (h1 += (l2 - h1) * b);
    raw[i] = (l2 - h1) * rough * (1 + tick * 1.6);
  }
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, i / seam);
    o[i] = raw[i]! * Math.sqrt(k) + (i < seam ? raw[n + i]! * Math.sqrt(1 - k) : 0);
  }
  return topped(o);
}
/** Steel along steel: a rough hiss with the rail's own notes in it. Goes round without a seam (whole turns of each note). */
export function scraping(long = 1.3): Float32Array<ArrayBuffer> {
  const o = rolling(1100, 5200, long, 140, 7), n = o.length;
  for (let i = 0; i < n; i++) {
    let ring = 0;
    for (const [hz, k] of [[830, 0.2], [1490, 0.16], [2310, 0.1]] as const) ring += k * Math.sin((2 * Math.PI * Math.round(hz * long) * i) / n);
    o[i] = o[i]! * 0.75 + ring * (0.35 + 0.65 * Math.abs(o[i]!));
  }
  return topped(o);
}
/** Wood and steel on the street: knocks [at, how strong], each with the deck's own pitches, and a rattle of the trucks behind. */
export function knocks(at: readonly (readonly [number, number])[], hz: number, ring: number, rattle: number, long: number, seed: number): Float32Array<ArrayBuffer> {
  const r = dice(seed), o = new Float32Array(Math.ceil(long * RATE)), a = 1 - Math.exp((-2 * Math.PI * 3200) / RATE), way = 0.96 + r() * 0.08;
  let lp = 0;
  for (let i = 0; i < o.length; i++) {
    lp += (r() * 2 - 1 - lp) * a;
    let v = 0;
    for (const [from, k] of at) {
      const t = i / RATE - from;
      if (t < 0) continue;
      const on = Math.min(1, t / 0.0006), p = 2 * Math.PI * hz * way * t;
      v += k * on * (0.7 * Math.sin(p) * Math.exp(-t / ring) + 0.4 * Math.sin(p * 2.31) * Math.exp(-t / (ring * 0.55)) + 0.22 * Math.sin(p * 4.7) * Math.exp(-t / (ring * 0.3)) + lp * (1.5 * Math.exp(-t / 0.004) + rattle * Math.exp(-t / 0.035)));
    }
    o[i] = v * Math.min(1, (o.length - i) / 300);
  }
  return topped(o);
}
const MAKES: Record<Once, (take: number) => Float32Array<ArrayBuffer>> = {
  pop: (k) => knocks([[0, 1]], 410, 0.022, 0.35, 0.16, 71 + k),
  lands: (k) => knocks([[0, 1], [0.012 + k * 0.004, 0.7]], 175, 0.032, 0.8, 0.24, 91 + k),
  catches: (k) => knocks([[0, 1], [0.018, 0.5]], 300, 0.014, 0.2, 0.09, 111 + k),
  kerb: (k) => knocks([[0, 0.8], [0.075 - k * 0.008, 1]], 210, 0.024, 0.7, 0.24, 131 + k),
  foot: (k) => knocks([[0, 1]], 110, 0.014, 1.3, 0.1, 151 + k),
};
/** Pure: how loud the wheels roll and the tail drags, and how high the wheels sound. */
export function rolls(k: Pick<Shot, "state" | "t" | "speed">): { roll: number; drag: number; pitch: number; grind: number } {
  const v = Math.min(1.1, k.speed / 30), on = k.state !== "off" && !(k.state === "on" && k.t < 0.5) && !(k.state === "leave" && k.t > 0.35), up = k.state === "drop" || k.state === "hop" && hopHeight(k.t) > 0.03;
  if (!on || up || k.speed < 0.4) return { roll: 0, drag: 0, pitch: 0.7, grind: 0 };
  if (k.state === "grind") return { roll: 0, drag: 0, pitch: 0.7, grind: Math.min(1, 0.4 + 0.6 * v) };
  return { roll: Math.min(1, k.speed / 5) * (0.6 + 0.4 * v) * (k.state === "brake" ? 0.6 : 1), drag: k.state === "brake" ? Math.min(1, k.t / 0.2) * Math.min(1, k.speed / 14) : 0, pitch: 0.68 + 0.5 * v, grind: 0 };
}
/** Pure: what happened since the picture before. */
export function happens(was: Shot | null, k: Shot): Once[] {
  const out: Once[] = [], same = was?.state === k.state && k.t >= (was?.t ?? 0), past = (at: number) => k.t >= at && (same ? was!.t < at : k.t < at + 0.05);
  if (k.state === "hop") {
    if (past(HOP.pop)) out.push("pop");
    if (k.trick === "kickflip" && past(HOP.pop + 0.4)) out.push("catches");
    if (past(HOP.lands)) out.push("lands");
  }
  // (Onto an edge, and off its end down to the street.)
  if (k.state === "grind" && !same) out.push("kerb");
  if (was?.state === "drop" && k.state !== "drop") out.push("lands");
  if (k.state === "on" && past(0.5)) out.push("kerb");
  if (k.state === "leave" && past(0.45)) out.push("pop");
  if (was && k.kerb < was.kerb && k.state !== "hop") out.push("kerb");
  if (k.touch && !was?.touch) out.push("foot");
  return out;
}

export class BoardSound {
  private of: AudioContext | null = null;
  private bufs = new Map<string, AudioBuffer>();
  private loops: { src: AudioBufferSourceNode; g: GainNode }[] = [];
  private was: Shot | null = null;
  private take = 0;

  step(k: Shot, own = hears.it?.() ?? null) {
    const said = happens(this.was, k);
    this.was = { ...k };
    if (!own) return this.stop();
    const { ctx, out } = own;
    if (this.of !== ctx) (this.stop(), this.bufs.clear(), (this.of = ctx));
    for (const w of said) this.once(ctx, out, w, k.speed);
    const r = rolls(k), t = ctx.currentTime;
    if (!this.loops.length) {
      if (k.state === "off") return;
      this.loops = [rolling(160, 1500, 1.9, 26, 5), rolling(700, 3600, 1.1, 60, 6), scraping()].map((o, i) => {
        const b = this.buffer(ctx, `loop${i}`, () => o), src = ctx.createBufferSource(), g = ctx.createGain();
        (src.buffer = b), (src.loop = true), (g.gain.value = 0);
        src.connect(g).connect(out), src.start();
        return { src, g };
      });
    }
    this.loops.forEach(({ src, g }, i) => {
      const v = [LEVEL.roll * r.roll, LEVEL.drag * r.drag, LEVEL.grind * r.grind][i]!;
      src.playbackRate.setTargetAtTime(i ? 1 : r.pitch, t, 0.08);
      g.gain.cancelScheduledValues(t);
      // (In the air it is gone at once. And told nothing more, it goes by itself.)
      g.gain.setTargetAtTime(v, t, v ? 0.06 : 0.015);
      g.gain.setTargetAtTime(0, t + 0.2, 0.05);
    });
    if (k.state === "off") this.stop();
  }
  /** On foot, or away: nothing goes on. */
  stop() {
    for (const { src, g } of this.loops) {
      const t = src.context.currentTime;
      g.gain.cancelScheduledValues(t), g.gain.setTargetAtTime(0, t, 0.03);
      src.stop(t + 0.3), (src.onended = () => g.disconnect());
    }
    this.loops = [];
    if (this.was?.state !== "off") this.was = null;
  }
  private buffer(ctx: AudioContext, key: string, make: () => Float32Array<ArrayBuffer>): AudioBuffer {
    let b = this.bufs.get(key);
    if (!b) {
      const o = make();
      (b = ctx.createBuffer(1, o.length, RATE)).copyToChannel(o, 0);
      this.bufs.set(key, b);
    }
    return b;
  }
  private once(ctx: AudioContext, out: AudioNode, w: Once, speed: number) {
    const i = (this.take = (this.take + 1) % 3), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = this.buffer(ctx, w + i, () => MAKES[w](i));
    src.playbackRate.value = 0.96 + Math.random() * 0.08;
    g.gain.value = LEVEL[w] * (w === "kerb" ? 0.55 + 0.45 * Math.min(1, speed / 24) : 1);
    src.connect(g).connect(out);
    src.onended = () => g.disconnect();
    src.start();
    (globalThis as { __corner?: unknown[] }).__corner?.push([+ctx.currentTime.toFixed(2), `board:${w}`, +g.gain.value.toFixed(3), 0]);
  }
}
