/**
 * City · the clouds' pictures. Round heads heaped on one another, each lit as the ball it is from the upper right, so a tower of them has a bright edge, a soft
 * belly and a shape. Two numbers a dot: how much cloud, and how much light on it. Made once, a heap at a time, after the street stands.
 *
 * TO SWAP A CLOUD: change the lists in CLOUDS. One line a cloud: [bearing (degrees, 0 is up the street, right is +), foot (degrees up), half width, height].
 * The roofs and towers hide what stands under about 15 degrees; the top of an upright phone is about 32.
 */
export const CLOUD_W = 1536, CLOUD_H = 224, CLOUD_TOP = 40;
type Cloud = [number, number, number, number];
/** Each street's own sky: the clouds it is seen with, and the dice for the ones round the rest of it. */
export const CLOUDS: { dice: number; seen: Cloud[] }[] = [
  // Coral Street
  { dice: 108, seen: [[-11, 16, 11, 17], [13, 14, 9, 12], [21, 26, 5, 5], [-1, 29, 4, 3.5]] },
  // Hoops Street
  { dice: 911, seen: [[12, 17, 11, 16], [-15, 15, 8, 9], [-8, 27, 6, 5], [27, 13, 6, 8]] },
  // Gym Street
  { dice: 233, seen: [[-3, 18, 13, 11], [19, 24, 7, 6], [-23, 25, 6, 7]] },
  // The Field
  { dice: 577, seen: [[-18, 12, 10, 18], [15, 11, 12, 13], [4, 25, 6, 5], [-2, 14, 5, 5]] },
];

