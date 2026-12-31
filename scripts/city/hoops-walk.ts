/**
 * City · walking on any street: the first corner's own rules for a step, for what holds him and for the camera behind him (walk-map.ts, where they
 * are explained and tested), with the street given instead of built in. And the maps of Hoops Street, from the gate to the Cage, and of Gym Street, down to the sea. Pure. Feet.
 */
import { BODY, type Box2, type Post } from "./walk-map";

export interface StreetMap {
  bounds: { x0: number; x1: number; z0: number; z1: number };
  boxes: readonly Box2[];
  posts: readonly Post[];
  /** Where the camera may stand (z1: how far behind the start; z0: how far past the far end, where only a low rail stands and open ground behind it). */
  hold: { x0: number; x1: number; z1: number; z0?: number };
  /** Where parked cars and carts stand (street-front.ts). They let the street through (ghost.ts), so the camera does not come in for them. */
  parked?: readonly { x0: number; x1: number; z0: number; z1: number }[];
  /** How high the ground is. */
  y(x: number, z: number): number;
  doors: readonly { id: "cage" | "gym" | "shore" | "sole"; name: string; x: number; z: number; r: number }[];
  /** Where one leaves it: into which street, where one stands there and which way one faces, and which way on the screen the way goes on there (x right, y up). */
  exits: readonly { from: { x0: number; x1: number; z0: number; z1: number }; to: "street" | "gym"; at: readonly [number, number, number]; on: readonly [number, number] }[];
}
/** Out of the Cage's gate the camera looks up the street along the fence, a little toward the road: up on the thumb leads away. (It looked at the gate, and the first push went into the wire.) */
export const CAGE_VIEW = -Math.PI / 6;
/** Where the camera looks when he comes out of a door of these two streets, and which way he faces. */
export const outOf = (id: "cage" | "gym" | "shore" | "sole"): { heading: number; yaw: number } => {
  const heading = id === "shore" ? 0 : id === "sole" ? Math.PI / 2 : -Math.PI / 2;
  return { heading, yaw: id === "cage" ? CAGE_VIEW : heading };
};
export function walksOn(m: StreetMap) {
  /** Inside the street's own walls? */
  const inside = (x: number, z: number): boolean => x >= m.bounds.x0 + BODY && x <= m.bounds.x1 - BODY && z >= m.bounds.z0 + BODY && z <= m.bounds.z1 - BODY;
  /** The middle of whatever in the street is in the way here. */
  function blocker(x: number, z: number, more: readonly Post[]): [number, number] | null {
    for (const b of m.boxes) {
      const [dx, dz] = [Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)];
      if (dx * dx + dz * dz < BODY * BODY) return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
    }
    for (const p of [...m.posts, ...more]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + BODY) ** 2) return [p.x, p.z];
    return null;
  }
  /** May the middle of a body be here? `more` are others who stand about (people), as posts. */
  function free(x: number, z: number, more: readonly Post[] = []): boolean {
    if (!inside(x, z)) return false;
    for (const b of m.boxes) {
      // (A box with round corners, a body's half wide.)
      const [dx, dz] = [Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)];
      if (dx * dx + dz * dz < BODY * BODY) return false;
    }
    for (const p of [...m.posts, ...more]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + BODY) ** 2) return false;
    return true;
  }
  /**
   * One step from (x, z) by (dx, dz), held by whatever is in the way: what can't be walked through is slid along, never stuck to.
   * Long steps are taken in pieces, so nothing thin is jumped. `keep` is his own, from one step to the next.
   */
  function walk(x: number, z: number, dx: number, dz: number, more: readonly Post[] = [], keep: { side: number; clear?: number } = { side: 0 }): [number, number] {
    // (A post or a person he somehow stands in does not hold him: from inside one no step was free, whichever way.)
    const under = (p: Post): boolean => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + BODY) ** 2;
    if (m.posts.some(under) || more.some(under)) return walksOn({ ...m, posts: m.posts.filter((p) => !under(p)) }).walk(x, z, dx, dz, more.filter((p) => !under(p)), keep);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
    const [sx, sz] = [dx / n, dz / n];
    for (let i = 0; i < n; i++) {
      if (free(x + sx, z + sz, more)) {
        [x, z] = [x + sx, z + sz];
        // (Forgotten only once he has been clear of it for a few steps.)
        if ((keep.clear = (keep.clear ?? 0) + 1) > 12) keep.side = 0;
      }
      // Along a wall: the part of the step that fits (if it is a real part of it).
      else if (Math.abs(sx) > 0.25 * Math.abs(sz) && free(x + sx, z, more)) x += sx;
      else if (Math.abs(sz) > 0.25 * Math.abs(sx) && free(x, z + sz, more)) z += sz;
      else {
        // Round a post, somebody or a corner: to the side away from it, slower the more it turns him, a little back if he must.
        // Straight at the street's own walls nothing fits and he stands.
        const by = inside(x + sx, z + sz) ? blocker(x + sx, z + sz, more) : null;
        // (The way round he has started on is the way he keeps to, `keep`: else a wall on the other side sends him to and fro.)
        const side = keep.side || (by && sx * (by[1] - z) - sz * (by[0] - x) < 0 ? -1 : 1);
        let went = false;
        for (const a of by ? [0.4, 0.8, 1.2, 1.5, 1.75, 2.1, -0.4, -0.8, -1.2, -1.5, -1.75, -2.1] : [0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
          const [c, q, k] = [Math.cos(a), Math.sin(a) * side, Math.max(0.35, Math.cos(a))];
          const [rx, rz] = [(sx * c + sz * q) * k, (sz * c - sx * q) * k];
          if (!free(x + rx, z + rz, more)) continue;
          [x, z, went] = [x + rx, z + rz, true];
          if (by) [keep.side, keep.clear] = [a > 0 ? side : -side, 0];
          break;
        }
        if (!went) break;
      }
    }
    return [x, z];
  }
  /** Inside something as big as a stand (with a little room round it)? */
  const parkedBox = (b: Box2): boolean => !!m.parked?.some((p) => (b.x0 + b.x1) / 2 > p.x0 - 1 && (b.x0 + b.x1) / 2 < p.x1 + 1 && (b.z0 + b.z1) / 2 > p.z0 - 1 && (b.z0 + b.z1) / 2 < p.z1 + 1);
  const inStand = (x: number, z: number): boolean => m.boxes.some((b) => b.x1 - b.x0 > 3 && !parkedBox(b) && x > b.x0 - 0.8 && x < b.x1 + 0.8 && z > b.z0 - 0.8 && z < b.z1 + 0.8);
  /** What the camera may do here (you-walk.ts). */
  const seat = {
    hold: (cx: number, cz: number): [number, number] => [Math.min(m.bounds.x1 - 1.5, m.hold.x1 - 3, Math.max(m.bounds.x0 + 1.5, m.hold.x0 - 4, cx)), Math.min(m.hold.z1, Math.max(m.hold.z0 ?? m.bounds.z0 + 1, cz))],
    tall: inStand,
    // (Poles and palms never move the camera: they thin away, ghost.ts.)
    posts: [] as readonly Post[],
  };
  /**
   * Somebody who walks has come into him: he is moved out of their way, as far as the street lets him. (They keep to their own round.)
   */
  function shove(x: number, z: number, walkers: readonly Post[], more: readonly Post[] = []): [number, number] {
    for (const w of walkers) {
      const [dx, dz, need] = [x - w.x, z - w.z, w.r + BODY];
      const d = Math.hypot(dx, dz);
      if (d >= need) continue;
      const [nx, nz] = d > 0.01 ? [dx / d, dz / d] : [1, 0];
      const [tx, tz] = [w.x + nx * (need + 0.02), w.z + nz * (need + 0.02)];
      if (free(tx, tz, more)) [x, z] = [tx, tz];
    }
    return [x, z];
  }
  return { free, walk, seat, shove, door: (x: number, z: number) => m.doors.find((d) => Math.hypot(d.x - x, d.z - z) < d.r) ?? null };
}

