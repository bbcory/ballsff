/**
 * The close-up head's ears. The mesh it is made from had a flat paddle there; here each is an ear of its own shape (rim, hollow, lobe), laid in the
 * same place and smaller, so hair, bands, caps and helmets fit as before. From the front its outline is round and its top is closed to the head. Part of the skin: no draw of its own. Heights are the model's, `up` added.
 */
import type { Shaped } from "./arcade";

/** Where the ear sits on the side of the head: its middle (height, depth) and half sizes. */
const [Y, Z, TALL, DEEP] = [0.934, -0.001, 0.0178, 0.013];
/** The head's side there: the old paddle is laid back to this. */
const SIDE = 0.069;
/** From the middle out: how far along the outline, how far out from the head, how light it is (255 open, less in a hollow). */
const RINGS: readonly (readonly [r: number, x: number, ao: number])[] = [
  [0.16, 0.07, 80], [0.42, 0.0704, 110], [0.56, 0.0746, 215], [0.69, 0.074, 225], [0.8, 0.0721, 150], [0.92, 0.077, 235], [1.03, 0.0761, 230], [1.0, 0.0655, 90],
];
const AROUND = 22;
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function ears(d: Shaped, up: number): Shaped {
  const old = [...Array(d.v).keys()].filter((i) => d.b[i]! > 0 && Math.abs(d.rest[i * 3]!) > 0.045 && Math.abs(d.rest[i * 3 + 1]! - up - Y) < 0.045);
  if (!old.length) return d;
  const rest: number[] = [], nor: number[] = [], uv: number[] = [], ao: number[] = [], from: number[] = [], ix: number[] = [];
  for (const side of [1, -1]) {
    const first = d.v + from.length;
    const point = (r: number, x: number, shade: number, k: number) => {
      const t = (k / AROUND) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
      // (Upright, narrower below.)
      const dy = TALL * s * r, dz = DEEP * c * r * (1 - 0.28 * Math.max(0, -s));
      // In front it joins the cheek, at the lobe it is soft and plain, and behind it stands off the head.
      const front = sm(0.45, 0.95, c) * sm(0.3, 0.6, r), lobe = sm(0.55, 0.95, -s) * sm(0.3, 0.6, r), out = x > 0.07;
      let px = x;
      if (out) {
        px += (0.0718 - px) * front * 0.8 + (0.0748 - px) * lobe * 0.85 + 0.003 * Math.max(0, -c) * Math.min(1, r);
        // Round from the front: farthest out at its middle, in against the head at the top (no gap for hair to show through), less so below.
        px = SIDE + (px - SIDE) * Math.sqrt(Math.max(0, 1 - (s > 0 ? 0.97 : 0.55) * s * s));
      }
      rest.push(side * px, up + Y + dy, Z + dz);
      ao.push(Math.round(shade + (215 - shade) * lobe));
      // Skinned and painted like the old ear where it was nearest.
      let best = 0, near = Infinity;
      for (const i of old) {
        const q = Math.hypot(d.rest[i * 3]! - side * px, d.rest[i * 3 + 1]! - (up + Y + dy), d.rest[i * 3 + 2]! - (Z + dz));
        if (q < near) [best, near] = [i, q];
      }
      from.push(best);
      uv.push(d.uv[best * 2]!, d.uv[best * 2 + 1]!);
      nor.push(0, 0, 0);
    };
    point(0, 0.0706, 60, 0);
    for (const [r, x, shade] of RINGS) for (let k = 0; k < AROUND; k++) point(r, x, shade, k);
    const at = (ring: number, k: number) => first + 1 + ring * AROUND + (k % AROUND);
    // (Turned so that each faces out of the head on either side.)
    const tri = (a: number, b: number, c: number) => (side > 0 ? ix.push(a, c, b) : ix.push(a, b, c));
    for (let k = 0; k < AROUND; k++) tri(first, at(0, k), at(0, k + 1));
    for (let ring = 0; ring < RINGS.length - 1; ring++)
      for (let k = 0; k < AROUND; k++) (tri(at(ring, k), at(ring + 1, k), at(ring + 1, k + 1)), tri(at(ring, k), at(ring + 1, k + 1), at(ring, k + 1)));
  }
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t]! - d.v, ix[t + 1]! - d.v, ix[t + 2]! - d.v];
    const u = [0, 1, 2].map((k) => rest[b * 3 + k]! - rest[a * 3 + k]!), v = [0, 1, 2].map((k) => rest[c * 3 + k]! - rest[a * 3 + k]!);
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) nor[i * 3 + k] = nor[i * 3 + k]! + n[k]!;
  }
  for (let i = 0; i < from.length; i++) {
    const l = Math.hypot(nor[i * 3]!, nor[i * 3 + 1]!, nor[i * 3 + 2]!) || 1;
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = nor[i * 3 + k]! / l;
  }

  const n = d.v + from.length;
  const floats = (a: Float32Array, more: number[]) => { const o = new Float32Array(a.length + more.length); o.set(a); o.set(more, a.length); return o; };
  const bytes = (a: Uint8Array, per: number, of: (j: number, k: number) => number) => {
    const o = new Uint8Array(a.length + from.length * per);
    o.set(a);
    for (let j = 0; j < from.length; j++) for (let k = 0; k < per; k++) o[a.length + j * per + k] = of(j, k);
    return o;
  };
  const back = floats(d.rest, rest), shade = bytes(d.ao, 1, (j) => ao[j]!);
  // The old paddle lies back into the head, under the new ear, and the skin just behind is in its shadow.
  for (const i of old) if (Math.abs(back[i * 3]!) > SIDE) back[i * 3] = Math.sign(back[i * 3]!) * SIDE;
  for (let i = 0; i < d.v; i++) {
    const x = Math.abs(d.rest[i * 3]!), dy = d.rest[i * 3 + 1]! - up - Y, dz = d.rest[i * 3 + 2]! - Z + 0.22 * dy;
    if (x < 0.045 || dz > -0.008) continue;
    const q = Math.hypot(dy / (TALL * 1.15), (dz + DEEP) / (DEEP * 0.8));
    if (q < 1) shade[i] = Math.round(shade[i]! * (0.66 + 0.34 * sm(0.35, 1, q)));
  }
  // Every slider that moved a place of the old ear moves the new ear's place beside it too.
  const shapes = d.shapes.map((s) => {
    const have = new Map(Array.from(s.at, (i, j) => [i, j]));
    const add = from.flatMap((i, j) => (have.has(i) ? [[d.v + j, have.get(i)!] as const] : []));
    const at = new Uint16Array(s.at.length + add.length), by = new Int8Array(at.length * 3);
    at.set(s.at);
    by.set(s.d.subarray(0, s.at.length * 3));
    add.forEach(([v, j], m) => { at[s.at.length + m] = v; by.set(s.d.subarray(j * 3, j * 3 + 3), (s.at.length + m) * 3); });
    return { ...s, at, d: by };
  });
  const allIx = new Uint16Array(d.ix.length + ix.length);
  allIx.set(d.ix);
  allIx.set(ix, d.ix.length);
  return {
    ...d, v: n, rest: back, pos: back, nor: floats(d.nor, nor), uv: floats(d.uv, uv), ix: allIx, ao: shade,
    a: bytes(d.a, 1, () => 0), b: bytes(d.b, 1, () => 255),
    bi: bytes(d.bi, 4, (j, k) => d.bi[from[j]! * 4 + k]!), bw: bytes(d.bw, 4, (j, k) => d.bw[from[j]! * 4 + k]!),
    shapes,
  };
}
