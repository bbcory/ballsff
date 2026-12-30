/**
 * City · big things in the near half of Hoops Street, Gym Street and Field Street, which stood bare: parked cars, a cart under a
 * striped umbrella, café tables, gear for that street's game, chalk on the road. Few and large, so one sees them at once on a phone.
 * All of it goes into the street's own shapes (no new draws, no new picture), and what stands between shin and head holds him as
 * everything else does (solids.ts). Nothing stands where one comes in, on a walker's line, in the kid's plays or in a door.
 * Feet; the street runs toward -z, the kerbs are at x ±13.5.
 */
import { loft } from "./loft";
import { middle } from "./corner-road";
import * as THREE from "three";
import { at, chunk, col } from "@/components/park/courts/kit";
import type { Shine } from "./shine";

type C2 = CanvasRenderingContext2D;
type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
export interface Kit {
  T: { add(g: THREE.BufferGeometry, c: THREE.Color, m?: THREE.Matrix4, o?: { glow?: THREE.Color }): unknown };
  /** A shadow on the ground (and in the sun's way). */
  block(b: Box, onGround?: boolean): void;
  /** Where what shines goes (shine.ts); without it, among the rest. */
  S?: Shine | undefined;
}
export type Street = "hoops" | "gym" | "field";
type Kind = "car" | "cart" | "table" | "hoop" | "tyres" | "plyo" | "weights" | "crates" | "bikes" | "dummies" | "drinks" | "planter";
export interface Thing {
  kind: Kind;
  x: number;
  z: number;
  /** Its main color (a car's paint, an umbrella, the crates). */
  color?: string;
  /** A cart's umbrella, where it is not the cart's own color. */
  top?: string;
  /** Turned this far round (a car's nose is toward -z at 0). */
  turn?: number;
  /** A planter's own ground (wide along x, long along z), made to fill the gap it stands in. */
  size?: [number, number];
}
/** How much ground each takes (wide along x, long along z), before it is turned. */
export const FOOT: Record<Kind, [number, number]> = {
  car: [6.4, 13.4], cart: [3.6, 6.6], table: [3, 7], hoop: [6, 4], tyres: [3.6, 3.6], plyo: [3.4, 7], weights: [6.6, 8],
  crates: [3.4, 6], planter: [2, 2], bikes: [4.6, 9], dummies: [2.4, 9], drinks: [2.6, 6],
};

