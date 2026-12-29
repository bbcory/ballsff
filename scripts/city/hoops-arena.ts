/**
 * City · the arena at the end of Hoops Street, as one sees it from the street: its roof is half a basketball, under it a wide brim that throws
 * its shade on a ribbed bowl, columns standing free in front of dark glass, steps full of people, and an avenue of trees and flags leading up to
 * it, so there is something near, something halfway and something far. All plain colour (no picture of its own). Feet; it stands at z -560.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { folded, pleats, uplit } from "./pleats";
import { c3, type Tools } from "./hoops-tools";

type V3 = [number, number, number];
const MID = -560;
const FLAT = 0.62;
/** Far things take a little of the sky's colour. */
const pale = (hex: string, by: number) => col(hex).lerp(col("#99b8e0"), by);

export async function hoopsArena(k: Tools, rest: () => Promise<void> | void): Promise<void> {
  const { T, slab, bar, ball, beams, halos } = k;
  const on = (r: number, a: number, y: number): V3 => [Math.sin(a) * r, y, MID + Math.cos(a) * r * FLAT];
  const round = (top: number, bottom: number, y0: number, y1: number, c: THREE.Color, more: Parameters<typeof T.add>[3] = {}, half = 1.3) =>
    T.add(new THREE.CylinderGeometry(top, bottom, y1 - y0, 30, 1, true, -half, half * 2), c, new THREE.Matrix4().compose(new THREE.Vector3(0, (y0 + y1) / 2, MID), new THREE.Quaternion(), new THREE.Vector3(1, 1, FLAT)), more);
  const [cream, dark, teal, coral] = [pale("#f6e8cc", 0.1), pale("#22304c", 0.12), pale("#1f8f95", 0.08), pale("#e8633a", 0.06)];

  // ── the roof: half a ball, its seams, and the brim under it ──
  // (It stands against the light: by day its top is warm and its foot in the shade, after dark the other way round.)
  const skin = (top: THREE.Color, foot: THREE.Color) => (_p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color): void => void out.copy(foot).lerp(top, Math.min(1, Math.max(0, n.y * 1.15 - 0.1)));
  const dome = (r: number) => new THREE.Vector3(168 * r, 74 * r, 168 * FLAT * r);
  const place = (r: number, turn = new THREE.Quaternion()) => new THREE.Matrix4().makeTranslation(0, 93, MID).multiply(new THREE.Matrix4().makeScale(...dome(r).toArray())).multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn));
  T.add(new THREE.SphereGeometry(1, 36, 10, 0, Math.PI, 0, Math.PI / 2), coral, place(1), { dayGlow: skin(c3(0.98, 0.43, 0.2), c3(0.55, 0.19, 0.12)), glow: skin(c3(0.2, 0.06, 0.03), c3(0.85, 0.28, 0.09)) });
  const seam = pale("#3a1d1c", 0.08), arc = (turn: THREE.Euler, r = 1, at?: V3) => {
    const m = place(1.004);
    if (at) m.multiply(new THREE.Matrix4().makeTranslation(...at));
    T.add(new THREE.TorusGeometry(r, 0.012, 3, 20, Math.PI), seam, m.multiply(new THREE.Matrix4().makeRotationFromEuler(turn)), { glow: c3(0.05, 0.02, 0.01) });
  };
  arc(new THREE.Euler(0, 0, 0));
  arc(new THREE.Euler(0, Math.PI / 2, 0));
  // (The two that bow away from the middle, as on a real one.)
  for (const s of [-1, 1]) arc(new THREE.Euler(0, Math.PI / 2, 0), 0.84, [s * 0.54, 0, 0]);
  await rest();
  round(214, 210, 84, 93, pale("#fff2d8", 0.02), { dayGlow: c3(1.35, 1.18, 0.9), glow: c3(1.25, 0.86, 0.42) }, 1.6);
  round(210, 193, 79.5, 84, dark, { glow: c3(0.05, 0.06, 0.1) }, 1.6);
  T.add(new THREE.RingGeometry(150, 213, 30, 1, Math.PI, Math.PI).rotateX(-Math.PI / 2), pale("#d9ccb2", 0.12), new THREE.Matrix4().compose(new THREE.Vector3(0, 93, MID), new THREE.Quaternion(), new THREE.Vector3(1, 1, FLAT)));

  // ── the bowl: fine ribs, washed teal from its foot after dark ──
  T.add(pleats({ x: 0, z: MID, flat: FLAT }, -1.3, 1.3, 46, [54, 80], [187, 194], 5), cream, undefined, { dayGlow: folded(pale("#f0d6ac", 0.08), pale("#8e8fa4", 0.12), 0.7, 54, 26), glow: uplit(c3(0.1, 0.62, 0.68), 52, 30) });
  round(197, 193, 49, 54.5, teal, { glow: c3(0.16, 0.8, 0.82) });
  round(193, 189, 46.6, 49, dark, { glow: c3(0.4, 0.28, 0.12) });
  await rest();

  // ── the front: dark glass standing well back, floors that stick out of it, columns in front of all that ──
  const glass: [number, number, string, number][] = [[7, 19, "#1d4458", 1], [19, 32, "#2f6478", 0.7], [32, 47, "#4b8a9c", 0.5]];
  for (const [y0, y1, c, lit] of glass) round(172, 172, y0, y1, pale(c, 0.06), { glow: c3(1.5 * lit, 0.92 * lit, 0.38 * lit) }, 1.15);
  for (let a = -0.62; a <= 0.63; a += 0.062) {
    const [x, , z] = on(172.8, a, 0);
    slab(x - 0.45, x + 0.45, 7, 47, z - 0.3, z + 0.3, dark);
  }
  for (const y of [19, 32]) round(184, 184, y - 0.4, y + 2.6, cream, { glow: c3(0.5, 0.34, 0.17) }, 1.15);
  for (const y of [19, 32]) T.add(new THREE.RingGeometry(170, 184, 30, 1).rotateX(Math.PI / 2), dark, new THREE.Matrix4().compose(new THREE.Vector3(0, y - 0.4, MID), new THREE.Quaternion(), new THREE.Vector3(1, 1, FLAT)), { glow: c3(0.9, 0.58, 0.25) });
  for (let i = -6; i <= 6; i++) {
    if (i === 0) continue;
    const [x, , z] = on(196, i * 0.108, 0);
    k.tube(x, z, 6, 49.5, 2.5, 2.1, cream, { glow: uplit(c3(0.95, 0.62, 0.28), 6, 34) });
    slab(x - 3.4, x + 3.4, 5, 8, z - 3.4, z + 3.4, pale("#cbbfa8", 0.12));
  }
  await rest();
  // People behind the glass and at the rail of both floors.
  for (let i = 0; i < 18; i++) {
    const y = [7, 21.6, 34.6][i % 3]!, [x, , z] = on(i % 3 ? 183 : 176, -0.4 + i * 0.047 + Math.sin(i * 5.3) * 0.014, 0);
    if (Math.abs(x) < 28 && y < 20) continue;
    const c = pale(["#e8735a", "#1f8f95", "#f0b84a", "#f3e6cc", "#27324f"][i % 5]!, 0.12);
    slab(x - 0.9, x + 0.9, y, y + 4.6, z - 0.4, z + 0.4, c);
    ball(x, y + 5.5, z, 0.8, pale(i % 2 ? "#7a4a32" : "#c98d62", 0.1), {}, 0);
  }

  // ── the way in: a coral gate as high as two floors, doors with light behind, a brim over them ──
  for (const s of [-1, 1]) {
    slab(s * 27, s * 33, 6, 44, -444, -424, coral, { dayGlow: c3(0.84, 0.32, 0.17), glow: c3(0.5, 0.17, 0.08) });
    slab(s * 26, s * 34, 44, 46.5, -445, -423, cream, { glow: c3(0.6, 0.42, 0.2) });
  }
  slab(-27, 27, 33, 44, -440, -427, coral, { dayGlow: c3(0.76, 0.28, 0.15), glow: c3(0.62, 0.2, 0.09) });
  slab(-34, 34, 46.4, 48, -446, -422, cream, { dayGlow: c3(1.2, 1.05, 0.8) });
  slab(-26.8, 26.8, 31.8, 33, -443, -428, dark, { glow: c3(3.0, 2.0, 0.9), dayGlow: c3(1.1, 0.85, 0.5) });
  // (Over the doors a ball in a ring: what this house is, without a word.)
  T.add(new THREE.SphereGeometry(8.4, 14, 8, 0, Math.PI), coral, new THREE.Matrix4().makeTranslation(0, 47, -424), { glow: c3(2.2, 0.8, 0.28), dayGlow: c3(1.05, 0.48, 0.24) });
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) T.add(new THREE.TorusGeometry(8.45, 0.34, 3, 18), seam, new THREE.Matrix4().makeTranslation(0, 47, -424).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, 0.35))));
  T.add(new THREE.TorusGeometry(13, 1, 4, 24), cream, new THREE.Matrix4().makeTranslation(0, 47, -425), { glow: c3(3.2, 2.3, 1.1), dayGlow: c3(1.25, 1.1, 0.85) });
  halos.push({ at: [0, 47, -420], size: 62, kind: 0, c: c3(0.42, 0.2, 0.08) });
  for (const x of [-19.5, -6.5, 6.5, 19.5]) {
    slab(x - 5.6, x + 5.6, 7, 30, -441.4, -440, dark);
    for (const d of [-2.6, 2.6]) slab(x + d - 2.2, x + d + 2.2, 7.4, 21, -440, -439.4, pale("#ffce86", 0.04), { glow: c3(2.9, 1.8, 0.75), dayGlow: c3(0.95, 0.68, 0.36) });
    slab(x - 4.8, x + 4.8, 22.4, 29, -440, -439.4, pale("#5d95a4", 0.05), { glow: c3(1.6, 1.0, 0.42) });
  }
  // Steps, the whole width of it, and who is on them.
  for (let i = 0; i < 6; i++) slab(-60 + i * 2, 60 - i * 2, i * 1.15, (i + 1) * 1.15, -440, -408 - i * 3.4, pale(i % 2 ? "#cdbfa6" : "#e0d3ba", 0.1));
  for (let i = 0; i < 22; i++) {
    const s = (i * 7) % 6, x = -52 + i * 4.9 + Math.sin(i * 9.1) * 1.5, z = -409.5 - s * 3.4, y = (s + 1) * 1.15 - (i % 4 === 3 ? 1.2 : 0);
    const c = pale(["#e8735a", "#f3e6cc", "#1f8f95", "#f0b84a", "#27324f", "#d8453a"][(i * 5) % 6]!, 0.1);
    slab(x - 0.55, x + 0.55, y, y + 2.6, z - 0.4, z + 0.4, pale("#2b3350", 0.12));
    slab(x - 0.95, x + 0.95, y + 2.5, y + 5, z - 0.5, z + 0.5, c);
    ball(x, y + 5.9, z, 0.78, pale(["#7a4a32", "#c98d62", "#a86c44"][i % 3]!, 0.08), {}, 0);
  }
  await rest();

  // ── the avenue: paving, two rows of round trees, lamps, flags ──
  slab(-34, 34, -0.35, 0.02, -408, -190, pale("#c7b79c", 0.06));
  slab(-5, 5, 0.02, 0.06, -408, -194, pale("#d9674a", 0.08));
  for (const s of [-1, 1]) slab(s * 5, s * 6, 0.02, 0.08, -408, -194, pale("#f3e6cc", 0.05));
  const leaf = ["#3f8a4a", "#55a04c", "#2f7450"];
  for (const [i, z] of [-206, -240, -278, -320, -366].entries())
    for (const s of [-1, 1]) {
      const far = 0.04 + i * 0.03, x = s * (25 + i * 1.6);
      slab(x - 3, x + 3, 0, 1.3, z - 3, z + 3, pale("#d8cbb2", far));
      k.tube(x, z, 1.2, 10, 0.6, 0.45, pale("#6b4a34", far));
      const near = i < 1 ? 1 : 0;
      ball(x, 14.5, z, 5.6, pale(leaf[i % 3]!, far), {}, near);
      ball(x - 2.6 * s, 18.4, z + 1.4, 3.9, pale(leaf[(i + 1) % 3]!, far), {}, near);
      ball(x + 3, 17, z - 2, 3.4, pale(leaf[(i + 2) % 3]!, far), {}, 0);
      const fz = z - 17, fx = s * (18 + i * 1.4);
      bar([fx, 0, fz], [fx, 27, fz], 0.32, pale("#e8e4da", far), 0.2);
      slab(fx + 0.3, fx + 7.4, 17.5, 26.4, fz - 0.12, fz + 0.12, pale((i + (s > 0 ? 1 : 0)) % 2 ? "#1f8f95" : "#e8633a", far), { dayGlow: (i + (s > 0 ? 1 : 0)) % 2 ? c3(0.09, 0.42, 0.45) : c3(0.86, 0.31, 0.16), glow: (i + (s > 0 ? 1 : 0)) % 2 ? c3(0.05, 0.26, 0.28) : c3(0.42, 0.14, 0.07) });
      ball(fx, 3.2, fz + 6, 0.9, k.paleBulb, { glow: c3(5, 3.4, 1.6), dayGlow: k.paleBulb }, 0);
      halos.push({ at: [fx, 3.4, fz + 6], size: 12, kind: 0, c: c3(0.4, 0.26, 0.11) });
    }

  // Going in: by twos and threes along the coloured strip, all the same way.
  for (let i = 0; i < 18; i++) {
    const z = -214 - i * 10.4 - ((i * 5) % 4), x = ((i * 7) % 5) * 3.4 - 6.8 + (i % 2 ? 0.8 : 0), kid = i % 5 === 3 ? 0.72 : 1, far = 0.04 + i * 0.006;
    const c = pale(["#e8735a", "#1f8f95", "#f3e6cc", "#f0b84a", "#27324f", "#d8453a", "#7a4a8a"][(i * 3) % 7]!, far), legs = pale(i % 3 ? "#2b3350" : "#4a6f9e", far), step = i % 2 ? 0.5 : -0.5;
    for (const s of [-1, 1]) slab(x + s * 0.4 - 0.27, x + s * 0.4 + 0.27, 0.05, 2.7 * kid, z + s * step - 0.3, z + s * step + 0.3, legs);
    slab(x - 0.85, x + 0.85, 2.6 * kid, 4.9 * kid, z - 0.42, z + 0.42, c);
    ball(x, 5.65 * kid, z, 0.66 * (kid < 1 ? 0.9 : 1), pale(["#2a1c16", "#1b1715", "#6b4428", "#1f8f95"][i % 4]!, far), {}, 0);
  }

  // Two cloths down the front, and three lights turned to the sky: something is on tonight.
  for (const [a, c] of [[-0.3, "#1f8f95"], [0.3, "#e8633a"]] as const) {
    const [x, , z] = on(202, a, 0);
    slab(x - 8, x + 8, 22, 76, z - 0.4, z + 0.4, pale(c, 0.06), { dayGlow: col(c).multiplyScalar(0.9), glow: col(c).multiplyScalar(0.55) });
    slab(x - 8, x + 8, 70, 73, z - 0.7, z + 0.7, cream);
    T.add(new THREE.CircleGeometry(5.6, 16), cream, new THREE.Matrix4().makeTranslation(x, 50, z + 1), { glow: c3(0.5, 0.42, 0.28) });
    for (const t of [0, Math.PI / 2]) slab(x - (t ? 0.4 : 5.6), x + (t ? 0.4 : 5.6), 50 - (t ? 5.6 : 0.4), 50 + (t ? 5.6 : 0.4), z + 1.2, z + 1.5, pale(c, 0.06));
  }
  for (const [x, lean, c] of [[-120, -90, c3(0.05, 0.13, 0.14)], [0, 24, c3(0.12, 0.1, 0.06)], [120, 100, c3(0.05, 0.13, 0.14)]] as const) beams.push({ from: [x, 96, -520], to: [x + lean, 420, MID], r0: 3, r1: 34, c });
}
