/**
 * A touchdown is shared (arcade): teammates come running to the man who scored and they do something together, each in a place of his own. Five for a
 * group of three to five, all out of moves the game has already: the drum line, the band, the wave, the ring round him and the team photo; and ten for two
 * (football-moves2.ts DUO). The picture stays on a touchdown for three to five seconds, in a career three to four: so there is no solo before it.
 *
 * Pure: who stands where, does what and when. Every place is more than two men's arms from the next, and nobody has to cross another's way more than he
 * must: so nobody is ever inside anybody. Yards and seconds; heading 0 looks up the field.
 */
import { roll } from "./after";

/** Arm's length and a bit: the least there is between two places. */
export const APART = 1.5;
export interface Fan {
  id: string;
  x: number;
  y: number;
  wt: number;
}
/** A place beside (`l`, to the picture's left) and before (`f`, toward whoever looks) the man in the middle, what is done there, and how much later than the first. */
interface Place {
  l: number;
  f: number;
  move: string;
  late?: number;
  /** He looks at the man in the middle, not out of the picture. */
  at?: boolean;
}
export interface Group {
  id: string;
  /** A picture is taken: they all look into the lens, and hold still for it. */
  still?: boolean;
  /** What the man who scored does. */
  star: { move: string; late?: number };
  places: readonly Place[];
}
export const GROUPS: readonly Group[] = [
  { id: "drums", star: { move: "clDrum" }, places: [{ l: 1.85, f: 0, move: "clDrum" }, { l: -1.85, f: 0, move: "clDrum" }, { l: 3.5, f: 0, move: "clDrum" }, { l: -3.5, f: 0, move: "clDrum" }] },
  { id: "band", star: { move: "clGuitar" }, places: [{ l: 1.85, f: -1, move: "clDrum" }, { l: -1.85, f: -1, move: "clGuitar" }, { l: 3.5, f: 0, move: "clRobot" }, { l: -3.5, f: 0, move: "clTwoStep" }] },
  // (It runs down the row and he is the last of it, in the middle, or it would be over before it got to him.)
  { id: "wave", star: { move: "clArms", late: 0.5 }, places: [{ l: 1.85, f: 0, move: "clArms", late: 0.25 }, { l: -1.85, f: 0, move: "clArms", late: 0.75 }, { l: 3.5, f: 0, move: "clArms", late: 0 }, { l: -3.5, f: 0, move: "clArms", late: 1 }] },
  { id: "ring", star: { move: "clRobot" }, places: [{ l: 2.1, f: 0.4, move: "gsClap", at: true }, { l: -2.1, f: 0.4, move: "gsClap", at: true, late: 0.1 }, { l: 1.2, f: -1.9, move: "clPump", at: true, late: 0.15 }, { l: -1.2, f: -1.9, move: "clPump", at: true }] },
  { id: "photo", still: true, star: { move: "clPose" }, places: [{ l: 1.85, f: -0.4, move: "clFlex" }, { l: -1.85, f: -0.4, move: "clFlex" }, { l: 3.5, f: -0.9, move: "clStar" }, { l: -3.5, f: -0.9, move: "clStar" }] },
];

export interface Spot {
  id: string;
  x: number;
  y: number;
  /** Where he looks. */
  face: number;
  move: string;
  late: number;
}
/**
 * The rest of his side: `mid` the middle of the group, `m` one of them, `half` how far to each side the group itself reaches: off to the side he is on already and a little behind, looking
 * on. Nobody crosses before them; and whoever is behind them already only stays well back: on his way to the side he came through between them.
 */