export const FRONT: Record<Street, readonly Thing[]> = {
  hoops: [
    { kind: "car", x: -10.2, z: 3, color: "#e8735a" },
    { kind: "cart", x: 10.8, z: 6, color: "#d8432f", top: "#f2b632" },
    { kind: "car", x: 10.2, z: -43, color: "#35b0a8", turn: Math.PI },
    { kind: "hoop", x: -11.2, z: -22, turn: Math.PI },
    { kind: "table", x: 19.6, z: 14, color: "#58a85a" },
    { kind: "crates", x: -21.6, z: 17, color: "#b88a58" },
    { kind: "bikes", x: -16.4, z: 24 },
    // (Planters, where two things left a dead end about a body wide between them: the thumb pushed on and nothing moved.)
    { kind: "planter", x: -22.9, z: 12.75, size: [2.2, 2.7] },
    { kind: "planter", x: 25.45, z: -49.5, size: [2.5, 3] },
    { kind: "planter", x: -22.2, z: -95.75, size: [2.6, 1.7] },
    { kind: "planter", x: -22.5, z: -92, size: [2.1, 2.2] },
    { kind: "planter", x: -17.05, z: -85, size: [2.3, 1.2] },
  ],
  gym: [
    { kind: "car", x: -10.2, z: 2, color: "#3b9ad6" },
    { kind: "weights", x: 10.1, z: 4 },
    { kind: "tyres", x: 11.2, z: -6 },
    { kind: "plyo", x: 11.2, z: -14 },
    { kind: "cart", x: -10.8, z: -26, color: "#1f8f95" },
    { kind: "drinks", x: 19.4, z: 6 },
    { kind: "table", x: -19.4, z: 16, color: "#e8735a" },
    { kind: "bikes", x: 20.6, z: 22 },
    // (Planters, where two things left a dead end about a body wide between them: the thumb pushed on and nothing moved.)
    { kind: "planter", x: 9.3, z: -145.3, size: [3.4, 3] },
    { kind: "planter", x: -9.3, z: -145.3, size: [3.4, 3] },
    { kind: "planter", x: -22.2, z: 16.4, size: [2.8, 2.4] },
    { kind: "planter", x: 22.25, z: 8, size: [2.9, 2.8] },
    { kind: "planter", x: 24.5, z: -59.15, size: [2.4, 1.7] },
    { kind: "planter", x: 25.75, z: -121.25, size: [2.9, 1.9] },
    { kind: "planter", x: 24, z: -93.25, size: [2.4, 2.5] },
    { kind: "planter", x: 17, z: 9.5, size: [2.4, 1.8] },
  ],
  field: [
    { kind: "car", x: 8.8, z: -4.4, color: "#35b0a8", turn: Math.PI },
    { kind: "car", x: -8.8, z: -20.4, color: "#e8735a" },
    { kind: "cart", x: 8.8, z: -18, color: "#f0b84a" },
    { kind: "dummies", x: -21.4, z: 16 },
    { kind: "drinks", x: 19.8, z: 15 },
    { kind: "table", x: 21.8, z: -46, color: "#c8503f" },
    { kind: "crates", x: -21.4, z: -4, color: "#27324f" },
    { kind: "bikes", x: -20, z: 27 },
    // (Planters in the dead ends, as on Hoops Street.)
    { kind: "planter", x: 26.12, z: -152.5, size: [1.8, 11] },
    { kind: "planter", x: 26.12, z: -128.5, size: [1.8, 11] },
    { kind: "planter", x: 22.38, z: 15.0, size: [1.8, 9.0] },
    { kind: "planter", x: 19.25, z: -24.12, size: [2.5, 3.75] },
    { kind: "planter", x: 23.25, z: -186.38, size: [1.8, 2.25] },
    { kind: "planter", x: 19.75, z: -18.75, size: [2.5, 2.0] },
    { kind: "planter", x: 19.75, z: -10.0, size: [1.8, 1.8] },
    { kind: "planter", x: -21.25, z: 10.38, size: [1.8, 1.8] },
    { kind: "planter", x: 23.25, z: -116.62, size: [1.8, 1.8] },
    { kind: "planter", x: -22.25, z: -32.75, size: [3.0, 1.8] },
    { kind: "planter", x: -20.88, z: 21.62, size: [1.8, 1.8] },
  ],
};
/** Somebody by some of them: who, where, which way they face, what they do (as the street's own figures are listed). */
export type Who = [string, number, number, number, number, ("sitB" | "fold" | "pocket" | "film")?];
export const FRONT_WHO: Record<Street, readonly Who[]> = {
  hoops: [
    ["shopkeeper", 14.9, 0.5, 6, -Math.PI / 2, "pocket"],
    ["student", 20.4, 0.25, 11.6, 0, "sitB"],
  ],
  gym: [
    ["shopkeeper", -14.9, 0.5, -26, Math.PI / 2, "pocket"],
    ["teen", -20.2, 0.5, 13.6, 0, "sitB"],
    ["big-man", 16.2, 0.5, 6, -Math.PI / 2, "fold"],
  ],
  field: [
    ["shopkeeper", 14, 0.5, -18, -Math.PI / 2, "pocket"],
    ["mother", 21.8, 0.5, -48.4, 0, "sitB"],
    ["teen", 17.6, 0.5, 15, -Math.PI / 2, "fold"],
  ],
};
/** The ground one of them takes. */
export function footOf(t: Thing): { x0: number; x1: number; z0: number; z1: number } {
  const [w, l] = t.size ?? FOOT[t.kind];
  const across = Math.abs(Math.sin(t.turn ?? 0)) > 0.5;
  const [a, b] = across ? [l, w] : [w, l];
  return { x0: t.x - a / 2, x1: t.x + a / 2, z0: t.z - b / 2, z1: t.z + b / 2 };
}

/** Where each street's road ends. */
export const KERB: Record<Street, number> = { hoops: 13.5, gym: 13.5, field: 12 };
const IRON = "#2b3038", CREAM = "#f3e6cc", WOOD = "#b88a58", BLACK = "#1d1f26", STEEL = "#c9cdd2", ORANGE = "#e8803a";
const Y = new THREE.Vector3(0, 1, 0);

type Add = (g: THREE.BufferGeometry, c: string | THREE.Color, x: number, y: number, z: number, o?: { glow?: THREE.Color }, m?: THREE.Matrix4, gloss?: number) => void;
/** A side view (z along the car, y up) given thickness across it, its edges rounded by `round`. */
function side(draw: (s: THREE.Shape) => void, wide: number, round: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  draw(shape);
  const g = new THREE.ExtrudeGeometry(shape, { depth: wide - round * 2, curveSegments: 4, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 1 });
  return g.translate(0, 0, -(wide - round * 2) / 2).rotateY(-Math.PI / 2);
}
/**
 * One small city car, nobody's make, round like a pebble: its flanks swell and close toward nose and tail, a glass cabin narrower at the top under a
 * roof in its own colour (or cream), fat arches, round lamps. Its nose is toward -z.
 */
