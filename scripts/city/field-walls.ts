/**
 * City · what stands out of Field Street's walls, in real depth (the wall itself stays a picture): frames, sills, shutters that hang open, balconies one could stand on, corner stones,
 * windows on the ground floors; the gatehouse across the near end with its arch and the street that goes on behind it; the counter in the long wall where gear is handed out.
 * All of it in the street's own draws. Feet.
 */
import * as THREE from "three";
import { at, col } from "@/components/park/courts/kit";
import { farTown } from "./far-town";
import type { Faces, Hours, UV, V3 } from "./corner-kit";
import type { StreetKit } from "./street-kit";

const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
type More = Parameters<StreetKit["slab"]>[7];
export type Look = "brick" | "cream" | "coral";
const [CREAM, IRON, GLASS, LEAF, GREEN, BLUE, WOOD, NAVY, SUN, CORAL, TEAL] = ["#f3e6cc", "#2b3038", "#38526a", "#4f8a4c", "#2f7f6a", "#3f7fa8", "#9a6540", "#27324f", "#f0b84a", "#e8735a", "#1f8f95"].map((c) => col(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
/** Light behind a pane after dark, and what it is by day. */
const LIT = c3(2.3, 1.55, 0.75);

/** A leafy lump: a ball whose skin breaks up into facets, no two alike. */
export function leafy(seed: number, fine = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, fine), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], s = Math.sin(Math.round(x * 90) * 12.9898 + Math.round(y * 90) * 78.233 + Math.round(z * 90) * 37.719 + seed * 4.1) * 43758.5453, k = 0.8 + 0.42 * (s - Math.floor(s));
    p.setXYZ(i, x * k, y * k * 0.92, z * k);
  }
  g.computeVertexNormals();
  return g;
}
/** The lumps of one tree about its middle: how far off (in its own radius), how big, how light. */
export const CROWN = [[0, 0, 0, 0.78, 0.86], [0.55, 0.12, 0.2, 0.55, 1.0], [-0.52, 0.02, 0.24, 0.58, 0.94], [0.12, 0.55, 0.05, 0.56, 1.16], [-0.2, -0.3, 0.42, 0.5, 0.8], [0.34, -0.26, -0.3, 0.52, 0.78]] as const;

