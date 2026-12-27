/**
 * Park · ON THE BALL (Cory, Dec 26, 2026: defense "still feels not that good ... as far as actually contesting shots"). What a person's own man
 * does in front of the man with the ball, under the court's rules. Every bit of it is his thumb's: he slides along only while the thumb goes the
 * way the ball goes, he cuts a drive off only where the thumb has brought him in time, and a hand is called good only for a jump on time. A
 * thumb that rests or goes the wrong way gets nothing. Pure, no dice.
 *
 * The same in five on five and in career games against the computer (`ArcadeRules.guard`, given by their screens only: a game that is skipped, one
 * between two people, and the game without the arcade know nothing of it). There the person's man is the one in his hand.
 */
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { GOLD, goldRules } from "./gold";

export const ONBALL = {
  /** He slides with a man this near (feet), who goes at least this fast to the side (feet a second), while this much of the thumb goes that way too. */
  near: 9.5,
  goes: 2.5,
  thumb: 0.35,
  /** How much of his own steps he then takes from the other man's, how hard he closes to his spot, and how much quicker his feet are. */
  with: 0.8,
  close: 4,
  quick: 1.06,
  /** As long as the thumb goes that way he gets this far in front of him to that side (feet): that is what stops a man who always goes there. */
  lead: 1.6,
  /** Sliding he is on his feet: a move back the other way costs him a step (at most this many steps), and never puts him down. So long after the slide (steps). */
  step: 16,
  set: 26,
  /** And if the thumb turns with him within so many steps after that move, he pushes off: so much quicker than his usual feet, and even from beside him (feet). */
  turn: [48, 1.65, 3],
  /** A drive: this fast at the rim (feet a second), from this far out to this near (feet). */
  drive: 7,
  from: [24, 5],
  /** Cut off: he is this near and this square in the way (feet), the thumb was down in the last so many steps, and he stands or slides, not chases. */
  reach: 3.5,
  square: 1.3,
  fresh: 40,
  /** The man with the ball then has to stop and start again (steps); not twice within so many. */
  held: 22,
  again: 100,
  /** A hand up counts from this near (feet). */
  hand: GOLD.near[0] - 0.9,
} as const;

/** What is remembered of a person's man on defense: when he last slid, was crossed over, had the thumb on the stick; and when a drive was last cut off. */
export class Guarding {
  readonly slid = new Map<number, number>();
  readonly crossed = new Map<number, number>();
  readonly steered = new Map<number, number>();
  walled = -999;
}
const plain = (sim: HoopSim): boolean => !sim.park && !!sim.arc?.rules.guard && sim.human[1] && !sim.human[0];
const on = (sim: HoopSim): boolean => goldRules(sim) || plain(sim);
const notes = (sim: HoopSim): Guarding => sim.park ?? sim.arc!.guarding;
const his = (sim: HoopSim, i: number): boolean => (sim.park ? sim.park.people.has(i) : sim.ctrl[1] === i);

/** The man with the ball, if this is a person's man guarding him under the court's rules. */
function mark(sim: HoopSim, d: Ent): Ent | null {
  if (!on(sim) || sim.park?.check || sim.phase !== "live" || !his(sim, d.i) || d.stun > 0 || d.down || d.jump > 0) return null;
  const h = sim.handler();
  return h && h.side !== d.side && h.man === d.i && h.act === "idle" && !sim.park?.people.has(h.i) ? h : null;
}