function car(add: Add, color: string): void {
  const paint = col(color), dark = paint.clone().multiplyScalar(0.5), GLASS = "#3f6f96", top = color === "#e8735a" || color === "#35b0a8" ? col(CREAM) : paint;
  const [PAINT, PANE] = [0.5, 1];
  add(loft([[-6.3, 1.7, 1.2, 2.2], [-6.05, 2.35, 0.95, 2.6], [-5.2, 2.75, 0.85, 2.95], [-3.9, 2.95, 0.85, 3.2], [-2.2, 3, 0.85, 3.35], [2.5, 3, 0.85, 3.4], [4.3, 2.9, 0.85, 3.3], [5.6, 2.65, 0.95, 3], [6.15, 2.25, 1.1, 2.6], [6.35, 1.7, 1.3, 2.2]], 0.4, 9, 0.1), paint, 0, 0, 0, undefined, undefined, PAINT);
  // The cabin, all glass; its roof; the posts between the panes.
  add(loft([[-2.75, 2.1, 3.2, 3.35], [-1.5, 2.42, 3.1, 4.55], [-0.4, 2.5, 3.1, 5.05], [2.4, 2.5, 3.1, 5.05], [3.9, 2.4, 3.1, 4.5], [5, 2.1, 3.2, 3.35]], 0.42, 7, 0.2), GLASS, 0, 0, 0, undefined, undefined, PANE);
  add(loft([[-1.15, 1.7, 4.66, 4.8], [-0.55, 2.02, 4.62, 5.18], [2.5, 2.02, 4.62, 5.2], [3.35, 1.7, 4.62, 4.8]], 0.5, 6, 0.1), top, 0, 0, 0, undefined, undefined, PAINT);
  for (const s of [-1, 1]) {
    const rod = (z0: number, y0: number, z1: number, y1: number, x0: number, x1: number, r: number) => {
      const d = new THREE.Vector3(s * (x1 - x0), y1 - y0, z1 - z0), long = d.length();
      add(new THREE.CylinderGeometry(r, r, long, 4, 1, true), top, (s * (x0 + x1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2, undefined, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())), PAINT);
    };
    rod(-2.45, 3.3, -0.95, 4.8, 2.22, 1.86, 0.13);
    rod(1.15, 3.3, 1.15, 4.8, 2.5, 2.06, 0.14);
    rod(4.6, 3.3, 3.2, 4.75, 2.2, 1.84, 0.17);
    // A bright line along the waist, a handle, the darker foot between the wheels.
    add(new THREE.BoxGeometry(0.08, 0.1, 7.2), STEEL, s * 2.94, 2.86, 0.4, undefined, undefined, 0.9);
    add(new THREE.BoxGeometry(0.08, 0.12, 0.6), STEEL, s * 2.98, 2.55, 1.9, undefined, undefined, 0.9);
    add(new THREE.BoxGeometry(0.12, 0.45, 4.4), dark, s * 2.97, 1.1, 0, undefined, undefined, 0.3);
    // (Only the outer face of a wheel is ever seen.)
    const face = (r: number, n: number, c: string, out: number, z: number, gloss: number) => add(new THREE.CircleGeometry(r, n).rotateY((s * Math.PI) / 2), c, s * (2.62 + out), 1.28, z, undefined, undefined, gloss);
    for (const z of [-3.9, 3.9]) {
      face(1.62, 12, "#14161c", 0.36, z, 0);
      add(new THREE.TorusGeometry(1.6, 0.2, 3, 9, Math.PI).rotateY(Math.PI / 2), paint, s * 2.9, 1.2, z, undefined, undefined, PAINT);
      add(new THREE.TorusGeometry(0.98, 0.32, 3, 13).rotateY(Math.PI / 2), BLACK, s * 2.86, 1.28, z);
      face(0.86, 10, CREAM, 0.4, z, 0.3);
      face(0.56, 8, STEEL, 0.44, z, 0.95);
    }
    // Round lamps in a chrome ring, a red one behind, a mirror.
    add(new THREE.CylinderGeometry(0.62, 0.7, 0.4, 9, 1, true).rotateX(Math.PI / 2), STEEL, s * 1.72, 2.3, -5.98, undefined, undefined, 0.9);
    add(new THREE.CircleGeometry(0.62, 10).rotateY(Math.PI), "#fff6d6", s * 1.72, 2.3, -6.17, { glow: new THREE.Color(2.4, 2.1, 1.3) }, undefined, 0.5);
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 7).rotateX(Math.PI / 2), "#e2483a", s * 1.78, 2.3, 6.12, { glow: new THREE.Color(1.9, 0.2, 0.12) }, undefined, 0.6);
    // (No farther out than the arches: one sliding along the side caught on it.)
    add(new THREE.IcosahedronGeometry(0.4, 0), top, s * 2.74, 3.72, -1.9, undefined, new THREE.Matrix4().makeScale(0.8, 0.9, 0.6), PAINT);
  }
  // The floor, the bumpers with their curve, a mouth and the plate.
  add(new THREE.BoxGeometry(4.4, 0.5, 11), "#23262e", 0, 1.1, 0);
  for (const s of [-1, 1]) add(loft([[-0.34, 1.9, -0.18, 0.18], [0, 2.55, -0.28, 0.28], [0.34, 2.75, -0.2, 0.2]].map(([z, w, f, t]) => [s > 0 ? -z! : z!, w!, f!, t!] as const).sort((p, q) => p[0] - q[0]), 0.6, 6), "#c3ccd6", 0, 1.25, s * 6.1, undefined, undefined, 0.85);
  add(new THREE.BoxGeometry(1.5, 0.36, 0.16), BLACK, 0, 1.95, -6.28, undefined, undefined, 0.5);
  add(new THREE.BoxGeometry(1.5, 0.5, 0.1), CREAM, 0, 1.85, 6.4);
}

