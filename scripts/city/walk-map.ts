/**
 * City · walking, the first step (a trial: one street, nothing in the app). Where one can stand on Coral Street between the corner the
 * picture is taken from and the tram stop, what holds one back, how a thumb becomes a step, and where the camera stands behind.
 * Pure: no drawing, no page. Feet; x across the street, the sea toward -z; a heading of 0 looks toward +z, PI toward the sea.
 */
export type Box2 = { x0: number; x1: number; z0: number; z1: number; name: string };
export type Post = { x: number; z: number; r: number; name: string };
/** A place to walk in: how far it goes, and what stands in it. */
export type Ground = { bounds: { x0: number; x1: number; z0: number; z1: number }; boxes: readonly Box2[]; posts: readonly Post[] };

/** Half a body. */
export const BODY = 0.95;
/** The street as far as one may go: the shop fronts on the left, the court's fence on the right, the tram stop's kerb, the top of the street. */
export const BOUNDS = { x0: -24, x1: 25.6, z0: -72.4, z1: 39.3 };
/** Things one walks round. (What hangs on a wall, the barber's pole, holds nobody.) */
export const BOXES: readonly Box2[] = [
  { name: "Lou's stand", x0: 14, x1: 26, z0: -5.2, z1: 7.2 },
  { name: "Lou's board", x0: 11.5, x1: 14, z0: 8.8, z1: 10 },
  { name: "the game board", x0: -19.5, x1: -16.3, z0: 2.3, z1: 3.6 },
  { name: "the barber's bench", x0: -23.6, x1: -21.5, z0: -53.2, z1: -46.8 },
  { name: "the bench", x0: -14.6, x1: -12.6, z0: -25.2, z1: -18.8 },
  { name: "the green box", x0: -13.8, x1: -12.2, z0: -12.6, z1: -11 },
  { name: "the busker's crate", x0: -15.8, x1: -14.2, z0: -61.5, z1: -59.9 },
  { name: "a planter", x0: -24, x1: -22.4, z0: 5.5, z1: 7.7 },
  { name: "a planter", x0: -24, x1: -22.4, z0: -4.5, z1: -2.3 },
  { name: "the delivery bike", x0: -11.5, x1: -9.7, z0: -39.1, z1: -33.9 },
  { name: "the scooter", x0: -11.5, x1: -10.3, z0: -10.7, z1: -7 },
  // (Taken from what stands, seen from above: CITY-WALLS.md.)
  { name: "the front at the drip shop", x0: -24, x1: -23, z0: -46, z1: -37.5 },
  { name: "the block at the far corner", x0: 21.3, x1: 25.6, z0: -72.4, z1: -67.5 },
];
export const POSTS: readonly Post[] = [
  { name: "a lamp", x: -13.2, z: 4, r: 0.5 },
  { name: "a lamp", x: 13.2, z: -46, r: 0.5 },
  { name: "the hydrant", x: -12.9, z: 14, r: 0.6 },
  { name: "the street sign", x: -13.2, z: -65, r: 0.3 },
  { name: "a palm", x: 14.6, z: -22, r: 0.9 },
  { name: "a palm", x: 14.6, z: -58, r: 0.9 },
  { name: "a palm", x: -14.6, z: -70.5, r: 0.9 },
];
/** The street, as a ground. */
export const STREET: Ground = { bounds: BOUNDS, boxes: BOXES, posts: POSTS };
/** Doors one will go through one day: the sign comes up when one stands near. */
export const DOORS: readonly { name: string; x: number; z: number }[] = [
  { name: "THE SHOE WALL", x: -24, z: 1.85 },
  { name: "DRIP SHOP", x: -24, z: -39.35 },
  { name: "FRESH CUTS", x: -24, z: -61.9 },
  // (Number 14, up the stairs: his own place, his-room.ts.)
  { name: "YOUR PLACE", x: -24, z: -22.3 },
  // (Its door is across Gull Lane, where the street ends for now: the sign comes up at the kerb.)
  { name: "PACK DAY", x: -18.5, z: -74 },
];
export const NEAR_DOOR = 7;
/** Rooms that open from the street as a screen of their own (DRIP SHOP is walked into: drip-shop.ts), and where he stands when he comes back out [x, z, heading]. */
export const ROOMS = { "THE SHOE WALL": [-22.2, 1.85, Math.PI / 2], "FRESH CUTS": [-22.2, -61.9, Math.PI / 2], "YOUR PLACE": [-22.2, -22.3, Math.PI / 2], "PACK DAY": [-18.5, -69.8, 0] } as const satisfies Record<string, readonly [number, number, number]>;
export type Room = keyof typeof ROOMS;
/** Walking at THE SHOE WALL's or FRESH CUTS' door, or off the kerb toward PACK DAY across the lane: which room he goes into. `way`: where he is heading. */
export function roomAt(x: number, z: number, way: number, pushing: boolean): Room | null {
  if (!pushing) return null;
  if (x < -21.6 && Math.abs(z - 1.85) < 2.6 && Math.sin(way) < -0.55) return "THE SHOE WALL";
  if (x < -21.6 && Math.abs(z - -61.9) < 2.6 && Math.sin(way) < -0.55) return "FRESH CUTS";
  if (x < -21.6 && Math.abs(z - -22.3) < 2.3 && Math.sin(way) < -0.55) return "YOUR PLACE";
  if (z < BOUNDS.z0 + 1.6 && x > -22 && x < -8 && Math.cos(way) < -0.55) return "PACK DAY";
  return null;
}

