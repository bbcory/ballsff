/**
 * City · the basketball part of town (Hoops) — what both of its places are built with: walls that stand back at the panes, cloth, lamps, palms,
 * fences and hoops as on the first corner (corner-scene.ts, whose makers these are), and what every place ends with: its people, the dark under
 * them, ground, sky, glow. Scripts only: nothing in the app reads this. Feet; the street runs toward -z.
 */
import type { Way } from "./corner-ground";
import { deep } from "./deep";
import { FINE } from "./pace";
import * as THREE from "three";
import { type Surf, Surfaces } from "./surface";
import { growPalm } from "./palm";
import { DAY, FAR, LAMP, NIGHT } from "./town-light";
import { Passing } from "./day-parts";
import { daylight } from "./town-day";
import { at, chunk, col, type cones, type dots, People, softDot, TAU, type Keep, type Lamp, type PeopleLight, type Person } from "@/components/park/courts/kit";
import { Faces, Hours, Twin, type Box, type UV, type V3 } from "./corner-kit";
import type { Pane } from "./corner-shops";
import { Cast } from "./cast";
import { FIGURES, wear, type FigureLook, type FigurePose } from "./people";
import type { WayName } from "./stances";
import type { Scene } from "./street-scenes";
import { CityFigures, facedSpot, strideOf, type Spot, standsAs } from "./figures";
import type { Swap } from "./near-far";
import { ofWalkers } from "./rain";
import { Aside, type Body2, Strollers, WIDE } from "./strollers";
import { ground, type Caster, type Paints, type Slab } from "./hoops-ground";
import { sheets, textures } from "./hoops-sheets";

export const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const SUN: V3 = [0.42, 0.29, -0.86];
export const MOON: V3 = [0.36, 0.3, -0.88];

/** The lights of a place, and everything it is built with. */
/** The game at the far end by the water, in swim things. Who plays at the Cage is dressed. */
export const atShore = (list: readonly { z: number }[]) => list.every((q) => q.z < -150);