/** Everything of one street, a piece between two rests. */
/** Those of them that let the street through when close before the camera (whole.ts). */
export const parkedOn = (street: Street) => FRONT[street].filter((t) => t.kind === "car" || t.kind === "cart").map(footOf);

export async function streetFront(k: Kit, street: Street, rest: () => Promise<void> | void = () => undefined): Promise<void> {
  for (const t of FRONT[street]) {
    await rest();
    one(k, t, street);
  }
}

export function one(k: Kit, t: Thing, street: Street): void {
  const turn = new THREE.Matrix4().makeRotationY(t.turn ?? 0);
  // (On the road it stands on the road, on a pavement half a foot up.)
  const ground = Math.abs(t.x) > KERB[street] ? 0.5 : 0;
  const home = new THREE.Matrix4().makeTranslation(t.x, ground, t.z).multiply(turn);
  const add: Add = (g, c, x, y, z, o, m, gloss = c === STEEL ? 0.9 : 0) => {
    const local = new THREE.Matrix4().makeTranslation(x, y, z);
    if (m) local.multiply(m);
    const paint = typeof c === "string" ? col(c) : c, at = home.clone().multiply(local);
    if (gloss && k.S) k.S.add(g, paint, at, o, gloss);
    else k.T.add(g, paint, at, o);
  };
  const block = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z);
  const soft = (w: number, h: number, d: number, c: string | THREE.Color, x: number, y: number, z: number, r = 0.2) => add(chunk(w, h, d, r), c, x, y, z);
  const rod = (a: [number, number, number], b: [number, number, number], r: number, c: string, sides = 6, capped = false) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = d.length();
    add(new THREE.CylinderGeometry(r, r, long, sides, 1, !capped), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, undefined, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())));
  };
  /** A wheel or a plate standing, its axle along x. */
  const wheel = (r: number, w: number, c: string, x: number, y: number, z: number, sides = 14) => add(new THREE.CylinderGeometry(r, r, w, sides).rotateZ(Math.PI / 2), c, x, y, z);
  const ball = (r: number, c: string, x: number, y: number, z: number) => add(new THREE.IcosahedronGeometry(r, r > 0.4 ? 1 : 0), c, x, y, z);
  /** A striped umbrella on its pole, high enough to walk under. */
  const umbrella = (x: number, z: number, r: number, high: number, c: string) => {
    rod([x, 0, z], [x, high + 0.6, z], 0.12, STEEL);
    for (let i = 0; i < 8; i++) add(new THREE.ConeGeometry(r, 1.7, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? CREAM : c, x, high, z);
    ball(0.22, c, x, high + 1, z);
  };
  const shade = (h: number) => {
    const f = footOf(t);
    k.block({ ...f, y0: ground, y1: ground + h });
  };

  if (t.kind === "planter") {
    // A wooden box as big as the gap, dark soil, a bush in it.
    const [w, l] = t.size!;
    soft(w, 1.3, l, WOOD, 0, 0.65, 0, 0.12);
    block(w - 0.3, 0.1, l - 0.3, BLACK, 0, 1.33, 0);
    const n = Math.max(1, Math.round(Math.max(w, l) / Math.min(w, l)));
    const r = Math.min(w, l) * 0.46;
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) / n - 0.5;
      ball(r, i % 2 ? "#3f8f4e" : "#2f7a45", w >= l ? at * w : 0, 1.35 + r * 0.6, w >= l ? 0 : at * l);
    }
    shade(2.2);
  } else if (t.kind === "car") {
    car(add, t.color!);
    shade(4.4);
  } else if (t.kind === "cart") {
    const c = t.color!;
    add(chunk(3.4, 2.2, 5.6, 0.45), c, 0, 2.4, 0, undefined, undefined, 0.55);
    add(chunk(3.8, 0.3, 6, 0.1), "#c9cdd2", 0, 3.65, 0, undefined, undefined, 0.85);
    // A skirt of cream scallops round it, big wheels with a hub.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) add(new THREE.CircleGeometry(0.56, 4, Math.PI, Math.PI).rotateY((s * Math.PI) / 2), CREAM, s * 1.76, 3.45, -2.24 + i * 1.12);
      add(new THREE.TorusGeometry(0.95, 0.15, 3, 10).rotateY(Math.PI / 2), BLACK, s * 1.88, 1.1, -1.6);
      add(new THREE.CircleGeometry(0.88, 10).rotateY((s * Math.PI) / 2), CREAM, s * 1.87, 1.1, -1.6);
      add(new THREE.CircleGeometry(0.3, 6).rotateY((s * Math.PI) / 2), STEEL, s * 1.93, 1.1, -1.6);
      rod([s * 1.2, 0, 2.2], [s * 1.2, 1.4, 2.2], 0.12, IRON);
    }
    rod([-1.5, 3.5, 3.1], [1.5, 3.5, 3.1], 0.1, IRON);
    // What it sells, as big as an arm: a hot dog on the counter with its line of mustard; beside it the two bottles and a stack of cups.
    const long = (r: number, l: number, col_: string, x: number, y: number, gloss = 0) => add(new THREE.CapsuleGeometry(r, l, 1, 6).rotateX(Math.PI / 2), col_, x, y, -0.95, undefined, undefined, gloss);
    long(0.4, 2.3, "#e0a558", -0.36, 4.2);
    long(0.4, 2.3, "#d99a4c", 0.36, 4.2);
    long(0.3, 3, "#c4452f", 0, 4.52, 0.5);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.14, 0.1, 0.7), "#f6c531", 0, 4.83, -2.1 + i * 0.57, undefined, new THREE.Matrix4().makeRotationY(i % 2 ? 0.75 : -0.75));
    for (const [x, d] of [[-0.95, "#c8352b"], [-0.35, "#f6c531"]] as const) {
      add(new THREE.CylinderGeometry(0.17, 0.23, 0.85, 6, 1, true), d, x, 4.2, 1.9);
      add(new THREE.ConeGeometry(0.17, 0.4, 6, 1, true), d, x, 4.8, 1.9);
    }
    add(new THREE.CylinderGeometry(0.25, 0.19, 1, 7), CREAM, 0.7, 4.3, 1.9);
    umbrella(0, 0.4, 4.2, 8.6, t.top ?? c);
    for (const x of [-2.3, 0, 2.3]) add(new THREE.IcosahedronGeometry(0.26, 0), "#ffe9b0", x, 7.45, 0.4 + (x ? 0 : 2.3), { glow: new THREE.Color(5, 3.6, 1.7) });
    shade(3.8);
  } else if (t.kind === "table") {
    add(new THREE.CylinderGeometry(1.5, 1.5, 0.18, 14), CREAM, 0, 2.6, 0);
    rod([0, 0, 0], [0, 2.6, 0], 0.16, IRON);
    add(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 10), IRON, 0, 0.07, 0);
    for (const s of [-1, 1]) {
      const z = s * 2.6;
      block(1.6, 0.18, 1.5, t.color!, 0, 1.6, z);
      block(1.6, 1.5, 0.16, t.color!, 0, 2.6, z + s * 0.72);
      for (const dx of [-0.7, 0.7]) for (const dz of [-0.6, 0.6]) rod([dx, 0, z + dz], [dx, 1.6, z + dz], 0.07, IRON);
    }
    for (const [x, z, c] of [[-0.5, -0.3, ORANGE], [0.55, 0.35, "#c8503f"]] as const) rod([x, 2.7, z], [x, 3.25, z], 0.2, c, 8, true);
    umbrella(0, 0, 3.6, 8.2, t.color!);
    shade(2.7);
  } else if (t.kind === "hoop") {
    // A goal on wheels, wheeled out onto the road.
    soft(3.4, 1, 4, BLACK, 0, 0.6, 0, 0.3);
    for (const s of [-1, 1]) wheel(0.5, 0.4, IRON, s * 1.5, 0.5, 1.9, 10);
    rod([0, 1, 0.6], [0, 9, -0.6], 0.3, IRON, 8);
    block(5.6, 3.4, 0.22, "#f4f4f0", 0, 10, -1);
    block(5.9, 0.22, 0.3, "#c8503f", 0, 11.75, -1);
    block(5.9, 0.22, 0.3, "#c8503f", 0, 8.25, -1);
    for (const s of [-1, 1]) block(0.22, 3.6, 0.3, "#c8503f", s * 2.85, 10, -1);
    block(2.3, 0.18, 0.06, "#e8532a", 0, 10.7, -1.14);
    for (const s of [-1, 1]) block(0.18, 1.7, 0.06, "#e8532a", s * 1.06, 9.9, -1.14);
    block(2.3, 0.18, 0.06, "#e8532a", 0, 9.1, -1.14);
    soft(5.9, 0.5, 0.45, "#27324f", 0, 8.2, -1.02, 0.2);
    add(new THREE.TorusGeometry(0.9, 0.11, 5, 14).rotateX(Math.PI / 2), "#e8532a", 0, 9, -2.05);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rod([Math.sin(a) * 0.9, 9, -2.05 + Math.cos(a) * 0.9], [Math.sin(a) * 0.5, 7.7, -2.05 + Math.cos(a) * 0.5], 0.035, "#f4f4f0", 4);
    }
    for (const [x, z] of [[-1.2, 1.2], [0.9, 2.6]] as const) ball(0.45, ORANGE, x, 1.55, z - 1.4);
    shade(1.2);
  } else if (t.kind === "tyres") {
    const lay = (x: number, y: number, z: number) => add(new THREE.TorusGeometry(1.2, 0.55, 6, 12).rotateX(Math.PI / 2), BLACK, x, y, z);
    for (let i = 0; i < 3; i++) lay((i % 2) * 0.2 - 0.1, 0.55 + i * 1.1, 0);
    add(new THREE.TorusGeometry(1.15, 0.5, 6, 12).rotateY(0.3), BLACK, -0.1, 1.65, -1.9);
    block(0.3, 0.1, 1.4, "#f0b84a", 0, 3.4, 0);
    shade(3.3);
  } else if (t.kind === "plyo") {
    [["#c8503f", 2.9, 2.6, -1.9], ["#1f8f95", 2.6, 2.0, 0.9], ["#f0b84a", 2.2, 1.3, 2.9]].forEach(([c, w, h, z]) => {
      soft(w as number, h as number, 1.9, c as string, 0, (h as number) / 2, z as number, 0.15);
      block((w as number) * 0.5, 0.2, 1.95, CREAM, 0, (h as number) * 0.6, z as number);
    });
    for (const [z, c] of [[-1.9, "#2e8b57"], [0.9, ORANGE]] as const) ball(0.55, c, 0, z < 0 ? 3.15 : 2.55, z);
    shade(2.6);
  } else if (t.kind === "weights") {
    // A bench with its bar across, and a rack of round weights behind it: pale steel that catches the light, plates and bells in color
    // (black iron in the gym's shade was one dark shape).
    const METAL = "#aeb9c8";
    const steel = (a: [number, number, number], b: [number, number, number], r: number) => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = d.length();
      add(new THREE.CylinderGeometry(r, r, long, 6, 1, true), METAL, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, undefined, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())), 0.9);
    };
    soft(1.6, 0.5, 4.6, "#e2483a", 0, 1.9, -1.4, 0.15);
    block(1.65, 0.1, 4.65, CREAM, 0, 1.68, -1.4);
    for (const z of [-3.3, 0.5]) add(new THREE.BoxGeometry(1.2, 1.7, 0.35), METAL, 0, 0.85, z, undefined, undefined, 0.8);
    for (const x of [-1.5, 1.5]) steel([x, 0, -3.4], [x, 4, -3.4], 0.16);
    // (The bar and its plates belong to who trains here: street-scenes.ts.)
    // (Low: who comes along the street sees the bench and the press over it.)
    for (const x of [-1.8, 1.8]) steel([x, 0, 3], [x, 1.8, 3], 0.14);
    for (const y of [0.3, 1.2]) {
      steel([-1.8, y, 3], [1.8, y, 3], 0.1);
      for (let i = 0; i < 3; i++) {
        const c = ["#e2483a", "#f2b632", "#2fb3a8"][(i + (y > 1 ? 1 : 0)) % 3]!;
        add(new THREE.IcosahedronGeometry(0.5, 1), c, -1.1 + i * 1.1, y + 0.5, 3, undefined, undefined, 0.7);
        add(new THREE.TorusGeometry(0.28, 0.08, 4, 8), METAL, -1.1 + i * 1.1, y + 1.05, 3, undefined, undefined, 0.9);
      }
    }
    shade(2.2);
  } else if (t.kind === "crates") {
    const fill = ["#e8803a", "#c8503f", "#7aa83e", "#e0c03a"];
    let n = 0;
    for (const [z, y] of [[-1.9, 0], [0.3, 0], [2.4, 0], [-0.8, 1.6], [1.3, 1.6]] as const) {
      const c = fill[n++ % 4]!;
      soft(2.8, 1.5, 1.95, t.color!, 0, y + 0.75, z, 0.08);
      block(2.9, 0.18, 2.02, IRON, 0, y + 0.75, z);
      // (Heaped with fruit: only the ones on top show.)
      if (y || z > 2) for (let i = 0; i < 6; i++) ball(0.38, c, -0.8 + (i % 3) * 0.8, y + 1.65, z - 0.4 + Math.floor(i / 3) * 0.8);
    }
    shade(3.2);
  } else if (t.kind === "bikes") {
    [["#c8503f", -2.9], ["#1f8f95", 0], ["#f0b84a", 2.9]].forEach(([c, z]) => bike(rod, wheel, z as number, c as string));
    // The hoop of iron they stand against.
    for (const z of [-4.3, 4.3]) rod([-1.5, 0, z], [-1.5, 2.4, z], 0.12, STEEL);
    rod([-1.5, 2.4, -4.3], [-1.5, 2.4, 4.3], 0.12, STEEL);
  } else if (t.kind === "dummies") {
    for (const x of [-1.05, 1.05]) rod([x, 0.2, -4.4], [x, 0.2, 4.4], 0.2, IRON);
    for (const z of [-4.4, 4.4]) rod([-1.05, 0.2, z], [1.05, 0.2, z], 0.2, IRON);
    for (const [z, c] of [[-3.2, "#c8503f"], [0, "#27324f"], [3.2, "#c8503f"]] as const) {
      add(new THREE.CylinderGeometry(1.1, 1.25, 0.6, 12), BLACK, 0, 0.3, z);
      add(new THREE.CylinderGeometry(0.85, 0.95, 4, 12, 1, true), c, 0, 2.6, z);
      add(new THREE.SphereGeometry(0.85, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 4.6, z);
      add(new THREE.CylinderGeometry(0.93, 0.93, 0.6, 12), "#f0b84a", 0, 3.3, z);
      // Seams round it, a strip of stitching down the street side, a strap to drag it by, a taped patch, the dirt of the field low down.
      const worn = col(c).multiplyScalar(0.55), scuff = col(c).lerp(col(CREAM), 0.45);
      for (const [y, r] of [[1.25, 0.96], [2.95, 0.93], [3.65, 0.93], [4.55, 0.87]] as const) add(new THREE.CylinderGeometry(r, r, 0.09, 12, 1, true), worn, 0, y, z);
      // (Both of the sides one sees: toward the road, and toward where one comes from.)
      for (const [dx, dz, turn] of [[1, 0, Math.PI / 2], [0, 1, 0]] as const) {
        const on = (w: number, h: number, c2: string | THREE.Color, along: number, y: number, out: number) => add(new THREE.PlaneGeometry(w, h), c2, dx * out + dz * along, y, z + dz * out - dx * along, undefined, new THREE.Matrix4().makeRotationY(turn));
        on(0.07, 1.7, worn, 0, 2.05, 0.955);
        for (let i = 0; i < 6; i++) on(0.24, 0.06, CREAM, 0, 1.4 + i * 0.27, 0.962);
        on(0.62, 0.42, "#8d97a5", dx ? 0.18 : -0.18, z > 0 ? 2.45 : 1.85, 0.955);
        on(0.34, 0.15, scuff, dx ? -0.2 : 0.2, 2.3 + (z % 2) * 0.2, 0.952);
        on(0.5, 0.26, "#7d6a4c", z ? 0.2 : -0.2, 0.8, 0.94);
        on(0.28, 0.14, "#7d6a4c", z ? -0.35 : 0.35, 0.98, 0.945);
      }
      add(new THREE.TorusGeometry(0.32, 0.09, 4, 8, Math.PI), BLACK, 0, 5.4, z);
    }
    shade(4.8);
  } else if (t.kind === "drinks") {
    // A long table with a cloth, two big coolers of water with taps, cups in a row.
    block(2.4, 0.2, 6, CREAM, 0, 2.7, 0);
    block(2.45, 1.1, 6.05, "#27324f", 0, 2.1, 0);
    for (const x of [-0.9, 0.9]) for (const z of [-2.7, 2.7]) rod([x, 0, z], [x, 1.6, z], 0.1, IRON);
    for (const [z, c] of [[-1.9, "#f07a28"], [0.2, "#f07a28"]] as const) {
      add(new THREE.CylinderGeometry(0.8, 0.8, 1.9, 12, 1, true), c, 0, 3.75, z, undefined, undefined, 0.6);
      add(new THREE.CylinderGeometry(0.84, 0.84, 0.25, 12), CREAM, 0, 4.8, z);
      block(0.35, 0.25, 0.25, IRON, -0.9, 3.2, z);
    }
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.19, 0.14, 0.45, 7), "#f4f4f0", -0.4 + (i % 2) * 0.55, 3.03, 1.6 + Math.floor(i / 2) * 0.5);
    shade(2.8);
  }
}

