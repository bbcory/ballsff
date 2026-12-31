/**
 * City · one sun and one night for the whole town. Every street takes its light from here, so that he does not walk from one kind of day into another. What stands in the
 * sun has to fit into the picture: a white shirt in full sun comes to just about white (so it keeps its folds), and only lamps, windows and signs are brighter and glow.
 */
import { TRY } from "./try";
import * as THREE from "three";
import type { SkyLook } from "./coral-sky";

const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** A low warm sun against cool shade: what the sun doesn't reach goes blue, so the lit side of everything says where to look. */
export const DAY = {
  /** On walls and things; on the ground, which lies flat under a low sun; on people. */
  sunC: c3(1.7, 1.08, 0.48), groundC: c3(5.0, 3.15, 1.4), keyC: c3(0.86, 0.6, 0.36),
  shade: c3(0.1, 0.17, 0.44), top: c3(0.09, 0.17, 0.42), haze: c3(0.5, 0.67, 0.94),
  people: { shade: c3(0.3, 0.36, 0.52), rim: c3(0.55, 0.36, 0.15) },
  /** The full players' own sun (a light of three.js). */
  key: 2.55,
};
export const NIGHT = { moonC: c3(0.1, 0.13, 0.2), shade: c3(0.03, 0.046, 0.105), top: c3(0.02, 0.034, 0.08), haze: c3(0.03, 0.045, 0.095), people: { shade: c3(0.05, 0.065, 0.12), rim: c3(0.1, 0.13, 0.22) }, /** How much of a lamp whoever stands under it gets, and how far it carries. */ lamp: 0.62, reach: 1.3 };
/** What the road and pavement get at night away from every lamp. With the walls' own night on flat dark tar, the lower half of an
 * upright phone was black (Cory). Walls, people and sky keep NIGHT. */
export const NIGHT_ROAD = c3(0.12, 0.27, 1.05);
/** The air: nothing nearer than `clear` fades; past it the far shore goes pale and blue but keeps its outline. */
// (try=layers: the far view in layers. About 15% of the sky in it at 450 feet, 30% at 750, half at 1250; nothing nearer than 200 changes.)
export const FAR = TRY.has("layers") ? { thick: 0.00065, clear: 200 } : { thick: 0.00026, clear: 250 };
/** Lamps: a bulb is a point with a small halo; what it lights is the ground, not the air. */
export const LAMP = { bulb: c3(4.2, 2.6, 1.05), head: c3(3.1, 1.95, 0.85), halo: c3(0.5, 0.31, 0.12), size: 4.4, small: c3(0.7, 0.42, 0.15), smallSize: 0.9 };

export const skyOf = (night: boolean, sun: [number, number, number], moon: [number, number, number]): SkyLook =>
  night
    ? { low: c3(0.03, 0.05, 0.11), mid: c3(0.011, 0.02, 0.055), high: c3(0.004, 0.008, 0.026), orb: moon, orbC: c3(0.1, 0.12, 0.17), lit: c3(0.03, 0.045, 0.09), belly: c3(0.014, 0.024, 0.056), much: 0.42 }
    : { low: c3(0.96, 0.84, 0.7), mid: c3(0.3, 0.54, 0.88), high: c3(0.014, 0.082, 0.41), orb: sun, orbC: c3(2.2, 1.5, 0.8), lit: c3(1.12, 1.05, 0.98), belly: c3(0.42, 0.53, 0.82), much: 0.4 };
