/**
 * Shared arithmetic for the strength models. Only +, −, ×, ÷ and sqrt run on
 * the replayed path, so a phone and the server get the same numbers.
 */
import type { StrengthModel } from "./pack";


/** Normal CDF table at 0.05 steps from 0 to 5 (deterministic everywhere). */
const PHI = [
  0.5, 0.519939, 0.539828, 0.559618, 0.57926, 0.598706, 0.617911, 0.636831, 0.655422, 0.673645, 0.691462, 0.70884, 0.725747, 0.742154, 0.758036, 0.773373,
  0.788145, 0.802337, 0.81594, 0.828944, 0.841345, 0.853141, 0.864334, 0.874928, 0.88493, 0.89435, 0.9032, 0.911492, 0.919243, 0.926471, 0.933193, 0.939429,
  0.945201, 0.950529, 0.955435, 0.959941, 0.96407, 0.967843, 0.971283, 0.974412, 0.97725, 0.979818, 0.982136, 0.984222, 0.986097, 0.987776, 0.989276, 0.990613,
  0.991802, 0.992857, 0.99379, 0.994614, 0.995339, 0.995975, 0.996533, 0.99702, 0.997445, 0.997814, 0.998134, 0.998411, 0.99865, 0.998856, 0.999032, 0.999184,
  0.999313, 0.999423, 0.999517, 0.999596, 0.999663, 0.99972, 0.999767, 0.999807, 0.999841, 0.999869, 0.999892, 0.999912, 0.999928, 0.999941, 0.999952,
  0.999961, 0.999968, 0.999974, 0.999979, 0.999983, 0.999987, 0.999989, 0.999991, 0.999993, 0.999995, 0.999996, 0.999997, 0.999997, 0.999998, 0.999998,
  0.999999, 0.999999, 0.999999, 0.999999, 1, 1, 1,
];

/** P(standard normal ≤ x), by table lookup with linear interpolation. */
export function phi(x: number): number {
  const ax = x < 0 ? -x : x;
  const pos = ax / 0.05;
  const i = Math.floor(pos);
  let p: number;
  if (i >= PHI.length - 1) p = 1;
  else {
    const a = PHI[i] ?? 1;
    const b = PHI[i + 1] ?? 1;
    p = a + (b - a) * (pos - i);
  }
  return x < 0 ? 1 - p : p;
}

/** Diminishing returns past tau: the part beyond it counts at `soft`. */
export function soften(x: number, tau: number, soft: number): number {
  if (tau <= 0) return x;
  if (x > tau) return tau + (x - tau) * soft;
  if (x < -tau) return -tau + (x + tau) * soft;
  return x;
}

export function marginFrom(model: StrengthModel, features: readonly number[]): number {
  let m = model.b0;
  for (let k = 0; k < model.w.length; k++) m += (model.w[k] ?? 0) * soften(features[k] ?? 0, model.tau[k] ?? 0, model.soft);
  return m;
}

/** Linear margin without softening (used only when fitting). */
export function rawMargin(b0: number, w: readonly number[], features: readonly number[]): number {
  let m = b0;
  for (let k = 0; k < w.length; k++) m += (w[k] ?? 0) * (features[k] ?? 0);
  return m;
}

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

export interface Moments {
  mean: number[];
  sd: number[];
}

export function moments(vectors: number[][], weights: number[], dims: number): Moments {
  const mean = new Array<number>(dims).fill(0);
  const sd = new Array<number>(dims).fill(0);
  let wsum = 0;
  vectors.forEach((v, i) => {
    const w = weights[i] ?? 0;
    wsum += w;
    for (let k = 0; k < dims; k++) mean[k] = (mean[k] ?? 0) + w * (v[k] ?? 0);
  });
  if (wsum <= 0) return { mean, sd: sd.map(() => 1) };
  for (let k = 0; k < dims; k++) mean[k] = (mean[k] ?? 0) / wsum;
  vectors.forEach((v, i) => {
    const w = weights[i] ?? 0;
    for (let k = 0; k < dims; k++) {
      const d = (v[k] ?? 0) - (mean[k] ?? 0);
      sd[k] = (sd[k] ?? 0) + w * d * d;
    }
  });
  for (let k = 0; k < dims; k++) sd[k] = Math.sqrt((sd[k] ?? 0) / wsum) || 1;
  return { mean, sd };
}

