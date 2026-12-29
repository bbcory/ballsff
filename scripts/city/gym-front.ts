/**
 * City · Gym Street, and the last steps to each court. Every door that leads to a game wears the same sign as the arena, a lit ball in a ring, so one
 * knows it from the far end of the street. The Old Gym has a front one goes up to (columns, a gable, cloths), and a real hall behind its doors;
 * Shootaround a real room; the Shore a gate with its name in boards; the Cage painted gate leaves under a beam. No pictures of its own. Feet.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { CROWN, leafy } from "./field-walls";
import { c3, type Tools } from "./hoops-tools";

type V3 = [number, number, number];
const [CREAM, CORAL, TEAL, IRON, SEAM, WOOD] = ["#f3e6cc", "#e8633a", "#1f8f95", "#23302f", "#3a1d1c", "#b5794a"].map((c) => col(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
const [SKINS, SHIRTS, HAIR] = [["#7a4a32", "#c98d62", "#a86c44", "#5a3826"], ["#e8735a", "#1f8f95", "#f3e6cc", "#f0b84a", "#7a4a8a", "#2e8b57", "#3b9ad6"], ["#1b1715", "#3a2a1e", "#6b4428", "#1f8f95"]];

/** A tree whose crown breaks up into leaves. */
export function tree(k: Tools, x: number, z: number, y: number, r: number, c = "#55984c", air = 0, lumps = 6): void {
  const sky = col("#99b8e0");
  k.tube(x, z, 0.2, y, r * 0.12, r * 0.08, col("#6b4a34").lerp(sky, air));
  for (const [i, [dx, dy, dz, w, light]] of CROWN.entries()) if (i < lumps)
    k.T.add(leafy(Math.round(x) * 3 + i, r > 5 && i < 2 && !air ? 1 : 0), col(c).multiplyScalar(light * 1.1).lerp(sky, air), new THREE.Matrix4().makeTranslation(x + dx * r, y + dy * r + r * 0.4, z + dz * r).multiply(new THREE.Matrix4().makeScale(w * r, w * r, w * r)));
}
/** Somebody plain, standing, for where one never gets near: legs, a body narrower at the waist, arms, a head with hair. `arms`: hanging, up, folded. */
export function stander(k: Tools, x: number, y: number, z: number, turn: number, i: number, arms: 0 | 1 | 2 = 0, size = 1, air = 0): void {
  const sky = col("#99b8e0"), tone = (c: string) => col(c).lerp(sky, air), [s, c] = [Math.sin(turn), Math.cos(turn)];
  // (`a` to his left, `f` before him.)
  const P = (a: number, up: number, f: number): V3 => [x + (a * c + f * s) * size, y + up * size, z + (f * c - a * s) * size];
  const [shirt, skin, legs] = [tone(SHIRTS[(i * 3) % 7]!), tone(SKINS[(i * 5) % 4]!), tone(i % 2 ? "#27324f" : "#4a6f9e")], step = i % 3 ? 0.16 : 0.34;
  for (const q of [-1, 1]) k.bar(P(q * 0.34, 0, q * step), P(q * 0.3, 2.7, 0), 0.21 * size, legs, 0.29 * size);
  k.bar(P(0, 2.55, 0), P(0, 4.75, 0.05), 0.5 * size, shirt, 0.66 * size);
  for (const q of [-1, 1]) {
    const [el, ha] = arms === 1 ? [P(q * 1.05, 5.4, 0.3), P(q * 0.8, 6.5, 0.4)] : arms === 2 ? [P(q * 0.95, 3.7, 0.4), P(-q * 0.2, 3.9, 0.75)] : [P(q * 0.95, 3.6, 0), P(q * 0.95, 2.6, 0.35)];
    k.bar(P(q * 0.7, 4.6, 0), el, 0.2 * size, shirt, 0.17 * size);
    k.bar(el, ha, 0.16 * size, skin, 0.13 * size);
  }
  k.T.add(new THREE.IcosahedronGeometry(0.56 * size, air ? 0 : 1), skin, new THREE.Matrix4().makeTranslation(...P(0, 5.5, 0.1)));
  k.T.add(new THREE.IcosahedronGeometry(0.6 * size, 0), tone(HAIR[(i * 7) % 4]!), new THREE.Matrix4().makeTranslation(...P(0, 5.78, -0.06)));
}
/** Somebody one gets near to, inside a lit room: a rounded body, a shirt without sleeves, wide shorts, bent knees, socks, shoes, hands. Lit from the ceiling, day and night. */
export function player(k: Tools, x: number, y: number, z: number, turn: number, i: number, pose: "shoot" | "guard" | "hips" | "wait", lit = 1): void {
  const [s, c] = [Math.sin(turn), Math.cos(turn)], low = pose === "guard" ? 0.55 : pose === "shoot" ? 0.12 : 0.05;
  const P = (a: number, up: number, f: number): V3 => [x + a * c + f * s, y + up, z + f * c - a * s];
  const [shirt, skin, hair] = [col(SHIRTS[(i * 3) % 7]!), col(SKINS[(i * 5) % 4]!), col(HAIR[(i * 7) % 3]!)], shorts = i % 2 ? col("#27324f") : shirt.clone().multiplyScalar(0.8);
  // (Light from above, and a little from the doors: what looks down is darker.)
  const paint = (q: THREE.Color, by: number) => (_p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color): void => void out.copy(q).multiplyScalar(by * (0.7 + 0.3 * n.y + 0.14 * Math.abs(n.x)));
  const put = (g: THREE.BufferGeometry, q: THREE.Color, m: THREE.Matrix4) => k.T.add(g, q, m, { dayGlow: paint(q, 1.05), glow: paint(q, 1.3 * lit) });
  const limb = (a: V3, b: V3, r0: number, r1: number, q: THREE.Color) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], d = vb.clone().sub(va);
    put(new THREE.CylinderGeometry(r1, r0, d.length(), 8, 1, true), q, new THREE.Matrix4().compose(va.add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
  };
  const knob = (a: V3, r: number, q: THREE.Color, sx = 1, sy = 1, sz = 1) => put(new THREE.SphereGeometry(r, 8, 6), q, new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(sx, sy, sz)));
  const lean = pose === "guard" ? 0.45 : 0.05, hip = 2.85 - low, wide = pose === "guard" ? 0.95 : 0.42;
  for (const q of [-1, 1]) {
    const [foot, knee, top] = [P(q * wide, 0.42, q * 0.18), P(q * (wide * 0.85), 1.62 - low * 0.4, 0.2 + low * 0.9 + q * 0.08), P(q * 0.3, hip, 0)];
    limb(foot, knee, 0.15, 0.22, skin);
    limb(P(q * wide, 0.3, q * 0.18), P(q * wide * 0.99, 0.78, q * 0.18 + 0.03), 0.17, 0.19, CREAM);
    knob(knee, 0.22, skin);
    limb([knee[0], knee[1] + 0.12, knee[2]], top, 0.42, 0.37, shorts);
    knob(P(q * wide * 1.04, 0.17, q * 0.18 + 0.17), 0.3, i % 2 ? CREAM : CORAL, 0.68, 0.58, 1.45);
  }
  // The body in slices, waist to neck, deeper than it is wide nowhere.
  const slices = [[0.36, -0.3], [0.5, -0.05], [0.47, 0.35], [0.55, 0.95], [0.66, 1.5], [0.6, 1.8], [0.26, 2.02]] as const;
  put(new THREE.LatheGeometry(slices.map(([r0, h]) => new THREE.Vector2(r0, h)), 10), shirt, new THREE.Matrix4().compose(new THREE.Vector3(...P(0, hip + 0.1, 0)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean * 0.45)), new THREE.Vector3(1.08, 1, 0.68)));
  knob(P(0, hip - 0.02, 0), 0.52, shorts, 1.08, 0.7, 0.8);
  const f = lean * 0.85, sh = hip + 1.72 - lean * 0.12;
  for (const q of [-1, 1]) {
    const a = P(q * 0.74, sh, f), [el, ha] = pose === "shoot" ? [P(q * 0.8, sh + 0.75, f + 0.5), P(q * 0.3, sh + 1.75, f + 0.6)] : pose === "guard" ? [P(q * 1.35, sh - 0.55, f + 0.35), P(q * 1.95, sh + 0.2, f + 0.75)] : pose === "hips" ? [P(q * 1.3, sh - 0.85, -0.2), P(q * 0.62, hip + 0.3, 0.15)] : [P(q * 0.92, sh - 0.95, f), P(q * 0.88, sh - 1.85, f + 0.35)];
    knob(a, 0.24, skin);
    limb(a, el, 0.2, 0.16, skin);
    knob(el, 0.165, skin);
    limb(el, ha, 0.16, 0.11, skin);
    knob(ha, 0.17, skin, 0.8, 1.15, 0.8);
  }
  limb(P(0, sh + 0.05, f), P(0, sh + 0.5, f + 0.06), 0.2, 0.18, skin);
  knob(P(0, sh + 0.88, f + 0.1), 0.45, skin, 0.88, 1.08, 0.98);
  put(new THREE.SphereGeometry(0.49, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, new THREE.Matrix4().compose(new THREE.Vector3(...P(0, sh + 0.94, f + 0.04)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.3)), new THREE.Vector3(0.92, 1.05, 1)));
}
/** You can play here: a ball in a ring of light, facing `turn` (0: toward +z). */
export function playSign(k: Tools, at: V3, turn: number, r: number): void {
  const m = new THREE.Matrix4().makeTranslation(...at).multiply(new THREE.Matrix4().makeRotationY(turn)), put = (g: THREE.BufferGeometry, c: THREE.Color, more: Parameters<typeof k.T.add>[3] = {}, own = new THREE.Matrix4()) => k.T.add(g, c, m.clone().multiply(own), more);
  put(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI), CORAL, { glow: c3(2.3, 0.82, 0.28), dayGlow: c3(1.02, 0.46, 0.22) });
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) put(new THREE.TorusGeometry(r * 1.01, r * 0.045, 3, 14), SEAM, { glow: c3(0.12, 0.04, 0.02) }, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, 0.35)));
  put(new THREE.TorusGeometry(r * 1.5, r * 0.12, 4, 22), CREAM, { glow: c3(4, 2.9, 1.4), dayGlow: c3(1.2, 1.06, 0.82) });
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  k.halos.push({ at: [at[0] + s * r * 1.4, at[1], at[2] + c * r * 1.4], size: r * 7, kind: 0, c: c3(0.42, 0.2, 0.08) });
}
/** Capital letters nailed together from boards: each a few strokes on a field three wide and four high. */
const STROKES: Record<string, readonly (readonly [number, number, number, number])[]> = {
  T: [[0, 4, 2.4, 4], [1.2, 0, 1.2, 4]], H: [[0, 0, 0, 4], [2.4, 0, 2.4, 4], [0, 2, 2.4, 2]], E: [[0, 0, 0, 4], [0, 4, 2.2, 4], [0, 2, 1.8, 2], [0, 0, 2.2, 0]],
  S: [[2.3, 4, 0, 4], [0, 4, 0, 2.1], [0, 2.1, 2.3, 2.1], [2.3, 2.1, 2.3, 0], [2.3, 0, 0, 0]], O: [[0, 0, 0, 4], [2.4, 0, 2.4, 4], [0, 4, 2.4, 4], [0, 0, 2.4, 0]], R: [[0, 0, 0, 4], [0, 4, 2.2, 4], [2.2, 4, 2.2, 2.1], [0, 2.1, 2.2, 2.1], [1, 2.1, 2.3, 0]],
  L: [[0, 0, 0, 4], [0, 0, 2.2, 0]], D: [[0, 0, 0, 4], [0, 4, 1.7, 4], [1.7, 4, 2.3, 3.3], [2.3, 3.3, 2.3, 0.7], [2.3, 0.7, 1.7, 0], [1.7, 0, 0, 0]], G: [[2.3, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2.3, 0], [2.3, 0, 2.3, 1.9], [2.3, 1.9, 1.3, 1.9]],
  Y: [[0, 4, 1.2, 2], [2.4, 4, 1.2, 2], [1.2, 2, 1.2, 0]], M: [[0, 0, 0, 4], [2.6, 0, 2.6, 4], [0, 4, 1.3, 1.9], [2.6, 4, 1.3, 1.9]],
};
function boards(k: Tools, words: string, x: number, y: number, z: number, h: number, c: THREE.Color, glow: THREE.Color, day: THREE.Color, turn = 0): void {
  const place = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn));
  const u = h / 4, gap = 3.85, wide = [...words].reduce((a, q) => a + (q === " " ? 1.8 : gap), -gap + 2.4) * u;
  let at = -wide / 2;
  for (const q of words) {
    for (const [x0, y0, x1, y1] of STROKES[q] ?? []) {
      const [dx, dy] = [(x1 - x0) * u, (y1 - y0) * u], long = Math.hypot(dx, dy) + u * 0.5;
      k.T.add(new THREE.BoxGeometry(long, u * 0.5, u * 0.5), c, place.clone().multiply(new THREE.Matrix4().makeTranslation(at + ((x0 + x1) * u) / 2, ((y0 + y1) * u) / 2, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(dy, dx))), { glow, dayGlow: day });
    }
    at += (q === " " ? 1.8 : gap) * u;
  }
}
/** A room behind an opening in a wall that faces `out` (+1: toward +x): floor, walls, a lit ceiling. Bright by itself, day and night. */
function room(k: Tools, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, floor: string, wall: string, foot: string, lit: number): void {
  const { slab } = k, on = (c: string, d: number, n: number) => ({ dayGlow: col(c).multiplyScalar(d), glow: col(c).multiplyScalar(n * lit) });
  const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], back = Math.abs(x0) < Math.abs(x1) ? x1 : x0;
  slab(a, b, y0 - 0.3, y0, z0, z1, col(floor), on(floor, 0.85, 1.25));
  slab(a, b, y1, y1 + 0.3, z0, z1, col(wall), on(wall, 0.5, 0.7));
  for (const z of [z0, z1]) {
    slab(a, b, y0 + 4, y1, z - 0.15, z + 0.15, col(wall), on(wall, 0.66, 0.9));
    slab(a, b, y0, y0 + 4, z - 0.16, z + 0.16, col(foot), on(foot, 0.7, 0.95));
  }
  slab(back - 0.15, back + 0.15, y0 + 4, y1, z0, z1, col(wall), on(wall, 0.8, 1.15));
  slab(back - 0.17, back + 0.17, y0, y0 + 4, z0, z1, col(foot), on(foot, 0.85, 1.2));
  for (let i = 0; i < 3; i++) for (const s of [0.28, 0.72]) {
    const x = a + ((b - a) * (i + 0.5)) / 3, z = z0 + (z1 - z0) * s;
    slab(x - 1.6, x + 1.6, y1 - 0.15, y1, z - 0.6, z + 0.6, k.paleBulb, { glow: c3(4.6 * lit, 4.1 * lit, 3.2 * lit), dayGlow: c3(1.5, 1.42, 1.2) });
  }
}
/** A basket on a wall that faces `dir` along x, bright enough for an inside. */
function basket(k: Tools, x: number, y: number, z: number, dir: number): void {
  k.slab(x, x + dir * 0.2, y - 0.4, y + 3.1, z - 3, z + 3, CREAM, { dayGlow: c3(1.1, 1.08, 1), glow: c3(1.5, 1.45, 1.3) });
  for (const [y0, y1, z0, z1] of [[y + 0.1, y + 0.3, -1, 1], [y + 1.5, y + 1.7, -1, 1], [y + 0.1, y + 1.7, -1.1, -0.9], [y + 0.1, y + 1.7, 0.9, 1.1]] as const) k.slab(x + dir * 0.2, x + dir * 0.28, y0, y1, z + z0, z + z1, CORAL, { dayGlow: CORAL, glow: CORAL });
  k.T.add(new THREE.TorusGeometry(0.78, 0.08, 4, 14).rotateX(Math.PI / 2), CORAL, new THREE.Matrix4().makeTranslation(x + dir * 1.2, y, z), { dayGlow: CORAL.clone().multiplyScalar(1.1), glow: c3(1.3, 0.4, 0.16) });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.bar([x + dir * 1.2 + Math.cos(a) * 0.76, y, z + Math.sin(a) * 0.76], [x + dir * 1.2 + Math.cos(a + 0.5) * 0.42, y - 1.4, z + Math.sin(a + 0.5) * 0.42], 0.035, CREAM);
  }
}

