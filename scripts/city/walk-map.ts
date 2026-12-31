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
/** The newsstand's block and the pole of the street's own hoop beside it (corner-scene.ts builds both from these): a body gets between them with a foot to spare. */
export const NEWS = { x0: 23.5, x1: 30.5, z0: -73, z1: -68.6, /** The shelf of papers sticks out this far. */ shelf: 1.1 };
export const HOOP = { x: 20, z: -63, /** The pole stands this far behind the board. */ pole: 3.2, r: 0.3 };
/** By day the skater comes and goes along the pavement from here up the street, well clear of the newsstand: its side is the way past (he walked it, and held him there). */
export const SKATER: ["skater", number, number, number, number, "walk"] = ["skater", 17, -61, 0.12, 0.5, "walk"];
/**
 * Who waits at Lou's counter [x, z] (corner-scene.ts): Dee right at it, Renata and Moe behind her after dark, a body's room between each two. (Dee stood
 * two feet off the counter and Renata close behind: coming back from Hoops Street one ran straight into the nook between them and stayed there.)
 */
export const QUEUE = { dee: [12.8, 2], renata: [8.4, 2.6], moe: [3.6, 1.6] } as const;
/** Things one walks round. (What hangs on a wall, the barber's pole, holds nobody.) */
export const BOXES: readonly Box2[] = [
  { name: "Lou's stand", x0: 14, x1: 26, z0: -5.2, z1: 7.2 },
  { name: "Lou's board", x0: 11.5, x1: 14, z0: 8.8, z1: 10 },
  { name: "the game board", x0: -17.5, x1: -14.3, z0: 5.9, z1: 7.2 },
  { name: "the barber's bench", x0: -23.6, x1: -21.5, z0: -53.2, z1: -46.8 },
  { name: "the bench", x0: -14.6, x1: -12.6, z0: -32.7, z1: -26.3 },
  { name: "the green box", x0: -13.8, x1: -12.2, z0: -12.6, z1: -11 },
  { name: "the busker's crate", x0: -15.8, x1: -14.2, z0: -61.5, z1: -59.9 },
  { name: "a planter", x0: -24, x1: -22.4, z0: 5.5, z1: 7.7 },
  { name: "a planter", x0: -24, x1: -22.4, z0: -4.5, z1: -2.3 },
  { name: "the delivery bike", x0: -11.5, x1: -9.7, z0: -39.1, z1: -33.9 },
  { name: "the scooter", x0: -11.5, x1: -10.3, z0: -10.7, z1: -7 },
  // (Taken from what stands, seen from above: CITY-WALLS.md.)
  { name: "the front at the drip shop", x0: -24, x1: -23, z0: -46, z1: -37.5 },
  { name: "the newsstand", x0: NEWS.x0 - 0.2, x1: 25.6, z0: -72.4, z1: NEWS.z1 + NEWS.shelf },
];
export const POSTS: readonly Post[] = [
  { name: "the signpost", x: 6.9, z: 30, r: 0.4 },
  { name: "a lamp", x: -13.2, z: 4, r: 0.5 },
  { name: "a lamp", x: 13.2, z: -46, r: 0.5 },
  { name: "the hydrant", x: -12.9, z: 14, r: 0.6 },
  { name: "the street sign", x: -13.2, z: -65, r: 0.3 },
  { name: "a palm", x: 14.6, z: -22, r: 0.9 },
  { name: "a palm", x: 14.6, z: -58, r: 0.9 },
  { name: "a palm", x: -14.6, z: -49, r: 0.9 },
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
/** Nearer the fronts than this and walking at a door, he goes in. */
export const DOOR_IN = -21.6;
/** Where he stands coming out of a door on the left fronts: past the door's line, and past whatever stands at that front, by half a body. */
export const outX = (z: number): number => Math.max(DOOR_IN, ...BOXES.filter((b) => b.x0 <= BOUNDS.x0 && z > b.z0 - BODY && z < b.z1 + BODY).map((b) => b.x1 + BODY)) + BODY;
// (PACK DAY's is at the crossing, clear of the palm: right at the kerb the camera has no room behind him but looking at the shop, and the thumb up walked him into the corner.)
/** Rooms that open from the street as a screen of their own (DRIP SHOP is walked into: drip-shop.ts), and where he stands when he comes back out [x, z, heading]. */
export const ROOMS = { "THE SHOE WALL": [outX(1.85), 1.85, Math.PI / 2], "FRESH CUTS": [outX(-61.9), -61.9, Math.PI / 2], "YOUR PLACE": [outX(-22.3), -22.3, Math.PI / 2], "PACK DAY": [-12, -67.5, Math.PI / 4] } as const satisfies Record<string, readonly [number, number, number]>;
export type Room = keyof typeof ROOMS;
/** Walking at THE SHOE WALL's or FRESH CUTS' door, or off the kerb toward PACK DAY across the lane: which room he goes into. `way`: where he is heading. */
export function roomAt(x: number, z: number, way: number, pushing: boolean): Room | null {
  if (!pushing) return null;
  // (Facing it within 45 degrees; corner.ts asks for that a quarter of a second, so running along the wall is running past.)
  if (x < DOOR_IN && Math.abs(z - 1.85) < 2.6 && Math.sin(way) < -0.7) return "THE SHOE WALL";
  if (x < DOOR_IN && Math.abs(z - -61.9) < 2.6 && Math.sin(way) < -0.7) return "FRESH CUTS";
  if (x < DOOR_IN && Math.abs(z - -22.3) < 2.3 && Math.sin(way) < -0.7) return "YOUR PLACE";
  if (z < BOUNDS.z0 + 1.6 && x > -22 && x < -8 && Math.cos(way) < -0.7) return "PACK DAY";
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
/** His own from one picture to the next: `walk`'s way round, how long he has got nowhere (seconds) and from where, whether he stands against something, and how fast his legs go. */
export type Press = { side: number; clear?: number; t: number; x: number; z: number; held: boolean; legs: number; /** Where he last stood so, and whether he came back to it: then he looks further on before he goes again. */ was: [number, number]; again: boolean; /** On his way out of a corner, and the thumb's way the last time he went clear round something. */ out?: Out | undefined; went?: number | undefined };
/** Held at a way that isn't open yet (the caller puts him back): he stands, and nothing of it is remembered, or with the thumb still down he stayed stood there once it was open. */
export const waited = (k: Press): void => void Object.assign(k, pressing(), { out: undefined, went: undefined });
export const pressing = (): Press => ({ side: 0, t: 0, x: 0, z: 0, held: false, legs: 0, was: [Infinity, 0], again: false });
/** Less than this part of the way he wants, for `after` seconds: he gets nowhere. `ahead`: how far on he looks for a way out, seconds (`again`: once he has come back to within `near` feet of where he stood). `ease`: his legs run out, feet a second each second. */
export const HELD = { part: 0.15, after: 0.15, ahead: 0.4, again: 1.2, near: 2, ease: 17 / 0.12 };
/**
 * Out of a corner. Pushed slantwise into two walls at once (a stand and a fence, a board and a stand, a bench and the house fronts) he would stand
 * there for good. So he looks round him, near first, for a spot from which the same push takes him on, and goes there; then on as the thumb says.
 * Each way out leaves him further the way he pushes, so it never goes round and round; where there is none (the very end of a street) he stands.
 * Every move of it is one of `walk`'s own steps, so it goes through nothing.
 * `round`: where no spot takes him further (behind the newsstand, between it and the rail), one that takes him clear round the thing instead; once a push,
 * or he would go from one side of it to the other and back.
 */
export type Out = { path: [number, number][]; i: number; /** The thumb's way when he began. */ hx: number; hz: number };
/** `cell`: how fine he looks. `far`: how far round him. `tail`: from a spot he pushes on this far (in steps of `step`), and it must leave him `gain` further. */
const OUT = { cell: 0.5, far: 16, steps: [0.283, 0.1], tail: 6, rest: 30, near: 9, slant: 0.17, gain: 2.5, round: 4.5 };
type Step = (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => [number, number];
/** Does a step go just as it is asked, neither held nor bent? */
const goesAsAsked = (step: Step, x: number, z: number, dx: number, dz: number): boolean => {
  const [a, b] = step(x, z, dx, dz, { side: 0 });
  return Math.hypot(a - x - dx, b - z - dz) < 0.01;
};
export function wayOut(step: Step, x: number, z: number, hx: number, hz: number, round = false): Out | null {
  // (Round a thing, only out of a true corner: held both across and along. Along one flat wall he slides or stands.)
  if (round && (Math.abs(hx) < OUT.slant || Math.abs(hz) < OUT.slant || goesAsAsked(step, x, z, Math.sign(hx) * 0.3, 0) || goesAsAsked(step, x, z, 0, Math.sign(hz) * 0.3))) return null;
  const n = Math.round((round ? OUT.near : OUT.far) / OUT.cell), seen = new Set<number>([0]);
  const open: { i: number; j: number; x: number; z: number; from: number }[] = [{ i: 0, j: 0, x, z, from: -1 }];
  /** Pushed on from here, how much further the thumb's way does he end up than where he is stuck? Round: where does he come to rest, well away from it? */
  const gains = (a: number, b: number, long: number): boolean => {
    const keep = { side: 0 };
    for (let t = 0; t < (round ? OUT.rest : OUT.tail) / long; t++) {
      const [na, nb] = step(a, b, hx * long, hz * long, keep);
      const still = Math.hypot(na - a, nb - b) < 0.01;
      [a, b] = [na, nb];
      if (!round && (a - x) * hx + (b - z) * hz > OUT.gain) return true;
      if (still) break;
    }
    return round && Math.hypot(a - x, b - z) > OUT.round;
  };
  for (let q = 0; q < open.length; q++) {
    const c = open[q]!;
    // (Both at a run's steps and a walk's: round a corner the two can go different ways.)
    // (Looking for a way round, every other spot each way will do: it pushes on much further from each.)
    if ((!round || (c.i % 2 === 0 && c.j % 2 === 0)) && OUT.steps.every((long) => gains(c.x, c.z, long))) {
      const path: [number, number][] = [];
      for (let at = c; at.from >= 0; at = open[at.from]!) path.unshift([at.x, at.z]);
      return path.length ? { path, i: 0, hx, hz } : null;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [i, j] = [c.i + di, c.j + dj], key = i * 1000 + j;
      if (Math.abs(i) > n || Math.abs(j) > n || i * i + j * j > n * n || seen.has(key) || !goesAsAsked(step, c.x, c.z, di * OUT.cell, dj * OUT.cell)) continue;
      seen.add(key);
      open.push({ i, j, x: c.x + di * OUT.cell, z: c.z + dj * OUT.cell, from: q });
    }
  }
  return null;
}
/**
 * A moment of pushing one way, for every street and room: a step by `step` (`walk` with its ground), except that somebody who gets nowhere
 * stands. (In a nook the ways round send him to and fro by inches, and his legs ran for it.) Standing he looks a few steps on each picture,
 * and goes at once when they lead somewhere. Gives where he is and how fast his legs go.
 */
export function press(k: Press, x: number, z: number, heading: number, want: number, dt: number, step: (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => [number, number]): [number, number, number] {
  if (want <= 0.05 || dt <= 0) {
    if (dt > 0) [k.t, k.held, k.legs, k.was, k.out, k.went] = [0, false, 0, [Infinity, 0], undefined, undefined];
    return [x, z, k.legs];
  }
  const [sx, sz] = [Math.sin(heading) * want, Math.cos(heading) * want];
  const far = (a: number, b: number, secs: number) => Math.hypot(a - x, b - z) > HELD.part * want * secs;
  const o = k.out;
  if (o) {
    // (Till he is there, the thumb says otherwise, or somebody has stepped into the way.)
    if (Math.sin(heading) * o.hx + Math.cos(heading) * o.hz > 0.9) {
      let [a, b, left] = [x, z, want * dt];
      while (left > 1e-6 && o.i < o.path.length) {
        const [tx, tz] = o.path[o.i]!, far = Math.hypot(tx - a, tz - b), part = Math.min(left, far);
        if (far < 1e-3) {
          o.i++;
          continue;
        }
        const [nx, nz] = step(a, b, ((tx - a) / far) * part, ((tz - b) / far) * part, { side: 0 });
        if (Math.hypot(nx - a, nz - b) < part * 0.5) break;
        [a, b, left] = [nx, nz, left - part];
        if (part >= far) o.i++;
      }
      const went = Math.hypot(a - x, b - z) / dt;
      if (went > HELD.part * want) {
        if (o.i >= o.path.length) [k.out, k.side, k.t, k.held] = [undefined, 0, 0, false];
        k.legs = Math.max(went, k.legs - HELD.ease * dt);
        return [a, b, k.legs];
      }
    }
    [k.out, k.side, k.t, k.held] = [undefined, 0, 0, false];
  }
  const on = k.again ? HELD.again : HELD.ahead;
  if (k.held && far(...step(x, z, sx * on, sz * on, { side: k.side, clear: k.clear ?? 0 }), on)) [k.held, k.t] = [false, 0];
  let went = 0;
  if (!k.held) {
    if (k.t === 0) [k.x, k.z] = [x, z];
    const [nx, nz] = step(x, z, sx * dt, sz * dt, k);
    went = Math.hypot(nx - x, nz - z) / dt;
    [x, z, k.t] = [nx, nz, k.t + dt];
    if (k.t >= HELD.after - 1e-6) [k.held, k.t] = [Math.hypot(x - k.x, z - k.z) <= HELD.part * want * k.t, 0];
    if (k.held) {
      const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
      k.out = wayOut(step, x, z, hx, hz) ?? undefined;
      if (!k.out && !(k.went !== undefined && Math.cos(heading - k.went) > 0.9) && (k.out = wayOut(step, x, z, hx, hz, true) ?? undefined)) k.went = heading;
      if (k.out) k.held = false;
    }
    if (k.held) [k.again, k.was] = [Math.hypot(x - k.was[0], z - k.was[1]) < HELD.near, [x, z]];
  }
  k.legs = Math.max(went, k.legs - HELD.ease * dt);
  return [x, z, k.legs];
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
export const STICK = { reach: 56, dead: 0.08, walk: 6, run: 17 };
/** Where the thumb is from where it came down (dots; down the screen is +y), as a push: x to the right, y up the screen, each -1..1, the length never over 1. */
export function push(dx: number, dy: number): { x: number; y: number; much: number } {
  const len = Math.hypot(dx, dy) / STICK.reach;
  if (len < STICK.dead) return { x: 0, y: 0, much: 0 };
  const much = Math.min(1, (len - STICK.dead) / (1 - STICK.dead));
  const k = much / (len * STICK.reach);
  return { x: dx * k, y: -dy * k, much };
}
/** How fast for how far the thumb is out (feet a second): a walk for a small push, a run from half way. */
export const paceOf = (much: number): number => (much <= 0 ? 0 : much < 0.42 ? STICK.walk * (0.45 + 0.55 * (much / 0.42)) : much < 0.46 ? STICK.walk + (STICK.run - STICK.walk) * ((much - 0.42) / 0.04) : STICK.run);

// ── the camera behind him ─────────────────────────────────────────────────────────────────────────────────────────────
/** The camera behind him (you-walk.ts): how far and how high, and how far behind the street's start it may stand. */
export const CAM = { back: 19, up: 6.6, side: 3.4, ahead: 60, eye: 6.4, hold: { z1: 44 } };
/** Inside something as big as a stand (with a little room round it)? */
// (The game board is wide but stands no higher than his hip: the camera sees over it.)
const inStand = (x: number, z: number): boolean => BOXES.some((b) => b.x1 - b.x0 > 3 && b.name !== "the game board" && x > b.x0 - 0.8 && x < b.x1 + 0.8 && z > b.z0 - 0.8 && z < b.z1 + 0.8);
/** The shortest way round from one heading to another. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** What the camera may do on this street: inside its walls, never in a stand or through one. */
/**
 * Out of a door of Coral Street's fronts the camera looks down the street along them, a little toward the road: up on the thumb leads away. (It looked at the
 * shop: the first push took him straight back in, or into the wall.) Out of PACK DAY it looks the way he faces, over the crossing.
 */
export const OUT_VIEW = Math.PI - 0.26;
export const outView = (door: string): number => (door === "PACK DAY" ? ROOMS["PACK DAY"][2] : OUT_VIEW);
/** Where he is put down: there, or if somebody or something stands there just now the nearest place that is free. */
export function putAt(x: number, z: number, more: readonly Post[] = [], may: (x: number, z: number, more: readonly Post[]) => boolean = free): [number, number] {
  for (let r = 0; r <= 12; r += 0.5)
    for (let i = 0; i < (r ? 16 : 1); i++) {
      const [px, pz] = [x + Math.sin((i * Math.PI) / 8) * r, z + Math.cos((i * Math.PI) / 8) * r];
      if (may(px, pz, more)) return [px, pz];
    }
  return [x, z];
}
export const SEAT = {
  // (A little past the far rail, or it dives onto him at the end of the street. No farther: the tram comes by beyond.)
  hold: (cx: number, cz: number): [number, number] => [Math.min(BOUNDS.x1 - 1.5, Math.max(BOUNDS.x0 + 4, cx)), Math.min(CAM.hold.z1, Math.max(BOUNDS.z0 - 6, cz))],
  tall: (cx: number, cz: number): boolean => inStand(cx, cz),
  // (Poles, palms and lamps never move the camera: they thin away, ghost.ts.)
  posts: [] as readonly Post[],
};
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
