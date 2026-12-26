/**
 * Rebuild NBA · Gameday — the man on the ball slides with him and cuts him off (`ArcadeRules.ahead`, off unless it is passed; Park's button
 * "B" passes it). Pure, no dice, both teams alike.
 *
 * Without it a defender guards the spot where the man with the ball was a moment ago, so one step to the side is as good as a move, and a
 * dunk needs nothing but legs. With it: he goes for where the man is going, to the side; near the rim he holds his ground; what a dribble
 * move does to him is what his own feet were doing (all of it when they were going the other way, most of it when they were still, little
 * when he was going along); and a dunk needs a lane. So whoever got past him can see why, and whoever didn't can too.
 */
import { leftStanding } from "@/lib/park/game/stand";
import { fineOf } from "./career";
import { clamp, CT, rimDist } from "./court";
import type { Ent, HoopSim } from "./sim";

export const AHEAD = {
  /** How far ahead of him he goes (steps of a sixtieth), and how much of that a 60 and a 90 at guarding the ball have. */
  steps: 4,
  share: [0.45, 0.9],
  /** He doesn't back up nearer to the rim than this (feet), and none of it is for a man further out than that. */
  holds: 5,
  far: 30,
  /** What is left of a move's freeze when his feet were still, and when they were going the same way; by the point he is better than an 80 a little less. */
  still: 0.82,
  along: 0.3,
  better: [0.035, 0.012],
  /** How fast his feet have to go for either (feet a second). */
  goes: 2,
  /** A dunk: nobody on his feet nearer than this to his way to the rim (feet), and this much speed unless he is under it already. */
  lane: 2.2,
  run: [6, 4],
  /** How far a beaten man is shouldered aside in a step (feet). */
  shoulder: 0.32,
  /** The person's own man faces the new way this fast (radians a step): right round in 0.12 s. His legs are as in A (arcade.ts `round`). */
  face: 0.44,
  /** Turning less than right round is quick as well: from this many degrees it grows in, up to this many, where it is as quick as turning back. */
  turn: [60, 90],
} as const;

/** Where the man on the ball guards him from: `old` is where he was a moment ago. */
export function headsOff(sim: HoopSim, h: Ent, d: Ent, old: [number, number]): [number, number] {
  const r = rimDist(h.x, h.y) || 1;
  if (!sim.arc?.rules.ahead || r > AHEAD.far) return old;
  const [a, b] = AHEAD.share;
  const k = clamp(a + ((d.pl.a.pdf - 60) / 30) * (b - a), 0, b);
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  const across = ((h.vx * -uy + h.vy * ux) / 60) * AHEAD.steps;
  let [x, y] = [h.x - uy * across, h.y + ux * across];
  // (He stands about three feet nearer the rim than this.)
  const q = rimDist(x, y) || 1;
  const w = Math.max(q, AHEAD.holds + 3);
  x = CT.rimX + ((x - CT.rimX) / q) * w;
  y = CT.rimY + ((y - CT.rimY) / q) * w;
  return [old[0] * (1 - k) + x * k, old[1] * (1 - k) + y * k];
}
/** How much of the quickness of turning right round a turn from (vx, vy) to (tx, ty) has, 0 to 1. (Slower than a step a second he isn't turning, he is starting.) */
export function turnShare(vx: number, vy: number, tx: number, ty: number): number {
  const v = Math.hypot(vx, vy);
  const t = Math.hypot(tx, ty);
  if (v < 3 || t < 0.01) return 0;
  const deg = (Math.acos(clamp((vx * tx + vy * ty) / (v * t), -1, 1)) * 180) / Math.PI;
  return clamp((deg - AHEAD.turn[0]) / (AHEAD.turn[1] - AHEAD.turn[0]), 0, 1);
}
/** What a move that would have frozen him for `beat` steps does, by which way his feet were going (vx, vy) as it began. */
export function byHisFeet(sim: HoopSim, e: Ent, d: Ent, beat: number, vx: number, vy: number): number {
  const l = Math.hypot(e.mvx, e.mvy);
  if (!sim.arc?.rules.ahead || l < 0.01) return beat;
  const with_ = (vx * e.mvx + vy * e.mvy) / l;
  const good = d.pl.a.pdf - 80;
  const [caught, square] = AHEAD.better;
  return Math.round(beat * (with_ < -AHEAD.goes ? clamp(1 - good * caught, 0.45, 1) : with_ > AHEAD.goes ? AHEAD.along : clamp(AHEAD.still - good * square, 0.15, 1)));
}
/** Beaten is beaten: a man frozen by a move is no wall. Whoever froze him goes by, and it is the frozen one who gives way. */
export const givesWay = (sim: HoopSim, a: Ent, b: Ent): Ent | null => {
  const h = sim.arc?.rules.ahead ? sim.handler() : null;
  const d = !h ? null : h === a ? b : h === b ? a : null;
  return h && d && d.side !== h.side && h.man === d.i && d.stun > 0 && !d.down && h.since2 < 75 ? d : null;
};
/** Out of his way to the side, not along in front of him: moves the frozen man `d` until he is `room` feet from the line `h` is running on. */
export function aside(h: Ent, d: Ent, room: number) {
  const v = Math.hypot(h.vx, h.vy);
  const [dx, dy] = [d.x - h.x, d.y - h.y];
  // (Standing still, or already going away from him: just apart.)
  const [ux, uy] = v > 3 ? [h.vx / v, h.vy / v] : [0, 0];
  const over = dx * -uy + dy * ux;
  const s = over >= 0 ? 1 : -1;
  if (v <= 3 || dx * ux + dy * uy < 0) {
    const l = Math.hypot(dx, dy) || 1;
    d.x += (dx / l) * Math.min(room - l, AHEAD.shoulder);
    d.y += (dy / l) * Math.min(room - l, AHEAD.shoulder);
    return;
  }
  const by = Math.min(Math.max(0, room - Math.abs(over)), AHEAD.shoulder);
  d.x += -uy * s * by;
  d.y += ux * s * by;
}
/** He has got past the man who was on him, for the word on the screen: nearer to the rim by a good foot. */
export const isPast = (h: Ent, d: Ent) => rimDist(h.x, h.y) < rimDist(d.x, d.y) - 1.2;
/** Is there a lane to dunk in: nobody on his feet in the way, and a run at it? */
export function openLane(sim: HoopSim, e: Ent): boolean {
  if (!sim.arc?.rules.ahead) return true;
  if (sim.park?.rules.run && !leftStanding(sim, e)) return false;
  const r = rimDist(e.x, e.y) || 1;
  const [ux, uy] = [(CT.rimX - e.x) / r, (CT.rimY - e.y) / r];
  if (Math.hypot(e.vx, e.vy) < AHEAD.run[0] && r > AHEAD.run[1]) return false;
  return !sim.ents.some((d) => {
    if (d.side === e.side || d.down || d.stun > 0) return false;
    const [dx, dy] = [d.x - e.x, d.y - e.y];
    const on = dx * ux + dy * uy;
    return on > 0.4 && on < r + 1.5 && Math.abs(dx * uy - dy * ux) < AHEAD.lane;
  });
}
/** His legs for a finish that isn't a dunk. */
export const onTheFloor = (e: Ent) => ({ ...fineOf(e.pl), vrt: 20, dnk: 20 });
