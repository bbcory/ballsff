/**
 * City · big things in the near half of Hoops Street, Gym Street and Field Street, which stood bare: parked cars, a cart under a
 * striped umbrella, café tables, gear for that street's game, chalk on the road. Few and large, so one sees them at once on a phone.
 * All of it goes into the street's own shapes (no new draws, no new picture), and what stands between shin and head holds him as
 * everything else does (solids.ts). Nothing stands where one comes in, on a walker's line, in the kid's plays or in a door.
 * Feet; the street runs toward -z, the kerbs are at x ±13.5.
 */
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
type Kind = "car" | "cart" | "table" | "hoop" | "tyres" | "plyo" | "weights" | "crates" | "bikes" | "dummies" | "drinks";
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
}
/** How much ground each takes (wide along x, long along z), before it is turned. */
export const FOOT: Record<Kind, [number, number]> = {
  car: [6.4, 13.4], cart: [3.6, 6.6], table: [3, 7], hoop: [6, 4], tyres: [3.6, 3.6], plyo: [3.4, 7], weights: [6.6, 8],
  crates: [3.4, 6], bikes: [4.6, 9], dummies: [2.4, 9], drinks: [2.6, 6],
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
  const [w, l] = FOOT[t.kind];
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
 * One small city car, nobody's make: a rounded nose and roof, arches over the wheels, a darker lower half, glass with the sky in it,
 * posts, bumpers, lamps and mirrors. Its nose is toward -z.
 */
function car(add: Add, color: string): void {
  const paint = col(color), dark = paint.clone().multiplyScalar(0.55), GLASS = "#5f8fb8";
  const [PAINT, PANE] = [0.5, 1];
  // The body, the wheels' arches cut out of it: a low nose, a waist at three feet.
  add(side((s) => {
    s.moveTo(-6, 0.95);
    s.lineTo(-5.55, 0.95);
    s.absarc(-3.9, 1.2, 1.65, Math.PI + 0.15, -0.15, true);
    s.lineTo(2.25, 0.95);
    s.absarc(3.9, 1.2, 1.65, Math.PI + 0.15, -0.15, true);
    s.lineTo(5.9, 0.95);
    s.quadraticCurveTo(6.4, 1.25, 6.3, 2.1);
    s.quadraticCurveTo(6.25, 2.95, 5.3, 3.0);
    s.lineTo(-2.9, 2.95);
    s.quadraticCurveTo(-6.1, 2.8, -6.35, 1.95);
    s.quadraticCurveTo(-6.45, 1.15, -6, 0.95);
  }, 6, 0.35), paint, 0, 0, 0, undefined, undefined, PAINT);
  // The cabin: low, its roof long and gently bowed.
  add(side((s) => {
    s.moveTo(-2.7, 2.85);
    s.lineTo(-1.1, 4.35);
    s.quadraticCurveTo(-0.5, 4.75, 0.9, 4.75);
    s.lineTo(2.7, 4.7);
    s.quadraticCurveTo(3.8, 4.6, 4.2, 4.1);
    s.lineTo(5.1, 2.85);
    s.lineTo(-2.7, 2.85);
  }, 5.3, 0.3), paint, 0, 0, 0, undefined, undefined, PAINT);
  // Side glass, two panes a side with the post between.
  for (const pane of [[[-2.0, 3.12], [-0.85, 4.2], [-0.35, 4.4], [0.85, 4.4], [0.85, 3.12]], [[1.25, 3.12], [1.25, 4.4], [2.75, 4.36], [3.55, 3.95], [4.15, 3.12]]] as [number, number][][])
    add(side((s) => pane.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))), 5.38, 0), GLASS, 0, 0, 0, undefined, undefined, PANE);
  // The windscreen and the back window lie on the cabin's two slopes.
  for (const [z, y, a, out] of [[-1.93, 3.62, 0.82, -1], [4.6, 3.55, -0.62, 1]] as const)
    add(new THREE.BoxGeometry(4.5, 1.6, 0.12), GLASS, 0, y + Math.abs(Math.sin(a)) * 0.04, z + out * Math.cos(a) * 0.04, undefined, new THREE.Matrix4().makeRotationX(a), PANE);
  // Two streaks of sky across each of those two panes: what says glass from across the street.
  for (const [z, y, a, out] of [[-1.93, 3.62, 0.82, -1], [4.6, 3.55, -0.62, 1]] as const) {
    const lie = (x: number, w: number) => add(new THREE.BoxGeometry(w, 1.45, 0.06), "#eaf7ff", x, y + Math.abs(Math.sin(a)) * 0.11, z + out * Math.cos(a) * 0.11, undefined, new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeRotationZ(-0.55)), 0.7);
    lie(-0.95, 0.5);
    lie(-0.15, 0.17);
  }
  for (const s of [-1, 1]) {
    // The darker lower half, between the arches.
    add(chunk(0.14, 0.8, 4.5, 0.06), dark, s * 3, 1.45, 0, undefined, undefined, 0.3);
    add(new THREE.BoxGeometry(0.06, 0.1, 0.55), STEEL, s * 3.02, 2.6, 0.9);
    // (Only the outer face of a wheel is ever seen: its sides, one cap, a disc of chrome and the axle's cap.)
    const face = (r: number, n: number, c: string, out: number, z: number, gloss: number) => add(new THREE.CircleGeometry(r, n).rotateY((s * Math.PI) / 2), c, s * (2.72 + out), 1.32, z, undefined, undefined, gloss);
    for (const z of [-3.9, 3.9]) {
      add(new THREE.TorusGeometry(1.62, 0.17, 3, 8, Math.PI).rotateY(Math.PI / 2), dark, s * 2.98, 1.2, z, undefined, undefined, 0.3);
      add(new THREE.CylinderGeometry(1.34, 1.34, 0.8, 14, 1, true).rotateZ(Math.PI / 2), BLACK, s * 2.72, 1.32, z);
      face(1.34, 14, BLACK, 0.4, z, 0);
      face(0.82, 10, STEEL, 0.43, z, 0.95);
      face(0.24, 6, IRON, 0.45, z, 0.5);
    }
    // Lamps with their glass, and a mirror on its stalk.
    add(chunk(1.35, 0.72, 0.3, 0.14), STEEL, s * 1.95, 2.2, -6.18);
    add(chunk(1.05, 0.48, 0.3, 0.14), "#fff6d6", s * 1.95, 2.2, -6.26, { glow: new THREE.Color(2.4, 2.1, 1.3) }, undefined, 0.5);
    add(chunk(1.2, 0.7, 0.3, 0.14), "#e2483a", s * 2.1, 2.38, 6.22, { glow: new THREE.Color(1.9, 0.2, 0.12) }, undefined, 0.6);
    add(new THREE.BoxGeometry(0.45, 0.14, 0.14), dark, s * 2.75, 3.1, -2.1);
    // (No farther out than the arches: one sliding along the side caught on it.)
    add(chunk(0.42, 0.62, 0.8, 0.18), paint, s * 2.94, 3.35, -2.1, undefined, undefined, PAINT);
  }
  // The floor, the chrome bumpers, the grille and the plate.
  add(new THREE.BoxGeometry(4.4, 0.6, 11), "#23262e", 0, 1.35, 0);
  for (const s of [-1, 1]) add(chunk(5.9, 0.6, 0.7, 0.26), "#aab4bf", 0, 1.3, s * 6.15, undefined, undefined, 0.85);
  add(chunk(2.1, 0.5, 0.2, 0.08), BLACK, 0, 2.0, -6.36, undefined, undefined, 0.5);
  add(new THREE.BoxGeometry(1.7, 0.5, 0.1), CREAM, 0, 2.0, 6.34);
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

  if (t.kind === "car") {
    car(add, t.color!);
    shade(4.4);
  } else if (t.kind === "cart") {
    const c = t.color!;
    add(chunk(3.4, 2.2, 5.6, 0.25), c, 0, 2.4, 0, undefined, undefined, 0.55);
    add(chunk(3.7, 0.3, 6, 0.1), "#c9cdd2", 0, 3.65, 0, undefined, undefined, 0.85);
    block(3.5, 0.45, 5.7, CREAM, 0, 2.5, 0);
    for (const s of [-1, 1]) {
      wheel(1.05, 0.3, BLACK, s * 1.85, 1.05, -1.6);
      wheel(0.45, 0.36, STEEL, s * 1.85, 1.05, -1.6, 8);
      rod([s * 1.2, 0, 2.2], [s * 1.2, 1.4, 2.2], 0.12, IRON);
    }
    rod([-1.5, 3.5, 3], [1.5, 3.5, 3], 0.1, IRON);
    // What is for sale on top: a box of fruit and bottles.
    soft(2.4, 0.6, 1.8, WOOD, 0, 4.1, -1.6, 0.08);
    for (let i = 0; i < 6; i++) ball(0.34, i % 2 ? ORANGE : "#e0c03a", -0.8 + (i % 3) * 0.8, 4.55, -2 + Math.floor(i / 3) * 0.75);
    for (let i = 0; i < 4; i++) rod([-0.9 + i * 0.6, 3.8, 1.4], [-0.9 + i * 0.6, 4.7, 1.4], 0.2, ["#c8503f", "#2e8b57", "#f0b84a", "#1f8f95"][i]!, 6, true);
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
    const plate = (r: number, w: number, c: string, x: number) => add(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), c, x, 3.9, -3.2, undefined, undefined, 0.75);
    soft(1.6, 0.5, 4.6, "#e2483a", 0, 1.9, -1.4, 0.15);
    block(1.65, 0.1, 4.65, CREAM, 0, 1.68, -1.4);
    for (const z of [-3.3, 0.5]) add(new THREE.BoxGeometry(1.2, 1.7, 0.35), METAL, 0, 0.85, z, undefined, undefined, 0.8);
    for (const x of [-1.5, 1.5]) steel([x, 0, -3.4], [x, 4, -3.4], 0.16);
    steel([-3.1, 3.9, -3.2], [3.1, 3.9, -3.2], 0.13);
    for (const s of [-1, 1]) {
      plate(1.05, 0.42, "#f2b632", s * 2.15);
      plate(0.8, 0.36, "#2fb3a8", s * 2.6);
      plate(0.24, 0.2, METAL, s * 2.95);
    }
    for (const x of [-1.8, 1.8]) steel([x, 0, 3], [x, 3.2, 3], 0.14);
    for (const y of [1.1, 2.6]) {
      steel([-1.8, y, 3], [1.8, y, 3], 0.1);
      for (let i = 0; i < 3; i++) {
        const c = ["#e2483a", "#f2b632", "#2fb3a8"][(i + (y > 2 ? 1 : 0)) % 3]!;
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
