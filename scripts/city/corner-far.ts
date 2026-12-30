/**
 * City · the first street corner: what is across the bay. The end of the street is the middle of the picture, so this is where the town says what
 * it is: a small place that plays, looking over at something bigger. Shapes only (they go into the street's one draw of solid things) and pictures
 * the wall sheet already has; the haze between the layers comes from how far off each one stands. `look` picks a direction to try:
 * a the arena across the water, b the bridge, c a wall of downtown; the lighthouse and the clouds are in all of them.
 */
import * as THREE from "three";
import { at, col, type cones, type dots } from "@/components/park/courts/kit";
import type { Faces, Twin, UV, V3 } from "./corner-kit";
import { seaY } from "./corner-ground";

export type FarLook = "a" | "b" | "c" | "ab";
export interface FarKit {
  night: boolean;
  T: Twin;
  F: Faces;
  /** The see-through draw. */
  X: Faces;
  halos: Parameters<typeof dots>[0];
  beams: Parameters<typeof cones>[0];
  rnd: () => number;
  farBlock: UV[];
  tower: UV;
  cloud: UV;
  bar: (a: V3, b: V3, r: number, c: THREE.Color, r2?: number, glow?: THREE.Color) => void;
}
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** Where the lighthouse's lamp is (the scene turns its beam). */
export const LIGHTHOUSE: V3 = [14, 0, -1000];

/** The ferry: where it crosses (z), from which shore to which (x), and how long one crossing takes (seconds). */
export const FERRY = { z: -1150, x0: -260, x1: 960, secs: 90 };
/** Where the ferry is at a moment, and which way it is going (1 to the right). It waits four seconds at each shore. */
export function ferryAt(t: number): { x: number; way: 1 | -1 } {
  const m = ((t % (2 * FERRY.secs)) + 2 * FERRY.secs) % (2 * FERRY.secs);
  const [u, way] = m < FERRY.secs ? [m / FERRY.secs, 1 as const] : [2 - m / FERRY.secs, -1 as const];
  const hold = 4 / FERRY.secs;
  const k = Math.min(1, Math.max(0, (u - hold) / (1 - 2 * hold)));
  return { x: FERRY.x0 + (FERRY.x1 - FERRY.x0) * k * k * (3 - 2 * k), way };
}
/** The buoy in the fairway: its lamp blinks red, one second in three. */
export const BUOY: V3 = [-15, 0, -470];
export const buoyOn = (t: number): boolean => ((t % 3) + 3) % 3 < 1;

