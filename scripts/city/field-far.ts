/**
 * City · what Field Street ends in: over the tram's stop, between the houses, the town's football stadium with its stands, its roof, its gate and flags, a lawn and trees before it,
 * houses either side, hills in the haze. And the garage beside the stop, which was four gray plates. All of it in the street's own draw (far-town.ts).
 */
import * as THREE from "three";
import { at, col, type cones } from "@/components/park/courts/kit";
import { folded, pleats, uplit } from "./pleats";
import { CROWN, leafy } from "./field-walls";
import { afterDark, farTown, floodHead, throughAir, type FarOf } from "./far-town";

const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** The stadium: its middle, how wide (half) and how deep. */
export const STADIUM = { x: 4, z: -690, r: 158, flat: 0.72 } as const;

export function fieldEnd(k: FarOf & { beams: Parameters<typeof cones>[0] }, garage: { x0: number; x1: number; z1: number }, coil: { x: number; z: number }): void {
  const t = farTown(k, 9103), { put, box, flat, rnd } = t;
  /** A tree with a trunk and a broken edge (they were smooth green balls); `near`: with all its lumps. */
  const tree = (x: number, z: number, y: number, r: number, air: number, c: string, near = 1) => {
    const high = r * (near ? 1.05 : 0.5);
    box(x - r * 0.07, x + r * 0.07, y - 0.4, y + high, z - r * 0.07, z + r * 0.07, col("#6b4c38"), air);
    for (const [i, [dx, dy, dz, w, light]] of CROWN.entries()) if (near || i < 3) put(leafy(Math.round(x) * 3 + i, 0), col(c).multiplyScalar(light * 1.12), at(x + dx * r, y + high + r * (0.32 + dy), z + dz * r).multiply(new THREE.Matrix4().makeScale(w * r, w * r, w * r)), air);
  };
  // ── houses across the end, left of the way through; they stop where the stadium begins to show ──
  t.row(-298, -190, -38, 30, 27, 46, 0.03, true);
  // Further back, both sides, paler: the stadium stands between them.
  t.row(-470, -330, -120, 40, 40, 74, 0.24);
  t.row(-480, 150, 380, 42, 40, 78, 0.26);
  t.row(-640, -520, -230, 52, 60, 100, 0.42);
  t.row(-660, 250, 520, 56, 56, 104, 0.44);

  // ── the stadium ──
  const { x: sx, z: sz, r, flat: f } = STADIUM, AIR = 0.27;
  const [cream, navy, teal, coral, gold, dark, iron] = ["#efe4cf", "#2b4a66", "#1f8f95", "#d9694f", "#f0b84a", "#22303e", "#5a6675"].map((c) => col(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const N = 44, FROM = -1.9, TO = 1.9;
  /** One piece of the bowl between two angles (0 looks at the street), from the foot (r0 at y0) to its top (r1 at y1). */
  const piece = (i0: number, i1: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, o: { glow?: THREE.Color; shade?: number } = {}) => {
    const [p, n, ix]: [number[], number[], number[]] = [[], [], []], steps = Math.max(1, Math.round(i1 - i0));
    for (let s = 0; s <= steps; s++) {
      const a = FROM + ((TO - FROM) * (i0 + ((i1 - i0) * s) / steps)) / N, [sa, ca] = [Math.sin(a), Math.cos(a)];
      p.push(sx + sa * r0, y0, sz + ca * r0 * f, sx + sa * r1, y1, sz + ca * r1 * f);
      const lean = (r0 - r1) / Math.max(1, y1 - y0), l = Math.hypot(sa, lean, ca);
      for (let j = 0; j < 2; j++) n.push(sa / l, lean / l, ca / l);
      if (s < steps) ix.push(s * 2, s * 2 + 2, s * 2 + 1, s * 2 + 1, s * 2 + 2, s * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)), g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)), g.setIndex(ix);
    // (The sun is behind it: what faces us is in the shade, its flanks catch the light.)
    put(g, c, new THREE.Matrix4(), AIR, o);
  };
  // The foot, arches in it; a gallery with people's lights; the stands that lean out, panel by panel; a band of light; the roof.
  piece(0, N, 0, 24, r * 0.86, r * 0.86, col("#b9694f"));
  for (let i = 0; i < N; i += 2) piece(i + 0.25, i + 1.35, 2, 17, r * 0.865, r * 0.865, dark, { glow: c3(1.25, 0.8, 0.36) });
  piece(0, N, 24, 28, r * 0.9, r * 0.9, cream);
  piece(0, N, 28, 38, r * 0.87, r * 0.88, dark, { glow: c3(0.5, 0.36, 0.18) });
  // (Folded like a fan: a sunny and a shady side to each fold, for it stands against the light.)
  // (Behind the gate they stand further back, so that its towers and the ball stay before them.)
  for (const [a, b, folds, r0, r1] of [[FROM, -0.33, 11, 0.9, 1.02], [-0.33, 0.33, 5, 0.8, 0.96], [0.33, TO, 11, 0.9, 1.02]] as const) k.T.add(pleats({ x: sx, z: sz, flat: f }, a, b, folds, [36, 86], [r * r0, r * r1], r * 0.07), teal, undefined, { dayGlow: folded(col("#dfc59a").lerp(col("#8fb0d6"), 0.16), col("#7f9aa8").lerp(col("#8fb0d6"), 0.24), 0.74, 38, 34), glow: uplit(c3(0.95, 0.62, 0.24), 36, 46) });
  for (let i = 0; i <= N; i += 2) piece(i - 0.1, i + 0.1, 36, 88, r * 0.93, r * 1.09, cream, { glow: c3(0.09, 0.1, 0.12) });
  piece(0, N, 84, 90, r * 1.07, r * 1.08, cream, { glow: c3(1.5, 1.15, 0.55) });
  piece(0, N, 90, 97, r * 1.12, r * 1.12, coral, { glow: c3(0.1, 0.05, 0.04) });
  piece(0, N, 97, 107, r * 1.15, r * 1.06, col("#fff0d0"), { shade: 1.55, glow: c3(0.5, 0.36, 0.18) });
  piece(0, N, 107, 112, r * 1.06, r * 0.8, cream, { shade: 1.12, glow: c3(0.07, 0.08, 0.11) });
  // Depth, so the bowl is no flat picture: fins standing out from the stands (only the side one sees from the streets), and a lip on the
  // roof that the sun catches.
  for (let i = 2; i < N; i += 4) {
    const a = FROM + ((TO - FROM) * i) / N, [sa, ca] = [Math.sin(a), Math.cos(a)];
    const at2 = (rr: number, y: number) => [sx + sa * rr, y, sz + ca * rr * f];
    const g = new THREE.BufferGeometry(), l = Math.hypot(ca * f, sa), side = a < 0 ? -1 : 1;
    g.setAttribute("position", new THREE.Float32BufferAttribute([...at2(r * 0.9, 30), ...at2(r * 0.99, 30), ...at2(r * 1.06, 86), ...at2(r * 1.18, 92)], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [(-side * ca * f) / l, 0, (side * sa) / l]).flat(), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(8), 2));
    g.setIndex(side > 0 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1]);
    put(g, cream, new THREE.Matrix4(), AIR - 0.14, { shade: 1.25 });
  }
  piece(0, N, 95, 98.6, r * 1.14, r * 1.14, col("#fff3d8"), { glow: c3(1.2, 0.9, 0.5), shade: 1.35 });
  // Flags all along the roof's edge.
  for (let i = 1; i < N; i += 3) {
    const a = FROM + ((TO - FROM) * i) / N, [x, z] = [sx + Math.sin(a) * r * 1.1, sz + Math.cos(a) * r * 1.1 * f];
    box(x - 0.8, x + 0.8, 97, 119, z - 0.8, z + 0.8, iron, AIR - 0.1);
    flat(x + 0.8, x + 9, 113.4, 118.8, z, [coral, gold, teal][i % 3]!, 0.06, { shade: 1.5 });
  }
  // The gate, toward the street: two towers, a board with a ball on it, steps.
  const gz = sz + r * 0.92 * f + 6;
  for (const s of [-1, 1]) {
    box(sx + s * 34 - 7, sx + s * 34 + 7, 0, 74, gz - 14, gz, cream, AIR - 0.05), box(sx + s * 34 - 8, sx + s * 34 + 8, 74, 78, gz - 15, gz + 1, coral, AIR - 0.05);
    for (const y of [18, 34, 50]) flat(sx + s * 34 - 2.4, sx + s * 34 + 2.4, y, y + 11, gz + 0.3, dark, AIR - 0.05, { glow: c3(1.3, 0.85, 0.4) });
  }
  box(sx - 30, sx + 30, 30, 66, gz - 8, gz - 2, navy, AIR - 0.08);
  for (let i = 0; i < 5; i++) flat(sx - 26 + i * 11, sx - 18 + i * 11, 0, 26, gz - 1.6, dark, AIR - 0.05, { glow: c3(1.4, 0.95, 0.45), day: c3(1.0, 0.72, 0.32) });
  // People going in, dark against the light of the doors.
  for (let i = 0; i < 14; i++) {
    const [x, tall] = [sx - 25 + i * 3.7 + Math.sin(i * 5.3), 7 + (i * 7) % 3];
    flat(x - 1.2, x + 1.2, 0, tall, gz - 1.2, dark, 0.05, { glow: c3(0.03, 0.03, 0.05) }), flat(x - 0.8, x + 0.8, tall + 0.3, tall + 2.2, gz - 1.2, dark, 0.05, { glow: c3(0.03, 0.03, 0.05) });
  }
  // Its way in: a canopy that stands out over the doors.
  box(sx - 36, sx + 36, 26, 29.5, gz - 2, gz + 14, cream, AIR - 0.12);
  flat(sx - 36, sx + 36, 25, 26, gz + 14, coral, AIR - 0.12, { glow: c3(1.5, 1.0, 0.45) });
  for (const x of [-34, -12, 12, 34]) box(sx + x - 1, sx + x + 1, 0, 26, gz + 11, gz + 13, navy, AIR - 0.1);
  const disc = (x: number, y: number, w: number, h: number, z: number, c: THREE.Color, glow: THREE.Color, turn = 0) => put(new THREE.CircleGeometry(1, 18), c, at(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeScale(w, h, 1)), AIR - 0.12, { glow, day: c.clone().multiplyScalar(0.95).lerp(c3(0.52, 0.66, 0.82), 0.1) });
  disc(sx, 48, 20, 12.5, gz - 1.5, col("#b5623a"), c3(1.15, 0.5, 0.22));
  for (const s of [-1, 1]) flat(sx + s * 12.5 - 1, sx + s * 12.5 + 1, 40.5, 55.5, gz - 1.1, cream, 0.1, { glow: c3(1.3, 1.2, 1.0) });
  flat(sx - 6.5, sx + 6.5, 47.3, 48.7, gz - 1.0, cream, 0.1, { glow: c3(1.3, 1.2, 1.0) });
  for (let i = -2; i <= 2; i++) flat(sx + i * 2.8 - 0.5, sx + i * 2.8 + 0.5, 45.4, 50.6, gz - 0.9, cream, 0.1, { glow: c3(1.3, 1.2, 1.0) });
  // Its lights, on four masts one sees from every street.
  for (const [dx, dz, h] of [[-1.16, 0.2, 168], [1.16, 0.2, 168], [-0.72, -0.72, 176], [0.72, -0.72, 176]] as const) {
    const [x, z] = [sx + dx * r, sz + dz * r];
    put(new THREE.CylinderGeometry(1.4, 2.8, h, 6), col("#8a93a0"), at(x, h / 2, z), AIR);
    floodHead(k.T, x, h, z, 44, 24, 5, 3, dx > 0 ? -0.35 : 0.35, AIR - 0.08);
    k.halos.push({ at: [x, h, z + 5], size: 30, kind: 0, c: c3(0.13, 0.14, 0.16) });
    k.beams.push({ from: [x, h - 4, z], to: [sx + dx * r * 0.2, 70, sz], r0: 12, r1: 90, c: c3(0.05, 0.055, 0.07) });
  }

  // ── the ground before it: lawn, the way up to the gate, trees either side, lamps ──
  box(-560, 560, -1.4, -0.12, -1100, -299, col("#7ba06b"), 0.16);
  box(-10, 22, -0.3, -0.04, gz, -299, col("#d8c6a4"), 0.1);
  box(-190, 190, -0.3, -0.05, gz - 6, gz + 26, col("#cdbb9b"), 0.16);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = -328 - i * 40;
      tree(6 + s * (30 + 2 * rnd()), z, 0, 9 + 2.4 * rnd(), 0.05 + i * 0.03, i % 2 ? "#4f8a5c" : "#5c9661");
      k.halos.push({ at: [6 + s * 17, 13, z - 18], size: 7, kind: 2, c: c3(1.0, 0.75, 0.42) });
      box(6 + s * 17 - 0.3, 6 + s * 17 + 0.3, 0, 13, z - 18.3, z - 17.7, col("#3a4654"), 0.08);
    }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) tree(6 + s * (62 + i * 17), gz + 14 + 5 * Math.sin(i * 2.1), 0, 9 + 3 * rnd(), 0.2, i % 3 ? "#4f8a5c" : "#64995f", 0);

  // ── hills, two rows, the far one hardly more than air ──
  for (const [x, w, h] of [[-900, 520, 190], [-240, 560, 150], [520, 600, 205], [1200, 460, 160]] as const) t.hill(x, -1900, w, h, 200, "#6f9a80", 0.66);
  for (const [x, w, h] of [[-560, 420, 96], [330, 460, 118], [880, 380, 90]] as const) t.hill(x, -1420, w, h, 160, "#5f9268", 0.5);

  // ── the garage: what one sees of it from the street gets color, a stair tower and its sign ──
  const { x0, x1, z1: g1 } = garage;
  for (let i = 1; i <= 3; i++) {
    box(x0 - 0.3, x1 + 0.3, i * 11 - 0.3, i * 11 + 3.2, g1 - 0.4, g1 + 0.5, cream, 0.02);
    box(x0 - 0.3, x1 + 0.3, i * 11 + 0.6, i * 11 + 1.8, g1 + 0.5, g1 + 0.7, [coral, gold, teal][i - 1]!, 0.02);
  }
  box(x0 - 7, x0 + 5, 0, 46, g1 - 15, g1 + 2, col("#d98a6c"), 0.02);
  box(x0 - 7.6, x0 + 5.6, 46, 47.6, g1 - 15.6, g1 + 2.6, cream, 0.02);
  for (let y = 9; y < 40; y += 5) flat(x0 - 4, x0 + 2, y, y + 3.8, g1 + 2.2, col("#3d5872"), 0.02, { glow: c3(1.2, 0.85, 0.42) });
  // (P, white on blue.)
  const [px, py, pz] = [x0 - 1, 39.6, g1 + 2.6];
  box(px - 4.4, px + 4.4, py - 4.6, py + 4.6, pz - 0.6, pz, col("#2f6fb0"), 0, { glow: c3(0.1, 0.32, 0.8) });
  for (const [a, b, c, d] of [[-2.2, -0.9, -3.2, 3.2], [-0.9, 1.4, 2, 3.2], [-0.9, 1.4, -0.7, 0.5], [1.2, 2.4, 0.1, 2.7]] as const) flat(px + a, px + b, py + c, py + d, pz + 0.15, cream, 0, { glow: c3(1.7, 1.7, 1.6), day: c3(0.95, 0.95, 0.92) });
  // The drum of the way up: a light core with bands round it, seen between its turns.
  for (const [y, c] of [[6, coral], [17, gold], [28, teal]] as const) put(new THREE.CylinderGeometry(6.1, 6.1, 2.2, 20, 1, true), c, at(coil.x, y, coil.z), 0.02);
}