export function tools(o: { night: boolean; rnd: () => number; lamps: Lamp[] }) {
  const { night, rnd, lamps } = o;
  const H = new Hours({ sun: SUN, sunC: DAY.sunC, dayShade: DAY.shade, dayTop: DAY.top, dayHaze: DAY.haze, moon: MOON, moonC: NIGHT.moonC, nightShade: NIGHT.shade, nightTop: NIGHT.top, nightHaze: NIGHT.haze, lamps, ...FAR });
  const T = new Twin(H);
  const F = new Faces(H);
  const C = new Faces(H);
  const X = new Faces(H);
  // (A gate that stands open into the street: its wire thins away when it is between him and the camera, ghost.ts.)
  const XT = new Faces(H);
  const { sheet, L, holes, K, own, M, D } = sheets();
  const casters: Caster[] = [];
  const halos: Parameters<typeof dots>[0] = [];
  const beams: Parameters<typeof cones>[0] = [];
  const bulb = LAMP.bulb;
  const paleBulb = c3(0.95, 0.9, 0.78);

  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(chunk(x1 - x0, y1 - y0, z1 - z0, 0.07), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8), c, at(x, (y0 + y1) / 2, z), more);
  const up = new THREE.Vector3(0, 1, 0);
  const bar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r, glow?: THREE.Color) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    T.add(new THREE.CylinderGeometry(r2, r, d.length(), 6), c, m, glow ? { glow } : {});
  };
  const ball = (x: number, y: number, z: number, r: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}, fine = 1) => T.add(new THREE.IcosahedronGeometry(r, fine), c, at(x, y, z), more);
  /** Something solid that stands in the sun's way, and throws a shadow on the ground. */
  const block = (b: Box, onGround = true) => {
    H.blocks.push(b);
    if (onGround) casters.push({ box: { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, h: b.y1, y0: b.y0 });
  };
  const sub = (uv: UV, u0: number, u1: number, v0 = 0, v1 = 1): UV => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1];
  /** A point a share of the way from a to b. */
  const mid = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  /** Floors of flats over a shop: `n` bays a floor from a to b (left to right as you face it), each one of `looks`. */
  const flats = (a: V3, b: V3, y: number, floors: number, tall: number, n: number, looks: UV[], warm: number, cell = 4, k_ = 1) => {
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
        const lit = rnd() < warm;
        const k = 0.7 + rnd() * 0.8;
        const kind = Math.floor(rnd() * looks.length);
        F.wall([p[0], y + f * tall, p[2]], [q[0], y + f * tall, q[2]], tall, looks[kind]!, { cell, k: k_, glow: lit ? (rnd() < 0.15 ? c3(1.6 * k, 2.2 * k, 3.4 * k) : c3(3.4 * k, 2.7 * k, 1.9 * k)) : c3(0, 0, 0) });
        const bay = looks === L.brickBay ? "brick" : looks === L.coralBay ? "coral" : looks === L.creamBay ? "cream" : null;
        if (bay) deep(ledge, p, q, y + f * tall, tall, bay, kind);
      }
  };
  /** A plain block, no rounded edges (small things, and many of them). */
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  /** Something that stands out of a wall along its line a to b (left to right as you face it): from `o0` to `o1` feet out, `y0` to `y1` up. */
  const ledge = (a: V3, b: V3, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) => {
    const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize();
    const out = new THREE.Vector3().crossVectors(d, up);
    const xs = [a[0] + out.x * o0, a[0] + out.x * o1, b[0] + out.x * o0, b[0] + out.x * o1];
    const zs = [a[2] + out.z * o0, a[2] + out.z * o1, b[2] + out.z * o0, b[2] + out.z * o1];
    slab(Math.min(...xs), Math.max(...xs), y0, y1, Math.min(...zs), Math.max(...zs), c, more);
  };
  /** A pane set back into a wall: where it is on the wall (shares of its width and height), how deep, and what is seen in it. */
  type Inset = { u0: number; u1: number; v0: number; v1: number; deep: number; uv?: UV; glow?: THREE.Color };
  /** One of a painted front's panes (corner-shops.ts gives them in dots), to be set back. */
  const pane = (of: { w: number; h: number; panes: Pane[] }, i: number, deep: number, glow?: THREE.Color): Inset => {
    const [x, y, w, h] = of.panes[i]!;
    return { u0: x / of.w, u1: (x + w) / of.w, v0: 1 - (y + h) / of.h, v1: 1 - y / of.h, deep, ...(glow ? { glow } : {}) };
  };
  /**
   * A wall from a to b whose panes stand back in it, so the wall has a thickness: the picture is cut round each pane, the pane goes `deep` feet
   * in with cheeks, a sill and a head round it. The low sun and the lamps then have edges to catch, and what is behind the glass moves against the frame.
   */
  const pushed = (a: V3, b: V3, tall: number, uv: UV, sets: Inset[], o: { cell?: number; glow?: THREE.Color; cheek?: THREE.Color } = {}) => {
    const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]);
    const len = d.length();
    d.normalize();
    const out = new THREE.Vector3().crossVectors(d, up);
    const P = (u: number, v: number, deep = 0): V3 => [a[0] + d.x * len * u - out.x * deep, a[1] + tall * v, a[2] + d.z * len * u - out.z * deep];
    const piece = (u0: number, u1: number, v0: number, v1: number, deep = 0, look: UV = sub(uv, u0, u1, v0, v1), glow = o.glow) => {
      if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
      F.quad(P(u0, v0, deep), P(u1, v0, deep), P(u1, v1, deep), P(u0, v1, deep), look, { cell: o.cell ?? 3, ...(glow ? { glow } : {}) });
    };
    const cheek = o.cheek ?? col("#d9cdb8");
    let u = 0;
    for (const s of [...sets].sort((p, q) => p.u0 - q.u0)) {
      piece(u, s.u0, 0, 1);
      piece(s.u0, s.u1, 0, s.v0);
      piece(s.u0, s.u1, s.v1, 1);
      piece(s.u0, s.u1, s.v0, s.v1, s.deep, s.uv ?? sub(uv, s.u0, s.u1, s.v0, s.v1), s.glow ?? o.glow);
      const side = { cell: 9, tint: cheek };
      F.quad(P(s.u0, s.v0), P(s.u0, s.v0, s.deep), P(s.u0, s.v1, s.deep), P(s.u0, s.v1), L.white, side);
      F.quad(P(s.u1, s.v0, s.deep), P(s.u1, s.v0), P(s.u1, s.v1), P(s.u1, s.v1, s.deep), L.white, side);
      F.quad(P(s.u0, s.v1, s.deep), P(s.u1, s.v1, s.deep), P(s.u1, s.v1), P(s.u0, s.v1), L.white, { cell: 9, tint: cheek.clone().multiplyScalar(0.7) });
      F.quad(P(s.u0, s.v0), P(s.u1, s.v0), P(s.u1, s.v0, s.deep), P(s.u0, s.v0, s.deep), L.white, side);
      u = s.u1;
    }
    piece(u, 1, 0, 1);
  };
  /** Cloth out over a shopfront from the wall line a to b, `out` feet into the street, with a hanging edge. */
  const awning = (a: V3, b: V3, out: V3, drop: number, uv: UV) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 10));
    for (let i = 0; i < n; i++) {
      const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
      const [p2, q2]: [V3, V3] = [
        [p[0] + out[0], p[1] - drop, p[2] + out[2]],
        [q[0] + out[0], q[1] - drop, q[2] + out[2]],
      ];
      F.quad(p2, q2, q, p, uv, { cell: 5, k: 1.15 });
      F.wall([p2[0], p2[1] - 0.8, p2[2]], [q2[0], q2[1] - 0.8, q2[2]], 0.8, sub(uv, 0, 1, 0.55, 1), { cell: 5, sway: [0.03, 0.03] });
    }
    H.blocks.push({ x0: Math.min(a[0], a[0] + out[0], b[0]), x1: Math.max(a[0], a[0] + out[0], b[0]), y0: a[1] - drop, y1: a[1], z0: Math.min(a[2], b[2], a[2] + out[2]), z1: Math.max(a[2], b[2], a[2] + out[2]) });
  };
  /** A line of small lamps slung from a to b; `flags` hangs pennants on it instead. */
  const slung = (a: V3, b: V3, sag: number, n: number, flags = false) => {
    const pt = (k: number): V3 => {
      const p = mid(a, b, k);
      return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]];
    };
    for (let i = 0; i < 10; i++) bar(pt(i / 10), pt((i + 1) / 10), 0.035, col("#2b2f36"));
    const cloth = [col("#e8735a"), col("#f3e6cc"), col("#1f8f95"), col("#f0b84a")];
    for (let i = 0; i < n; i++) {
      const p = pt((i + 0.5) / n);
      if (flags) {
        const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().multiplyScalar(0.7);
        C.quad([p[0] - d.x, p[1] - 1.75, p[2] - d.z], [p[0] + d.x, p[1] - 1.75, p[2] + d.z], [p[0] + d.x, p[1], p[2] + d.z], [p[0] - d.x, p[1], p[2] - d.z], [K.pennant[0], K.pennant[1], K.pennant[2], K.pennant[3]], { tint: cloth[i % 4]!, cell: 9, sway: [0.09, 0.09], k: 1.2 });
      } else {
        ball(p[0], p[1] - 0.22, p[2], 0.17, paleBulb, { glow: bulb, dayGlow: paleBulb }, 0);
        halos.push({ at: [p[0], p[1] - 0.22, p[2]], size: LAMP.smallSize, kind: 0, c: LAMP.small });
      }
    }
  };
  /** A lamp post with its arm over the road (`side` 1: the arm points toward +x). */
  /** What is made of real stuff (surface.ts): a round piece from a to b. */
  const U = new Surfaces(H);
  const skin = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r, s: Surf = "metal") => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    U.add(new THREE.CylinderGeometry(r2, r, d.length(), 6), s, c, new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  };
  const post = (x: number, z: number, side: number) => {
    const iron = col("#23302f");
    box(x - 0.55, x + 0.55, 0.5, 1.5, z - 0.55, z + 0.55, iron);
    const ends = [0.26, 0.16] as const;
    skin([x, 1.5, z], [x, 13.2, z], ends[0], iron, ends[1]);
    skin([x, 13, z], [x + side * 2, 13.7, z], 0.1, iron);
    skin([x, 11.2, z], [x + side * 1.4, 13.4, z], 0.05, iron);
    const lx = x + side * 2;
    box(lx - 0.55, lx + 0.55, 11.7, 13.1, z - 0.55, z + 0.55, paleBulb, { glow: LAMP.head, dayGlow: c3(0.9, 0.88, 0.8) });
    box(lx - 0.7, lx + 0.7, 13.1, 13.35, z - 0.7, z + 0.7, iron);
    casters.push({ pole: [x, z], h: 13.5, r: 0.3 });
    {
      halos.push({ at: [lx, 12.4, z], size: LAMP.size, kind: 0, c: LAMP.halo });
      beams.push({ from: [lx, 11.8, z], to: [lx, 0.4, z], r0: 0.5, r1: 8.5, c: c3(1.0, 0.7, 0.36) });
      for (let i = 0; i < 6; i++) halos.push({ at: [lx + (rnd() - 0.5) * 3, 11 + rnd() * 3, z + (rnd() - 0.5) * 3], size: 0.22, kind: 2, c: c3(1.4, 1.2, 0.8) });
    }
  };
  const pits: [number, number][] = [];
  /** A palm: a trunk that leans a little, a head of leaves the wind moves. */
  const palm = (x: number, z: number, h: number, lean: [number, number], pit = true) => {
    growPalm(T, C, K.frond, rnd, x, z, h, lean);
    casters.push({ pole: [x, z], h, r: 0.6 }, { crown: [x + lean[0], z + lean[1]], h, r: 9 });
    if (pit) pits.push([x, z]);
  };
  const steel = col("#8a9096");
  const wire = c3(0.5, 0.53, 0.57);
  const fence = (a: V3, b: V3, tall = 12, on = X) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 6));
    for (let i = 0; i < n; i++) for (let j = 0; j < tall / 6; j++) on.wall(mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], i / n), mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], (i + 1) / n), 6, K.link, { cell: 9, tint: wire });
    for (let i = 0; i <= n; i += 2) {
      const p = mid(a, b, i / n);
      tube(p[0], p[2], 0.3, tall + 0.7, 0.13, 0.13, steel);
    }
    bar([a[0], tall + 0.5, a[2]], [b[0], tall + 0.5, b[2]], 0.09, steel);
    bar([a[0], 0.7, a[2]], [b[0], 0.7, b[2]], 0.07, steel);
    casters.push({ line: [a[0], a[2], b[0], b[2]], h: tall + 0.5, a: 0.3 });
  };
  const hoop = (mx: number, z: number, face: number) => {
    tube(mx, z - face * 3.2, 0, 11.6, 0.3, 0.24, steel);
    bar([mx, 11.4, z - face * 3.2], [mx, 11.4, z - face * 0.2], 0.16, steel);
    const [l, r]: [V3, V3] = face > 0 ? [[mx - 3, 9.6, z], [mx + 3, 9.6, z]] : [[mx + 3, 9.6, z], [mx - 3, 9.6, z]];
    F.wall(l, r, 3.5, L.board, { cell: 9 });
    T.add(new THREE.TorusGeometry(0.76, 0.06, 5, 14).rotateX(Math.PI / 2), col("#e8532a"), at(mx, 10, z + face * 0.95));
    C.wall([mx - 0.76, 8.5, z + face * 0.95], [mx + 0.76, 8.5, z + face * 0.95], 1.5, K.net, { cell: 9 });
    C.wall([mx, 8.5, z + face * 0.19], [mx, 8.5, z + face * 1.71], 1.5, K.net, { cell: 9 });
    casters.push({ pole: [mx, z - face * 3.2], h: 11.6, r: 0.35 });
  };
  /** Hoops' own pictures (hoops-paint.ts), on a sheet of their own. */
  const G = new Faces(H);
  /** The same pictures, seen from their front only: a board with a face each way, so neither shows under the other. */
  const G1 = new Faces(H);
  /** A tall pole with a white lamp that looks at (tx, tz): a court's own light. */
  const flood = (x: number, z: number, h: number, tx: number, tz: number, wide = 17) => {
    tube(x, z, 0, h, 0.36, 0.22, steel);
    const d = Math.hypot(tx - x, tz - z) || 1;
    const [ux, uz] = [(tx - x) / d, (tz - z) / d];
    box(x + ux * 1.2 - 1.9, x + ux * 1.2 + 1.9, h - 1.4, h + 0.8, z + uz * 1.2 - 1.9, z + uz * 1.2 + 1.9, col("#3a3f48"));
    box(x + ux * 1.6 - 1.5, x + ux * 1.6 + 1.5, h - 1.7, h - 1.4, z + uz * 1.6 - 1.5, z + uz * 1.6 + 1.5, paleBulb, { glow: c3(9, 10, 12), dayGlow: c3(0.8, 0.82, 0.86) });
    casters.push({ pole: [x, z], h, r: 0.45 });
    {
      halos.push({ at: [x + ux * 1.6, h - 1.7, z + uz * 1.6], size: 13, kind: 0, c: c3(0.62, 0.72, 0.95) });
      beams.push({ from: [x + ux * 1.6, h - 2, z + uz * 1.6], to: [x + (tx - x) * 0.55, 0.3, z + (tz - z) * 0.55], r0: 1, r1: wide, c: c3(0.4, 0.47, 0.62) });
    }
  };
  return { U, skin, H, T, F, C, X, G, G1, L, K, M, D, sheet, holes, own, casters, halos, beams, pits, night, rnd, lamps, up, bulb, paleBulb, steel, box, tube, bar, ball, block, sub, mid, flats, slab, ledge, pane, pushed, awning, slung, post, palm, fence, leaf: (a: V3, b: V3, tall = 12) => fence(a, b, tall, XT), XT, hoop, flood, extra: [] as Spot[] };
}
export type Tools = ReturnType<typeof tools>;