/** Inside the street's own walls? */
const inside = (x: number, z: number, g: Ground = STREET): boolean => x >= g.bounds.x0 + BODY && x <= g.bounds.x1 - BODY && z >= g.bounds.z0 + BODY && z <= g.bounds.z1 - BODY;
/** The middle of whatever in the street is in the way here. */
function blocker(x: number, z: number, more: readonly Post[], g: Ground = STREET): [number, number] | null {
  for (const b of g.boxes) {
    const [dx, dz] = [Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)];
    if (dx * dx + dz * dz < BODY * BODY) return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  }
  for (const p of [...g.posts, ...more]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + BODY) ** 2) return [p.x, p.z];
  return null;
}
/** May the middle of a body be here? `more` are others who stand about (people), as posts. */
export function free(x: number, z: number, more: readonly Post[] = [], g: Ground = STREET): boolean {
  if (!inside(x, z, g)) return false;
  for (const b of g.boxes) {
    // (A box with round corners, a body's half wide.)
    const [dx, dz] = [Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)];
    if (dx * dx + dz * dz < BODY * BODY) return false;
  }
  for (const p of [...g.posts, ...more]) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + BODY) ** 2) return false;
  return true;
}
/**
 * One step from (x, z) by (dx, dz), held by whatever is in the way: what can't be walked through is slid along, never stuck to.
 * Long steps are taken in pieces, so nothing thin is jumped. `keep` is his own, from one step to the next; `g` the ground (the street).
 */