export function beside(mid: { x: number; y: number }, m: { x: number; y: number }, way: number, half: number, i: number, wide: number): { x: number; y: number } {
  const l = m.x - mid.x, own = Math.abs(l) > 0.3 ? Math.sign(l) : i % 2 ? 1 : -1, out = half + 2.6 + (i % 4) * 1.5, side = mid.x + own * out > wide - 1 || mid.x + own * out < 1 ? -own : own;
  const f = (m.y - mid.y) * way;
  if (f < -0.8 && Math.abs(l) < half + 2) return { x: Math.max(1, Math.min(wide - 1, m.x)), y: mid.y - way * Math.max(4.5 + (i % 3) * 1.4, -f) };
  // (Over to the other side only behind them.)
  return { x: mid.x + side * out, y: mid.y - way * (1.6 + (i % 3) * 1.3 + (side === own ? 0 : 2.5)) };
}
/**
 * Whoever only stands by is all in the picture or not in it at all, never half of him at its edge. `p`: where he would stand, `n`: which of them he is, `back` and `across`: how far off
 * the lens is and half of what it sees at a yard's distance (both from `shotOf`), `half`: how far to each side those who do it reach.
 */
export function whole(p: { x: number; y: number }, mid: { x: number; y: number }, way: number, half: number, back: number, across: number, n: number, wide: number): { x: number; y: number } {
  // (As the picture swings, whoever is to one side of it also comes nearer or goes further off.)
  const sw = Math.sin(SWING), side = p.x < mid.x ? -1 : 1, off = Math.abs(p.x - mid.x), deep = (mid.y - p.y) * way;
  const within = (d: number) => ((back + d) * across - 1.05 - sw * Math.abs(d)) / (1 + sw * across), beyond = (d: number) => ((back + d) * across + 1.05 + sw * Math.abs(d)) / (1 - sw * across);
  if (off < within(deep) || off > beyond(deep)) return p;
  // (Out of it if there is grass for that; else further back, where more fits in.)
  const out = mid.x + side * (beyond(deep) + 0.1 + (n % 3) * 1.6);
  if (out > 0.8 && out < wide - 0.8) return { x: out, y: p.y };
  const d = 4.5 + (n % 3) * 1.6, room = side > 0 ? wide - 1 - mid.x : mid.x - 1;
  return { x: mid.x + side * Math.max(0, Math.min(within(d) - 0.1, room, half + 0.4 + (n % 2) * 1.6)), y: mid.y - way * d };
}
/** How far off the lens is while they do it (yards), about: see `shotOf`. */
const LENS = 6;
/** The team photo: its poses are all at their stillest `still` seconds in. A little quicker till then, held for `hold`, and on. */
export const PHOTO = { still: 1.2, rate: 1.33, hold: 0.7 } as const;
/** How far into its move (seconds) a pose is, `t` seconds after it began. */
export const posed = (t: number): number => (t * PHOTO.rate < PHOTO.still ? t * PHOTO.rate : Math.max(PHOTO.still, t - PHOTO.still / PHOTO.rate - PHOTO.hold + PHOTO.still));
/** What a man needs to each side of where he stands, an arm out and a step in his dance (yards). And how far the picture swings round them while they do it (stage3d's aim). */
const ROOM = 1.3;
const SWING = 0.16;
/**
 * The picture of them: low, straight from the front, and near enough that they stand about half as high as the picture; or as near as every one of them still
 * fits in across, at any moment of its swing and on the narrowest phone (nobody is ever cut in half at the edge). `tall`: a man in yards, `fov`: the lens's
 * opening up and down (degrees), `aspect`: how wide the picture is for its height.
 */
export function shotOf(spots: readonly { x: number; y: number }[], tall: number, fov: number, aspect: number): { fx: number; fy: number; back: number; height: number; lookUp: number } {
  const xs = spots.map((s) => s.x), half = Math.tan((fov * Math.PI) / 360), fx = (Math.min(...xs) + Math.max(...xs)) / 2, fy = spots.reduce((n, s) => n + s.y, 0) / spots.length;
  let back = tall / half + 0.4;
  // (From either end zone, so whoever stands before the others may be the nearer one from both: counted as nearer.)
  for (const s of spots) {
    const [x, y] = [Math.abs(s.x - fx), Math.abs(s.y - fy)];
    back = Math.max(back, (x * Math.cos(SWING) + y * Math.sin(SWING) + ROOM) / (half * aspect) + y * Math.cos(SWING) + x * Math.sin(SWING));
  }
  return { fx, fy, back: Math.min(16, back), height: tall * 0.55, lookUp: tall * 0.64 };
}
/**
 * The same for those who stand round one man and are looked at from wherever the camera has swung to. `men`: where they will stand, `side` 1 = it looks up the field, `swung` how far it
 * has gone round, `free`: how much of the picture's width is theirs (a card may have the rest).
 */
