/**
 * Cards 3.0 sounds (Look Lab only for now), synthesized like card-sound.ts and
 * gated by the same Sound switch. Built to sound like the real thing: foil film
 * crackles (many tiny noise grains, not one hiss), a tear is a fast run of
 * grains that rises in pitch with the finger, cards slide out with a papery
 * brush, a flip is a snap plus a soft air puff, a card lands with a tap on felt,
 * and the big pulls get a short musical stinger in a little reverb.
 */
import { cardAudio } from "./card-sound";

let noiseBuf: AudioBuffer | null = null;
let verb: { ctx: AudioContext; node: ConvolverNode; out: GainNode } | null = null;

function noise(a: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  noiseBuf = b; return b;
}

/** A small room reverb, made once from decaying noise. */
function reverb(a: AudioContext): AudioNode {
  if (verb && verb.ctx === a) return verb.node;
  const len = Math.floor(a.sampleRate * 2.2); const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 200 ? i / 200 : 1); }
  const node = a.createConvolver(); node.buffer = ir; const out = a.createGain(); out.gain.value = 0.32;
  node.connect(out).connect(a.destination);
  verb = { ctx: a, node, out }; return node;
}

/** One burst of filtered noise. */
function grain(a: AudioContext, at: number, dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = "bandpass", wet = 0) {
  const s = a.createBufferSource(); s.buffer = noise(a);
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + Math.min(0.004, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(a.destination);
  if (wet > 0) { const w = a.createGain(); w.gain.value = wet; g.connect(w).connect(reverb(a)); }
  s.start(at, Math.random() * 1.5, dur + 0.02);
}

function tone(a: AudioContext, at: number, freq: number, dur: number, vol: number, type: OscillatorType = "sine", glideTo?: number, wet = 0) {
  const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  if (wet > 0) { const w = a.createGain(); w.gain.value = wet; g.connect(w).connect(reverb(a)); }
  o.start(at); o.stop(at + dur + 0.05);
}

/** The pack being handled: a handful of foil crackles. */
export function crinkle(amount = 1) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime; const n = Math.round(6 + amount * 10);
  for (let i = 0; i < n; i += 1) grain(a, t + Math.random() * 0.22 * (0.6 + amount * 0.4), 0.004 + Math.random() * 0.012, 2500 + Math.random() * 6000, 1.2 + Math.random() * 2, (0.05 + Math.random() * 0.13) * amount);
}

/** The pack landing on the felt mat. */
export function packLand() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  tone(a, t, 120, 0.12, 0.35, "sine", 55);
  grain(a, t, 0.08, 700, 0.7, 0.25, "lowpass");
  for (let i = 0; i < 7; i += 1) grain(a, t + 0.01 + Math.random() * 0.12, 0.006, 3500 + Math.random() * 4000, 2, 0.06);
}

/** A stretch of tearing as the finger pulls (call as the tear advances; p is 0…1 across the pack). */
export function tearBit(p: number) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  const n = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i += 1) grain(a, t + i * (0.006 + Math.random() * 0.006), 0.006 + Math.random() * 0.008, 1400 + p * 2600 + Math.random() * 1500, 1.6, 0.11 + Math.random() * 0.08);
  grain(a, t, 0.05, 500 + p * 400, 0.8, 0.05, "lowpass");
}

/** The tear finishing: a fast zip and the strip coming free. */
export function tearDone() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  for (let i = 0; i < 26; i += 1) { const u = i / 26; grain(a, t + u * 0.16 + Math.random() * 0.004, 0.007, 1800 + u * 4200, 1.5, 0.16 * (1 - u * 0.4)); }
  grain(a, t, 0.18, 900, 0.6, 0.12, "lowpass");
  for (let i = 0; i < 8; i += 1) grain(a, t + 0.18 + Math.random() * 0.25, 0.005, 4000 + Math.random() * 4000, 2, 0.05);
}

/** Cards sliding out of the pack: a papery brush. */
export function cardsSlide() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  const s = a.createBufferSource(); s.buffer = noise(a);
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.6; f.frequency.setValueAtTime(2800, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.4);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random(), 0.5);
}

/** A card set down on the felt. */
export function cardTap(vol = 1) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  grain(a, t, 0.035, 1600, 0.9, 0.16 * vol, "lowpass");
  tone(a, t, 210, 0.05, 0.08 * vol, "sine", 120);
}

/** A card flipped over: the snap of the stock and a puff of air. */
export function cardFlip(weight = 0) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  grain(a, t, 0.005, 3200, 1.4, 0.32);
  grain(a, t + 0.004, 0.012, 1800, 1.0, 0.14);
  const s = a.createBufferSource(); s.buffer = noise(a);
  const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(900 + weight * 300, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.16);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
  s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random(), 0.2);
}

/** The serial stamp pressing into the card. */
export function stampPress() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  tone(a, t, 90, 0.16, 0.45, "sine", 48);
  grain(a, t, 0.05, 1200, 0.8, 0.25, "lowpass");
  tone(a, t + 0.005, 2350, 0.35, 0.05, "triangle", undefined, 0.5);
}

/** A build-up before a big card: noise and a tone rising together. */
export function riser(sec: number, strength = 1) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  const s = a.createBufferSource(); s.buffer = noise(a); s.loop = true;
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.5; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5200, t + sec);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 * strength, t + sec * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + sec + 0.05);
  s.connect(f).connect(g).connect(a.destination);
  const w = a.createGain(); w.gain.value = 0.4; g.connect(w).connect(reverb(a));
  s.start(t); s.stop(t + sec + 0.1);
  const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(220, t + sec);
  const of = a.createBiquadFilter(); of.type = "lowpass"; of.frequency.setValueAtTime(200, t); of.frequency.exponentialRampToValueAtTime(1800, t + sec);
  const og = a.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.07 * strength, t + sec * 0.9); og.gain.exponentialRampToValueAtTime(0.0001, t + sec + 0.05);
  o.connect(of).connect(og).connect(a.destination); o.start(t); o.stop(t + sec + 0.1);
}