/** A wall that runs with the street or across it: `u` along it from its left foot as one faces it, `d` out of it. */
export function face(S: StreetKit, a: [number, number], b: [number, number]) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], [nx, nz] = [-dz, dx];
  const P = (u: number, y: number, d: number): V3 => [a[0] + dx * u + nx * d, y, a[1] + dz * u + nz * d];
  const bit = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: THREE.Color, more?: More) => {
    const [p, q] = [P(u0, y0, d0), P(u1, y1, d1)];
    S.slab(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[2], q[2]), Math.max(p[2], q[2]), c, more);
  };
  /** A thin leaf hung at `u`, `w` wide (minus: to the left), turned out of the wall by `turn`. */
  const leaf = (u: number, w: number, y0: number, y1: number, turn: number, c: THREE.Color) => {
    const [s, k] = [Math.sin(turn), Math.cos(turn)], m = (g: THREE.BufferGeometry, off: number, y: number, tone: THREE.Color, out: number) => {
      const [p, along, up] = [P(u + w * off * k, y, 0.12 + Math.abs(w) * off * s + out), new THREE.Vector3(...P(1, 0, 0)).sub(new THREE.Vector3(...P(0, 0, 0))), new THREE.Vector3(0, 1, 0)];
      const x = along.multiplyScalar(Math.sign(w) * k).add(new THREE.Vector3(nx, 0, nz).multiplyScalar(s));
      S.T.add(g, tone, new THREE.Matrix4().makeBasis(x, up, new THREE.Vector3().crossVectors(x, up)).setPosition(...p));
    };
    m(new THREE.BoxGeometry(Math.abs(w), y1 - y0, 0.12), 0.5, (y0 + y1) / 2, c, 0);
    for (let i = 0; i < 4; i++) m(new THREE.BoxGeometry(Math.abs(w) * 0.74, ((y1 - y0) / 4) * 0.62, 0.05), 0.5, y0 + ((y1 - y0) * (i + 0.5)) / 4, c.clone().multiplyScalar(i % 2 ? 0.66 : 0.74), 0.09);
  };
  const flowers = (u0: number, u1: number, y: number, d: number, seed: number) => {
    bit(u0, u1, y, y + 0.55, d - 0.35, d + 0.4, col("#8a4a34"));
    const n = Math.max(3, Math.round((u1 - u0) / 0.75));
    for (let i = 0; i < n; i++) {
      const u = u0 + ((u1 - u0) * (i + 0.5)) / n, q = P(u, y + 0.75 + ((i * 7 + seed) % 3) * 0.12, d + 0.08);
      S.T.add(leafy(i + seed, 0), LEAF.clone().multiplyScalar(0.9 + ((i + seed) % 3) * 0.18), at(q[0], q[1], q[2]).multiply(new THREE.Matrix4().makeScale(0.46, 0.44, 0.46)));
      const f = P(u + 0.2, y + 1.08 + ((i + seed) % 2) * 0.12, d + 0.3);
      S.T.add(new THREE.OctahedronGeometry(0.15), [CORAL, CREAM, SUN][(i + seed) % 3]!, at(f[0], f[1], f[2]));
    }
  };
  /** Stones up a corner of the house, long and short. `way` 1: the house lies to the right of it. */
  const stones = (u: number, way: 1 | -1, y0: number, y1: number, c: THREE.Color) => {
    for (let y = y0, i = 0; y < y1 - 0.4; y += 1.42, i++) {
      const w = i % 2 ? 1.05 : 1.75;
      bit(way > 0 ? u : u - w, way > 0 ? u + w : u, y, Math.min(y1, y + 1.36), 0, 0.3, c.clone().multiplyScalar(0.94 + (i % 3) * 0.05));
    }
  };
  /** A window of the ground floor: a frame that stands out, panes, a sill. */
  const pane = (u: number, w: number, y0: number, y1: number, o: { trim?: THREE.Color; shut?: THREE.Color; flowers?: number; lit?: number; awning?: UV; grid?: number } = {}) => {
    const trim = o.trim ?? CREAM, [l, r] = [u - w / 2, u + w / 2], k = o.lit ?? 0.6, n = o.grid ?? 2;
    bit(l, r, y0, y1, 0.02, 0.1, GLASS, { glow: LIT.clone().multiplyScalar(k), dayGlow: c3(0.13, 0.19, 0.27) });
    // (The sky in its upper half, a curtain at one side.)
    bit(l + 0.1, r - 0.1, y0 + (y1 - y0) * 0.55, y1 - 0.1, 0.1, 0.12, GLASS, { glow: LIT.clone().multiplyScalar(k * 0.8), dayGlow: c3(0.24, 0.35, 0.48) });
    bit(l + 0.15, l + w * 0.2, y0 + 0.1, y1 - 0.1, 0.12, 0.16, CREAM, { glow: LIT.clone().multiplyScalar(k * 0.62), dayGlow: c3(0.4, 0.36, 0.33) });
    bit(l - 0.4, l, y0, y1, 0, 0.5, trim), bit(r, r + 0.4, y0, y1, 0, 0.5, trim);
    bit(l - 0.65, r + 0.65, y1, y1 + 0.6, 0, 0.62, trim), bit(l - 0.45, r + 0.45, y1 + 0.6, y1 + 0.8, 0, 0.85, trim);
    bit(l - 0.65, r + 0.65, y0 - 0.45, y0, 0, 0.95, trim);
    for (let i = 1; i < n; i++) bit(l + (w * i) / n - 0.09, l + (w * i) / n + 0.09, y0, y1, 0.12, 0.3, trim);
    bit(l, r, y0 + (y1 - y0) * 0.62, y0 + (y1 - y0) * 0.62 + 0.16, 0.12, 0.3, trim);
    if (o.shut) leaf(l - 0.35, -w * 0.42, y0, y1, 0.5, o.shut), leaf(r + 0.35, w * 0.42, y0, y1, 0.32, o.shut);
    if (o.flowers !== undefined) flowers(l - 0.2, r + 0.2, y0 - 0.1, 0.72, o.flowers);
    if (o.awning) {
      S.F.quad(P(l - 0.8, y1 - 0.4, 2.7), P(r + 0.8, y1 - 0.4, 2.7), P(r + 0.8, y1 + 1.1, 0), P(l - 0.8, y1 + 1.1, 0), o.awning, { cell: 5, k: 1.15 });
      for (const e of [l - 0.7, r + 0.7]) S.bar(P(e, y1 - 0.4, 2.65), P(e, y1 - 0.8, 0), 0.05, IRON);
    }
  };
  /** A door in a deep surround, a step, a light over it. */
  const entry = (u: number, w: number, y1: number, c: THREE.Color, trim = CREAM) => {
    const [l, r, y0] = [u - w / 2, u + w / 2, 1];
    bit(l - 1.1, r + 1.1, 0.5, 0.76, 0, 2.1, col("#d6cbb6")), bit(l - 0.8, r + 0.8, 0.76, 1.02, 0, 1.3, col("#d6cbb6"));
    bit(l, r, y0, y1, 0.02, 0.14, c);
    for (const [a, b, e, f] of [[0.1, 0.46, 0.06, 0.42], [0.54, 0.9, 0.06, 0.42], [0.1, 0.46, 0.48, 0.76], [0.54, 0.9, 0.48, 0.76]] as const) bit(l + w * a, l + w * b, y0 + (y1 - y0) * e, y0 + (y1 - y0) * f, 0.14, 0.2, c.clone().multiplyScalar(0.72));
    bit(l + 0.2, r - 0.2, y0 + (y1 - y0) * 0.81, y1 - 0.25, 0.14, 0.2, GLASS, { glow: LIT, dayGlow: c3(0.3, 0.38, 0.46) });
    bit(l + w * 0.86, l + w * 0.94, y0 + (y1 - y0) * 0.42, y0 + (y1 - y0) * 0.47, 0.2, 0.42, SUN);
    bit(l - 0.7, l, 0.5, y1, 0, 0.75, trim), bit(r, r + 0.7, 0.5, y1, 0, 0.75, trim);
    bit(l - 1, r + 1, y1, y1 + 0.75, 0, 0.95, trim), bit(l - 1.35, r + 1.35, y1 + 0.75, y1 + 1.05, 0, 1.7, trim);
    const q = P(u, y1 + 1.9, 0.85);
    S.bar(P(u, y1 + 2.4, 0), P(u, y1 + 2.4, 0.85), 0.06, IRON);
    S.ball(q[0], q[1], q[2], 0.34, col("#f4e9cc"), { glow: c3(6.5, 4.4, 2.1), dayGlow: c3(0.9, 0.88, 0.8) }, 0);
    S.halos.push({ at: q, size: 4, kind: 0, c: c3(0.85, 0.54, 0.22) });
  };
  /** One bay of flats: what its picture (corner-paint.ts) shows flat, stood out of the wall. */
  const bay = (u0: number, w: number, y: number, tall: number, look: Look, k: number, seed: number) => {
    const [f0, f1, h0, h1] = look === "brick" ? [0.292, 0.708, 0.238, 0.794] : look === "cream" ? [0.31, 0.69, 0.229, 0.786] : k === 2 ? [0.325, 0.675, 0.05, 0.8] : [0.317, 0.683, 0.26, 0.78];
    const [l, r, b, t, trim] = [u0 + w * f0, u0 + w * f1, y + tall * h0, y + tall * h1, look === "brick" ? col("#e6dccb") : CREAM];
    bit(l - 0.32, l + 0.1, b, t, 0, 0.42, trim), bit(r - 0.1, r + 0.32, b, t, 0, 0.42, trim);
    bit(l - 0.6, r + 0.6, t - 0.05, t + 0.6, 0, 0.55, trim), bit(l - 0.4, r + 0.4, t + 0.6, t + 0.78, 0, 0.8, trim);
    if (look === "coral" && k === 2) {
      // The balcony: a floor on two brackets, a rail, a pot or two.
      const [a, e, f] = [l - 1.15, r + 1.15, y + 0.25];
      bit(a, e, f, f + 0.4, 0, 3.1, trim);
      for (const q of [a + 0.6, e - 0.6]) bit(q - 0.2, q + 0.2, f - 1.1, f, 0, 0.7, trim), bit(q - 0.2, q + 0.2, f - 0.5, f, 0.7, 1.9, trim);
      bit(a, e, f + 3.0, f + 3.16, 2.86, 3.02, IRON), bit(a, e, f + 0.62, f + 0.72, 2.9, 3.0, IRON);
      for (const q of [a, e - 0.12]) bit(q, q + 0.12, f + 3.0, f + 3.16, 0, 3, IRON), [0.9, 1.9, 2.88].forEach((d) => bit(q, q + 0.1, f + 0.4, f + 3, d, d + 0.1, IRON));
      for (let q = a + 0.5; q < e - 0.3; q += 0.56) bit(q, q + 0.08, f + 0.7, f + 3, 2.92, 3.0, IRON);
      flowers(a + 0.4, a + 2.6, f + 1.9, 3.3, seed);
    } else {
      bit(l - 0.65, r + 0.65, b - 0.4, b, 0, 0.9, trim);
      if (look !== "brick") leaf(l - 0.3, -(r - l) * 0.45, b, t, 0.25 + (seed % 3) * 0.2, look === "cream" ? BLUE : GREEN), leaf(r + 0.3, (r - l) * 0.45, b, t, 0.2 + (seed % 2) * 0.35, look === "cream" ? BLUE : GREEN);
      if ((look === "brick" && k !== 1) || (look === "coral" && k === 1) || (look === "cream" && seed % 3 === 0)) flowers(l - 0.2, r + 0.2, b - 0.1, 0.72, seed);
      else if (look === "brick" && seed % 2) {
        // A cooler in the window, dripping.
        bit(l + 0.7, l + 3, b, b + 1.5, 0.1, 1.5, col("#cfd3d2")), bit(l + 0.85, l + 2.85, b + 0.2, b + 1.3, 1.5, 1.56, col("#6f7a80"));
      }
    }
  };
  /** Under the roof's edge: a deep ledge on brackets. */
  const ledge = (y: number, c: THREE.Color) => {
    bit(-0.3, long + 0.3, y - 0.55, y, 0, 0.95, c), bit(-0.45, long + 0.45, y, y + 0.35, 0, 1.45, c);
    for (let u = 1; u < long - 0.4; u += 2.9) bit(u - 0.24, u + 0.24, y - 1.25, y - 0.55, 0, 0.75, c);
  };
  /** The foot of the house, in stone, but not across its doors. */
  const plinth = (c: THREE.Color, open: [number, number][]) => {
    let from = 0;
    for (const [a, b] of [...open].sort((p, q) => p[0] - q[0]).concat([[long, long]])) {
      if (a - from > 0.3) bit(from, a, 0.5, 1.9, 0, 0.34, c), bit(from, a, 1.9, 2.1, 0, 0.5, c);
      from = Math.max(from, b);
    }
  };
  return { P, bit, leaf, flowers, stones, pane, entry, bay, ledge, plinth, long };
}
export type Face = ReturnType<typeof face>;