/** A bike standing along z at its own place in the row. */
function bike(rod: (a: [number, number, number], b: [number, number, number], r: number, c: string, sides?: number) => void, wheel: (r: number, w: number, c: string, x: number, y: number, z: number, sides?: number) => void, z: number, paint: string): void {
  // (Seen from the street, side on: it stands across the row, its wheels along x.)
  const P = (along: number, y: number): [number, number, number] => [along - 0.6, y, z];
  for (const a of [-0.55, 1.75]) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const [p, q] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      rod(P(a + Math.cos(p) * 0.95, 0.95 + Math.sin(p) * 0.95), P(a + Math.cos(q) * 0.95, 0.95 + Math.sin(q) * 0.95), 0.09, BLACK, 4);
    }
    wheel(0.12, 0.2, STEEL, a - 0.6, 0.95, z, 6);
  }
  const pedal = P(0.55, 0.9), seat = P(0.15, 2.3), head = P(1.45, 2.4);
  for (const [a, b] of [[P(-0.55, 0.95), pedal], [pedal, seat], [pedal, head], [seat, head], [P(-0.55, 0.95), seat], [head, P(1.75, 0.95)], [head, P(1.35, 2.85)]] as const) rod(a, b, 0.08, paint);
  rod([0.75, 2.85, z - 0.45], [0.75, 2.85, z + 0.45], 0.09, IRON);
  rod(P(-0.1, 2.42), P(0.5, 2.42), 0.14, BLACK);
}

