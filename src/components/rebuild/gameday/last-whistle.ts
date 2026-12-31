/**
 * Football career, arcade look: the game is over and in the books, and for two seconds one sees how they take it. Those who won run to the man who decided it, two of them bump;
 * if it meant more, they jump. Those who lost walk off, and somebody shakes a hand. Only pictures, made of the moves that are there (packs nfl-cheer, nfl-after); stage3d.ts walks
 * them (after.ts `Leg`), and nobody comes nearer to anybody than a body's width, but the two who are doing one together.
 */
import { roll, type Fellow, type Leg, type Side } from "./after";

export interface LastWhistle {
  /** The side of this last down that won. Null: a tie. */
  won: Side | null;
  /** The person's man, and the one they run to. */
  me: string;
  hero: string;
  /** By three or less, or a game that meant more than most. */
  big: boolean;
  /** Few men, and all of them near (the Lot): the beaten who stand right by him get out of the huddle's way first. */
  clear?: boolean;
}
/** Seconds it is seen before the card, if nobody taps it away; and a thumb still on the glass from the play doesn't. */
export const SEEN = { big: 2.5, won: 2.2, lost: 2.1, still: 0.4 };
export const seenFor = (e: LastWhistle, mine: Side) => (e.won !== mine ? SEEN.lost : e.big ? SEEN.big : SEEN.won);

/** Two who do one together: where, and which. They stand left and right of it, as the camera sees them. */
export interface Two {
  a: string;
  b: string;
  id: "clBump" | "clHug" | "clLowFive";
  x: number;
  y: number;
}
/** Round him, seen from him: 0 = straight away from the camera. Open toward it, so that he is seen. */
const RING: readonly (readonly [turn: number, far: number])[] = [[-0.75, 1.75], [0.75, 1.75], [-1.7, 1.8], [1.7, 1.8], [0, 2.9], [-1.15, 3.1], [1.15, 3.1], [-0.55, 4.1], [0.55, 4.1]];
const RUN = ["clPump", "", "gsPoint", "clPump", "gsClap"] as const;
const GLAD = { big: ["clLeap", "clArms", "clLeap", "clRoar", "clStirring"], won: ["clArms", "clPump", "gsClap", "clArms", "clLeap"] } as const;
/** How far out two of them do theirs from the man it is about (yards), and how far they would have to come at most to be there in time. */
const BESIDE = [3.9, 6] as const;
const FAR = 6;
/** Nobody of the others nearer to him than this when one looks in (yards). */
const CLEAR = 3;
const inside = (x: number) => Math.max(1.4, Math.min(51.9, x));

/** One of the beaten this near to the lens (yards, over the ground) would be nothing but a face: he isn't drawn. */
const LENS = 3;
export const atLens = (beaten: boolean, man: { x: number; z: number }, lens: { x: number; z: number }) => beaten && Math.hypot(man.x - lens.x, man.z - lens.z) < LENS;
const LEFT = 8.5;
/** Where one of the beaten gets out: far enough off, not toward the camera, not through the man they all run to, and clear of the ways of those who run. */
function clearWay(m: { x: number; y: number }, hero: { x: number; y: number }, runs: readonly { from: { x: number; y: number }; to: { x: number; y: number } }[], round: (a: number, r: number) => { x: number; y: number }): { x: number; y: number } {
  let best = round(0, LEFT), least = Infinity;
  for (let a = -2; a <= 2.01; a += 0.2) {
    const p = round(a, LEFT), to = { x: inside(p.x), y: p.y };
    let cost = Math.hypot(to.x - m.x, to.y - m.y) * 0.35 + (Math.hypot(to.x - hero.x, to.y - hero.y) < LEFT - 2 ? 9 : 0);
    // (Both on their way: where each of them is at the same moment.)
    for (let k = 0; k <= 1.001; k += 0.1) {
      const [x, y] = [m.x + (to.x - m.x) * k, m.y + (to.y - m.y) * k];
      const own = Math.hypot(m.x - hero.x, m.y - hero.y);
      cost += Math.max(0, Math.min(2.4, own) - Math.hypot(x - hero.x, y - hero.y)) * 4;
      for (const r of runs) cost += Math.max(0, 1.6 - Math.hypot(x - r.from.x - (r.to.x - r.from.x) * k, y - r.from.y - (r.to.y - r.from.y) * k)) * 1.2;
    }
    if (cost < least) [least, best] = [cost, to];
  }
  return best;
}