/** The gatehouse across the near end (its front at `z`, looking toward -z), and what one sees through its arch. */
export function gatehouse(S: StreetKit, H: Hours, z: number, wide: number, awn: UV): Face {
  const f = face(S, [wide, z], [-wide, z]), mid = wide, [half, foot, rise, floor, deep] = [9.2, 8.2, 4.6, 14.6, 12];
  const tone = col("#e58a6e").multiply(c3(1.2, 1.24, 1.42)), stone = col("#efe2c8");
  const curve = (x: number) => foot + rise * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));
  const N = 18, W = (u: number, y: number, d: number) => f.P(mid + u, y, d);
  // The wall either side of the way through, and over the arch.
  for (const [a, b] of [[0, mid - half], [mid + half, mid * 2]] as const) S.U.wall(f.P(a, 0.5, 0), f.P(b, 0.5, 0), floor - 0.5, "plaster", tone, { cell: 3, foot: 0.5 });
  const mesh = (quads: [V3, V3, V3, V3][]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(quads.flatMap(([p, q, r, s]) => [p, q, r, p, r, s].flat()), 3));
    g.computeVertexNormals();
    return g;
  };
  const xs = Array.from({ length: N + 1 }, (_, i) => -half + (2 * half * i) / N);
  S.U.add(mesh(xs.slice(1).map((b, i) => [W(xs[i]!, curve(xs[i]!), 0), W(b, curve(b), 0), W(b, floor, 0), W(xs[i]!, floor, 0)])), "plaster", tone);
  // Inside it: its sides and its round ceiling.
  S.U.add(mesh(xs.slice(1).map((b, i) => [W(xs[i]!, curve(xs[i]!), 0), W(xs[i]!, curve(xs[i]!), -deep), W(b, curve(b), -deep), W(b, curve(b), 0)])), "plaster", stone);
  for (const s of [-1, 1]) S.U.add(mesh([s < 0 ? [W(-half, 0, 0), W(-half, 0, -deep), W(-half, foot, -deep), W(-half, foot, 0)] : [W(half, foot, 0), W(half, foot, -deep), W(half, 0, -deep), W(half, 0, 0)]]), "stone", stone);
  // Its stones, one by one, the one at the top bigger; the two piers.
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * ((i + 0.5) / 15), [x, y] = [Math.cos(a) * (half + 0.7), foot + Math.sin(a) * (rise + 0.7)], key = i === 7;
    const p = W(-x, y + (key ? 0.25 : 0), key ? 0.42 : 0.28), lean = Math.atan2(-Math.cos(a) * rise, Math.sin(a) * half);
    S.T.add(new THREE.BoxGeometry(key ? 2.6 : 1.7, key ? 1.7 : 1.66, key ? 0.9 : 0.6), stone.clone().multiplyScalar(0.92 + (i % 3) * 0.06), at(...p).multiply(new THREE.Matrix4().makeRotationZ(lean)));
  }
  for (const s of [-1, 1]) {
    for (let y = 0.5, i = 0; y < foot; y += 1.54, i++) f.bit(mid + s * half - (s < 0 ? (i % 2 ? 2.1 : 1.5) : 0), mid + s * half + (s < 0 ? 0 : i % 2 ? 2.1 : 1.5), y, Math.min(foot, y + 1.48), 0, 0.5, stone.clone().multiplyScalar(0.93 + (i % 3) * 0.05));
    f.bit(mid + s * half - (s < 0 ? 2.2 : 0.3), mid + s * half + (s < 0 ? 0.3 : 2.2), foot, foot + 0.55, 0, 0.8, stone);
    // An iron lantern on either side of the way in.
    const q = W(s * (half + 3.4), 9.6, 1.5);
    S.bar(W(s * (half + 3.4), 11.2, 0), W(s * (half + 3.4), 11.2, 1.5), 0.08, IRON), S.bar(W(s * (half + 3.4), 11.2, 1.5), q, 0.05, IRON);
    S.box(q[0] - 0.42, q[0] + 0.42, q[1] - 0.7, q[1] + 0.5, q[2] - 0.42, q[2] + 0.42, col("#f4e9cc"), { glow: c3(4.4, 2.9, 1.3), dayGlow: c3(0.92, 0.86, 0.72) });
    S.box(q[0] - 0.6, q[0] + 0.6, q[1] + 0.5, q[1] + 0.72, q[2] - 0.6, q[2] + 0.6, IRON);
    S.halos.push({ at: q, size: 6, kind: 0, c: c3(0.9, 0.56, 0.22) });
    f.stones(s < 0 ? 0 : mid * 2, s < 0 ? 1 : -1, 0.5, floor, stone);
  }
  f.plinth(stone, [[mid - half - 2.1, mid + half + 2.1]]);
  f.pane(mid - half - 7, 5, 4, 9.4, { shut: GREEN, flowers: 2, lit: 0.9 });
  f.pane(mid + half + 7, 5, 4, 9.4, { lit: 1.1, awning: awn, grid: 3 });
  // The band over it, and a football in stone on a shield over the arch.
  f.bit(-0.2, mid * 2 + 0.2, floor - 0.55, floor + 0.3, 0, 0.8, stone), f.bit(-0.3, mid * 2 + 0.3, floor + 0.3, floor + 0.55, 0, 1.2, stone);
  {
    const y = floor + 5.4, round = (r: number, sx: number, sy: number, d: number, c: THREE.Color, thick: number, more?: More) => S.T.add(new THREE.CylinderGeometry(r, r, thick, 22).rotateX(Math.PI / 2), c, at(...W(0, y, d)).multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(new THREE.Matrix4().makeScale(sx, sy, 1)), more);
    round(2.9, 1, 1, 0.3, stone, 0.6), round(2.45, 1, 1, 0.55, NAVY, 0.3);
    S.T.add(new THREE.SphereGeometry(1, 14, 9), col("#a05a30"), at(...W(0, y, 0.75)).multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(new THREE.Matrix4().makeScale(1.95, 1.12, 0.6)));
    const lace = (x0: number, x1: number, y0: number, y1: number) => S.T.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.14), CREAM, at(...W(0, y, 1.36)).multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(at((x0 + x1) / 2, (y0 + y1) / 2, 0)));
    lace(-0.8, 0.8, -0.07, 0.07);
    for (let i = -2; i <= 2; i++) lace(i * 0.32 - 0.05, i * 0.32 + 0.05, -0.3, 0.3);
  }
  // What lies behind: the street goes on between the houses, palms, a lit lamp, and the next street's roofs with the sky between them.
  for (const [x, zz, y, lean] of [[-7.4, 44, 17, 1.6], [6.6, 66, 21, -1.4], [-15, 82, 24, 2]] as const) S.palm(x, z + zz, y, [lean, -1]);
  S.post(-12.6, z + 26, 1);
  {
    // A lantern hung in the middle of the way through; boats' lamps out on the water.
    const q = W(0, 11, -4);
    S.bar(W(0, 12.7, -4), q, 0.05, IRON), S.box(q[0] - 0.4, q[0] + 0.4, q[1] - 0.9, q[1] + 0.2, q[2] - 0.4, q[2] + 0.4, col("#f4e9cc"), { glow: c3(4.6, 3, 1.4), dayGlow: c3(0.9, 0.84, 0.7) }), S.halos.push({ at: q, size: 6, kind: 0, c: c3(0.9, 0.56, 0.22) });
    for (const [x, d] of [[-34, 330], [12, 420], [40, 300]] as const) S.halos.push({ at: [x, 5, z + d], size: 6, kind: 0, c: c3(0.9, 0.7, 0.4) });
  }
  // (Its road and pavements, then sand and a strip of sea.)
  S.slab(-12, 12, -0.3, -0.02, z + 8, z + 96, col("#6b615c")), S.slab(-0.3, 0.3, -0.02, 0.03, z + 14, z + 90, col("#e2dac8"));
  for (const s of [-1, 1]) S.slab(s * 12, s * 25, -0.3, 0.45, z + deep, z + 96, col("#c4baa8"));
  S.slab(-140, 140, -0.4, 0.1, z + 96, z + 150, col("#e8d3a2"));
  const sea = c3(0.1, 0.42, 0.56);
  S.slab(-700, 700, -0.4, 0.2, z + 150, z + 900, col("#2f8fa8"), { dayGlow: sea, glow: c3(0.012, 0.03, 0.05) });
  const t = farTown({ T: S.T, halos: S.halos, sun: H.sun }, 7411, new THREE.Matrix4().makeRotationY(Math.PI));
  t.row(-(z + 62), -70, -24.5, 21, 22, 30, 0.05, true), t.row(-(z + 62), 24.5, 70, 21, 22, 30, 0.05, true);
  return f;
}

