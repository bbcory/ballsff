/** What the rooms and the story's scenes are made with (rooms.ts). Pure: a roll of dice in, samples out, peak 0.9 at most. */
import { Band, RATE, ring, rush, slap, type Rand } from "./bodies";

const between = (r: Rand, a: number, z: number) => a + (z - a) * r();
const near = (r: Rand, v: number, by: number) => v * (1 + (r() * 2 - 1) * by);
const made = (secs: number, f: (o: Float32Array) => void) => {
  const o = new Float32Array(Math.round(secs * RATE));
  f(o);
  let top = 0;
  for (const v of o) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < o.length; i++) o[i] = (o[i]! / top) * 0.9;
  // (Never a click at its end.)
  for (let i = 0; i < 240 && i < o.length; i++) o[o.length - 1 - i]! *= i / 240;
  return o;
};
/** A pack pushed across the glass. */
export const slide = (r: Rand) =>
  made(
    0.45,
    (o) => (
      rush(o, r, 0.01, 0.34, near(r, 2600, 0.1), 1500, 1.2, 0.3, 0.35, 1.6),
      slap(o, r, 0.35, 12, near(r, 700, 0.1), 0.4)
    ),
  );
/** A short rip of foil: many tiny cracks close together. */
export const tear = (r: Rand) =>
  made(0.13, (o) => {
    for (let at = 0.002; at < 0.09; at += between(r, 0.004, 0.012))
      slap(o, r, at, between(r, 2, 5), between(r, 2600, 6500), between(r, 0.2, 0.7), 1.4);
    rush(o, r, 0.001, 0.1, 4200, 3000, 0.8, 0.18, 0.2, 1.5);
  });
/** A card turned over and laid down. */
export const flip = (r: Rand) =>
  made(
    0.2,
    (o) => (
      rush(o, r, 0.002, 0.09, 1600, near(r, 3400, 0.15), 0.9, 0.22, 0.5, 2),
      slap(o, r, 0.095, 7, near(r, 2000, 0.12), 0.7),
      ring(o, 0.097, near(r, 340, 0.1), 0.03, 0.2, 0.002)
    ),
  );
/** A pair put on: laces drawn, the heel down. */
export const shoeOn = (r: Rand) =>
  made(0.55, (o) => {
    rush(o, r, 0.01, 0.1, 3200, 2400, 1.5, 0.2, 0.3, 1.5);
    rush(o, r, 0.14, 0.1, 2900, 2200, 1.5, 0.16, 0.3, 1.5);
    for (const [f, a] of [
      [150, 0.7],
      [240, 0.5],
    ] as const)
      ring(o, 0.34, near(r, f, 0.08), 0.07, a, 0.003, 0.08);
    slap(o, r, 0.34, 14, near(r, 900, 0.12), 0.4);
  });
/** The barber's cape shaken out. */
export const cape = (r: Rand) =>
  made(
    0.45,
    (o) => (
      rush(o, r, 0.01, 0.22, 500, near(r, 1400, 0.15), 0.6, 0.5, 0.35, 1.6),
      rush(o, r, 0.2, 0.2, 1500, 600, 0.6, 0.35, 0.15, 2)
    ),
  );
/** Clippers for a second: a low motor's buzz, softer where they come against hair. No tone that could be taken for a beep. */
export const clippers = (r: Rand) =>
  made(1.05, (o) => {
    const f = near(r, 118, 0.04),
      grit = new Band(2600, 0.9);
    let wob = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / RATE;
      if (!(i & 511)) wob += (r() - 0.5 - wob) * 0.4;
      const buzz = Math.tanh(3 * Math.sin(2 * Math.PI * f * t) + Math.sin(4 * Math.PI * f * t));
      o[i] =
        (buzz * 0.35 + grit.run(r() * 2 - 1) * (0.5 + wob)) *
        Math.min(1, t / 0.08, (1.05 - t) / 0.12);
    }
  });
/** Scissors: two or three quick closes. */
export const snips = (r: Rand) =>
  made(0.45, (o) => {
    for (
      let k = 0, at = 0.01, n = 2 + Math.floor(r() * 2);
      k < n;
      k++, at += between(r, 0.12, 0.17)
    ) {
      rush(o, r, at, 0.04, 5200, 6200, 2, 0.2, 0.7, 2);
      for (const [f, g] of [
        [3500, 0.35],
        [5300, 0.2],
      ] as const)
        ring(o, at + 0.035, near(r, f, 0.06), 0.035, g, 0.0006);
    }
  });
/** The phone on a table: two short rattles of it against the wood. */
export const phone = (r: Rand) =>
  made(0.62, (o) => {
    for (const from of [0.01, 0.33])
      for (
        let i = Math.round(from * RATE), end = i + Math.round(0.22 * RATE);
        i < end && i < o.length;
        i++
      ) {
        const t = i / RATE - from;
        o[i] =
          Math.tanh(2.5 * Math.sin(2 * Math.PI * 172 * t)) *
          (0.5 + 0.2 * r()) *
          Math.min(1, t / 0.02, (0.22 - t) / 0.03);
      }
  });
/** Two knocks on a door. */
export const knock = (r: Rand) =>
  made(0.55, (o) => {
    for (const at of [0.01, near(r, 0.21, 0.08)]) {
      for (const [f, g, gone] of [
        [170, 0.8, 0.09],
        [310, 0.5, 0.06],
        [620, 0.2, 0.03],
      ] as const)
        ring(o, at, near(r, f, 0.05), gone, g, 0.002, 0.06);
      slap(o, r, at, 9, 1500, 0.35);
    }
  });
/** A door opened and pulled shut. */
export const roomDoor = (r: Rand) =>
  made(0.85, (o) => {
    slap(o, r, 0.01, 8, near(r, 2400, 0.1), 0.25);
    rush(o, r, 0.05, 0.35, 420, 800, 0.8, 0.16, 0.5, 1.6);
    for (const [f, g] of [
      [120, 0.9],
      [210, 0.6],
    ] as const)
      ring(o, 0.55, near(r, f, 0.06), 0.1, g, 0.004, 0.08);
    slap(o, r, 0.55, 14, near(r, 800, 0.1), 0.4);
  });
/** A gym's air: the lamps and the fans, far off, and no single thing in it. Goes round without a seam. */
export function hum(r: Rand): Float32Array {
  const T = 6,
    over = Math.round(0.8 * RATE),
    raw = new Float32Array(Math.round(T * RATE) + over);
  const [low, mid] = [new Band(190, 0.7), new Band(520, 0.6)];
  for (let i = 0; i < raw.length; i++) {
    const t = i / RATE,
      x = r() * 2 - 1;
    raw[i] = low.run(x) * 1.3 + mid.run(x) * 0.35 + Math.sin(2 * Math.PI * 120 * t) * 0.035;
  }
  const o = raw.slice(0, raw.length - over);
  for (let i = 0; i < over; i++) {
    const u = ((i + 0.5) / over) * (Math.PI / 2);
    o[i] = raw[i]! * Math.sin(u) + raw[o.length + i]! * Math.cos(u);
  }
  let top = 0;
  for (const v of o) top = Math.max(top, Math.abs(v));
  return o.map((v) => (v / top) * 0.9);
}