export function walk(x: number, z: number, dx: number, dz: number, more: readonly Post[] = [], keep: { side: number; clear?: number } = { side: 0 }, g: Ground = STREET): [number, number] {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
  const [sx, sz] = [dx / n, dz / n];
  for (let i = 0; i < n; i++) {
    if (free(x + sx, z + sz, more, g)) {
      [x, z] = [x + sx, z + sz];
      // (Forgotten only once he has been clear of it for a few steps.)
      if ((keep.clear = (keep.clear ?? 0) + 1) > 12) keep.side = 0;
    }
    // Along a wall: the part of the step that fits (if it is a real part of it).
    else if (Math.abs(sx) > 0.25 * Math.abs(sz) && free(x + sx, z, more, g)) x += sx;
    else if (Math.abs(sz) > 0.25 * Math.abs(sx) && free(x, z + sz, more, g)) z += sz;
    else {
      // Round a post, somebody or a corner: to the side away from it, slower the more it turns him, a little back if he must.
      // Straight at the street's own walls nothing fits and he stands.
      const by = inside(x + sx, z + sz, g) ? blocker(x + sx, z + sz, more, g) : null;
      // (The way round he has started on is the way he keeps to, `keep`: else a wall on the other side sends him to and fro.)
      const side = keep.side || (by && sx * (by[1] - z) - sz * (by[0] - x) < 0 ? -1 : 1);
      let went = false;
      for (const a of by ? [0.4, 0.8, 1.2, 1.5, 1.75, 2.1, -0.4, -0.8, -1.2, -1.5, -1.75, -2.1] : [0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
        const [c, q, k] = [Math.cos(a), Math.sin(a) * side, Math.max(0.35, Math.cos(a))];
        const [rx, rz] = [(sx * c + sz * q) * k, (sz * c - sx * q) * k];
        if (!free(x + rx, z + rz, more, g)) continue;
        [x, z, went] = [x + rx, z + rz, true];
        if (by) [keep.side, keep.clear] = [a > 0 ? side : -side, 0];
        break;
      }
      if (!went) break;
    }
  }
  return [x, z];
}
/** How high the ground is: the road, or a pavement a kerb higher (the step up is taken over a foot, not at once). */
export function groundY(x: number): number {
  const k = Math.min(1, Math.max(0, (Math.abs(x) - 11.5) / 1));
  return 0.5 * k * k * (3 - 2 * k);
}
/** The door one stands at, if any. */
export function doorAt(x: number, z: number): string | null {
  for (const d of DOORS) if (Math.hypot(d.x - x, d.z - z) < NEAR_DOOR) return d.name;
  return null;
}

// ── the thumb ───────────────────────────────────────────────────────────────────────────────────────────────────────
export const STICK = { reach: 56, dead: 0.14, walk: 4.6, jog: 9.5, jogFrom: 0.72 };
/** Where the thumb is from where it came down (dots; down the screen is +y), as a push: x to the right, y up the screen, each -1..1, the length never over 1. */
export function push(dx: number, dy: number): { x: number; y: number; much: number } {
  const len = Math.hypot(dx, dy) / STICK.reach;
  if (len < STICK.dead) return { x: 0, y: 0, much: 0 };
  const much = Math.min(1, (len - STICK.dead) / (1 - STICK.dead));
  const k = much / (len * STICK.reach);
  return { x: dx * k, y: -dy * k, much };
}
/** How fast for how far the thumb is out: a walk, and past most of the way a jog (feet a second). */
export const paceOf = (much: number): number => (much <= 0 ? 0 : much < STICK.jogFrom ? STICK.walk * (0.45 + 0.55 * (much / STICK.jogFrom)) : STICK.walk + (STICK.jog - STICK.walk) * ((much - STICK.jogFrom) / (1 - STICK.jogFrom)));

// ── the camera behind him ─────────────────────────────────────────────────────────────────────────────────────────────
export const CAM = { back: 17.5, up: 6.6, side: 3.4, ahead: 60, eye: 6.4, most: (40 * Math.PI) / 180, turn: 1.6, hold: { x0: -17, x1: 24, z1: 44 } };
/** Inside something as big as a stand (with a little room round it)? */
const inStand = (x: number, z: number): boolean => BOXES.some((b) => b.x1 - b.x0 > 3 && x > b.x0 - 0.8 && x < b.x1 + 0.8 && z > b.z0 - 0.8 && z < b.z1 + 0.8);
/** The shortest way round from one heading to another. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/**
 * Which way the camera looks (as a heading; PI is down the street) for which way he goes. It never turns more than `most` off the street's
 * line, so what isn't built behind the corner stays out of the picture; walking back toward it, it looks down the street again.
 */
export const camWants = (heading: number): number => Math.PI + CAM.most * Math.sin(turnTo(Math.PI, heading));
/** The camera's heading a moment later: it swings after him slowly, and only while he moves. */
export function camTurn(yaw: number, heading: number, moving: boolean, dt: number): number {
  if (!moving) return yaw;
  const d = turnTo(yaw, camWants(heading));
  return yaw + Math.sign(d) * Math.min(Math.abs(d), CAM.turn * dt * Math.min(1, Math.abs(d) / 0.35 + 0.08));
}
/**
 * Where the camera stands and what it looks at, for where he is. (It keeps off the shop fronts: by a wall it looks along the pavement
 * from the kerb.) `back` is how far behind him: less when something stands between (camBack).
 */
export function camAt(x: number, y: number, z: number, yaw: number, back: number = CAM.back): { from: [number, number, number]; to: [number, number, number] } {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  // (To his right as the camera looks, so he stands left of the middle and the street is open before him.)
  const [rx, rz] = [-fz, fx];
  const side = CAM.side * (0.45 + 0.55 * (back / CAM.back));
  let cx = Math.min(CAM.hold.x1, Math.max(CAM.hold.x0, x - fx * back + rx * side));
  let cz = Math.min(CAM.hold.z1, z - fz * back + rz * side);
  // (Never inside a stand: it steps toward him until it is out.)
  for (let i = 0; i < 40 && inStand(cx, cz); i++) {
    const d = Math.hypot(x - cx, z - cz) || 1;
    [cx, cz] = [cx + ((x - cx) / d) * 0.5, cz + ((z - cz) / d) * 0.5];
  }
  return { from: [cx, y + CAM.up - (CAM.back - back) * 0.13, cz], to: [cx + fx * CAM.ahead - rx * 2.2, CAM.eye, cz + fz * CAM.ahead - rz * 2.2] };
}
/** How near (x, z) comes to the straight way from a to b. */
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const [dx, dz] = [bx - ax, bz - az];
  const k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * k, z - az - dz * k);
};
export const BACKS = [CAM.back, 15, 12.5, 10, 8] as const;
/**
 * How far behind him the camera may stand so that he is seen: the furthest of a few distances at which no post, palm or person stands
 * between it and him or right at the lens, and it is not inside a stand. Those beside him (within a step) are not in the way.
 */
