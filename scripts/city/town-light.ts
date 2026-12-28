/**
 * City · one sun and one night for the whole town. Every street takes its light from here, so that he does not walk from one kind of day into another. What stands in the
 * sun has to fit into the picture: a white shirt in full sun comes to just about white (so it keeps its folds), and only lamps, windows and signs are brighter and glow.
 */
import * as THREE from "three";
import type { SkyLook } from "./coral-sky";

const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const DAY = {
  /** On walls and things; on the ground, which lies flat under a low sun; on people. */
  sunC: c3(1.2, 0.88, 0.56), groundC: c3(2.7, 1.85, 1.05), keyC: c3(0.72, 0.57, 0.4),
  shade: c3(0.24, 0.29, 0.44), top: c3(0.15, 0.2, 0.33), haze: c3(0.6, 0.72, 0.88),
  people: { shade: c3(0.36, 0.4, 0.52), rim: c3(0.35, 0.24, 0.12) },
  /** The full players' own sun (a light of three.js). */
  key: 2.3,
};
export const NIGHT = { moonC: c3(0.1, 0.13, 0.2), shade: c3(0.03, 0.04, 0.08), top: c3(0.02, 0.03, 0.06), haze: c3(0.03, 0.045, 0.095), people: { shade: c3(0.05, 0.065, 0.12), rim: c3(0.1, 0.13, 0.22) }, /** How much of a lamp whoever stands under it gets, and how far it carries. */ lamp: 0.62, reach: 1.3 };
export const FAR = { thick: 0.00022, clear: 260 };
/** Lamps: a bulb is a point with a small halo; what it lights is the ground, not the air. */
export const LAMP = { bulb: c3(4.2, 2.6, 1.05), head: c3(3.1, 1.95, 0.85), halo: c3(0.5, 0.31, 0.12), size: 4.4, small: c3(0.7, 0.42, 0.15), smallSize: 0.9 };

export const skyOf = (night: boolean, sun: [number, number, number], moon: [number, number, number]): SkyLook =>
  night
    ? { low: c3(0.03, 0.05, 0.11), mid: c3(0.011, 0.02, 0.055), high: c3(0.004, 0.008, 0.026), orb: moon, orbC: c3(0.1, 0.12, 0.17), lit: c3(0.03, 0.045, 0.09), belly: c3(0.014, 0.024, 0.056), much: 0.42 }
    : { low: c3(0.62, 0.76, 0.9), mid: c3(0.24, 0.48, 0.92), high: c3(0.06, 0.2, 0.7), orb: sun, orbC: c3(2.2, 1.5, 0.8), lit: c3(1.12, 1.02, 0.92), belly: c3(0.5, 0.6, 0.82), much: 0.4 };