/** The way his thumb goes (tx, ty, feet a second), made into a slide along with the man he guards; null = the thumb isn't going with him. */
export function slides(sim: HoopSim, d: Ent, tx: number, ty: number, top: number): [number, number] | null {
  const h = mark(sim, d);
  const t = Math.hypot(tx, ty);
  if (!h || t < top * 0.3 || Math.hypot(h.x - d.x, h.y - d.y) > ONBALL.near) return null;
  const r = rimDist(h.x, h.y) || 1;
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  // (Behind him there is nothing to slide in front of: he has to run.)
  const push = sim.n - (notes(sim).crossed.get(d.i) ?? -999) < ONBALL.turn[0];
  if ((d.x - h.x) * ux + (d.y - h.y) * uy < (push ? -ONBALL.turn[2] : 0)) return null;
  const side = h.vx * -uy + h.vy * ux;
  const mine = (tx * -uy + ty * ux) / t;
  if (Math.abs(side) < ONBALL.goes || mine * Math.sign(side) < ONBALL.thumb) return null;
  notes(sim).slid.set(d.i, sim.n);
  const k = ONBALL.with * Math.min(1, t / top);
  const to = Math.sign(side) * ONBALL.lead;
  let [x, y] = [tx + (h.vx + (d.tx - uy * to - d.x) * ONBALL.close - tx) * k, ty + (h.vy + (d.ty + ux * to - d.y) * ONBALL.close - ty) * k];
  const v = Math.hypot(x, y);
  const most = top * (push ? ONBALL.turn[1] : ONBALL.quick);
  if (v > most) [x, y] = [(x / v) * most, (y / v) * most];
  return [x, y];
}

/** Is he sliding with him right now, and so on both feet whichever way it goes next? */
export const onHisFeet = (sim: HoopSim, d: Ent): boolean => on(sim) && sim.n - (notes(sim).slid.get(d.i) ?? -999) <= ONBALL.set;

/** A move against a man who was sliding along: what it costs him, and from here on he may push off after it. */
export function stepped(sim: HoopSim, d: Ent, beat: number): number {
  notes(sim).crossed.set(d.i, sim.n);
  return Math.min(beat, ONBALL.step);
}

/** Has a person's man got in front of a drive in time? Then it stops there. Called once a step, before the bodies meet. */
export function cutsOff(sim: HoopSim) {
  if (!on(sim)) return;
  const p = notes(sim);
  for (const d of sim.ents) {
    if (!his(sim, d.i)) continue;
    const s = sim.park?.sticks.get(d.i) ?? [sim.sx[d.side], sim.sy[d.side]];
    if (Math.hypot(s[0], s[1]) > 0.3) p.steered.set(d.i, sim.n);
    const h = mark(sim, d);
    if (!h || (h.lock ?? 0) > 0 || sim.n - p.walled < ONBALL.again || sim.n - (p.steered.get(d.i) ?? -999) > ONBALL.fresh) continue;
    const r = rimDist(h.x, h.y) || 1;
    if (r > ONBALL.from[0] || r < ONBALL.from[1]) continue;
    const v = Math.hypot(h.vx, h.vy);
    if ((h.vx * (CT.rimX - h.x) + h.vy * (CT.rimY - h.y)) / r < ONBALL.drive) continue;
    const [dx, dy] = [d.x - h.x, d.y - h.y];
    const before = (dx * h.vx + dy * h.vy) / v;
    if (before <= 0.8 || before > ONBALL.reach || Math.abs(dx * h.vy - dy * h.vx) / v > ONBALL.square) continue;
    p.walled = sim.n;
    sim.drive = 0;
    if (sim.arc) sim.arc.tell = null;
    h.lock = ONBALL.held;
    h.mv = 0;
    h.burst = 0;
    h.vx *= 0.2;
    h.vy *= 0.2;
    [h.tx, h.ty] = [h.x, h.y];
    sim.events.push({ k: "wall", n: sim.n, e: h.i, by: d.i });
  }
}

/** He has gone up at a shot at the right moment, near enough to matter: said as he presses, not after the ball is gone. */
export function handUp(sim: HoopSim, d: Ent, at: Ent | undefined) {
  if (!at || !on(sim) || !his(sim, d.i) || Math.hypot(at.x - d.x, at.y - d.y) > ONBALL.hand) return;
  sim.events.push({ k: "hand", n: sim.n, e: at.i, by: d.i });
}