/** Two slow heartbeats (Black 1/1). */
export function heartbeat() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  for (const at of [0, 0.22, 0.75, 0.97]) { tone(a, t + at, 62, 0.18, at % 0.75 ? 0.32 : 0.45, "sine", 40); grain(a, t + at, 0.05, 180, 0.7, 0.12, "lowpass"); }
}

const CHORDS: Record<1 | 2 | 3, number[]> = { 1: [659.25, 987.77, 1318.5], 2: [392, 493.88, 587.33, 783.99], 3: [261.63, 329.63, 392, 523.25, 659.25, 783.99] };

/** The reveal: tier 1 a light shimmer, 2 a warm chord and a bell, 3 an impact and a full chord in the room. */
export function sting(tier: 1 | 2 | 3) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  if (tier >= 3) { tone(a, t, 110, 0.9, 0.5, "sine", 32); grain(a, t, 0.7, 2600, 0.5, 0.22, "lowpass", 0.6); }
  if (tier >= 2) tone(a, t, CHORDS[tier][0]! / 2, 1.6, 0.12, "triangle", undefined, 0.5);
  CHORDS[tier].forEach((fq, i) => {
    const at = t + (tier === 1 ? i * 0.06 : i * 0.025);
    tone(a, at, fq, tier === 1 ? 0.9 : 2.2, (tier === 1 ? 0.07 : 0.06), "sine", undefined, 0.7);
    tone(a, at, fq * 2.005, tier === 1 ? 0.5 : 1.2, 0.025, "sine", undefined, 0.8);
  });
  if (tier >= 2) for (let k = 0; k < 10; k += 1) tone(a, t + 0.05 + k * 0.05 + Math.random() * 0.03, 2000 + Math.random() * 3000, 0.25, 0.02, "sine", undefined, 0.8);
}

/** Gold dust: a few high glints. */
export function glints(n = 6) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  for (let k = 0; k < n; k += 1) tone(a, t + Math.random() * 0.6, 3000 + Math.random() * 3500, 0.2, 0.025, "sine", undefined, 0.8);
}

/** A cardboard box: the wrap tearing off is a tear; the lid lifting is a soft suction pop. */
export function lidPop() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  tone(a, t, 180, 0.12, 0.18, "sine", 90);
  grain(a, t, 0.1, 600, 0.7, 0.18, "lowpass");
}

/** The end: the pull laid out on the mat. */
export function settle() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  [0, 0.06, 0.12].forEach((d) => grain(a, t + d, 0.03, 1500, 0.9, 0.1, "lowpass"));
  [523.25, 783.99, 1046.5].forEach((fq, i) => tone(a, t + 0.15 + i * 0.08, fq, 1.2, 0.05, "sine", undefined, 0.6));
}

/* ------------------------------------------------- Player Card sounds (3.0) */

/** A facet catching the light as the card tilts: a small glass ting in the room. */
export function facet(vol = 1) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  const f = 3600 + Math.random() * 1600;
  tone(a, t, f, 0.32, 0.035 * vol, "sine", f * 0.985, 0.6);
  tone(a, t, f * 2.01, 0.16, 0.012 * vol, "sine", undefined, 0.6);
  grain(a, t, 0.012, 9000, 1.5, 0.04 * vol, "highpass");
}

/** One step of the card cracking before a level-up: glass stress, rising with each step (0–4). */
export function crackle(step: number) {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  const n = 4 + step * 2;
  for (let i = 0; i < n; i += 1) grain(a, t + Math.random() * 0.09, 0.004 + Math.random() * 0.01, 3000 + step * 900 + Math.random() * 4000, 3, 0.05 + step * 0.015, "bandpass", 0.25);
  tone(a, t, 900 + step * 260, 0.08, 0.02, "triangle", 700 + step * 200, 0.3);
}

/** The card bursting into its new material: an impact, a shower of glass and a tail in the room. */
export function shatter() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  tone(a, t, 120, 0.7, 0.45, "sine", 34);
  grain(a, t, 0.5, 1800, 0.6, 0.3, "lowpass", 0.6);
  for (let i = 0; i < 46; i += 1) {
    const at = t + 0.02 + Math.pow(Math.random(), 1.6) * 0.75;
    grain(a, at, 0.006 + Math.random() * 0.02, 2500 + Math.random() * 7000, 2 + Math.random() * 3, 0.03 + Math.random() * 0.07, "bandpass", 0.5);
  }
  for (let k = 0; k < 7; k += 1) tone(a, t + 0.1 + k * 0.07 + Math.random() * 0.04, 2400 + Math.random() * 3200, 0.4, 0.02, "sine", undefined, 0.7);
}

/** The new tier landing: metals ring, gems sing, Diamond and Eclipse get the full chord. Kind = MATERIAL_KIND_INDEX. */
export function tierLand(kind: number) {
  const a = cardAudio(); if (!a) return;
  sting(kind >= 2 ? 3 : kind === 1 ? 2 : 1);
  glints(kind >= 2 ? 10 : 6);
}

/** A new Player Card arriving (bought or claimed): a soft lift and a bright chord. */
export function cardArrive() {
  const a = cardAudio(); if (!a) return;
  const t = a.currentTime;
  grain(a, t, 0.25, 900, 0.8, 0.08, "lowpass", 0.4);
  tone(a, t, 220, 0.5, 0.08, "sine", 330, 0.4);
  setTimeout(() => sting(2), 180);
}
