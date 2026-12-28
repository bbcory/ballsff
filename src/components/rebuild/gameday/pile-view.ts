/**
 * After a tackle (arcade, picture only): in the big games a lineman often stands between the camera and the two on the ground. From the hit on the camera looks for the place round them, of a
 * few (straight behind, a little round to either side, a little higher and farther), from which they are least hidden, and goes there: slowly round, never quicker than SWING, never back to the
 * other side. Before the hit nothing changes, and the next down is a cut as always. The rules know nothing of it. Pure.
 */
export interface P3 {
  x: number;
  y: number;
  z: number;
}
/** Somebody else, standing: from his feet to his head. */
export interface Post {
  a: P3;
  b: P3;
}
export interface View {
  /** Round the two (radians), and up (yards). */
  turn: number;
  up: number;
}
export const VIEW = {
  /** Round them at most this quickly (radians a second: 22 degrees; with what the camera does anyway it stays about 25), and up (yards a second); how soon each is at that. */
  swing: (22 * Math.PI) / 180, rise: 3.2, ease: 0.25,
  /** The places. */
  turns: [0, 0.22, -0.22, 0.45, -0.45], ups: [0, 1.5, 3],
  /** Half as wide as a man. */
  body: 0.42,
  /** Going round costs, going up costs less: only for as much as it shows. And another place only if it shows so much more. */
  turnCost: 0.3, upCost: 0.03, gain: 0.08,
  /** The fall carries the two on, up to four yards: more than `loose` from where the ball is by the rules, and the camera goes along (yards, yards a second). */
  loose: 0.8, along: 4.5,
  /** To the side it goes along when they are farther from the middle than this much of half the picture: a phone held upright is narrow. */
  middle: 0.45, across: 7,
  /** Farther back for each yard up. */
  back: 0.45,
  /** It looks again this often (seconds). */
  again: 0.15,
} as const;

/** The camera, moved round `mid` and up. */
export function eyeAt(eye: P3, mid: P3, v: View): P3 {
  const c = Math.cos(v.turn), s = Math.sin(v.turn), x = eye.x - mid.x, z = eye.z - mid.z, far = Math.hypot(x, z) || 1, k = 1 + (v.up * VIEW.back) / far;
  return { x: mid.x + (x * c + z * s) * k, y: eye.y + v.up, z: mid.z + (z * c - x * s) * k };
}

/** How near two stretches come to each other (squared). */
export function gap2(p: P3, q: P3, a: P3, b: P3): number {
  const ux = q.x - p.x, uy = q.y - p.y, uz = q.z - p.z, vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z, wx = p.x - a.x, wy = p.y - a.y, wz = p.z - a.z;
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, det = A * C - B * B, one = (n: number) => Math.max(0, Math.min(1, n));
  let s = det > 1e-9 ? one((B * E - C * D) / det) : 0;
  const t = C > 1e-9 ? one((B * s + E) / C) : 0;
  s = A > 1e-9 ? one((B * t - D) / A) : 0;
  return (wx + ux * s - vx * t) ** 2 + (wy + uy * s - vy * t) ** 2 + (wz + uz * s - vz * t) ** 2;
}

/** How much of the two (points on them) somebody else hides from there: 0 to 1. */
export function hidden(eye: P3, points: readonly P3[], others: readonly Post[]): number {
  if (!points.length) return 0;
  let n = 0;
  for (const p of points) if (others.some((o) => gap2(eye, p, o.a, o.b) < VIEW.body * VIEW.body)) n++;
  return n / points.length;
}

/** Where to: the place it goes to now, unless another one shows clearly more. `ok` = the camera may stand there. */
export function pick(eye: P3, mid: P3, points: readonly P3[], others: readonly Post[], to: View, ok: (p: P3) => boolean = () => true): View {
  const cost = (v: View) => hidden(eyeAt(eye, mid, v), points, others) + (Math.abs(v.turn) * VIEW.turnCost) + v.up * VIEW.upCost;
  let best = to, least = cost(to) - VIEW.gain;
  for (const turn of VIEW.turns) {
    // (Never back, never over to the other side.)
    if (to.turn && (turn * to.turn <= 0 || Math.abs(turn) < Math.abs(to.turn))) continue;
    for (const up of VIEW.ups) {
      if (up < to.up || !ok(eyeAt(eye, mid, { turn, up }))) continue;
      const c = cost({ turn, up });
      if (c < least) (least = c), (best = { turn, up });
    }
  }
  return best;
}

/** How far the camera goes along with the two. */
export function along(off: number, loose: number = VIEW.loose): number {
  return Math.sign(off) * Math.max(0, Math.abs(off) - loose);
}

/** One number on its way: slow at both ends, never quicker than `most`. */
export function glide(at: number, v: number, to: number, most: number, dt: number): [number, number] {
  const left = to - at, want = Math.max(-most, Math.min(most, left / VIEW.ease)), step = (most / VIEW.ease) * dt, next = v + Math.max(-step, Math.min(step, want - v));
  return Math.abs(left) < 1e-4 && Math.abs(next) < 1e-3 ? [to, 0] : [at + next * dt, next];
}