/** The kit counter in the long wall at `x` from z0 to z1: a hatch with gear on its shelves, somebody behind it, a door, a window. */
export function kitCounter(S: StreetKit, G: Faces, x: number, z0: number, z1: number, sign: UV, awn: UV): void {
  const f = face(S, [x, z0], [x, z1]), tone = col("#f2d9ae").multiply(c3(2.5, 2.1, 1.65)), stone = col("#efe0c4").multiply(c3(1.9, 1.65, 1.4)), top = 15.4;
  const wall = (u0: number, u1: number, y0: number, y1: number) => S.U.wall(f.P(u0, y0, 0), f.P(u1, y0, 0), y1 - y0, "plaster", tone, { cell: 3, ...(y0 < 1 ? { foot: 0.5 } : {}) });
  const [l, r, b, t] = [6.4, 15.6, 3.7, 9.9];
  wall(0, l, 0.5, top), wall(r, f.long, 0.5, top), wall(l, r, 0.5, b), wall(l, r, t, top);
  // The room behind the hatch, lit by its own lamps at every hour.
  const room = (c: string, k = 1): More => ({ dayGlow: col(c).multiplyScalar(0.62 * k), glow: col(c).multiply(c3(1.75, 1.25, 0.72)).multiplyScalar(k) });
  const put = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: string, k = 1) => f.bit(u0, u1, y0, y1, d0, d1, col(c), room(c, k));
  put(l - 0.4, r + 0.4, 0.5, t + 0.6, -5.4, -5.2, "#c98f5a", 0.85), put(l - 0.4, l - 0.2, 0.5, t + 0.6, -5.3, 0, "#a8744a", 0.7), put(r + 0.2, r + 0.4, 0.5, t + 0.6, -5.3, 0, "#a8744a", 0.7);
  put(l - 0.4, r + 0.4, t + 0.4, t + 0.6, -5.3, 0, "#efe0bf", 1.1);
  for (const y of [5.3, 7.3]) put(l, r, y, y + 0.16, -5.2, -3.7, "#7a4e30");
  const tones = ["#e8735a", "#1f8f95", "#f0b84a", "#27324f", "#f3e6cc"];
  for (let i = 0; i < 5; i++) {
    // Helmets over, balls and folded shirts under.
    const [u, c] = [l + 0.95 + i * 1.82, tones[i]!], p = f.P(u, 8.05, -4.4), q = f.P(u, 5.85, -4.4);
    S.T.add(new THREE.SphereGeometry(0.62, 10, 7), col(c), at(...p), room(c, 1.05)), put(u - 0.09, u + 0.09, 7.9, 8.7, -5.0, -3.76, i === 4 ? "#c8503f" : "#f3e6cc"), put(u - 0.42, u + 0.42, 7.62, 7.72, -3.8, -3.66, "#d8dadb"), put(u - 0.42, u + 0.42, 7.86, 7.94, -3.8, -3.66, "#d8dadb");
    if (i % 2) for (let j = 0; j < 3; j++) put(u - 0.62, u + 0.62, 5.46 + j * 0.3, 5.72 + j * 0.3, -4.9, -3.9, tones[(i + j) % 5]!);
    else S.T.add(new THREE.SphereGeometry(1, 10, 6), col("#8a4b2a"), at(...q).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 + 0.3)).multiply(new THREE.Matrix4().makeScale(0.62, 0.38, 0.38)), room("#a05a30"));
  }
  // Its frame, the counter that comes out over the pavement, what lies on it, the shutter rolled up under the head.
  f.bit(l - 0.5, l, b - 0.2, t, -0.1, 0.55, stone), f.bit(r, r + 0.5, b - 0.2, t, -0.1, 0.55, stone), f.bit(l - 0.8, r + 0.8, t, t + 0.7, -0.1, 0.8, stone);
  f.bit(l - 0.6, r + 0.6, b - 0.45, b - 0.15, -1, 1.7, col("#b88a58")), f.bit(l - 0.4, r + 0.4, b - 0.75, b - 0.45, -0.6, 1.4, WOOD);
  for (const u of [l + 0.4, (l + r) / 2, r - 0.4]) f.bit(u - 0.16, u + 0.16, b - 1.9, b - 0.7, 0, 0.4, WOOD), f.bit(u - 0.16, u + 0.16, b - 1.2, b - 0.7, 0.4, 1.1, WOOD);
  for (let u = l + 0.05, i = 0; u < r - 0.6; u += 1.15, i++) f.bit(u, u + 1.1, 0.7, b - 0.8, 0, 0.12, (i % 2 ? TEAL : col("#2aa0a4")).clone());
  f.bit(l, r, t - 0.75, t, -0.75, -0.05, col("#8a93a0"));
  const s1 = f.P(l + 1.4, b + 0.2, 0.7), s2 = f.P(r - 1.5, b - 0.15, 0.6);
  S.T.add(new THREE.SphereGeometry(1, 10, 6), col("#8a4b2a"), at(...s1).multiply(new THREE.Matrix4().makeRotationY(0.9)).multiply(new THREE.Matrix4().makeScale(0.62, 0.36, 0.36)));
  S.tube(s2[0], s2[2], b - 0.15, b + 0.75, 0.3, 0.26, SUN), S.bar([s2[0], b + 0.7, s2[2]], [s2[0], b + 1.05, s2[2]], 0.1, IRON);
  S.F.quad(f.P(l - 1, 9.5, 3.6), f.P(r + 1, 9.5, 3.6), f.P(r + 1, 11.3, 0), f.P(l - 1, 11.3, 0), awn, { cell: 4, k: 1.15 });
  S.F.wall(f.P(l - 1, 8.8, 3.6), f.P(r + 1, 8.8, 3.6), 0.7, [awn[0], awn[1] + (awn[3] - awn[1]) * 0.55, awn[2], awn[3]], { cell: 5, sway: [0.03, 0.03] });
  G.wall(f.P(l - 0.6, 11.6, 0.42), f.P(r + 0.6, 11.6, 0.42), 2.6, sign, { cell: 3, glow: c3(2, 1.5, 0.85) });
  f.bit(l - 0.9, r + 0.9, 11.35, 14.45, 0, 0.36, NAVY);
  for (const u of [l + 1, (l + r) / 2, r - 1]) {
    S.bar(f.P(u, 14.6, 0), f.P(u, 15.2, 1.6), 0.06, IRON);
    const p = f.P(u, 15, 1.6);
    S.ball(p[0], p[1], p[2], 0.3, col("#f4e9cc"), { glow: c3(6, 4, 1.9), dayGlow: c3(0.9, 0.88, 0.8) }, 0), S.halos.push({ at: p, size: 3.4, kind: 0, c: c3(0.8, 0.5, 0.2) });
  }
  f.entry(2.9, 3.2, 8.6, col("#c8503f"), stone);
  f.pane(20.6, 4.6, 4, 9.2, { trim: stone, lit: 0.8, flowers: 1, shut: TEAL });
  for (const u of [28, 36]) f.pane(u, 4.6, 4, 9.2, { trim: stone, lit: 0.5 });
  f.plinth(col("#b9a88a"), [[0.6, 5.2], [l - 0.4, r + 0.4]]);
  f.ledge(top, stone);
  f.stones(0, 1, 0.5, top - 1.2, stone);
  for (const u of [17.6]) S.tube(...((p: V3) => [p[0], p[2]] as [number, number])(f.P(u, 0, 0.3)), 0.5, top - 1, 0.15, 0.15, col("#7d8890"));
}