export function camBack(x: number, y: number, z: number, yaw: number, more: readonly Post[] = []): number {
  for (const back of BACKS) {
    const [cx, , cz] = camAt(x, y, z, yaw, back).from;
    // (Up to a step short of him.)
    const len = Math.hypot(x - cx, z - cz) || 1;
    const [ex, ez] = [x + ((cx - x) / len) * 2.6, z + ((cz - z) / len) * 2.6];
    // (Not inside a stand, and not looking through one: the way to him is walked a foot at a time.)
    let through = false;
    for (let k = 0; k <= 1 && !through; k += 1 / Math.max(1, Math.ceil(len))) {
      const [px, pz] = [cx + (ex - cx) * k, cz + (ez - cz) * k];
      through = BOXES.some((b) => b.x1 - b.x0 > 3 && px > b.x0 - 0.8 && px < b.x1 + 0.8 && pz > b.z0 - 0.8 && pz < b.z1 + 0.8);
    }
    if (through) continue;
    if ([...POSTS, ...more].some((p) => Math.hypot(p.x - x, p.z - z) > 2.6 && off(p.x, p.z, cx, cz, ex, ez) < p.r + 0.7)) continue;
    return back;
  }
  // Nothing fits: near him, whoever is in the way. (camAt itself never stands inside a stand.)
  return 7.5;
}
/**
 * Somebody who walks has come into him: he is moved out of their way, as far as the street lets him. (They keep to their own round.)
 */
export function shove(x: number, z: number, walkers: readonly Post[], more: readonly Post[] = []): [number, number] {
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
/** The way he goes for a push, as the camera sees it: up the screen is where the camera looks. */
export function goes(p: { x: number; y: number }, yaw: number): number {
  const [fx, fz, rx, rz] = [Math.sin(yaw), Math.cos(yaw), -Math.cos(yaw), Math.sin(yaw)];
  return Math.atan2(fx * p.y + rx * p.x, fz * p.y + rz * p.x);
}