export function farShore(k: FarKit, look: FarLook): { lamp: V3 } {
  const { T, F, night, halos, rnd } = k;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) => T.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}, sides = 10) => T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides), c, at(x, (y0 + y1) / 2, z), more);
  const lump = (x: number, z: number, w: number, h: number, d: number, c: string, sink = 3) => T.add(new THREE.IcosahedronGeometry(1, 2), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, seaY(z) - sink, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));

  // ── the lighthouse on its rock, at the mouth of the bay ──────────────────
  const [lx, , lz] = LIGHTHOUSE;
  const ly = seaY(lz);
  lump(lx - 6, lz, 46, 16, 26, "#6a6258", 4);
  lump(lx + 30, lz + 8, 22, 9, 16, "#5a544c", 3);
  tube(lx, lz, ly + 8, ly + 112, 8.5, 5.2, col("#f6efe2"), {}, 12);
  for (const [y0, y1] of [[30, 48], [70, 86]] as const) tube(lx, lz, ly + y0, ly + y1, 8.6 - (y0 / 104) * 3.2, 8.6 - (y1 / 104) * 3.2, col("#c8423a"), {}, 12);
  tube(lx, lz, ly + 112, ly + 114, 7.4, 7.4, col("#27324f"), {}, 12);
  tube(lx, lz, ly + 114, ly + 125, 4.4, 4.4, col("#fff3c8"), { glow: c3(12, 9.5, 4.5), dayGlow: c3(1.0, 0.95, 0.8) }, 10);
  T.add(new THREE.ConeGeometry(6, 7, 10), col("#c8423a"), at(lx, ly + 128.5, lz));
  // (The keeper's house beside it.)
  box(lx - 30, lx - 12, ly + 8, ly + 22, lz - 8, lz + 8, col("#f3e6cc"));
  box(lx - 32, lx - 10, ly + 22, ly + 27, lz - 10, lz + 10, col("#a5533c"));
  const lamp: V3 = [lx, ly + 119.5, lz];
  if (night) halos.push({ at: lamp, size: 70, kind: 0, c: c3(1.0, 0.8, 0.4) }, { at: [lx - 21, ly + 15, lz + 9], size: 9, kind: 2, c: c3(1.0, 0.7, 0.35) });

  // ── a nearer headland on the right, with the houses of the next town on it ─
  lump(1250, -1900, 900, 150, 300, "#2f5a4a");
  lump(700, -1750, 420, 70, 200, "#3a6a50");
  for (let i = 0; i < 26; i++) {
    const [x, z] = [330 + rnd() * 900, -1700 - rnd() * 120];
    const y = seaY(z) + 28 + rnd() * 70 * Math.min(1, (x - 300) / 500);
    const [w, h] = [18 + rnd() * 22, 12 + rnd() * 14];
    box(x, x + w, y, y + h, z - 14, z, col(["#f3e6cc", "#e8a58c", "#f6efe2", "#d8c39a"][i % 4]!));
    box(x - 2, x + w + 2, y + h, y + h + 5, z - 16, z + 2, col(["#a5533c", "#8a5a44", "#1f8f95"][i % 3]!));
    if (night && rnd() < 0.8) halos.push({ at: [x + w / 2, y + h * 0.5, z + 1], size: 16, kind: 2, c: c3(1.0, 0.72, 0.36) });
  }

  // ── a: the arena across the water ────────────────────────────────────────
  if (look === "a" || look === "ab") {
    const [ax, az] = [215, -1500];
    const ay = seaY(az);
    lump(ax + 40, az - 20, 620, 26, 150, "#3f6a52", 6);
    const ring = (r0: number, r1: number, y0: number, y1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
      T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 36, 1, true), c, new THREE.Matrix4().compose(new THREE.Vector3(ax, ay + (y0 + y1) / 2, az), new THREE.Quaternion(), new THREE.Vector3(1, 1, 0.72)), more);
    // The bowl: a coral foot, pale stands that lean out, a roof edge that is lit on game nights.
    ring(172, 176, 14, 44, col("#27324f"), { glow: c3(0.02, 0.034, 0.06) });
    // (After dark its own band lights it from above: else the band is a ring that floats.)
    ring(176, 205, 44, 88, col("#e8735a"), { glow: c3(0.035, 0.075, 0.1) });
    ring(205, 212, 88, 104, col("#e8735a"), { glow: c3(0.03, 0.12, 0.13) });
    // (After dark one band of teal round it, the one Hoops Street sees from near; the stands and their ribs stay to be seen.)
    ring(212, 226, 105.5, 114, col("#27324f"), { glow: c3(0.12, 1.55, 1.3) });
    ring(226, 196, 114, 121, col("#f6efe2"), { glow: c3(0.05, 0.075, 0.12) });
    // (Ribs up the stands, so the low sun has something to catch; doors in the foot.)
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const [x0, z0, x1, z1] = [ax + Math.cos(a) * 178, az + Math.sin(a) * 178 * 0.72, ax + Math.cos(a) * 215, az + Math.sin(a) * 215 * 0.72];
      if (Math.sin(a) > -0.15) k.bar([x0, ay + 44, z0], [x1, ay + 105, z1], 3.4, col("#f6efe2"), undefined, c3(0.06, 0.15, 0.17));
      if (night && Math.sin(a) > 0.1 && i % 2) halos.push({ at: [ax + Math.cos(a) * 175, ay + 26, az + Math.sin(a) * 175 * 0.72 + 2], size: 20, kind: 2, c: c3(1.0, 0.75, 0.4) });
    }
    // Four masts of floodlights, the thing you see from every street.
    for (const [dx, dz] of [[-236, 40], [236, 40], [-200, -150], [200, -150]] as const) {
      const [mx, mz] = [ax + dx, az + dz];
      tube(mx, mz, ay + 10, ay + 236, 4.2, 2.4, col("#c9cdd2"), {}, 8);
      const toward = dx > 0 ? -1 : 1;
      // (An open rack with the sky between its lamps: from this far a solid head of any color read as a white board.)
      for (let row = 0; row < 3; row++) {
        const y = ay + 230 + row * 15;
        box(mx - 33, mx + 33, y - 1.3, y + 0.2, mz + 1, mz + 4, col("#27303c"));
        for (let i = 0; i < 5; i++) {
          const m = at(mx - 26 + i * 13, y + 5, mz + 4.2);
          T.add(new THREE.CircleGeometry(5, 8), col("#27303c"), m, { glow: c3(0.6, 0.65, 0.72) });
          T.add(new THREE.CircleGeometry(2.6, 6), col("#cfd9e6"), m.clone().multiply(at(0, 0.6, 0.3)), { glow: c3(2.8, 2.9, 3.1) });
        }
      }
      for (const dx of [-33, 33]) box(mx + dx - 0.7, mx + dx + 0.7, ay + 229, ay + 266, mz + 1, mz + 3, col("#27303c"));
      if (night) {
        halos.push({ at: [mx, ay + 245, mz + 8], size: 40, kind: 0, c: c3(0.14, 0.145, 0.16) });
        k.beams.push({ from: [mx, ay + 240, mz], to: [ax + toward * -40, ay + 100, az], r0: 16, r1: 150, c: c3(0.05, 0.055, 0.07) });
      }
    }
    // Trees along its shore, in two rows: it stands on land, not on the water's edge.
    for (let i = 0; i < 46; i++) {
      // (By the count, not by the dice: they stand for every tower that is built after this.)
      const [x, r] = [ax - 560 + i * 25 + Math.sin(i * 7.3) * 8, 19 + Math.sin(i * 4.1) * 6];
      if (Math.abs(x - ax) < 70 && i % 2) continue;
      T.add(new THREE.IcosahedronGeometry(1, 1), col(["#2f6b4c", "#3f7d52", "#28584a"][i % 3]!), new THREE.Matrix4().compose(new THREE.Vector3(x, ay + 9 + r * 0.5, az + 176 + (i % 2) * 16), new THREE.Quaternion(), new THREE.Vector3(r * 1.25, r, r)));
    }
    // The glow that stands over it when a game is on.
    if (night) halos.push({ at: [ax, ay + 150, az], size: 520, kind: 0, c: c3(0.012, 0.035, 0.035) });
    // Its car park's lamps, and the quay in front.
    box(ax - 420, ax + 460, ay + 4, ay + 12, az + 150, az + 170, col("#b9ad9c"));
    if (night) for (let x = -400; x <= 440; x += 56) halos.push({ at: [ax + x, ay + 30, az + 172], size: 13, kind: 2, c: c3(1.0, 0.8, 0.5) });
  }

  // ── b: the bridge across the whole gap ───────────────────────────────────
  if (look === "b" || look === "ab") {
    const z = look === "ab" ? -2500 : -1900;
    const y = seaY(z);
    const alone = look === "b";
    // (From Gym Street it is the end of the street, so by day it is a solid deep red and stout: thin and hazed it was a grey ghost.)
    const red = col(alone ? "#a3200c" : "#c8553f");
    // (By day: a sunny side, a front and a shady side, each paler and bluer the further off.)
    const [sunny, front, shady, haze] = [col("#d4573a"), col("#a8433c"), col("#74343f"), col("#86abd0")];
    const floodlit = c3(0.72, 0.24, 0.09);
    const painted = alone ? { dayGlow: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void out.copy(n.x > 0.5 || n.y > 0.5 ? sunny : n.z > 0.5 ? front : shady).lerp(haze, 0.08 + 0.25 * Math.min(1, Math.abs(p.x - 250) / 1400) + 0.1 * Math.max(0, 1 - (p.y - y) / 160)) } : {};
    const wide = alone ? 21 : 13;
    const [t0, t1] = look === "ab" ? [-230, 640] : [-60, 560];
    const [deck, top] = [y + 120, y + (look === "ab" ? 430 : 520)];
    box(-3200, 3200, deck - (alone ? 18 : 9), deck + 5, z - 22, z + 22, red, painted);
    box(-3200, 3200, deck + 5, deck + 9, z + 20, z + 22, col("#f3e6cc"));
    for (const tx of [t0, t1]) {
      // (Seen alone, from Gym Street, the towers are lit from below after dark: warm at the road, dark at the top, so the bridge is not gone into the sky.)
      for (const s of [-1, 1]) box(tx - wide, tx + wide, y - 4, top, z + s * 26 - 9, z + s * 26 + 9, red, alone ? { ...painted, glow: (p: THREE.Vector3, _: THREE.Vector3, out: THREE.Color) => void out.setRGB(0.07, 0.022, 0.026).lerp(floodlit, Math.max(0, 1 - (p.y - y) / (top - y)) ** 2) } : {});
      for (const yy of [deck + 80, top - 60, top - 8]) if (yy > deck + 30) box(tx - wide + 3, tx + wide - 3, yy - 12, yy + 12, z - 26, z + 26, red, painted);
      box(tx - 30, tx + 30, y - 6, y + 30, z - 44, z + 44, col("#8a8378"));
      if (night) halos.push({ at: [tx, top + 6, z + 30], size: 26, kind: 2, c: c3(1.0, 0.14, 0.1) });
    }
    const cable = col("#a8605e");
    // (After dark the cables are thin lines of light.)
    const [lit, faint] = alone ? [c3(2.6, 1.7, 0.85), c3(0.42, 0.27, 0.16)] : [undefined, undefined];
    // The cables: a long curve between the towers, a half one to each shore, hangers down to the road.
    const span = (xa: number, xb: number, ya: number, yb: number, sag: number, n: number) => {
      const pt = (u: number): V3 => [xa + (xb - xa) * u, ya + (yb - ya) * u - sag * 4 * u * (1 - u), z + 27];
      for (let i = 0; i < n; i++) {
        const [p, q] = [pt(i / n), pt((i + 1) / n)];
        k.bar(p, q, alone ? 1.9 : 2.6, alone ? cable : red, undefined, lit);
        // (And a lamp at every joint of the long cables: faces that light themselves, so the hour may move.)
        if (alone && i) box(p[0] - 3.5, p[0] + 3.5, p[1] - 2, p[1] + 5, p[2] + 2, p[2] + 6, red, { glow: c3(9, 6.4, 2.8) });
        if (i) k.bar(p, [p[0], deck, p[2]], 0.9, alone ? cable : red, undefined, faint);
      }
    };
    span(t0, t1, top, top, top - deck - 30, 22);
    span(t0 - 620, t0, deck, top, 60, 10);
    span(t1, t1 + 620, top, deck, 60, 10);
    if (night) for (let x = -2400; x <= 2400; x += 70) halos.push({ at: [x, deck + 16, z + 24], size: 15, kind: 2, c: c3(1.0, 0.8, 0.46) });
  }

  // ── c: more of downtown, in three depths ─────────────────────────────────
  if (look === "c" || look === "ab") {
    const rows: [number, number, number, number, number][] = look === "ab" ? [[-1250, -430, -40, 7, 400], [-1800, -600, -20, 8, 560]] : [[-1150, -620, 380, 12, 300], [-1600, -900, 560, 14, 400], [-2200, -1200, 700, 14, 480]];
    for (const [z, x0, x1] of rows) box(x0 - 16, x1 + 20, seaY(z) - 6, seaY(z) + 11, z - 20, z + 12, col("#a89c88")), box(x0 - 17, x1 + 21, seaY(z) - 6, seaY(z) + 3.6, z - 20, z + 13, col("#1d3b42"));
    for (const [z, x0, x1, n, most] of rows)
      for (let i = 0; i < n; i++) {
        const w = ((x1 - x0) / n) * (0.55 + rnd() * 0.4);
        const x = x0 + ((x1 - x0) / n) * i;
        const h = most * (0.3 + rnd() * 0.7) * (0.6 + 0.4 * Math.sin((i / n) * Math.PI));
        const y = seaY(z) - 4;
        const tall = h > most * 0.62;
        // (Each its own stone: cream, brick rose, sea green, slate; and the farther rows paler and bluer, through more air.)
        const dye = [[1.08, 0.97, 0.84], [1.1, 0.74, 0.64], [0.68, 0.96, 0.93], [0.74, 0.83, 1.06], [1.02, 0.86, 0.66]][(i * 3 + Math.round(-z / 300)) % 5]!;
        const air = Math.min(0.85, Math.max(0, (-z - 1100) / 1200));
        const light = 0.94 + rnd() * 0.14;
        const tint = c3(dye[0]! * light, dye[1]! * light, dye[2]! * light);
        const paler = c3(1.0, 1.12, 1.34);
        // The low sun is ahead and to the right: the face toward the street is in the cool, the corner cut off to the right and the flank are in the gold.
        const cool = tint.clone().multiply(c3(0.66, 0.74, 1.04)).lerp(paler, air);
        const gold = tint.clone().multiply(c3(1.75, 1.34, 0.88)).lerp(paler, air * 0.8);
        const warm = c3(1.9, 1.3, 0.7), pane = tall ? k.tower : k.farBlock[i % 2]!;
        const shaft = (x0: number, wide: number, y0: number, up: number, z0: number) => {
          const cut = x0 + wide * 0.62, back = z0 - wide * 0.24;
          F.wall([x0, y0, z0], [cut, y0, z0], up, pane, { cell: 80, glow: warm, tint: cool });
          F.wall([cut, y0, z0], [x0 + wide, y0, back], up, pane, { cell: 80, glow: warm, tint: gold });
          F.wall([x0 + wide, y0, back], [x0 + wide, y0, z0 - wide * 0.8], up, pane, { cell: 80, glow: c3(1.6, 1.1, 0.6), tint: gold });
        };
        // (A window or three that the sun is on just now. By day only.)
        const glint = (x0: number, wide: number, y0: number, up: number, z0: number, many: number) => {
          for (let n = 0; n < many; n++) {
            const u = 0.16 + 0.68 * (((i * 7 + n * 13) % 10) / 10), v = 0.2 + 0.72 * (((i * 3 + n * 7) % 9) / 9);
            const gx = x0 + wide * (0.62 + 0.38 * u), gz = z0 - wide * 0.24 * u + 1.2;
            T.add(new THREE.PlaneGeometry(wide * 0.07, 9), col("#c9b79a"), at(gx, y0 + up * v, gz), { dayGlow: c3(1.5, 1.25, 0.8).lerp(c3(0.8, 0.9, 1.05), air) });
          }
        };
        shaft(x, w, y, h, z);
        const cap = col("#efe4cf"), top = y + h;
        if (tall) {
          glint(x, w, y, h, z, 2 + (i % 2));
          // A step back near the top, then one of three ends: a pointed roof, a rounded one, or a flat one with its plant room.
          const in1 = w * 0.16, up = h * (0.07 + 0.05 * ((i * 5) % 3));
          box(x - 1.5, x + w + 1.5, top - 3, top + 1, z - w * 0.8 - 1.5, z + 1.5, cap);
          shaft(x + in1, w - in1 * 2, top, up, z - in1);
          box(x + in1 - 1, x + w - in1 + 1, top + up - 2, top + up + 1, z - w * 0.8 + in1 - 1, z - in1 + 1, cap);
          const [mx, mz] = [x + w / 2, z - w * 0.4];
          if (i % 3 === 0) tube(mx, mz, top + up, top + up + w * 0.55, w * 0.36, 0.6, col("#4f8f86"), {}, 4);
          else if (i % 3 === 1) T.add(new THREE.SphereGeometry(w * 0.3, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), col("#b8644a"), at(mx, top + up, mz));
          else box(mx - w * 0.2, mx + w * 0.16, top + up, top + up + w * 0.2, mz - w * 0.14, mz + w * 0.14, col("#8a9096"));
          tube(mx, mz, y + h, y + h + 40 + rnd() * 50, 1.6, 0.5, col("#c9cdd2"), {}, 6);
          if (night) halos.push({ at: [mx, y + h + 60, mz], size: 22, kind: 2, c: c3(1.0, 0.13, 0.09) });
        } else box(x + w * 0.2, x + w * 0.6, y + h, y + h + 12, z - w * 0.5, z - w * 0.2, col("#8a9096"));
      }
  }

  // ── the small harbour, left of the lighthouse: a quay, three cranes, sheds; one fishing boat out with a white lamp; the buoy ──
  {
    const [hz, hy] = [-1190, seaY(-1190)];
    // (Set where the end of the street looks: from the corner only a narrow strip of the bay shows, left of the lighthouse.)
    box(-150, 2, hy + 2, hy + 12, hz - 30, hz + 6, col("#8a8378"));
    for (const [x, w, c] of [[-144, 40, "#a5533c"], [-98, 30, "#f3e6cc"], [-62, 46, "#1f8f95"]] as const) {
      box(x, x + w, hy + 12, hy + 34, hz - 28, hz - 8, col(c));
      box(x - 2, x + w + 2, hy + 34, hy + 38, hz - 30, hz - 6, col("#4a4f58"));
    }
    [-88, -54, -22].forEach((cx, i) => {
      const [yel, y1] = [col(["#f0b84a", "#e8735a", "#f0b84a"][i]!), hy + 118 + i * 9];
      for (const dx of [-7, 7]) k.bar([cx + dx, hy + 12, hz], [cx + dx * 0.4, y1, hz], 2.2, yel);
      k.bar([cx - 7, hy + 60, hz], [cx + 7, hy + 60, hz], 1.6, yel);
      // (The jib leans out over the water; a cab under its foot, the hook on its line.)
      const tip: V3 = [cx + (i === 1 ? -30 : 34), y1 + 26, hz + 4];
      k.bar([cx, y1, hz], tip, 2.0, yel);
      k.bar([cx, y1, hz], [cx - (tip[0] - cx) * 0.3, y1 - 8, hz], 2.6, col("#4a4f58"));
      box(cx - 6, cx + 6, y1 - 10, y1, hz - 5, hz + 5, col("#f3e6cc"), { glow: c3(2.2, 1.8, 1.1) });
      k.bar(tip, [tip[0], y1 - 30, tip[2]], 0.5, col("#23302f"));
      if (night) halos.push({ at: [tip[0], tip[1] + 3, tip[2] + 2], size: 12, kind: 2, c: c3(1.0, 0.14, 0.1) }, { at: [cx, hy + 22, hz + 8], size: 12, kind: 2, c: c3(1.0, 0.78, 0.45) });
    });
    // The fishing boat, out between the shore and the lighthouse.
    const [bx, bz] = [24, -640];
    const by = seaY(bz);
    box(bx - 13, bx + 13, by - 1, by + 5, bz - 4, bz + 4, col("#27324f"));
    box(bx - 3, bx + 6, by + 5, by + 11, bz - 3, bz + 3, col("#f3e6cc"));
    k.bar([bx - 6, by + 5, bz], [bx - 6, by + 21, bz], 0.35, col("#8a8378"));
    T.add(new THREE.IcosahedronGeometry(0.9, 1), col("#ffffff"), at(bx - 6, by + 21.5, bz), { glow: c3(9, 9, 8) });
    if (night) halos.push({ at: [bx - 6, by + 21.5, bz + 1], size: 9, kind: 2, c: c3(0.9, 0.92, 1.0) });
    // The buoy's body (its lamp is the scene's: it blinks).
    const [ux, , uz] = BUOY;
    tube(ux, uz, seaY(uz) - 1, seaY(uz) + 4, 2.4, 1.2, col("#c8423a"), {}, 8);
    tube(ux, uz, seaY(uz) + 4, seaY(uz) + 8, 0.5, 0.5, col("#f3e6cc"), {}, 6);
  }
  return { lamp };
}
