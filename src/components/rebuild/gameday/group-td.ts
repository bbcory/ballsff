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
  /** What the man who scored does. */
  star: { move: string; late?: number };
  places: readonly Place[];
}
export const GROUPS: readonly Group[] = [
  { id: "drums", star: { move: "clDrum" }, places: [{ l: 1.6, f: 0, move: "clDrum" }, { l: -1.6, f: 0, move: "clDrum" }, { l: 3.2, f: 0, move: "clDrum" }, { l: -3.2, f: 0, move: "clDrum" }] },
  { id: "band", star: { move: "clGuitar" }, places: [{ l: 1.7, f: -1, move: "clDrum" }, { l: -1.7, f: -1, move: "clGuitar" }, { l: 3.2, f: 0, move: "clRobot" }, { l: -3.2, f: 0, move: "clTwoStep" }] },
  // (It runs down the row and he is the last of it, in the middle, or it would be over before it got to him.)
  { id: "wave", star: { move: "clArms", late: 0.5 }, places: [{ l: 1.6, f: 0, move: "clArms", late: 0.25 }, { l: -1.6, f: 0, move: "clArms", late: 0.75 }, { l: 3.2, f: 0, move: "clArms", late: 0 }, { l: -3.2, f: 0, move: "clArms", late: 1 }] },
  { id: "ring", star: { move: "clRobot" }, places: [{ l: 2.1, f: 0.4, move: "gsClap", at: true }, { l: -2.1, f: 0.4, move: "gsClap", at: true, late: 0.1 }, { l: 1.2, f: -1.9, move: "clPump", at: true, late: 0.15 }, { l: -1.2, f: -1.9, move: "clPump", at: true }] },
  { id: "photo", star: { move: "clPose" }, places: [{ l: 1.6, f: -0.4, move: "clFlex", late: 0.1 }, { l: -1.6, f: -0.4, move: "clFlex", late: 0.2 }, { l: 3.1, f: -0.9, move: "clStar", late: 0.15 }, { l: -3.1, f: -0.9, move: "clStar", late: 0.05 }] },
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
/** The rest of his side, `i` of `n`: in a half circle behind them all, out of the picture's way, looking on. */
export function behind(star: { x: number; y: number }, face: number, i: number, n: number, wide: number): { x: number; y: number } {
  const [fx, fy] = [Math.sin(face), Math.cos(face)], l = (n > 1 ? i / (n - 1) - 0.5 : 0) * Math.max(4, (n - 1) * 1.9), f = -(4 - Math.abs(l) * 0.22);
  return { x: Math.max(1, Math.min(wide - 1, star.x + fx * f + fy * l)), y: star.y + fy * f - fx * l };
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
        return { id: m.id, x: s.x, y: s.y, face: p.at ? Math.atan2(x0 - s.x, y0 - s.y) : face, move: p.move, late: p.late ?? 0 };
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
