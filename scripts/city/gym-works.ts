/**
 * City · Gym Street's own kind of house (Jarvis, Dec 30): a low workshop with roll-up doors, one of them up on a lit garage with tyres
 * and a car's back, and a saw-tooth roof against the sky. It stands where the tall cream house stood.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";

type V3 = [number, number, number];
export interface Works {
  night: boolean;
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, glow?: THREE.Color): void;
  /** A roll-up door's slats from a to b, `high` tall from a's height. */
  shutter(a: V3, b: V3, high: number): void;
  add(shape: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number): void;
}

/** How high its walls stand. */
export const WORKS_HIGH = 15;

/** A stretch of the front, `from` to `to` feet along it: a shut door, one rolled up, or a shop that stands there already (only the wall over it). */
export type Bay = [from: number, to: number, kind: "shut" | "open" | "shop"];

/** One front, from a to b (left to right as you face it), along one of the axes. */
export function works(k: Works, a: V3, b: V3, bays: Bay[]): void {
  const { slab, shutter, add, night } = k;
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const d = [(b[0] - a[0]) / long, (b[2] - a[2]) / long] as const, out = [-d[1], d[0]] as const;
  /** A point `u` feet along the front and `o` out of it. */
  const at = (u: number, o: number): [number, number] => [a[0] + d[0] * u + out[0] * o, a[2] + d[1] * u + out[1] * o];
  const box = (u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, glow?: THREE.Color) => {
    const [p, q] = [at(u0, o0), at(u1, o1)];
    slab(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), c, glow);
  };
  const paints = ["#2f7d86", "#b5563a", "#d6a23c"];
  for (const [i, [u, end, kind]] of bays.entries()) {
    const wide = end - u, paint = col(paints[i % 3]!), [u0, u1] = [u + 1.2, end - 1.2];
    if (kind === "shop") box(u, end, 11.6, WORKS_HIGH, 0, 0.3, paint);
    else {
    // The wall: ribbed sheet, round the door.
    for (const [x0, x1, y0, y1] of [[u, u0, 0.5, WORKS_HIGH], [u1, u + wide, 0.5, WORKS_HIGH], [u0, u1, 10.6, WORKS_HIGH]] as const) box(x0, x1, y0, y1, 0, 0.3, paint);
    for (let x = u + 0.5; x < u + wide; x += 1.1) box(x, x + 0.4, x > u0 - 0.4 && x < u1 ? 11.4 : 0.5, WORKS_HIGH - 0.3, 0.3, 0.45, paint.clone().multiplyScalar(0.75));
    // The frame and the drum it rolls on.
    for (const [x0, x1] of [[u0 - 0.5, u0], [u1, u1 + 0.5]] as const) box(x0, x1, 0.5, 10.6, 0, 0.85, col("#2b2f36"));
    box(u0 - 0.6, u1 + 0.6, 10.2, 11.4, 0, 1.3, col("#4a5058"));
    if (kind === "open") {
      // Up: a lit room, a wall of tools, tyres, the back of a car.
      const warm = new THREE.Color(1.0, 0.7, 0.4);
      box(u0, u1, 0.5, 10.2, 0, 0.1, col(night ? "#e8c890" : "#6a5646"), night ? warm : undefined);
      box(u0, u1, 8.6, 10.2, 0.05, 0.6, col("#2b2f36"));
      for (let t = 0; t < 7; t++) box(u0 + 0.6 + t * 1.3, u0 + 1.1 + t * 1.3, 6.2 - (t % 3) * 0.5, 7.8, 0.05, 0.25, col(t % 2 ? "#c8323a" : "#c9cdd2"));
      for (let t = 0; t < 4; t++) add(new THREE.TorusGeometry(1.0, 0.45, 6, 12).rotateX(Math.PI / 2), col("#17191d"), at(u0 + 1.7, 1.3)[0], 1.0 + t * 0.85, at(u0 + 1.7, 1.3)[1]);
      const c0 = u1 - 5.4;
      box(c0, c0 + 5, 1.6, 3.7, 0.1, 1.5, col("#c8323a"));
      box(c0 + 0.6, c0 + 4.4, 3.7, 5.4, 0.1, 1.0, col("#a0262e"));
      box(c0 + 1.0, c0 + 4.0, 4.0, 5.0, 1.0, 1.08, col("#9ec7d6"));
      for (const x of [c0 + 0.3, c0 + 3.7]) box(x, x + 1.0, 0.5, 1.7, 0.2, 1.4, col("#111317"));
      for (const x of [c0 + 0.25, c0 + 4.15]) box(x, x + 0.6, 2.6, 3.2, 1.5, 1.6, col("#ffb03a"), night ? new THREE.Color(5, 1.2, 0.4) : undefined);
    } else {
      const [p, q] = [at(u0, 0.12), at(u1, 0.12)];
      shutter([p[0], 0.5, p[1]], [q[0], 0.5, q[1]], 9.8);
      for (let y = 1.6; y < 10; y += 1.25) box(u0, u1, y, y + 0.14, 0.14, 0.26, col("#3a3f48"));
      box((u0 + u1) / 2 - 0.5, (u0 + u1) / 2 + 0.5, 1.4, 1.9, 0.14, 0.5, col("#f0b84a"));
    }
    }
    // A painted board over the door.
    box(u0 + 0.6, u1 - 0.6, 12.0, 14.0, 0.45, 0.65, col("#f3e6cc"));
    for (let t = 0; t < 6 && u0 + 2.4 + t * 1.15 < u1 - 0.6; t++) box(u0 + 1.6 + t * 1.15, u0 + 2.4 + t * 1.15, 12.45, 13.55, 0.65, 0.72, col(t === 2 ? "#c8423a" : "#27324f"));
    // The saw-tooth roof: a steep lit side and a long slope, one to a bay.
    const tooth = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(wide, 0), new THREE.Vector2(0, 6)]);
    const roof = new THREE.ExtrudeGeometry(tooth, { depth: 1.2, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0], 0, d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(out[0], 0, out[1])));
    const [x, z] = at(u, -0.9);
    add(roof, col("#7a4a40"), x, WORKS_HIGH + 0.6, z);
    // (Its end is sheet metal in courses, with a round vent: a bare triangle read as cardboard.)
    for (let h = 0.9; h < 5; h += 1) box(u + 0.2, u + wide * (1 - (h + 0.2) / 6), WORKS_HIGH + 0.6 + h, WORKS_HIGH + 0.82 + h, 0.3, 0.46, col("#4a2a26"));
    box(u + wide * 0.2, u + wide * 0.2 + 1.3, WORKS_HIGH + 1.7, WORKS_HIGH + 3, 0.3, 0.5, col("#e9dcc6"));
    box(u + wide * 0.2 + 0.2, u + wide * 0.2 + 1.1, WORKS_HIGH + 1.9, WORKS_HIGH + 2.8, 0.5, 0.56, col("#2b2f36"));
    box(u + 0.3, u + 0.7, WORKS_HIGH + 1.2, WORKS_HIGH + 5.2, -0.2, 0.45, col("#9ec7d6"), night ? new THREE.Color(1.6, 1.2, 0.7) : undefined);
  }
  box(-0.3, long + 0.3, WORKS_HIGH, WORKS_HIGH + 0.7, 0, 1.2, col("#2b2f36"));
}