/** The Old Gym: from `z0` to `z1` along the right side, its door in the middle at z -44. */
export function oldGym(k: Tools): void {
  const { slab, bar, T, ball, halos } = k, mid = -44;
  // Columns on their feet, the beam with the name, the gable over it.
  for (const d of [-13.2, -10.2, 10.2, 13.2]) {
    slab(21.4, 24, 0.5, 3.4, mid + d - 1.3, mid + d + 1.3, col("#cbbda3"));
    k.tube(22.7, mid + d, 3.4, 17.2, 1.02, 0.86, CREAM, { dayGlow: c3(0.72, 0.68, 0.6), glow: c3(0.95, 0.62, 0.28) });
    slab(21.5, 23.9, 17.2, 18, mid + d - 1.2, mid + d + 1.2, CREAM, { dayGlow: c3(0.8, 0.76, 0.66) });
  }
  slab(20.9, 27, 18, 23.4, mid - 15.6, mid + 15.6, CREAM, { dayGlow: c3(0.76, 0.72, 0.63), glow: c3(0.5, 0.33, 0.15) });
  slab(20.4, 27, 23.4, 24.3, mid - 16.4, mid + 16.4, CREAM, { dayGlow: c3(1, 0.94, 0.8) });
  slab(21.2, 26.4, 17.8, 18, mid - 15, mid + 15, k.paleBulb, { glow: c3(3, 1.9, 0.8), dayGlow: c3(0.9, 0.8, 0.6) });
  // The name in two lines on a board under the beam: from the ring at the door a phone held upright sees 14 feet across and 20 up.
  slab(20.3, 20.7, 15, 19.7, mid - 6.4, mid + 6.4, WOOD);
  slab(20.2, 20.32, 15.25, 19.45, mid - 6.1, mid + 6.1, TEAL, { dayGlow: TEAL.clone().multiplyScalar(0.95), glow: c3(0.05, 0.26, 0.28) });
  for (const [words, y, h] of [["THE OLD", 17.75, 1.35], ["GYM", 15.65, 1.7]] as const) boards(k, words, 20.05, y, mid, h, CREAM, c3(4.4, 3.4, 1.9), c3(1.15, 1.05, 0.86), -Math.PI / 2);
  for (let i = 0; i < 13; i++) ball(20.7, 21.6, mid - 14.4 + i * 2.4, 0.3, k.paleBulb, { glow: c3(6, 4.2, 1.9), dayGlow: k.paleBulb }, 0);
  const gable = new THREE.Shape([new THREE.Vector2(-16.4, 0), new THREE.Vector2(16.4, 0), new THREE.Vector2(0, 10.6)]);
  T.add(new THREE.ExtrudeGeometry(gable, { depth: 5.4, bevelEnabled: false }).rotateY(-Math.PI / 2), CORAL, new THREE.Matrix4().makeTranslation(26.8, 24.3, mid), { dayGlow: c3(0.8, 0.31, 0.17), glow: c3(0.5, 0.17, 0.08) });
  for (const s of [-1, 1]) bar([21, 24.2, mid + s * 17.4], [21, 35.6, mid], 0.6, CREAM);
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) ball(20.3, 24.4 + 10.2 * (1 - i / 6), mid + s * (16.2 * i) / 6, 0.3, k.paleBulb, { glow: c3(6, 4.2, 1.9), dayGlow: k.paleBulb }, 0);
  playSign(k, [20.9, 28.3, mid], -Math.PI / 2, 2.1);
  // The hall itself.
  room(k, 26.4, 62, 3, 16, mid - 7.5, mid + 7.5, "#c98a4e", "#e8c98e", "#1f8f95", 1);
  slab(34, 61, 3.01, 3.05, mid - 2.6, mid + 2.6, TEAL, { dayGlow: TEAL.clone().multiplyScalar(0.9), glow: TEAL.clone().multiplyScalar(1.3) });
  basket(k, 61.6, 10.4, mid, -1);
  for (const [z, c] of [[-5.4, CORAL], [-2.2, CREAM], [3.4, TEAL]] as const) slab(61.4, 61.6, 12.6, 15.4, mid + z - 0.9, mid + z + 0.9, c, { dayGlow: c, glow: c.clone().multiplyScalar(1.2) });
  for (const [x, z, t, a, i] of [[46, -2.6, 1.6, "shoot", 1], [50, -1.6, -1.7, "guard", 2], [53, 3.4, -2.2, "wait", 4], [37, 5.4, 1.2, "hips", 6]] as const) player(k, x, 3, mid + z, t, i, a);
  ball(46.75, 9.75, mid - 2.6, 0.42, col("#d9722e"), { dayGlow: c3(0.9, 0.42, 0.18), glow: c3(1.2, 0.5, 0.2) }, 1);
  // Cloths between the windows, light from below on them after dark.
  for (const [z, c] of [[-68, TEAL], [-92, CORAL], [-20, TEAL]] as const) {
    slab(26.5, 26.75, 11, 30.5, z - 2.6, z + 2.6, c, { dayGlow: c.clone().multiplyScalar(0.8), glow: c.clone().multiplyScalar(0.7) });
    slab(26.45, 26.8, 13, 14.2, z - 2.6, z + 2.6, CREAM, { dayGlow: c3(0.8, 0.76, 0.66), glow: c3(0.6, 0.5, 0.35) });
    T.add(new THREE.CircleGeometry(1.7, 14).rotateY(-Math.PI / 2), CREAM, new THREE.Matrix4().makeTranslation(26.4, 22, z), { dayGlow: c3(0.92, 0.86, 0.74), glow: c3(0.8, 0.66, 0.44) });
    for (const t of [0, 1]) slab(26.2, 26.36, 22 - (t ? 1.7 : 0.13), 22 + (t ? 1.7 : 0.13), z - (t ? 0.13 : 1.7), z + (t ? 0.13 : 1.7), c, { dayGlow: c.clone().multiplyScalar(0.8) });
    bar([27.9, 30.6, z], [26.2, 30.6, z], 0.12, IRON);
    slab(25.4, 26.2, 0.5, 1.1, z - 0.7, z + 0.7, IRON);
    halos.push({ at: [25.8, 2, z], size: 9, kind: 0, c: c3(0.5, 0.34, 0.15) });
  }
}
/** Shootaround: what is behind its rolled-up door. */
export function shootRoom(k: Tools): void {
  const [z0, z1] = [-57.6, -32.4];
  room(k, -48, -24.6, 1.08, 12.6, z0, z1, "#dca468", "#e4e0d2", "#2a8f96", 0.85);
  k.slab(-47, -30, 1.09, 1.13, -48.4, -41.6, CORAL, { dayGlow: CORAL.clone().multiplyScalar(0.95), glow: CORAL.clone().multiplyScalar(1.1) });
  basket(k, -47.7, 8.4, -45, 1);
  // Two racks of balls, one along each side.
  for (const [z, s] of [[-34, 1], [-56, -1]] as const) for (const y of [2, 3.5, 5]) {
    k.bar([-42, y - 0.5, z], [-32, y - 0.5, z], 0.08, IRON);
    for (let i = 0; i < 7; i++) k.ball(-41 + i * 1.35, y, z - s * 0.2, 0.46, col((i + y * 2) % 5 < 1 ? "#1f8f95" : "#e08030"), { dayGlow: (i + y * 2) % 5 < 1 ? c3(0.12, 0.5, 0.52) : c3(0.86, 0.42, 0.16), glow: (i + y * 2) % 5 < 1 ? c3(0.14, 0.7, 0.72) : c3(1.05, 0.5, 0.2) }, 0);
  }
  player(k, -38, 1.08, -46, -1.57, 3, "shoot", 0.85);
  player(k, -34, 1.08, -38.4, -2, 5, "hips", 0.85);
  k.ball(-41.5, 8.9, -45.6, 0.42, col("#d9722e"), { dayGlow: c3(0.9, 0.42, 0.18), glow: c3(1.2, 0.5, 0.2) }, 1);
  // On the roof, for whoever comes down the street.
  for (const s of [-1, 1]) k.bar([-26, 18.6, -45 + s * 2.6], [-25.6, 22.6, -45 + s * 1.6], 0.14, IRON);
  playSign(k, [-25.4, 24.2, -45], Math.PI / 2, 2.2);
}
/** The Shore: a gate over the way in, its name in boards, surfboards leaning on it, cloths and umbrellas on the sand, a few rows to sit. */
export function shoreGate(k: Tools): void {
  const { slab, bar, T, slung } = k, z = -142.6;
  for (const s of [-1, 1]) {
    for (const d of [0, 1.5]) k.tube(s * (8.6 + d), z - d * 0.5, 0.2, 17.2 - d, 0.42, 0.34, CREAM, { dayGlow: c3(0.9, 0.85, 0.74) });
    slab(s * 9.3 - 1.7, s * 9.3 + 1.7, 0.2, 1.5, z - 1.7, z + 1.1, col("#d9c7a0"));
    // Boards for the water: long, thin, round at both ends.
    for (const [i, c] of (s > 0 ? ["#e8633a", "#f3e6cc"] : ["#1f8f95", "#f0b84a"]).entries()) {
      const m = new THREE.Matrix4().makeTranslation(s * (11.8 + i * 2), 4.9 - i * 0.4, z + 0.5).multiply(new THREE.Matrix4().makeRotationZ(s * -0.12)).multiply(new THREE.Matrix4().makeRotationX(-0.12));
      T.add(new THREE.SphereGeometry(1, 10, 8), col(c), m.clone().multiply(new THREE.Matrix4().makeScale(0.95, 4.7 - i * 0.4, 0.17)), { dayGlow: col(c).multiplyScalar(0.9) });
      T.add(new THREE.BoxGeometry(0.16, 8.4 - i, 0.42), i ? CORAL : CREAM, m);
    }
  }
  slab(-11, 11, 15.4, 16.2, z - 0.4, z + 0.4, WOOD);
  slab(-10.4, 10.4, 10.2, 10.9, z - 0.35, z + 0.35, WOOD);
  slab(-9.8, 9.8, 10.9, 15.4, z - 0.12, z + 0.12, TEAL, { dayGlow: TEAL.clone().multiplyScalar(0.95), glow: c3(0.05, 0.26, 0.28) });
  boards(k, "THE SHORE", 0, 12, z + 0.35, 2.35, CREAM, c3(4.4, 3.4, 1.9), c3(1.15, 1.05, 0.86));
  playSign(k, [0, 19.4, z], 0, 1.9);
  slung([-8.6, 10, z], [8.6, 10, z], 1, 9);
  // The way in itself: low painted leaves, as at the Cage. (They stand where he stops, so there is no bare rail there.)
  for (const [i, c] of [CORAL, TEAL, CORAL, TEAL].entries()) {
    const [a, b] = [-7.9 + i * 3.95 + 0.1, -7.9 + (i + 1) * 3.95 - 0.1], day = (q: THREE.Color) => ({ dayGlow: q.clone().multiplyScalar(0.86) });
    slab(a, b, 0.4, 3.3, -147.3, -147, c, day(c));
    slab(a, b, 1.7, 2.1, -147.36, -146.94, CREAM, day(CREAM));
    slab(a, b, 3.3, 3.55, -147.4, -146.9, CREAM, day(CREAM));
  }
  // Umbrellas and towels, off the court.
  for (const [i, [x, d]] of ([[-22, -158], [-31, -170], [-20, -182], [52, -160], [58, -174]] as const).entries()) {
    const [a, b] = i % 2 ? [CORAL, CREAM] : [TEAL, CREAM];
    bar([x, 0, d], [x + 0.9, 7.4, d], 0.12, CREAM);
    for (let j = 0; j < 8; j++) T.add(new THREE.ConeGeometry(4.4, 1.9, 1, 1, true, (j * Math.PI) / 4, Math.PI / 4), j % 2 ? a : b, new THREE.Matrix4().makeTranslation(x + 0.9, 7.2, d).multiply(new THREE.Matrix4().makeRotationZ(-0.12)), { dayGlow: (j % 2 ? a : b).clone().multiplyScalar(0.92) });
    slab(x - 3, x - 0.6, 0.05, 0.16, d - 2.6, d + 2.6, b);
    slab(x - 2.2, x - 1.4, 0.16, 0.2, d - 2.6, d + 2.6, a);
  }
  // Three rows on the far side of the court, and who is on them.
  for (let i = 0; i < 3; i++) {
    slab(43.5 + i * 2.2, 45.7 + i * 2.2, 0, 1.5 + i * 1.4, -192, -156, i % 2 ? WOOD : col("#c98a55"));
    for (let j = 0; j < 4; j++) if ((i + j * 2) % 5 !== 3) stander(k, 44.6 + i * 2.2, 1.5 + i * 1.4, -160 - j * 8.4 - i * 2, -Math.PI / 2, i * 4 + j, ((i + j) % 3) as 0 | 1 | 2, 0.94);
  }
}
/** The Cage's way in: two painted leaves like the walls beside it, a beam over them, the sign on it. */
export function cageGate(k: Tools, x: number, z0: number, z1: number): void {
  const { slab, bar } = k, mid = (z0 + z1) / 2, day = (c: THREE.Color) => ({ dayGlow: c.clone().multiplyScalar(0.8) });
  for (const [a, b, c] of [[z0 + 0.3, mid - 0.15, CORAL], [mid + 0.15, z1 - 0.3, TEAL]] as const) {
    slab(x - 0.14, x + 0.14, 0.9, 3.7, a, b, c, day(c));
    slab(x - 0.2, x + 0.2, 3.7, 3.95, a, b, CREAM, day(CREAM));
    slab(x - 0.18, x + 0.18, 2.1, 2.5, a, b, CREAM, day(CREAM));
  }
  for (const z of [z0, z1]) slab(x - 0.55, x + 0.55, 0.5, 12.6, z - 0.55, z + 0.55, CORAL, { dayGlow: c3(0.84, 0.32, 0.17), glow: c3(0.4, 0.14, 0.06) });
  slab(x - 0.6, x + 0.6, 12, 13.4, z0 - 1.2, z1 + 1.2, CORAL, { dayGlow: c3(0.88, 0.34, 0.18), glow: c3(0.6, 0.2, 0.09) });
  slab(x - 0.45, x + 0.45, 11.85, 12, z0 + 0.6, z1 - 0.6, k.paleBulb, { glow: c3(4.6, 3.2, 1.5), dayGlow: c3(0.95, 0.88, 0.7) });
  for (const s of [-1, 1]) bar([x, 13.3, mid + s * 1.4], [x, 15, mid + s * 1.2], 0.12, IRON);
  playSign(k, [x - 0.3, 16.6, mid], -Math.PI / 2, 1.7);
}
/** By the beach: the bare side walls get windows and leaves, the low house a terrace with people; and the dark corner by the start its lamps and flowers. */
export function gymCorners(k: Tools): void {
  const { slab, bar, ball, halos, T, flats, L } = k;
  // The house's side toward the sand: its floors have windows as the front has.
  flats([-24.02, 0, -132.05], [-46, 0, -132.05], 13.5, 2, 10.5, 2, L.coralBay, 0.6);
  // Its corner on the street: bills, a box of leaves, a lamp.
  for (const [i, z] of [-125.2, -128.6].entries()) k.F.wall([-23.8, 3.4, z], [-23.8, 3.4, z - 2.9], 4.3, L.posters[(i * 3 + 1) % 6]!, { cell: 5 });
  slab(-24, -22.4, 0.5, 1.8, -131.6, -124.8, TEAL);
  for (let i = 0; i < 5; i++) T.add(leafy(i + 9, 0), col(i % 2 ? "#4f8a4c" : "#69a85a"), new THREE.Matrix4().makeTranslation(-23.1, 2.4 + (i % 2) * 0.3, -130.9 + i * 1.4).multiply(new THREE.Matrix4().makeScale(0.8, 1, 0.9)));
  bar([-24, 10.6, -128.5], [-22.6, 11, -128.5], 0.08, IRON);
  ball(-22.5, 10.5, -128.5, 0.42, k.paleBulb, { glow: c3(6, 4.2, 2), dayGlow: k.paleBulb }, 1);
  halos.push({ at: [-22.3, 10.5, -128.5], size: 11, kind: 0, c: c3(0.55, 0.36, 0.15) });
  // The terrace on the radio's roof.
  slab(27.2, 60, 14.4, 15.4, -132.6, -109.4, CREAM, { dayGlow: c3(0.8, 0.76, 0.66) });
  for (let z = -132; z <= -110; z += 3.6) bar([27.6, 15.4, z], [27.6, 18.4, z], 0.09, IRON);
  for (const y of [17, 18.4]) bar([27.6, y, -132], [27.6, y, -109.8], 0.09, IRON);
  for (let i = 0; i < 6; i++) T.add(leafy(i + 3, 0), col(i % 2 ? "#4f8a4c" : "#63a356"), new THREE.Matrix4().makeTranslation(28.4, 16.2, -130.5 + i * 3.9).multiply(new THREE.Matrix4().makeScale(0.9, 1, 1.5)));
  for (const [z, c] of [[-127, CORAL], [-116, TEAL]] as const) {
    bar([33, 15.4, z], [33, 23.4, z], 0.12, CREAM);
    for (let j = 0; j < 8; j++) T.add(new THREE.ConeGeometry(4.2, 1.7, 1, 1, true, (j * Math.PI) / 4, Math.PI / 4), j % 2 ? c : CREAM, new THREE.Matrix4().makeTranslation(33, 23, z), { dayGlow: (j % 2 ? c : CREAM).clone().multiplyScalar(0.9) });
    stander(k, 31, 15.4, z + 1.8, -1.4, z > -120 ? 2 : 5, 0);
    ball(33, 21.6, z, 0.3, k.paleBulb, { glow: c3(6, 4.2, 2), dayGlow: k.paleBulb }, 0);
    halos.push({ at: [33, 21.4, z], size: 11, kind: 0, c: c3(0.5, 0.32, 0.14) });
  }
  // By the start on the right: planters and two lamps on the wall, so the shady side has some colour.
  for (const z of [6.4, 21.8, 36]) {
    slab(24, 25.8, 0.5, 2, z - 1.7, z + 1.7, CORAL, { dayGlow: c3(0.74, 0.29, 0.16) });
    for (const [i, d] of [-1, 0, 1].entries()) T.add(leafy(i + Math.round(z), 0), col(i % 2 ? "#4f8a4c" : "#69a85a"), new THREE.Matrix4().makeTranslation(24.9, 2.7 + (i % 2) * 0.4, z + d).multiply(new THREE.Matrix4().makeScale(0.9, 1.1, 0.9)), { dayGlow: i % 2 ? c3(0.2, 0.4, 0.18) : c3(0.26, 0.48, 0.21) });
    for (let i = 0; i < 4; i++) ball(24.3, 3.2 + (i % 2) * 0.5, z - 1.2 + i * 0.8, 0.2, i % 2 ? CREAM : CORAL, { dayGlow: i % 2 ? CREAM : c3(0.95, 0.42, 0.26) }, 0);
  }
}