/** Chalk on the near road, painted into the ground (feet): no shapes at all. */
export function chalkFront(c: C2, street: Street): void {
  c.save();
  c.lineWidth = 0.3;
  c.lineCap = "round";
  c.lineJoin = "round";
  const inks = ["rgba(250,244,226,0.9)", "rgba(255,206,110,0.9)", "rgba(150,226,218,0.9)", "rgba(245,150,130,0.9)"];
  const ink = (i: number) => (c.strokeStyle = c.fillStyle = inks[i % 4]!);
  const path = (...pts: [number, number][]) => {
    c.beginPath();
    pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
    c.stroke();
  };
  const ring = (x: number, z: number, r: number) => {
    c.beginPath();
    c.arc(x, z, r, 0, Math.PI * 2);
    c.stroke();
  };
  const sun = (x: number, z: number, r: number) => {
    ring(x, z, r);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      path([x + Math.cos(a) * r * 1.35, z + Math.sin(a) * r * 1.35], [x + Math.cos(a) * r * 1.9, z + Math.sin(a) * r * 1.9]);
    }
  };
  const star = (x: number, z: number, r: number) => path(...Array.from({ length: 6 }, (_, i): [number, number] => [x + Math.sin((i * 4 * Math.PI) / 5) * r, z - Math.cos((i * 4 * Math.PI) / 5) * r]));
  /** Hopscotch, one and two by turns, walked away from whoever comes. */
  const hop = (x: number, z: number) => {
    let at = z;
    for (const [i, two] of [false, false, true, false, true, false].entries()) {
      ink(i);
      for (const dx of two ? [-1.3, 1.3] : [0]) c.strokeRect(x + dx - 1.2, at - 2.4, 2.4, 2.4);
      at -= 2.5;
    }
    ink(1);
    ring(x, at - 1.4, 1.5);
  };
  if (street === "hoops") {
    hop(4.4, 22);
    // A big ball in its ring, painted on the road just behind where one arrives, worn so he stays the clearest.
    c.save();
    c.globalAlpha = 0.62;
    middle(c, -2.6, 22.5, 4.6);
    c.restore();
    ink(0);
    ring(-4, 6, 3.4);
    path([-4, 2.6], [-4, 9.4]);
    ink(3);
    star(-1, 15, 2);
    ink(1);
    sun(9, 18, 1.4);
  } else if (street === "gym") {
    // Half a court worn into the road behind where one arrives: the key, its circle and the arc round them.
    ink(0);
    c.lineWidth = 0.55;
    c.strokeRect(-7.5, 17.5, 8, 11);
    ring(-3.5, 17.5, 4);
    path([-11.6, 28.5], [4.6, 28.5]);
    c.beginPath();
    c.arc(-3.5, 28.5, 12.6, Math.PI, Math.PI * 2);
    c.stroke();
    // The sky lying low on the road along the Old Gym's side, where it stands in its own shade.
    for (const [z, r] of [[-10, 9], [-30, 13], [-55, 11]] as const) {
      const g = c.createRadialGradient(10.5, z, 0, 10.5, z, r);
      g.addColorStop(0, "rgba(150,196,244,0.3)");
      g.addColorStop(1, "rgba(150,196,244,0)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(10.5, z, 3.6, r, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.lineWidth = 0.3;
    // A ladder for quick feet.
    ink(1);
    for (let z = 4; z >= -12; z -= 2) path([3, z], [6.4, z]);
    path([3, 4], [3, -12]);
    path([6.4, 4], [6.4, -12]);
    ink(2);
    ring(1, -20, 2.6);
    ink(3);
    star(7, 16, 1.8);
  } else {
    // A play drawn big: our crosses, their rings, and where each one runs.
    for (const x of [-5, -1.5, 2, 5.5]) {
      ink(0);
      path([x - 0.9, 16.1], [x + 0.9, 17.9]);
      path([x + 0.9, 16.1], [x - 0.9, 17.9]);
      ink(3);
      ring(x, 11, 1.1);
    }
    ink(1);
    path([-5, 15], [-5, 6], [-1, 0]);
    path([-2.2, 0.2], [-1, 0], [-1.2, 1.4]);
    path([5.5, 15], [5.5, 4]);
    path([4.6, 5.2], [5.5, 4], [6.4, 5.2]);
    ink(2);
    sun(-8, 22, 1.4);
  }
  c.restore();
}
