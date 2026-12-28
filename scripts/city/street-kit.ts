/**
 * City · what a piece of street is put together from: plain blocks, tubes, lamp posts, palms, strings of lamps, all lit for day and night
 * and glued into a few draws (corner-kit.ts). The corner of Coral Street has its own inside corner-scene.ts; every later part takes these.
 */
import * as THREE from "three";
import type { Passing } from "./day-parts";
import { daylight } from "./town-day";
import { LAMP } from "./town-light";
import { at, chunk, col, cones, dots, TAU, type Keep } from "@/components/park/courts/kit";
import { Atlas, Faces, Twin, type Box, type Hours, type UV, type V3 } from "./corner-kit";
import type { Caster } from "./corner-ground";
import { cuts } from "./corner-paint";

export const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
type More = Parameters<Twin["add"]>[3];
const UP = new THREE.Vector3(0, 1, 0);
export const sub = (uv: UV, u0: number, u1: number, v0 = 0, v1 = 1): UV => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1];
export const mid = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const paleBulb = c3(0.95, 0.9, 0.78);

export function streetKit(H: Hours, night: boolean, rnd: () => number, /** The sheet of things with holes, painted already (hoops-sheets.ts). */ had?: { holes: Atlas; K: ReturnType<typeof cuts> }) {
  const [T, F, C, X] = [new Twin(H), new Faces(H), new Faces(H), new Faces(H)];
  const holes = had?.holes ?? new Atlas(1024, 512);
  const K = had?.K ?? cuts(holes);
  const casters: Caster[] = [];
  const halos: Parameters<typeof dots>[0] = [];
  const beams: Parameters<typeof cones>[0] = [];
  /** By day and night. */
  const smoke: Parameters<typeof dots>[0] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: More = {}) => T.add(chunk(x1 - x0, y1 - y0, z1 - z0, 0.07), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: More = {}) =>
    T.add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, more: More = {}, n = 8) => T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, n), c, at(x, (y0 + y1) / 2, z), more);
  const bar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r, more: More = {}) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    T.add(new THREE.CylinderGeometry(r2, r, d.length(), 6), c, m, more);
  };
  const ball = (x: number, y: number, z: number, r: number, c: THREE.Color, more: More = {}, fine = 1) => T.add(new THREE.IcosahedronGeometry(r, fine), c, at(x, y, z), more);
  /** Something solid that stands in the sun's way, and throws a shadow on the ground. */
  const block = (b: Box) => {
    H.blocks.push(b);
    casters.push({ box: { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, h: b.y1, y0: b.y0 });
  };
  /** Pieces that belong together, built round 0, 0, 0 with the nose toward +z, then put down turned. */
  const put = (x: number, y: number, z: number, turn: number) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 1));
    return (g: THREE.BufferGeometry, c: THREE.Color, px: number, py: number, pz: number, more: More = {}, tilt = 0) => T.add(g, c, m.clone().multiply(at(px, py, pz)).multiply(new THREE.Matrix4().makeRotationX(tilt)), more);
  };
  /** A lamp post with its arm over the road (`side` 1: the arm points toward +x). */
  const post = (x: number, z: number, side: number) => {
    const iron = col("#23302f");
    box(x - 0.55, x + 0.55, 0.5, 1.5, z - 0.55, z + 0.55, iron);
    tube(x, z, 1.5, 13.2, 0.21, 0.13, iron);
    bar([x, 13, z], [x + side * 2, 13.7, z], 0.1, iron);
    bar([x, 11.2, z], [x + side * 1.4, 13.4, z], 0.05, iron);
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
  /** A palm: a trunk that leans a little, a head of leaves the wind moves. */
  const palm = (x: number, z: number, h: number, lean: [number, number]) => {
    const top: V3 = [x + lean[0], h, z + lean[1]];
    const at2 = (k: number): V3 => [x + lean[0] * k * k, 0.4 + (h - 0.4) * k, z + lean[1] * k * k];
    for (let i = 0; i < 11; i++) {
      // (Ring over ring, as on Coral Street.)
      const r = 0.56 - i * 0.025;
      bar(at2(i / 11), at2((i + 1) / 11), r * 0.86, col(i % 2 ? "#b0906c" : "#9a7b5c"), r * 1.08);
    }
    bar([x, 0.3, z], at2(0.045), 0.85, col("#8d7054"), 0.56);
    ball(top[0], top[1] - 0.4, top[2], 1.0, col("#5a4a32"), {}, 0);
    for (let i = 0; i < 11; i++) {
      const an = (i / 11) * TAU + rnd() * 0.4;
      const len = 10 + rnd() * 4;
      const dir = new THREE.Vector3(Math.cos(an), 0, Math.sin(an));
      const w = new THREE.Vector3().crossVectors(dir, UP).multiplyScalar(0.8).add(new THREE.Vector3(0, 0.6, 0)).multiplyScalar(2.3);
      const rise = 0.5 + rnd() * 0.5;
      const sp = (s: number) => new THREE.Vector3(...top).addScaledVector(dir, len * s * 0.9).add(new THREE.Vector3(0, (s * rise - s * s * 1.5) * len * 0.62, 0));
      const young = i % 3 === 0;
      const tint = c3((young ? 1.45 : 0.85) + rnd() * 0.3, (young ? 1.35 : 0.95) + rnd() * 0.25, 0.7 + rnd() * 0.3);
      for (let k = 0; k < 3; k++) {
        const [p, q] = [sp(k / 3), sp((k + 1) / 3)];
        C.quad([p.x - w.x, p.y - w.y, p.z - w.z], [q.x - w.x, q.y - w.y, q.z - w.z], [q.x + w.x, q.y + w.y, q.z + w.z], [p.x + w.x, p.y + w.y, p.z + w.z], sub(K.frond, k / 3, (k + 1) / 3), { tint, cell: 99, sway: [0.14 * k, 0.14 * (k + 1)], k: 1.25 });
      }
    }
    casters.push({ pole: [x, z], h, r: 0.6 }, { crown: [x + lean[0], z + lean[1]], h, r: 9 });
  };
  /** A line of small lamps slung from a to b; `flags` hangs pennants on it instead. */
  const slung = (a: V3, b: V3, sag: number, n: number, flags = false) => {
    const pt = (k: number): V3 => {
      const p = mid(a, b, k);
      return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]];
    };
    for (let i = 0; i < 10; i++) bar(pt(i / 10), pt((i + 1) / 10), 0.018, col("#575b66"));
    const cloth = [col("#e8735a"), col("#f3e6cc"), col("#1f8f95"), col("#f0b84a")];
    const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().multiplyScalar(0.7);
    for (let i = 0; i < n; i++) {
      const p = pt((i + 0.5) / n);
      if (flags) C.quad([p[0] - d.x, p[1] - 1.75, p[2] - d.z], [p[0] + d.x, p[1] - 1.75, p[2] + d.z], [p[0] + d.x, p[1], p[2] + d.z], [p[0] - d.x, p[1], p[2] - d.z], K.pennant, { tint: cloth[i % 4]!, cell: 9, sway: [0.05, 0.05], k: 1.2 });
      else {
        ball(p[0], p[1] - 0.22, p[2], 0.17, paleBulb, { glow: LAMP.bulb, dayGlow: paleBulb }, 0);
        halos.push({ at: [p[0], p[1] - 0.22, p[2]], size: LAMP.smallSize, kind: 0, c: LAMP.small });
      }
    }
  };
  /** Chain-link between iron posts from a to b, `tall` high. */
  const fence = (a: V3, b: V3, tall: number, every = 10) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / every));
    for (let i = 0; i < n; i++) {
      const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
      const k = len / n / tall;
      // (The wire's picture is a square: it is laid as often as it fits.)
      const m = Math.max(1, Math.round(k * 4));
      for (let j = 0; j < m; j++) for (let v = 0; v < 4; v++) {
        const [s, e] = [mid(p, q, j / m), mid(p, q, (j + 1) / m)];
        X.wall([s[0], s[1] + (v * tall) / 4, s[2]], [e[0], e[1] + (v * tall) / 4, e[2]], tall / 4, K.link, { cell: 99 });
      }
      if (i) bar(p, [p[0], p[1] + tall, p[2]], 0.12, col("#4a5160"));
    }
    for (const e of [a, b]) bar(e, [e[0], e[1] + tall + 0.3, e[2]], 0.17, col("#3a414e"));
    bar([a[0], a[1] + tall, a[2]], [b[0], b[1] + tall, b[2]], 0.1, col("#4a5160"));
    casters.push({ line: [a[0], a[2], b[0], b[2]], h: tall, a: 0.2 });
  };
  /** Everything of it as meshes: solid shapes, walls with their pictures, things with holes, wire, the halos and the beams. */
  const meshes = (keep: Keep, u: { n: { value: number }; t: { value: number } }, walls: THREE.Texture, aniso: number, lite = false, up?: THREE.Texture, pass?: Passing): THREE.Object3D[] => {
    const cut = up ?? holes.cut(keep, aniso);
    return [T.mesh(keep, u.n, daylight), F.mesh(walls, "solid", keep, u, daylight), C.mesh(cut, "cut", keep, u, daylight), X.mesh(cut, "blend", keep, u, daylight), ...(halos.length ? [pass ? pass.glows(halos, u.t) : dots(halos, keep, u.t)] : []), ...(smoke.length ? [dots(smoke, keep, u.t)] : []), ...(beams.length && !lite ? [pass ? pass.air(beams, u.t) : cones(beams, keep, u.t, 0.2)] : [])];
  };
  return { T, F, C, X, K, casters, halos, beams, smoke, box, slab, tube, bar, ball, block, put, post, palm, slung, fence, meshes };
}
export type StreetKit = ReturnType<typeof streetKit>;