export function shotRound(men: readonly { x: number; y: number }[], tall: number, fov: number, aspect: number, side: 1 | -1, swung: number, free = 1): { fx: number; fy: number; back: number; height: number; lookUp: number } {
  const [c, s] = [Math.cos(swung), Math.sin(swung)], half = Math.tan((fov * Math.PI) / 360), n = men.length || 1, [mx, my] = [men.reduce((a, m) => a + m.x, 0) / n, men.reduce((a, m) => a + m.y, 0) / n];
  // (Across the picture, and toward the lens.)
  const at = men.map((m) => { const [x, y] = [m.x - mx, m.y - my]; return [x * c + side * y * s, x * s - side * y * c] as const; }), over = (Math.min(...at.map((p) => p[0])) + Math.max(...at.map((p) => p[0]))) / 2;
  // (Arms thrown up in a jump need more than he himself; and whoever stands nearer to the lens is bigger.)
  let back = tall / half + 0.5;
  for (const [u, near] of at) back = Math.max(back, (Math.abs(u - over) + ROOM) / (half * aspect * free) + near, (tall * 1.04) / half + near);
  return { fx: mx + over * c, fy: my + side * over * s, back: Math.min(16, back), height: tall * 0.8, lookUp: tall * 0.64 };
}
/** The other side, out of that picture: whoever is beside them or before them goes off to the side he is on, the rest up the field and apart. `way`: +1 the lens is up the field from them. */
export function leaves(at: { x: number; y: number }, m: { x: number; y: number }, way: number, wide: number): { x: number; y: number } {
  const l = m.x - at.x, f = (m.y - at.y) * way, side = Math.abs(l) > 0.3 ? Math.sign(l) : at.x > wide / 2 ? -1 : 1, keep = (x: number) => Math.max(0.8, Math.min(wide - 0.8, x));
  return f > -2.5 ? { x: keep(at.x + side * Math.max(11, Math.abs(l) + 4)), y: m.y - way * 2 } : { x: keep(m.x + side * 6), y: m.y - way * 14 };
}
/** How far they come from (they have a good second for it), and how many it takes besides the man himself. */
export const COMES = 10;
export const LEAST = 2;

/**
 * Who does what where, or null (too few near him). `star`: the man who scored, `look`: where the camera is, `wide`: how wide the field is, `done`: what
 * they have done in this game: not again before they have been through them all.
 */
