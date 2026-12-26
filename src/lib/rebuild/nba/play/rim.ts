/**
 * Rebuild NBA · Gameday — close to the basket, for both teams: what a close shot is worth with a man on it, who throws it down, and what
 * strength does when two men meet. Pure. Only in an arcade career game of a player made in the open builder (`CareerExt.feel`), and there for
 * everybody on the floor: the league's men get what he gets, or he would simply be stronger than all of them. No draws from the game's dice.
 */
import { ARC } from "./arcade";
import { fineOf } from "./career";
import { clamp } from "./court";
import { DRIVE, readShot, type Grade, type ShotRead } from "./shot";
import type { Ent, HoopSim } from "./sim";

export const RIM = {
  /** A covered close shot at 60 and at 90 before the thumb has its say, against an ordinary defense. */
  close: [0.22, 0.42],
  /** And what the thumb adds to it: more than the rating does. (The computer's men: as a decent thumb.) */
  timing: { perfect: 0.17, good: 0.09, auto: 0.05, off: 0.025, worst: 0.2 },
  /** Going up for a dunk: how good he is (each inch over 6-6 and each point of jump over 75 count) where he starts to, and over how many points it goes from never to always: alone, with one man home, with two. */
  dunk: { from: [62, 72, 83], over: [22, 20, 18], inch: 1.5, jump: 0.4 },
  /** Strength, by the point between the two: how much less the stronger man is stopped, who gives way, and what a reach at him is worth. */
  stop: 0.014,
  way: 0.008,
  strip: 0.012,
} as const;

const known = new WeakMap<HoopSim, boolean>();
/** Do these count in this game? */
export function bothWays(sim: HoopSim): boolean {
  let v = known.get(sim);
  if (v === undefined) known.set(sim, (v = !!sim.arc && !!sim.career && !!sim.rosters[sim.career.team].find((p) => p.id === sim.career!.id)?.cx?.feel));
  return v;
}
/** One number between 0 and 1 for a man and a trip: whether he goes up this time. (Worked out, not drawn: asking twice gives the same.) */
function mood(sim: HoopSim, e: Ent): number {
  let h = Math.imul(sim.trips + 1, 0x9e3779b1) ^ Math.imul(e.i + 11, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** How often a man this good goes up for it with this many home. */
export function jams(e: Ent, home: number): number {
  const f = fineOf(e.pl);
  const k = home > 1 ? 2 : home > 0 ? 1 : 0;
  return clamp((f.dnk + (f.vrt - 75) * RIM.dunk.jump + (e.pl.ht - 78) * RIM.dunk.inch - RIM.dunk.from[k]!) / RIM.dunk.over[k]!, 0, 1);
}
/** The shot he takes at the rim: a dunk or a lay-up. */
export function goesUp(sim: HoopSim, e: Ent, r: ShotRead, home: number, open: number, speed: number, toward: number): ShotRead {
  const drive = r.dist <= DRIVE && toward > 0.72 && speed > 7.5;
  if (r.kind !== "dunk" && !drive) return r;
  const f = fineOf(e.pl);
  const up = mood(sim, e) < jams(e, home);
  if (up === (r.kind === "dunk")) return r;
  // (Small men with ordinary legs get up there too, when they get up at all.)
  return readShot(e.pl.a, e.pl.ht, e.x, e.y, open, speed, toward, false, up ? { ...f, vrt: Math.max(f.vrt, 92) } : { ...f, vrt: 25, dnk: 25 }, up ? ARC.reach : 0);
}
const close = (kind: string, spot: number, dist: number, speed: number) => kind !== "dunk" && kind !== "ft" && spot === 0 && speed < 6 && dist < 6.5;
/** Standing close with a man on him. `off` = what this defense takes off (0 = ordinary). Never worse than it was, and an open one stays as it is. */
export function overHim(sim: HoopSim, e: Ent, r: ShotRead, open: number, speed: number, off: number): number {
  if (!bothWays(sim) || open >= 0 || !close(r.kind, r.spot, r.dist, speed)) return r.base;
  const [a, b] = RIM.close;
  const his = a! + ((fineOf(e.pl).cls - 60) / 30) * (b! - a!) + off * 0.6;
  const covered = clamp(-open * 1.6, 0, 1);
  return clamp(Math.max(r.base, r.base + (his - r.base) * covered), 0.01, 0.985);
}
/** What the release makes of it there; null where the ordinary rule goes. */
export function thumbSays(sim: HoopSim, r: ShotRead, grade: Grade, err: number, auto: boolean, open: number, speed: number): number | null {
  if (!bothWays(sim) || open >= 0 || !close(r.kind, r.spot, r.dist, speed)) return null;
  const T = RIM.timing;
  return auto ? T.auto : grade === "perfect" ? T.perfect : grade === "good" ? T.good : -Math.min(T.worst, 0.04 + Math.max(0, Math.abs(err) - 6) * T.off);
}
/** Points of strength he has on the other man. */
const on = (e: Ent, d: Ent) => fineOf(e.pl).str - fineOf(d.pl).str;
/** Two men run into each other: how much of his speed the man with the ball loses (a share of the usual). */
export const stopped = (sim: HoopSim, h: Ent, d: Ent): number => (bothWays(sim) ? clamp(1 - on(h, d) * RIM.stop, 0.4, 1.12) : 1);
/** Who gives way, on top of what it was. */
export const yields = (sim: HoopSim, a: Ent, b: Ent): number => (bothWays(sim) ? on(b, a) * RIM.way : 0);
/** A hand on the ball of a man who is hard to move. */
export const holdsOn = (sim: HoopSim, h: Ent, d: Ent): number => (bothWays(sim) ? clamp(1 - on(h, d) * RIM.strip, 0.55, 1.4) : 1);