/** Everybody's way from the last whistle on. `see`: 1 = the camera is behind the offense, −1 = it looks at it. */
export function lastPlans(men: readonly Fellow[], end: LastWhistle, see: 1 | -1, /** The Lot: how far the camera has swung round them (radians), so that the ring is open toward it wherever it is. */ swung = 0): { ways: Map<string, Leg[]>; twos: Two[] } {
  const ways = new Map<string, Leg[]>(), twos: Two[] = [], busy = new Set<string>();
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const me = men.find((m) => m.id === end.me), hero = men.find((m) => m.id === end.hero), lost = !!me && me.side !== end.won;
  const mid = lost ? me : (hero ?? me);
  /** The two of them who are there soonest: where they meet is beside the man it is about, never on top of him, and in the picture. */
  const two = (id: Two["id"], a: (m: Fellow) => boolean, b: (m: Fellow) => boolean) => {
    if (!mid) return;
    const free = men.filter((m) => !m.down && !busy.has(m.id) && m.id !== end.me && m.id !== end.hero && near(m, mid) < 17);
    let best: Two | null = null, least = FAR;
    for (const p of free.filter(a))
      for (const q of free.filter(b)) {
        if (p === q) continue;
        const [dx, dy] = [(p.x + q.x) / 2 - mid.x, see * ((p.y + q.y) / 2 - mid.y)], s = dx < 0 ? -1 : 1;
        const x = inside(mid.x + s * Math.max(BESIDE[0], Math.min(BESIDE[1], Math.abs(dx)))), y = mid.y + see * Math.max(0.2, Math.min(4.5, dy));
        // (Up against the side line there is no room beside him; and one thing in one place.)
        if (Math.abs(x - mid.x) < BESIDE[0] - 0.6 || twos.some((t) => near(t, { x, y }) < 3)) continue;
        const c = Math.max(near(p, { x, y }), near(q, { x, y })) + (/^(OL|DL)/.test(p.role) || /^(OL|DL)/.test(q.role) ? 0.8 : 0);
        if (c < least) (least = c), (best = { a: p.x <= q.x ? p.id : q.id, b: p.x <= q.x ? q.id : p.id, id, x, y });
      }
    if (best) twos.push(best), busy.add((best as Two).a).add((best as Two).b);
  };
  const won = (m: Fellow) => m.side === end.won, beaten = (m: Fellow) => m.side !== end.won;
  // (Few men: all of the winners go to him, and nobody is held up by a handshake.)
  if (end.clear) void 0;
  else if (lost) two("clLowFive", won, beaten), two("clLowFive", won, beaten);
  else if (end.won) two("clBump", won, won), end.big && two("clHug", won, won);
  // To the man who decided it: the nearest first, each to the place round him nearest to where he comes from.
  // Away from the camera, and to its right.
  const [cs, sn] = [Math.cos(swung), Math.sin(swung)], round = (a: number, r: number) => ({ x: (hero?.x ?? 0) + (cs * Math.sin(a) - sn * Math.cos(a)) * r, y: (hero?.y ?? 0) + see * (sn * Math.sin(a) + cs * Math.cos(a)) * r });
  if (hero && end.won) {
    const free = RING.map(([a, r]) => round(a, r)).filter((p) => p.x > 1 && p.x < 52.3);
    const glad = GLAD[end.big ? "big" : "won"];
    let n = 0;
    for (const m of men.filter((x) => won(x) && x !== hero && !busy.has(x.id)).sort((a, b) => near(a, hero) - near(b, hero))) {
      const p = free.slice(0, Math.max(2, Math.min(5, free.length))).sort((a, b) => near(m, a) - near(m, b))[0];
      if (!p) break;
      free.splice(free.indexOf(p), 1);
      busy.add(m.id);
      const far = near(m, p), way = RUN[n % RUN.length]!, there = (k: number) => glad[(n + k) % glad.length]!;
      const spot = { ...p, lx: hero.x, ly: hero.y };
      ways.set(m.id, [{ ...spot, pace: Math.max(3, Math.min(6.8, far / 1.1)), when: (end.clear ? 0.35 : 0.05) + 0.2 * roll(m.seed, n), ...(way && far > 3 ? { way } : {}), there: there(0) }, ...[1, 2, 3].map((k) => ({ ...spot, pace: 2, there: there(k) }))]);
      n++;
    }
    // (He himself turns to where he is seen from.)
    const face = round(Math.PI, 9), own = { x: hero.x, y: hero.y, ...(end.clear ? { lx: face.x, ly: face.y } : { lx: hero.x + 1.5, ly: hero.y - see * 9 }), pace: 2 };
    ways.set(hero.id, (end.big ? ["clArms", "clLeap", "clRoar"] : ["clPump", "clArms", "clRoar"]).map((there) => ({ ...own, there })));
  }
  for (const m of men) {
    if (ways.has(m.id) || twos.some((t) => t.a === m.id || t.b === m.id)) continue;
    const r = roll(m.seed, 71), out = m.x < (mid && m !== mid ? mid.x : 26.65) ? -1 : 1;
    // The Lot: whoever of the beaten is anywhere near is off first, at a run, to the side where he meets nobody, and only then walks.
    if (end.clear && hero && beaten(m) && near(m, hero) < 11) {
      const way = clearWay(m, hero, [...ways].flatMap(([id, l]) => { const w = men.find((x) => x.id === id); return w && won(w) && w !== hero ? [{ from: w, to: l[0]! }] : []; }), round), his = m.id === end.me;
      const on = { x: inside(way.x + (way.x - hero.x) * 0.5), y: way.y + (way.y - hero.y) * 0.5 };
      ways.set(m.id, [{ ...way, lx: on.x, ly: on.y, pace: 6.6, when: 0.01 }, his ? { ...way, lx: hero.x, ly: hero.y, pace: 1, way: "idHips" } : { ...on, lx: on.x * 2 - way.x, ly: on.y * 2 - way.y, pace: 1.7 }]);
      continue;
    }
    // Beaten: off to the side, slowly, and never across the man it is about. The person's own man in one of two ways: he walks with his head down, or stands there with his hands on his hips.
    if (m.id === end.me && r < 0.5) {
      const spot = { x: m.x + 0.7, y: m.y, lx: m.x + 2, ly: m.y - see * 9, pace: 1.2, when: 0.01, way: "idHips" };
      ways.set(m.id, [spot, { x: m.x + 0.7, y: m.y, lx: m.x + 2, ly: m.y - see * 9, pace: 1 }]);
    } else ways.set(m.id, [{ x: m.x + out * (m.id === end.me ? 7 : 12), y: m.y + see * (m.id === end.me ? -1.5 : 3 * r), lx: out * 60, ly: m.y, pace: m.id === end.me ? 1.6 : 1.7 + r * 0.8, when: 0.05 + r * 0.5, way: m.id === end.me || r < 0.45 ? "afHang" : r < 0.75 ? "idHips" : "frArms" }]);
  }
  return { ways, twos };
}

