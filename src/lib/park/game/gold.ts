/**
 * Park · GOLD IS IN (Cory, Dec 26, 2026). A shot let go in the gold goes in, unless somebody really blocks it. How big the gold is, is the shooter's
 * rating and how far out he is, never luck; a man on him makes it smaller while he holds the ball, to be seen, and more so with a jump at the
 * right moment. Beside the gold is a green edge, which is good about as often as not; outside both it is a miss. The computer's men shoot by the
 * same gold and let go of it with a hand of their own, so being there counts against them just as much. Pure but for the ents it reads.
 *
 * Counted in whole steps of a sixtieth of a second, since a thumb is heard once a step: the smallest gold is one of them.
 */
import { CT } from "@/lib/rebuild/nba/play/court";
import type { ShotKind } from "@/lib/rebuild/nba/play/shot";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { crowded } from "./stand";

export const GOLD = {
  /** Steps of gold for a 50 with nobody on him: from three, from the middle, close in, a lay-up; and what each point of rating above 50 adds. */
  three: 1.4,
  mid: 2.8,
  short: 3.8,
  layup: 6,
  point: 0.085,
  /** Further out than this a three loses so much a foot. */
  deep: [26, 0.4],
  /** On fire: more. */
  fire: 1.5,
  /** How much of it a man who is all over the shooter takes away. */
  takes: 0.58,
  /** The green edge: steps on either side, and how often it is good with nobody on him and with somebody all over him. */
  edge: 3.5,
  green: [0.65, 0.28],
  /** A lay-up let go badly is still close to the rim. */
  close: 0.2,
  /** From how near a man bothers a shot, and from where on he can't bother it more (feet). */
  near: [6.2, 2.8],
  /** Just being in front of him; and on top of that a jump, and one at the right moment. */
  there: 0.4,
  jump: 0.14,
  timed: 0.58,
  /** Being behind him or beside him is worth this much of it. */
  behind: 0.4,
  /** The computer's hand: how far off it is with a brain that times it like a good player (2.4) and what each step of `touch` more adds; a teammate's. */
  hand: [4.7, 0.9],
  mate: 4.8,
} as const;

/**
 * The same gold on the person's own shots in five on five and career against the computer (`ArcadeRules.guard`), sized so that his shooting stays where
 * it was: how much of Park's gold a jump shot and a lay-up get there, how much of Park's odds a release on the edge has, and how much of the gold tired
 * legs take. What his night adds to a shot (a pass that found him, fire, badges) is added to the edge.
 */
export const FIVE = { jumper: 0.55, layup: 0.6, green: 0.75, tired: 0.35 };

/** What a shot has of it right now. */
export interface Gold {
  /** Steps of gold now, and with nobody on him. */
  n: number;
  full: number;
  /** How far its middle is from the top of the jump (0, or half a step late for an even number of steps). */
  mid: number;
  /** How much he is bothered, 0 to 1. */
  con: number;
}
export const goldRules = (sim: HoopSim): boolean => !!sim.park?.rules.court;

/** How much this man is bothered as he shoots: who is there, how near, and whether he has gone up at the right moment. */
export function bothered(sim: HoopSim, e: Ent): number {
  let c = 0;
  for (const d of sim.ents) {
    if (d.side === e.side || d.down || d.stun > 8) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    const near = clamp((GOLD.near[0] - r) / (GOLD.near[0] - GOLD.near[1]), 0, 1);
    if (!near) continue;
    const front = (d.x - e.x) * (CT.rimX - e.x) + (d.y - e.y) * (CT.rimY - e.y) > 0;
    const u = d.jump > 0 ? 1 - d.jump / 28 : -1;
    const up = u < 0 ? 0 : u > 0.18 && u < 0.82 && d.big === 2 ? GOLD.timed : GOLD.jump;
    const long = 1 + (d.pl.ht - e.pl.ht) * 0.02 + (d.pl.a.pdf - 75) * 0.006;
    c = Math.max(c, near * (front ? 1 : GOLD.behind) * (GOLD.there + up) * clamp(long, 0.75, 1.3));
  }
  // (Cage: a man who always takes the same shot, with somebody right up on him, has next to nothing left. stand.ts)
  if (sim.park?.rules.run && crowded(sim, e) < 1) c = Math.max(c, 0.95);
  return clamp(c, 0, 1);
}
/** The gold with nobody on him, in steps (not whole ones yet). */
export function fullGold(rating: number, kind: ShotKind, dist: number, three: boolean): number {
  const [from, foot] = GOLD.deep;
  const base = kind === "layup" ? GOLD.layup : three ? GOLD.three - Math.max(0, dist - from) * foot : dist > 14 ? GOLD.mid : GOLD.short;
  return Math.max(1, base + (rating - 50) * GOLD.point);
}
export function goldOf(full: number, con: number): Gold {
  const n = Math.max(1, Math.round(full * (1 - GOLD.takes * con)));
  return { n, full: Math.max(1, Math.round(full)), mid: n % 2 ? 0 : 0.5, con };
}
/** Is a release `err` steps off the top of the jump in the gold, on its edge, or neither? */
export const lands = (g: Gold, err: number): "gold" | "edge" | "" => {
  const d = Math.abs(err - g.mid);
  return d < g.n / 2 ? "gold" : d < g.n / 2 + GOLD.edge ? "edge" : "";
};
export const edgeChance = (con: number) => GOLD.green[0] + (GOLD.green[1] - GOLD.green[0]) * con;
/** How far off a computer's man lets go, in steps (one standard deviation). */
export function handOf(sim: HoopSim, e: Ent): number {
  const t = sim.park!.brain(e.team).touch;
  return t === undefined ? GOLD.mate : GOLD.hand[0] + (t - 2.4) * GOLD.hand[1];
}
/** What such a shot is worth, for whoever has to decide whether to take it: the share that lands in the gold, and on its edge. */
export function goldChance(sim: HoopSim, e: Ent, rating: number, kind: ShotKind, dist: number, three: boolean, con: number): number {
  const g = goldOf(fullGold(rating, kind, dist, three), con);
  // (A person's hand isn't known; a fair one.)
  const sd = sim.park!.people.has(e.i) ? 4 : handOf(sim, e);
  const within = (w: number) => erf(w / (sd * Math.SQRT2));
  const [a, b] = [within(g.n / 2), within(g.n / 2 + GOLD.edge)];
  return clamp(a + (b - a) * edgeChance(con) + (kind === "layup" ? (1 - b) * GOLD.close : 0), 0.02, 0.98);
}
/** From how open he is (the game's own −1 to 1) to how bothered he would be. */
export const conOf = (open: number) => clamp((0.8 - open) / 1.6, 0, 1) * (GOLD.there + 0.4);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** (Abramowitz and Stegun 7.1.26: near enough, and the same on every machine.) */
function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * x);
  return 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
}