export function groupFor(star: Fan, mates: readonly Fan[], look: { x: number; y: number }, wide: number, seed: number, n: number, done: ReadonlySet<string> = new Set()): { id: string; spots: Spot[] } | null {
  const near = mates.map((m) => ({ m, d: Math.hypot(m.x - star.x, m.y - star.y) })).filter((o) => o.d < COMES).sort((a, b) => a.d - b.d).slice(0, 4).map((o) => o.m);
  if (near.length < LEAST) return null;
  const fresh = GROUPS.filter((g) => !done.has(g.id)), list = fresh.length ? fresh : GROUPS, g = list[Math.floor(roll(seed, n + 13) * list.length) % list.length]!;
  const face = Math.atan2(look.x - star.x, look.y - star.y), [fx, fy] = [Math.sin(face), Math.cos(face)];
  // (Looking at the camera, the picture's left is his own right.)
  const at = (p: { l: number; f: number }, k: number) => ({ x: x0 + fx * p.f * k + fy * p.l * k, y: y0 + fy * p.f * k - fx * p.l * k });
  const heavy = 1 + 0.12 * Math.max(0, Math.min(1, (Math.max(star.wt, ...near.map((m) => m.wt)) - 230) / 90));
  const places = g.places.slice(0, near.length);
  // All of them on the grass: the middle moves over, if it must.
  let [x0, y0] = [star.x, star.y];
  const xs = places.map((p) => at(p, heavy).x);
  x0 += Math.max(0, 1.2 - Math.min(x0, ...xs)) - Math.max(0, Math.max(x0, ...xs) - (wide - 1.2));
  // Each to the place that makes all their ways shortest together: four men, so every order is tried. Ways that cross are never the shortest.
  let best: number[] = [], least = Infinity;
  const spots = places.map((p) => at(p, heavy));
  const walk = (used: number[], sum: number) => {
    if (sum >= least) return;
    if (used.length === near.length) return void ((least = sum), (best = used));
    const m = near[used.length]!;
    spots.forEach((s, i) => used.includes(i) || walk([...used, i], sum + Math.hypot(s.x - m.x, s.y - m.y)));
  };
  walk([], 0);
  return {
    id: g.id,
    spots: [
      { id: star.id, x: x0, y: y0, face, move: g.star.move, late: g.star.late ?? 0 },
      ...near.map((m, i) => {
        const p = places[best[i]!]!, s = spots[best[i]!]!;
        return { id: m.id, x: s.x, y: s.y, face: p.at ? Math.atan2(x0 - s.x, y0 - s.y) : g.still ? Math.atan2(x0 + fx * LENS - s.x, y0 + fy * LENS - s.y) : face, move: p.move, late: p.late ?? 0 };
      }),
    ],
  };
}

/** Big enough for all of them: a good way to go, a pick or a fumble taken back; a yard or two over the line is for two (now and then a group all the same). */
export const isBig = (yards: number, back: boolean, seed: number, n: number): boolean => back || yards >= 8 || roll(seed, n + 71) < 0.3;
/**
 * Two of them, side on to the camera, facing each other: the nearest mate comes to him. `duo`: how far apart each of the moves is made for (yards) and how
 * far each stands to his own left of the line between them.
 */
export function pairFor(star: Fan, mates: readonly Fan[], look: { x: number; y: number }, wide: number, seed: number, n: number, duo: Readonly<Record<string, readonly [gap: number, side: number]>>, done: ReadonlySet<string> = new Set()): { id: string; spots: Spot[] } | null {
  const mate = [...mates].sort((a, b) => Math.hypot(a.x - star.x, a.y - star.y) - Math.hypot(b.x - star.x, b.y - star.y))[0];
  if (!mate || Math.hypot(mate.x - star.x, mate.y - star.y) > COMES) return null;
  const all = Object.keys(duo), fresh = all.filter((k) => !done.has(k)), list = fresh.length ? fresh : all, id = list[Math.floor(roll(seed, n + 29) * list.length) % list.length]!;
  const [gap, side] = duo[id]!, way = Math.atan2(look.x - star.x, look.y - star.y) + Math.PI / 2, [wx, wy] = [Math.sin(way), Math.cos(way)];
  // (He stays where he is, the other comes to the side he is on already; the middle moves over at the edge of the field.)
  const to = (mate.x - star.x) * wx + (mate.y - star.y) * wy >= 0 ? 1 : -1;
  const at = (k: number) => ({ x: wx * to * gap * k + wy * to * side * (k ? 1 : -1) * 0.5, y: wy * to * gap * k - wx * to * side * (k ? 1 : -1) * 0.5 });
  const [p, q] = [at(0), at(1)], over = Math.max(0, 1 - (star.x + Math.min(p.x, q.x))) - Math.max(0, star.x + Math.max(p.x, q.x) - (wide - 1));
  const face = Math.atan2(wx * to, wy * to);
  return { id, spots: [{ id: star.id, x: star.x + p.x + over, y: star.y + p.y, face, move: id, late: 0 }, { id: mate.id, x: star.x + q.x + over, y: star.y + q.y, face: face + Math.PI, move: id, late: 0 }] };
}