/** A pavement a kerb higher than the road, the step up taken over a foot. */
const kerb = (x: number) => {
  const k = Math.min(1, Math.max(0, Math.abs(x) - 13.5));
  return 0.5 * k * k * (3 - 2 * k);
};
/** The painter's ladder and his tins: there by day, gone at night, and so is its wall. */
const LADDER = { name: "the painter's ladder", x0: -24, x1: -17.6, z0: -89.8, z1: -84.4 };
export function ladderStands(yes: boolean): void {
  const boxes = HOOPS_ST.boxes as (typeof LADDER)[];
  const i = boxes.indexOf(LADDER);
  if (yes && i < 0) boxes.push(LADDER);
  else if (!yes && i >= 0) boxes.splice(i, 1);
}

/** The bin, by the lamp at the kerb. (Farther in it left no way past the student who stands at the ball rack.) */
export const BIN = { x: 15, z: -32.2 } as const;
/** From behind the gate to just past the Cage. (hoops-scene.ts builds it.) */
export const HOOPS_ST: StreetMap = {
  bounds: { x0: -32, x1: 26.8, z0: -132, z1: 34 },
  boxes: [
    // (The house fronts and the wall; between it and the cream house Gym Street is open.)
    { name: "the fronts", x0: -40, x1: -24, z0: -99, z1: 40 },
    { name: "the gate", x0: -19.1, x1: -14.9, z0: -16.1, z1: -11.9 },
    { name: "the gate", x0: 14.9, x1: 19.1, z0: -16.1, z1: -11.9 },
    // (The corner house across Gym Street.)
    { name: "the cream house", x0: -40, x1: -24, z0: -140, z1: -131.5 },
  ],
  posts: [
    { name: "a lamp", x: -15, z: 8, r: 0.6 },
    { name: "a lamp", x: 15, z: -34, r: 0.6 },
    { name: "a lamp", x: -15, z: -84, r: 0.6 },
    { name: "a palm", x: -15.5, z: -106, r: 0.9 },
    { name: "the bin", ...BIN, r: 0.8 },
    { name: "the street's names", x: -15.6, z: -127, r: 0.3 },
    { name: "the signpost", x: 8.6, z: 9, r: 0.4 },
  ],
  hold: { x0: -19, x1: 23, z1: 46, z0: -152 },
  // (Where Gym Street comes in there is no pavement on the left.)
  y: (x, z) => (x < 0 && z < -101 && z > -128 ? 0 : kerb(x)),
  // (Wide enough for the side its open gate holds him off: from straight down the street he stops 7 ft from it. doors.test.ts.)
  doors: [
    { id: "cage", name: "THE CAGE", x: 22.6, z: -90, r: 7.5 },
    { id: "sole", name: "SOLE DOCTOR", x: -21.5, z: 3.5, r: 4 },
  ],
  exits: [{ from: { x0: -33, x1: -26.5, z0: -132, z1: -98 }, to: "gym", at: [0, 27, Math.PI], on: [0, 1] }],
};
/** From the corner down to the Shore's court. */
export const GYM_ST: StreetMap = {
  bounds: { x0: -24, x1: 28, z0: -147, z1: 34 },
  boxes: [
    { name: "the Old Gym's steps", x0: 19.8, x1: 28, z0: -54.8, z1: -33.2 },
    { name: "the chalk board", x0: 22.4, x1: 26.6, z0: -21.6, z1: -18 },
    { name: "the rail", x0: -40, x1: -8, z0: -143.2, z1: -142.8 },
    { name: "the rail", x0: 8, x1: 40, z0: -143.2, z1: -142.8 },
    // (Past the houses the pavement goes on both ways, but there is nothing built to walk to.)
    { name: "the Old Gym's middle", x0: 26.4, x1: 28, z0: -56, z1: -32 },
  ],
  posts: [
    { name: "a lamp", x: -15, z: 4, r: 0.6 },
    { name: "a lamp", x: 15, z: -92, r: 0.6 },
    { name: "a lamp", x: -15, z: -118, r: 0.6 },
    { name: "a palm", x: 16.5, z: -76, r: 0.9 },
    { name: "a palm", x: -15.5, z: -74, r: 0.9 },
    { name: "a palm", x: 16.5, z: -116, r: 0.9 },
    { name: "the street's name", x: 15.6, z: 10, r: 0.3 },
    // (Two of those at the sea rail stand just so far apart that one slid in behind them and could not walk out again.)
    { name: "between those at the rail", x: 16.8, z: -142.2, r: 0.7 },
    { name: "the signpost", x: 5.3, z: -3, r: 0.4 },
  ],
  hold: { x0: -19, x1: 23, z1: 46 },
  y: (x, z) => (z < -140 ? 0 : kerb(x)),
  doors: [
    { id: "gym", name: "THE OLD GYM", x: 16.2, z: -45.8, r: 5 },
    { id: "shore", name: "THE SHORE", x: 1, z: -141.5, r: 6 },
  ],
  exits: [{ from: { x0: -24, x1: 28, z0: 31, z1: 36 }, to: "street", at: [-20, -119, Math.PI / 2], on: [1, 0] }],
};