/** Soft noise that goes round both ways without a seam, in five sizes. Always the same. */
export function softMap(n = 256): Uint8Array<ArrayBuffer> {
  const sum = new Float32Array(n * n);
  let seed = 41;
  for (let o = 0, weight = 0.5, cells = 8; o < 5; o++, weight *= 0.55, cells *= 2) {
    const dot = Float32Array.from({ length: cells * cells }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < n; y++) {
      const fy = (y * cells) / n, j = Math.floor(fy), g = fy - j, b = g * g * (3 - 2 * g), j2 = ((j + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const fx = (x * cells) / n, i = Math.floor(fx), f = fx - i, a = f * f * (3 - 2 * f), i2 = (i + 1) % cells;
        sum[y * n + x]! += weight * ((dot[j * cells + i]! * (1 - a) + dot[j * cells + i2]! * a) * (1 - b) + (dot[j2 + i]! * (1 - a) + dot[j2 + i2]! * a) * b);
      }
    }
  }
  let [lo, hi] = [9, -9];
  for (const v of sum) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
  return Uint8Array.from(sum, (v) => Math.round((255 * (v - lo)) / (hi - lo)));
}
let soft: Uint8Array<ArrayBuffer> | null = null;
export const softOnce = (): Uint8Array<ArrayBuffer> => (soft ??= softMap());

/** Paints one street's clouds into `out` (CLOUD_W × CLOUD_H × 2), stopping every few heads so the street goes on moving meanwhile. */
export function* paintClouds(sort: number, out: Uint8Array): Generator<void, void> {
  const noise = softOnce();
  const wob = (x: number, y: number) => noise[(Math.floor(y) & 255) * 256 + (Math.floor(x) & 255)]! / 255;
  const set = CLOUDS[sort] ?? CLOUDS[0]!;
  let seed = set.dice;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [BW, BH] = [CLOUD_W, CLOUD_H];
  const alpha = new Float32Array(BW * BH), light = new Float32Array(BW * BH), near = new Float32Array(BW * BH).fill(-1e9);
  const list: Cloud[] = [...set.seen];
  // (Round the rest of the sky: no two alike.)
  for (let at = 34; at < 326; at += 24) {
    const big = roll();
    list.push([at + roll() * 12, 9 + roll() * 9, 5 + big * 6, 4 + big * big * 15]);
  }
  const [PX, PY] = [BW / 360, BH / CLOUD_TOP];
  const [lx, ly, lz] = [0.55, 0.68, 0.48];
  // (The noise goes round with the picture: whole turns of it across, so there is no seam where the sky comes round.)
  const [wx, wy] = [2048 / BW, 1.6];
  for (let n = 0; n < list.length; n++) {
    const [mid, foot, wide, high] = list[n]!;
    const puffs: [number, number, number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const k = (i + 0.5) / 8 - 0.5, r = wide * 0.36 * (1.15 - 1.1 * Math.abs(k)) * (0.7 + 0.6 * roll());
      puffs.push([mid + k * wide * 1.8, foot + r * 0.45, r, roll() * r * 0.6]);
    }
    // Up it goes: heads on heads, smaller and leaning a little, so the top is a cauliflower and not a dome.
    const lean = (roll() - 0.5) * wide * 0.4, many = Math.round(8 + high * 1.4);
    for (let i = 0; i < many; i++) {
      const up = Math.pow((i + roll()) / many, 0.9), r = wide * 0.34 * (1 - 0.55 * up) * (0.65 + 0.7 * roll());
      puffs.push([mid + lean * up + (roll() - 0.5) * wide * 1.3 * (1 - 0.65 * up), foot + up * Math.max(0, high - r) + r * 0.3, r, roll() * r * 0.8]);
    }
    // (Small knots all over the heads: the crisp edge.)
    for (const [x, y, r] of puffs.slice())
      for (let i = 0; i < 4; i++) {
        const a = roll() * Math.PI;
        puffs.push([x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * (0.22 + 0.22 * roll()), r * 0.25]);
      }
    let spent = 0;
    for (const [cx, cy, r, z] of puffs) {
      // (A few heads at a time: no step long enough to be felt on a phone.)
      if ((spent += (r + 1) * (r + 1)) > 45) (spent = 0), yield;
      for (let py = Math.max(0, Math.floor((cy - r - 1) * PY)); py <= Math.min(BH - 1, Math.ceil((cy + r + 1) * PY)); py++)
        for (let px = Math.floor((cx - r - 1) * PX); px <= Math.ceil((cx + r + 1) * PX); px++) {
          const at = py * BW + (((px % BW) + BW) % BW), round = ((px % BW) + BW) % BW;
          const dx = (px / PX - cx + (wob(round * wx + n * 37, py * wy) - 0.5) * 1.5) / r, dy = (py / PY - cy + (wob(round * wx, py * wy + n * 53) - 0.5) * 1.5) / r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 1) continue;
          const nz = Math.sqrt(1 - d2), level = py / PY;
          // (A flat foot: nothing hangs below it.)
          const stands = Math.min(1, Math.max(0, (level - foot + 1.2) / 1.6));
          const a = Math.min(1, (1 - Math.sqrt(d2)) * 6) * stands;
          if (a <= 0) continue;
          const height = z + nz * r, facing = dx * lx + dy * ly;
          const l = Math.max(0, Math.min(1, 0.38 + 0.62 * (facing + nz * lz) + 0.3 * (1 - nz) * Math.max(0, facing))) * (0.4 + 0.6 * Math.min(1, Math.max(0, (level - foot) / (high * 0.45 + 1))));
          // (The nearer head hides the farther one, softly.)
          const over = Math.min(1, Math.max(0, (height - near[at]!) * 1.6 + 0.5)) * a;
          light[at] = alpha[at]! > 0.02 ? light[at]! + (l - light[at]!) * over : l;
          if (height > near[at]!) near[at] = height;
          alpha[at] = alpha[at]! + a * (1 - alpha[at]!);
        }
    }
    yield;
  }
  for (let y = 0; y < BH; y++) {
    if (y % 24 === 23) yield;
    for (let x = 0; x < BW; x++) {
      const at = y * BW + x;
      out[at * 2] = Math.round(255 * alpha[at]!);
      out[at * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0, light[at]! + (wob(x * (1024 / BW), y * 0.9) - 0.5) * 0.16)));
    }
  }
}
