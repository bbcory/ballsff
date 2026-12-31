/**
 * City · the parked cars (Cory, Dec 30: "the cars are toys with empty insides"). Three kinds, nobody's make: a small round hatch, a pickup with
 * something in its bed, a tall van. Wheels with a tyre that has thickness, a dished rim and spokes; windows you see into, with seats, a dashboard
 * and a steering wheel behind them; glass front and back; lamps in chrome rings, a grille, door seams. All of it goes into the street's own two
 * shapes (matt and shine): no new draws, programs or pictures. Feet; nose toward -z; no farther out than 3.1 to a side (one sliding along it must
 * not catch), no longer than 6.45 to an end.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { loft } from "./loft";

export type CarKind = "hatch" | "pickup" | "van";
type Add = (g: THREE.BufferGeometry, c: string | THREE.Color, x: number, y: number, z: number, o?: { glow?: THREE.Color }, m?: THREE.Matrix4, gloss?: number) => void;

const CREAM = "#f3e6cc", BLACK = "#1d1f26", STEEL = "#c9cdd2", GLASS = "#7fb0d0", SEAT = "#8a4a38", INSIDE = "#2a2d35";
const [PAINT, PANE] = [0.5, 1];
const Y = new THREE.Vector3(0, 1, 0);

export function car(add: Add, color: string, kind: CarKind = "hatch"): void {
  const paint = col(color), dark = paint.clone().multiplyScalar(0.5);
  const roof = color === "#e8735a" || color === "#35b0a8" ? col(CREAM) : paint;
  const box = (w: number, h: number, d: number, c: string | THREE.Color, x: number, y: number, z: number, gloss = 0) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z, undefined, undefined, gloss);
  const rod = (a: [number, number, number], b: [number, number, number], r: number, c: string | THREE.Color, gloss = PAINT, sides = 5) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = d.length();
    add(new THREE.CylinderGeometry(r, r, long, sides, 1, true), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, undefined, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())), gloss);
  };
  /** A flat pane between four corners (both faces are drawn). */
  const pane = (p: [number, number, number][], c: string, gloss: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p.flat(), 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    add(g, c, 0, 0, 0, undefined, undefined, gloss);
  };

  // ── the body, up to the waist ──
  add(loft([[-6.3, 1.7, 1.2, 2.2], [-6.05, 2.35, 0.95, 2.6], [-5.2, 2.75, 0.85, 2.95], [-3.9, 2.95, 0.85, 3.2], [-2.2, 3, 0.85, 3.35], [2.5, 3, 0.85, 3.4], [4.3, 2.9, 0.85, 3.3], [5.6, 2.65, 0.95, kind === "pickup" ? 3.3 : 3], [6.15, 2.25, 1.1, 2.6], [6.35, 1.7, 1.3, 2.2]], 0.4, 9, 0.1), paint, 0, 0, 0, undefined, undefined, PAINT);

  // ── the cabin: where its glass begins and ends at the waist and under the roof, and how high ──
  const [z0, z1, z2, z3, high] = kind === "van" ? [-3.3, -2.3, 5.5, 5.8, 6.1] : kind === "pickup" ? [-2.6, -1.3, 1.5, 1.75, 5.05] : [-2.6, -1.0, 3.2, 4.7, 5.0];
  const [low, top] = [3.34, high - 0.3];
  // Inside first: a dark floor on the waist, two seats side by side with head rests, a dashboard, the wheel.
  box(4.6, 0.08, z3 - z0 - 0.5, INSIDE, 0, low + 0.04, (z0 + z3) / 2);
  box(4.0, 0.4, 0.55, BLACK, 0, low + 0.22, z0 + 1.05);
  for (const x of [-1.15, 1.15]) {
    const zs = kind === "van" ? -0.6 : z2 > 2 ? 0.6 : z2 - 0.75;
    add(new THREE.BoxGeometry(1.35, 1.05, 0.34), SEAT, x, low + 0.52, zs, undefined, new THREE.Matrix4().makeRotationX(0.14));
    box(0.7, 0.36, 0.3, SEAT, x, low + 1.17, zs + 0.12);
  }
  if (kind === "hatch") box(4.2, 0.85, 0.34, SEAT, 0, low + 0.42, 2.6);
  add(new THREE.TorusGeometry(0.5, 0.09, 3, 10), BLACK, -1.15, low + 0.62, z0 + 1.5, undefined, new THREE.Matrix4().makeRotationX(-0.5));
  rod([-1.15, low + 0.25, z0 + 1.0], [-1.15, low + 0.62, z0 + 1.5], 0.08, BLACK, 0);
  // Glass front and back; the sides stand open, so one looks in.
  pane([[-2.3, low, z0], [2.3, low, z0], [1.95, top, z1], [-1.95, top, z1]], GLASS, PANE);
  pane([[2.3, low, z3], [-2.3, low, z3], [-1.95, top, z2], [1.95, top, z2]], GLASS, PANE);
  // A white streak across the front glass, which is what says "glass".
  pane([[-1.2, low + 0.1, z0 - 0.03], [-0.65, low + 0.1, z0 - 0.03], [0.5, top - 0.15, z1 - 0.06], [0.1, top - 0.15, z1 - 0.06]], "#e8f4ff", PANE);
  // The roof, its dark lining, and the posts.
  add(loft([[z1 - 0.25, 1.7, top - 0.06, top + 0.1], [z1 + 0.35, 2.12, top - 0.1, high], [z2 - 0.35, 2.12, top - 0.1, high + 0.02], [z2 + 0.25, 1.7, top - 0.06, top + 0.1]], 0.5, 6, 0.1), roof, 0, 0, 0, undefined, undefined, PAINT);
  const mid = kind === "van" ? -0.1 : kind === "pickup" ? 0.55 : 1.15;
  for (const s of [-1, 1]) {
    rod([s * 2.32, low, z0], [s * 1.95, top, z1], 0.17, roof);
    rod([s * 2.5, low, mid], [s * 2.05, top, mid], 0.16, roof);
    rod([s * 2.32, low, z3], [s * 1.95, top, z2], 0.22, roof);
    rod([s * 1.95, top, z1], [s * 1.95, top, z2], 0.11, roof);
    rod([s * 2.45, low + 0.02, z0 + 0.1], [s * 2.45, low + 0.02, z3 - 0.1], 0.07, STEEL, 0.9);
    // A van's back half is closed: a panel with a band across it.
    if (kind === "van") {
      pane([[s * 2.52, low, 0.3], [s * 2.52, low, z3 - 0.1], [s * 2.04, top, z2 - 0.05], [s * 2.04, top, 0.3]], `#${paint.getHexString()}`, PAINT);
      box(0.06, 0.5, 4.2, CREAM, s * 2.34, low + 0.95, 2.8, 0.3);
      // (A small window in it: without, the closed half read as one solid block.)
      pane([[s * 2.33, low + 1.4, 1.6], [s * 2.33, low + 1.4, 3.9], [s * 2.19, top - 0.3, 3.9], [s * 2.19, top - 0.3, 1.6]], "#1e2a3c", PAINT);
    }
  }
  if (kind === "pickup") {
    // The bed: open, walls all round, a rail on top, and what is carried.
    for (const s of [-1, 1]) {
      box(0.34, 0.95, 4.2, paint, s * 2.65, 3.75, 3.85, PAINT);
      rod([s * 2.65, 4.28, 1.85], [s * 2.65, 4.28, 5.9], 0.09, STEEL, 0.9);
    }
    box(5.3, 0.95, 0.3, paint, 0, 3.75, 5.95, PAINT);
    box(4.9, 0.08, 4.1, INSIDE, 0, 3.4, 3.85);
    box(1.7, 1.0, 1.5, "#b88a58", -0.9, 3.95, 2.9);
    box(1.72, 0.14, 1.52, "#8a6238", -0.9, 4.28, 2.9);
    add(new THREE.IcosahedronGeometry(0.62, 0), "#e8803a", 1.1, 4.05, 4.3);
    add(new THREE.TorusGeometry(0.62, 0.035, 3, 14), BLACK, 1.1, 4.05, 4.3);
  }

  for (const s of [-1, 1]) {
    // The waist's bright line, the door's seams and handle, the darker sill.
    box(0.08, 0.1, 7.2, STEEL, s * 2.95, 2.86, 0.4, 0.9);
    for (const z of kind === "pickup" ? [-2.0, 1.5] : [-2.0, mid, 2.4]) box(0.05, 1.95, 0.07, dark, s * 3.0, 2.25, z);
    box(0.1, 0.13, 0.65, STEEL, s * 3.0, 2.55, mid - 0.6, 0.9);
    box(0.12, 0.45, 4.4, dark, s * 2.97, 1.1, 0, 0.3);
    for (const z of [-3.9, 3.9]) {
      // The dark of the wheel's house, the arch over it, then a tyre that has a tread and shoulders, a dished rim, five spokes and a cap.
      add(new THREE.CircleGeometry(1.62, 9, 0, Math.PI).rotateY((s * Math.PI) / 2), "#101217", s * 2.99, 1.28, z);
      add(new THREE.TorusGeometry(1.6, 0.2, 3, 9, Math.PI).rotateY(Math.PI / 2), paint, s * 2.92, 1.2, z, undefined, undefined, PAINT);
      add(new THREE.CylinderGeometry(1.24, 1.24, 0.42, 12, 1, true).rotateZ(Math.PI / 2), "#17181d", s * 2.84, 1.28, z);
      add(new THREE.TorusGeometry(1.02, 0.23, 4, 12).rotateY(Math.PI / 2), BLACK, s * 2.92, 1.28, z, undefined, undefined, 0.15);
      add(new THREE.RingGeometry(0.62, 0.9, 12).rotateY((s * Math.PI) / 2), STEEL, s * 3.06, 1.28, z, undefined, undefined, 0.95);
      add(new THREE.CircleGeometry(0.64, 10).rotateY((s * Math.PI) / 2), "#3a3f49", s * 3.0, 1.28, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        add(new THREE.BoxGeometry(0.07, 0.66, 0.19), STEEL, s * 3.05, 1.28 + Math.cos(a) * 0.34, z + Math.sin(a) * 0.34, undefined, new THREE.Matrix4().makeRotationX(a), 0.9);
      }
      add(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 6).rotateZ(Math.PI / 2), STEEL, s * 3.05, 1.28, z, undefined, undefined, 0.95);
    }
    // A head lamp in a chrome ring with a lens in it and an amber one beside, a tail lamp in two colours, a mirror on a stalk.
    add(new THREE.CylinderGeometry(0.62, 0.7, 0.4, 9, 1, true).rotateX(Math.PI / 2), STEEL, s * 1.72, 2.3, -5.98, undefined, undefined, 0.9);
    add(new THREE.CircleGeometry(0.62, 10).rotateY(Math.PI), "#fff6d6", s * 1.72, 2.3, -6.17, { glow: new THREE.Color(2.4, 2.1, 1.3) }, undefined, 0.5);
    add(new THREE.TorusGeometry(0.3, 0.05, 3, 7), STEEL, s * 1.72, 2.3, -6.2, undefined, undefined, 0.9);
    box(0.3, 0.3, 0.2, "#f2a23a", s * 2.42, 2.05, -5.92, 0.6);
    add(new THREE.BoxGeometry(0.55, 0.62, 0.24), "#e2483a", s * 1.85, 2.45, 6.22, { glow: new THREE.Color(1.9, 0.2, 0.12) }, undefined, 0.6);
    box(0.55, 0.22, 0.25, CREAM, s * 1.85, 2.02, 6.22, 0.5);
    rod([s * 2.5, 3.35, z0 + 0.35], [s * 2.78, 3.7, z0 + 0.3], 0.07, BLACK, 0);
    add(new THREE.IcosahedronGeometry(0.42, 0), roof, s * 2.74, 3.82, z0 + 0.3, undefined, new THREE.Matrix4().makeScale(0.75, 0.85, 0.5), PAINT);
  }
  // The floor, the bumpers with their curve, the grille and the plates.
  box(4.4, 0.5, 11, "#23262e", 0, 1.1, 0);
  for (const s of [-1, 1]) add(loft([[-0.34, 1.9, -0.18, 0.18], [0, 2.55, -0.28, 0.28], [0.34, 2.75, -0.2, 0.2]].map(([z, w, f, t]) => [s > 0 ? -z! : z!, w!, f!, t!] as const).sort((p, q) => p[0] - q[0]), 0.6, 6), "#c3ccd6", 0, 1.25, s * 6.1, undefined, undefined, 0.85);
  box(1.9, 0.72, 0.1, BLACK, 0, 2.2, -6.3);
  for (const y of [2.0, 2.2, 2.4]) box(1.75, 0.07, 0.08, STEEL, 0, y, -6.37, 0.9);
  box(1.3, 0.42, 0.08, CREAM, 0, 1.55, -6.42);
  box(1.5, 0.5, 0.1, CREAM, 0, 1.85, 6.4);
}