/**
 * The field it ended on when that wasn't his own last down (session.ts `lastDown`): one looks in a moment after the whistle, so whoever won is on his way already, and whoever
 * lost has made room. Moves them where they stand; the side a man comes from stays his.
 */
export function gather(men: { id: string; side: Side; x: number; y: number }[], end: LastWhistle, see: 1 | -1) {
  const me = men.find((m) => m.id === end.me), hero = men.find((m) => m.id === end.hero), lost = !!me && me.side !== end.won, mid = lost ? me : (hero ?? me);
  if (!mid) return;
  for (const m of men) {
    if (m === mid || m === hero) continue;
    const to = m.side === end.won && hero ? hero : mid, d = Math.hypot(m.x - to.x, m.y - to.y) || 1;
    // (The nearest are nearly there, the farthest eight yards off.)
    if (m.side === end.won) {
      const k = Math.min(d, 3.4 + Math.min(1, d / 26) * 4.8) / d;
      [m.x, m.y] = [to.x + (m.x - to.x) * k, to.y + (m.y - to.y) * k];
    }
    // (Nobody between him and the camera, and the beaten well off him.)
    const [dx, dy] = [m.x - mid.x, see * (m.y - mid.y)], off = m.side === mid.side && !lost ? 2.4 : lost ? 3.2 : 6, r = Math.hypot(dx, dy) || 1;
    if (r < off) [m.x, m.y] = [mid.x + (dx / r) * off, mid.y + see * (dy / r) * off];
    if (see * (m.y - mid.y) < 0.5) m.y = mid.y + see * (0.5 + 0.35 * Math.abs(dy));
    m.x = inside(m.x);
  }
  // And none of them in another.
  for (let k = 0; k < 24; k++) {
    // (No room to the side, or pushed back in: then he stands farther up the field.)
    for (const m of men) {
      m.x = inside(m.x);
      if (m.side !== mid.side && m !== hero && Math.hypot(m.x - mid.x, m.y - mid.y) < CLEAR) m.y = mid.y + see * Math.sqrt(CLEAR * CLEAR + 0.01 - Math.min(CLEAR, Math.abs(m.x - mid.x)) ** 2);
    }
    for (const a of men)
      for (const b of men) {
        if (a.id >= b.id) continue;
        const [dx, dy] = [b.x - a.x, b.y - a.y], d = Math.hypot(dx, dy) || 0.01, need = 1.35 - d;
        if (need <= 0) continue;
        const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : [1, 0], w = a === mid || a === hero ? 0 : b === mid || b === hero ? 1 : 0.5;
        (a.x -= ux * need * w), (a.y -= uy * need * w), (b.x += ux * need * (1 - w)), (b.y += uy * need * (1 - w));
      }
  }
}

/** Who decided it: whoever made the last play for those who won; else the person himself, if he had a good day; else their passer, or their best man out there. */
export function decided(men: readonly { id: string; side: Side; role: string; ovr: number }[], won: Side, last: { by: string | null; good: boolean }, me: { id: string; good: boolean }): string {
  const his = (id: string | null) => !!id && men.some((m) => m.id === id && m.side === won);
  if (last.good && his(last.by)) return last.by!;
  if (me.good && his(me.id)) return me.id;
  const own = men.filter((m) => m.side === won);
  return (own.find((m) => m.role === "QB") ?? [...own].sort((a, b) => b.ovr - a.ovr)[0])?.id ?? me.id;
}
