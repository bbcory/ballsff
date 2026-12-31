/**
 * The close-up head's jaw, neck and sides are drawn with triangles eight times the size of the face's, and read as flat facets. Here only those long
 * edges are halved, the new corners set on a curve through their neighbors, and the shading over them evened out. The face's own fine triangles are not
 * touched, so everybody keeps looking like himself. Only the biggest level (menus and career close-ups); games play with the smaller ones.
 */
import type { Shaped } from "./arcade";

/** Longer than this (heights) is a flat piece one can see. The face's edges are under half of it. */
const LONG = 0.011;

/** The same place: a part is cut where its picture is, and both sides must be split alike. */
function places(rest: Float32Array, v: number): Int32Array {
  const seen = new Map<string, number>(), at = new Int32Array(v);
  for (let i = 0; i < v; i++) {
    const k = `${Math.round(rest[i * 3]! * 3e4)},${Math.round(rest[i * 3 + 1]! * 3e4)},${Math.round(rest[i * 3 + 2]! * 3e4)}`;
    if (!seen.has(k)) seen.set(k, i);
    at[i] = seen.get(k)!;
  }
  return at;
}

function once(d: Shaped, split: (a: number, b: number) => boolean, coarse: Set<number>): Shaped {
  const at = places(d.rest, d.v), P = d.rest;
  const edge = (a: number, b: number) => (at[a]! < at[b]! ? at[a]! * 65536 + at[b]! : at[b]! * 65536 + at[a]!);
  const long = new Set<number>();
  for (let t = 0; t < d.ix.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = d.ix[t + e]!, b = d.ix[t + ((e + 1) % 3)]!;
      if (split(a, b)) long.add(edge(a, b));
    }
  if (!long.size) return d;
  const pairs: [number, number][] = [], made = new Map<number, number>(), ix: number[] = [];
  const mid = (a: number, b: number) => {
    const k = a < b ? a * 65536 + b : b * 65536 + a;
    let m = made.get(k);
    if (m === undefined) {
      m = d.v + pairs.length;
      made.set(k, m);
      pairs.push([a, b]);
      coarse.add(a), coarse.add(b), coarse.add(m);
    }
    return m;
  };
  for (let t = 0; t < d.ix.length; t += 3) {
    let tri = [d.ix[t]!, d.ix[t + 1]!, d.ix[t + 2]!];
    const is = tri.map((a, e) => long.has(edge(a, tri[(e + 1) % 3]!)));
    const n = is.filter(Boolean).length;
    if (!n) {
      ix.push(...tri);
      continue;
    }
    // (Turned so that the edges to split come first: one edge is 0, two are 0 and 1.)
    const turn = n === 1 ? is.indexOf(true) : n === 2 ? (is.indexOf(false) + 1) % 3 : 0;
    tri = [tri[turn]!, tri[(turn + 1) % 3]!, tri[(turn + 2) % 3]!];
    const [a, b, c] = tri as [number, number, number];
    const ab = mid(a, b);
    if (n === 1) ix.push(a, ab, c, ab, b, c);
    else if (n === 2) {
      const bc = mid(b, c);
      ix.push(ab, b, bc, a, ab, bc, a, bc, c);
    } else {
      const bc = mid(b, c), ca = mid(c, a);
      ix.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
  }
  const v = d.v + pairs.length;
  const grow = <T extends Float32Array | Uint8Array>(src: T, size: number): T => {
    const out = new (src.constructor as new (n: number) => T)(v * size);
    out.set(src);
    return out;
  };
  const rest = grow(d.rest, 3), nor = grow(d.nor, 3), uv = grow(d.uv, 2), bi = grow(d.bi, 4), bw = grow(d.bw, 4), ao = grow(d.ao, 1), a_ = grow(d.a, 1), b_ = grow(d.b, 1);
  pairs.forEach(([a, b], n) => {
    const m = d.v + n;
    // On a curve through both ends, the way each end faces (a "PN" edge).
    const along = [0, 1, 2].map((k) => P[b * 3 + k]! - P[a * 3 + k]!);
    const wa = along[0]! * d.nor[a * 3]! + along[1]! * d.nor[a * 3 + 1]! + along[2]! * d.nor[a * 3 + 2]!;
    const wb = -(along[0]! * d.nor[b * 3]! + along[1]! * d.nor[b * 3 + 1]! + along[2]! * d.nor[b * 3 + 2]!);
    const q = [0, 1, 2].map((k) => d.nor[a * 3 + k]! + d.nor[b * 3 + k]!);
    const l = Math.hypot(q[0]!, q[1]!, q[2]!) || 1;
    for (let k = 0; k < 3; k++) {
      rest[m * 3 + k] = (P[a * 3 + k]! + P[b * 3 + k]!) / 2 - (wa * d.nor[a * 3 + k]! + wb * d.nor[b * 3 + k]!) / 8;
      nor[m * 3 + k] = q[k]! / l;
    }
    for (let k = 0; k < 2; k++) uv[m * 2 + k] = (d.uv[a * 2 + k]! + d.uv[b * 2 + k]!) / 2;
    ao[m] = (d.ao[a]! + d.ao[b]! + 1) >> 1;
    a_[m] = (d.a[a]! + d.a[b]! + 1) >> 1;
    b_[m] = (d.b[a]! + d.b[b]! + 1) >> 1;
    // The bones of both ends, the four that count most.
    const w = new Map<number, number>();
    for (const i of [a, b]) for (let k = 0; k < 4; k++) if (d.bw[i * 4 + k]) w.set(d.bi[i * 4 + k]!, (w.get(d.bi[i * 4 + k]!) ?? 0) + d.bw[i * 4 + k]! / 2);
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = top.reduce((s, x) => s + x[1], 0) || 1;
    let left = 255;
    top.forEach(([bone, weight], k) => {
      const part = k === top.length - 1 ? left : Math.min(left, Math.round((weight / sum) * 255));
      bi[m * 4 + k] = bone;
      bw[m * 4 + k] = part;
      left -= part;
    });
  });
  // His face's shapes reach the new corners: half of what each end moves.
  const shapes = d.shapes.map((s) => {
    const moved = new Map<number, number>();
    for (let j = 0; j < s.at.length; j++) moved.set(s.at[j]!, j);
    const at2 = Array.from(s.at), by = Array.from(s.d);
    pairs.forEach(([a, b], n) => {
      const i = moved.get(a), j = moved.get(b);
      if (i === undefined && j === undefined) return;
      at2.push(d.v + n);
      for (let k = 0; k < 3; k++) by.push(Math.round(((i === undefined ? 0 : s.d[i * 3 + k]!) + (j === undefined ? 0 : s.d[j * 3 + k]!)) / 2));
    });
    return { at: Uint16Array.from(at2), d: Int8Array.from(by), k: s.k };
  });
  return { ...d, v, rest, pos: rest, nor, uv, ix: Uint16Array.from(ix), bi, bw, ao, a: a_, b: b_, shapes };
}

/** Each corner of the coarse places takes some of its neighbors' way of facing: no edge of a triangle shows as a line in the light. */
export function even(d: Pick<Shaped, "v" | "rest" | "ix" | "nor">, coarse: Set<number>, rounds = 10) {
  const at = places(d.rest, d.v);
  const near = new Map<number, Set<number>>();
  const spots = new Set([...coarse].map((i) => at[i]!));
  for (let t = 0; t < d.ix.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = at[d.ix[t + e]!]!;
      if (!spots.has(a)) continue;
      const set = near.get(a) ?? near.set(a, new Set()).get(a)!;
      set.add(at[d.ix[t + ((e + 1) % 3)]!]!), set.add(at[d.ix[t + ((e + 2) % 3)]!]!);
    }
  let n = d.nor;
  for (let r = 0; r < rounds; r++) {
    const next = n.slice();
    for (const [i, set] of near) {
      const sum = [0, 0, 0];
      for (const j of set) for (let k = 0; k < 3; k++) sum[k]! += n[j * 3 + k]!;
      const q = [0, 1, 2].map((k) => n[i * 3 + k]! + sum[k]! / set.size);
      const l = Math.hypot(q[0]!, q[1]!, q[2]!) || 1;
      for (let k = 0; k < 3; k++) next[i * 3 + k] = q[k]! / l;
    }
    n = next;
  }
  for (let i = 0; i < d.v; i++) if (spots.has(at[i]!)) for (let k = 0; k < 3; k++) d.nor[i * 3 + k] = n[at[i]! * 3 + k]!;
}

/** The skin with its long edges above `from` (a height) halved, twice over. */
export function rounded(d: Shaped, from: number): Shaped {
  const coarse = new Set<number>();
  const tall = (of: Shaped) => (a: number, b: number) => {
    const P = of.rest;
    return P[a * 3 + 1]! >= from && P[b * 3 + 1]! >= from && Math.hypot(P[b * 3]! - P[a * 3]!, P[b * 3 + 1]! - P[a * 3 + 1]!, P[b * 3 + 2]! - P[a * 3 + 2]!) > LONG;
  };
  const first = once(d, tall(d), coarse);
  const out = once(first, tall(first), coarse);
  if (out === d) return d;
  even(out, coarse);
  return { ...out, coarse };
}

/** The in-game hand is a few flat faces: each of its triangles is split in four, the new corners on a curve, and its light evened. */
export function roundedHands(d: Shaped, hand: Set<number>): Shaped {
  const coarse = new Set(hand);
  const out = once(d, (a, b) => hand.has(a) && hand.has(b), coarse);
  even(out, coarse, 5);
  return { ...out, coarse };
}