export interface Place {
  /** The street's light on people. */
  light: PeopleLight;
  group: THREE.Group;
  lights: THREE.Object3D[];
  tick(t: number): void;
  spots: Record<string, [number, number, number, number]>;
  looks: Record<string, number>;
  counts: Record<string, number>;
  /** The plain ones, for whoever comes near to be made in full (near-far.ts). */
  swaps: Swap[];
  /** Where people stand, and where those who walk are at a moment (x, z): walking, one goes round them. */
  stood: [number, number][];
  walkers(t: number): [number, number][];
  about: { more: () => readonly Body2[]; may: (x: number, z: number) => boolean };
  /** Where one looks from and to, on its side and upright. */
  cam: { wide: View; tall: View };
}
export interface View {
  fov: number;
  from: V3;
  to: V3;
  /** Where the player stands in this view. */
  you: [number, number, number, number];
}

const KIT_WHITE = "#f4f4f0", KIT_NAVY = "#1c2a52";
/** The Cage's five: white tops, navy shorts, the team's color in the trim. Never a color a body could be taken for. */
export const teamLook = (i: number, trim: string): FigureLook => {
  const id = (["hooper", "runner", "big-man", "skater", "student"] as const)[i % 5]!, base = FIGURES.find((f) => f.id === id)!;
  return {
    ...base, id: `${id}-five`, size: 1.04 + (i % 3) * 0.03, wide: 1.1, head: (["short", "big", "short", "back", "bald"] as const)[i % 5]!, shirt: KIT_WHITE, legs: KIT_NAVY, second: trim, shoes: KIT_WHITE, bare: true, shorts: true,
    night: { shirt: KIT_WHITE },
    outfit: wear(["tee", KIT_WHITE, KIT_NAVY], ["shorts", KIT_NAVY, trim], ["hightop", trim, KIT_WHITE, KIT_WHITE], ["none", trim, KIT_WHITE], { band: "wide", bandC: trim, wrist: "left", wristC: trim, socks: "high", sockC: KIT_WHITE }),
  };
};
const WAITS_AT: readonly WayName[] = ["easy", "akimbo", "tells", "folded", "hip"];
const fives = (t: NonNullable<Parameters<typeof finishPlace>[1]["team"]>, casters: Caster[]): Spot[] =>
  t.at.map(([x, z, turn], i) => (casters.push({ pole: [x, z], h: 6, r: 0.8 }), { look: teamLook(i, t.trim), x, y: t.y, z, turn, way: WAITS_AT[i % 5]! }));

/** People, the dark under them, the ground, the sky and the glow: the end of every place. */
export async function finishPlace(k: Tools, o: {
  keep: Keep;
  aniso: number;
  live: boolean;
  /** The street's own people: who, where, which way, how high, doing what. */
  figures: [FigureLook["id"], number, number, number, number, FigurePose?][];
  /** Small groups: who, x, z, which way, how they stand, how high (else on the road). */
  groups?: [FigureLook["id"], number, number, number, WayName, number?][];
  /** A team in one kit, standing about: x, z, which way. `trim`: the team's own color, on wrists, head and shoes. */
  team?: { at: [number, number, number][]; y: number; trim: string };
  /** Others, by what they wear. `play`: in a game. */
  folk: (Person & { play?: boolean })[];
  walks: Slab[];
  paint: Paints;
  spills: { at: [number, number]; rx: number; rz: number; c: THREE.Color }[];
  /** How far the flat ground goes. */
  end: number;
  /** What the road itself carries (corner-ground.ts). */
  way: Way;
  key: V3;
  more?: THREE.Object3D[];
  /** Pieces of its own that move, told the moment. */
  moves?: ((t: number) => void)[];
  spots: Place["spots"];
  looks: Place["looks"];
  cam: Place["cam"];
  rest: () => Promise<void> | void;
  /** Whose clouds (sky-clouds.ts). */
  sky?: number;
  /** Something going on (street-scenes.ts). */
  scene?: Scene;
}): Promise<Place & { u: { n: { value: number }; t: { value: number } } }> {
  const { night, lamps, casters, halos, beams } = k, pass = new Passing(o.keep, SUN, MOON);
  const { keep } = o;
  const group = new THREE.Group();
  const u = { n: pass.n, t: { value: 0 } };
  const nearest = (x: number, z: number) => lamps.reduce((best, l, i) => (Math.hypot(l.at[0] - x, l.at[2] - z) / l.r < Math.hypot(lamps[best]!.at[0] - x, lamps[best]!.at[2] - z) / lamps[best]!.r ? i : best), 0);
  const lit = (i: number): PeopleLight => pass.people(lamps[i]!);
  const by = <A,>(list: readonly A[], where: (a: A) => [number, number]) => {
    const m = new Map<number, A[]>();
    for (const a of list) {
      const i = nearest(...where(a));
      (m.get(i) ?? m.set(i, []).get(i)!).push(a);
    }
    return m;
  };
  // The painted crowd has no faces: whoever of them stands where he can walk up is one of the plain ones instead (who is in full, near).
  const close = (p: (typeof o.folk)[number]) => !!o.live && !p.play && Math.abs(p.x) < 50;
  const faced = o.folk.filter(close).map(facedSpot);
  const folk = o.folk.filter((p) => !close(p));
  const swaps: Swap[] = [];
  // (Nobody twice: cast.ts.)
  const cast = new Cast();
  const spots: Spot[] = o.figures.map(([id, x, z, turn, y, pose]) => {
    const look = cast.at(id, x, z);
    const goes = o.live && (pose === "walk" || pose === "carry");
    if (!goes && (pose || !look.pose.startsWith("sit"))) casters.push({ pole: [x, z], h: 5.6 * look.size, r: 0.75 });
    return { look, x, y, z, turn, ...(pose ? { pose } : {}) };
  });
  spots.push(...faced);
  for (const [id, x, z, turn, way, y = 0] of o.groups ?? []) {
    const look = cast.at(id, x, z);
    casters.push({ pole: [x, z], h: 5.6 * look.size, r: 0.75 });
    spots.push({ look, x, y, z, turn, way });
  }
  if (o.team) spots.push(...fives(o.team, casters));
  spots.push(...k.extra);
  // (Only where the street is walked: elsewhere it is one picture and nothing in it moves.)
  const playing = o.live && o.scene ? o.scene : undefined, placed = new Map<number, [CityFigures, number]>();
  if (playing) spots.push(...playing.spots);
  for (const p of folk) if (p.pose !== 1) casters.push({ pole: [p.x, p.z], h: 5.6 * p.size, r: 0.75 });
  // (strollers.ts: they step round him and each other. `about`: who else is there and where one can stand, hoops.ts knows.)
  const about: { more: () => readonly Body2[]; may: (x: number, z: number) => boolean } = { more: () => [], may: () => true };
  let stands: Body2[] = [];
  const goers = new Strollers((x, z) => about.may(x, z), () => [...stands, ...about.more()]);
  const goerSpot: number[] = [];
  /** Who stands makes room for him (strollers.ts): where each is just now, by their place in `spots`. */
  const now_ = new Map<number, [number, number]>(), room = new Aside((x, z) => about.may(x, z), () => goers.bodies());
  // (All by one lamp are one draw. Made one figure at a time with a rest between: built all at once they were a stutter for whoever walks meanwhile.)
  for (const [i, list] of by(spots, (q) => [q.x, q.z])) {
    await o.rest();
    const figs = await CityFigures.of(list, lit(i), keep, night, !!o.live, o.rest);
    group.add(figs.group);
    list.forEach((sp, j) => void (sp.play && placed.set(playing!.spots.indexOf(sp), [figs, j])));
    if (o.live) list.forEach((sp, j) => void (sp.play || sp.still || swaps.push({ look: sp.look, figs, i: j, box: sp.pose === "carry", pose: sp.pose, way: standsAs(sp) })));
    if (o.live) for (const [j, sp] of list.entries()) if (!sp.play && !sp.still && !/^(walk|carry|sit|rail|fence)/.test(sp.pose ?? (sp.way ? "" : sp.look.pose)) && (sp.y ?? 0) < 1) {
      const now: [number, number] = [sp.x, sp.z];
      now_.set(spots.indexOf(sp), now), room.add({ figs, i: j, turn: sp.turn, stride: strideOf(sp.look), at: now });
    }
    if (o.live)
      list.forEach((sp, j) => {
        if (sp.pose !== "walk" && sp.pose !== "carry") return;
        const stride = strideOf(sp.look);
        goerSpot.push(spots.indexOf(sp));
        goers.add({ figs, i: j, x: sp.x, z: sp.z, turn: sp.turn, far: 24, pace: stride * (sp.look.size < 0.8 ? 1.2 : 0.95), stride, off: k.rnd() * 24 });
      });
  }
  const crowds: [People, boolean][] = [];
  let seed = 11;
  for (const play of [false, true]) for (const [i, list] of by(folk.filter((p) => !!p.play === play), (q) => [q.x, q.z])) (await o.rest(), 0) || crowds.push([new People(list, lit(i), keep, seed++, false, play && atShore(list)), play]);
  for (const [p] of crowds) group.add(p.group);
  await o.rest();
  // (A soft dark spot under everybody, so nobody floats.)
  const feet = [...spots.filter((q) => !q.play && !q.still).map((q) => [q.x, Math.min(q.y ?? 0, 0.5), q.z, 1.7 * q.look.size]), ...folk.map((q) => [q.x, Math.min(q.y, 0.5), q.z, 1.8 * q.size])] as [number, number, number, number][];
  const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
  feet.forEach(([x, y, z, r], i) => {
    pos.push(x - r, y + 0.05, z + r, x + r, y + 0.05, z + r, x + r, y + 0.05, z - r, x - r, y + 0.05, z - r);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const under = g.getAttribute("position") as THREE.BufferAttribute;
  const dark = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: 0x04060f, transparent: true, opacity: 0.42, depthWrite: false })));
  pass.under(dark);
  dark.renderOrder = -1;
  dark.frustumCulled = false;
  group.add(dark);

  const moon = new THREE.Vector3(...MOON).normalize();
  await o.rest();
  group.add(
    await ground(
      { walks: o.walks, pits: k.pits, casters, lamps, spills: o.spills, sun: k.H.sun, paint: o.paint, end: o.end, way: o.way },
      pass.ground(),
      keep,
      o.aniso,
      o.rest,
    ),
    pass.sky(u.t, o.sky ?? 1),
  );
  {
    for (let i = 0; i < 140; i++) {
      const [a, e] = [k.rnd() * TAU, 0.12 + k.rnd() * 1.2];
      halos.push({ at: [Math.cos(a) * Math.cos(e) * 5200, Math.sin(e) * 5200, Math.sin(a) * Math.cos(e) * 5200], size: 14 + k.rnd() * 16, kind: 2, c: c3(0.9, 0.95, 1.1) });
    }
  }
  await o.rest();
  const { walls: wallTex, cuts: cutTex, own: ownTex } = textures(o.aniso);
  for (const make of [() => k.U.mesh(keep, u, o.aniso, true), () => k.T.mesh(keep, u.n, daylight, true), () => k.F.mesh(wallTex, "solid", keep, u, daylight, "whole"), () => k.G.mesh(ownTex, "solid", keep, u, daylight, "whole"), () => k.C.mesh(cutTex, "cut", keep, u, daylight, "whole"), () => k.X.mesh(cutTex, "blend", keep, u, daylight), () => k.XT.mesh(cutTex, "blend", keep, u, daylight, true)]) {
    group.add(make());
    await o.rest();
  }
  if (k.G1.triangles) {
    const one = k.G1.mesh(ownTex, "solid", keep, u, daylight, "whole");
    (one.material as THREE.ShaderMaterial).side = THREE.FrontSide;
    group.add(one);
    await o.rest();
  }
  if (halos.length) group.add(pass.glows(halos, u.t));
  const shafts = beams.length ? pass.air(beams, u.t) : null;
  if (shafts) group.add(shafts);
  for (const m of o.more ?? []) group.add(m);
  const lights = pass.lights(o.key as [number, number, number]);
  pass.done();
  const rains = o.live ? pass.rain(group, 24, () => ofWalkers(goers.all, (j) => spots[goerSpot[j]!]?.y ?? 0)) : null;
  const stood: [number, number][] = [...folk.map((p): [number, number] => [p.x, p.z]), ...spots.map((q, i) => ({ q, now: now_.get(i) ?? ([q.x, q.z] as [number, number]) })).filter(({ q }) => !q.play && q.pose !== "walk" && q.pose !== "carry").map(({ now }) => now), ...Object.values(o.spots).map((q): [number, number] => [q[0], q[2]])];
  stands = stood.map(([x, z]) => ({ x, z, r: WIDE }));
  const play = playing?.run((n, on, x = 0, y = 0, z = 0, turn = 0, phase = -1) => {
    const [figs, j] = placed.get(n)!;
    figs.here(j, on);
    if (on) figs.walker(j, x, z, turn, phase), figs.lift(j, y);
  });
  return {
    group,
    u,
    lights,
    swaps,
    spots: o.spots,
    looks: o.looks,
    cam: o.cam,
    stood,
    about,
    walkers: () => goers.at(),
    /** The street's light on people, for whoever is added to it (street-ball-play.ts). */
    light: lit(0),
    counts: { people: spots.length + folk.length, wallsUsed: k.sheet.used, cutsUsed: k.holes.used, ownUsed: k.own.used },
    tick(t) {
      if (shafts) shafts.visible = FINE.beams && daylight.lamps.value > 0.002;
      u.t.value = t;
      goers.step(t);
      room.step(t);
      stood.forEach(([x, z], i) => ((stands[i]!.x = x), (stands[i]!.z = z)));
      for (const [spot, [x, z]] of now_) {
        const [r, y] = [1.7 * spots[spot]!.look.size, (spots[spot]!.y ?? 0) + 0.05];
        if (under.getX(spot * 4) !== Math.fround(x - r) || under.getZ(spot * 4) !== Math.fround(z + r)) [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([dx, dz], j) => under.setXYZ(spot * 4 + j, x + dx!, y, z + dz!)), (under.needsUpdate = true);
      }
      rains?.(t);
      for (const [k, [x, z]] of goers.at().entries()) {
        const [spot, at] = [goerSpot[k]!, spots[goerSpot[k]!]!];
        const r = 1.7 * at.look.size;
        const y = (at.y ?? 0) + 0.05;
        [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([dx, dz], j) => under.setXYZ(spot * 4 + j, x + dx!, y, z + dz!));
        under.needsUpdate = true;
      }
      for (const [p, play] of crowds) p.tick(t, play ? 0.78 : 0.05, 0);
      play?.(t);
      for (const f of o.moves ?? []) f(t);
    },
  };
}
