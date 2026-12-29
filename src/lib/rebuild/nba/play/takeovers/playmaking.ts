/**
 * Rebuild NBA · Gameday — the three playmaking takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Dime Time (sig.maestro): a lob to anybody near the rim. Ankle Breaker (hot.ply): two different moves in a row sit his man down. Everybody Eats (pure.ply): the free man glows and shoots at once.
 */
import { fineOf } from "../career";
import { clamp, rimDist } from "../court";
import { dunkReach } from "../shot";
import type { Ent, HoopSim } from "../sim";
import { owns, rare, type Kind } from "./base";

/**
 * Dime Time: how near the rim the man has to be by how rare it is (feet, Bronze, Legend), the legs he needs, how far off the rim the pass has to come from; and how
 * often a man at the rim gets a hand on it: anybody there, what each inch he is taller than the other adds, and the most.
 */
export const DIME = { near: [9, 13], legs: 4, from: 8, home: 6, hand: 0.1, inch: 0.025, most: 0.45 } as const;
/** Dime Time: may he throw it up to him right now? With a man on him, standing or going: only near the rim, and only to somebody who gets up there. */
export function upToHim(sim: HoopSim, e: Ent, t: Ent): boolean {
  if (sim.mode !== "half" || t.down || t.stun > 0 || !owns(sim, e, "sig.maestro")) return false;
  const [a, b] = DIME.near;
  return rimDist(t.x, t.y) <= a + (b - a) * rare(e) && rimDist(e.x, e.y) >= DIME.from && dunkReach(t.pl.a, t.pl.ht, t.pl.cx?.f) >= DIME.legs;
}
/** What that costs when it isn't a lob anybody would throw: whoever is at the rim can get to it, the taller the more. Who, and how likely. */
export function atTheRim(sim: HoopSim, t: Ent): { p: number; by: number } {
  let best = { p: 0, by: -1 };
  for (const d of sim.ents) {
    if (d.side === t.side || d.stun > 0 || d.down || rimDist(d.x, d.y) > DIME.home) continue;
    const p = clamp(DIME.hand + (d.pl.ht - t.pl.ht) * DIME.inch, 0.04, DIME.most);
    if (p > best.p) best = { p, by: d.i };
  }
  return best;
}

/**
 * Ankle Breaker: the smallest beat a second move has to have; the chance he sits down by how rare it is (Bronze, Legend), what is added when he was going the wrong
 * way or had just reached, and what a point of handle over his man's defense is worth. `room`: a man this many feet off him keeps his feet, always.
 */
export const BREAKER = { beat: 9, p: [0.2, 0.3], leaning: 0.14, edge: 0.005, most: 0.5, room: 4.6 } as const;
/**
 * Ankle Breaker: a second move right after a DIFFERENT one puts his man on the floor. The chance of it, 0 when that isn't what he did (the same one twice is
 * nothing), and what the other one can do about it: give him a step. Whoever has been down lately is careful, and a move that broke somebody is expected: both stay as they are for everybody (plays.ts).
 */
export function sitsDown(sim: HoopSim, h: Ent, d: Ent, beat: number, caught: boolean): number {
  if (beat < BREAKER.beat || h.combo < 1 || Math.hypot(d.x - h.x, d.y - h.y) >= BREAKER.room || !owns(sim, h, "hot.ply")) return 0;
  if ((sim.arc!.lately.used.get(h.pl.id)?.k ?? 1) > 1) return 0;
  const [a, b] = BREAKER.p;
  return clamp(a + (b - a) * rare(h) + (caught ? BREAKER.leaning : 0) + (fineOf(h.pl).hnd - d.pl.a.pdf) * BREAKER.edge, 0.1, BREAKER.most);
}

export const PLAYMAKING: Kind = {
  sights(sim, me, id) {
    // (Dime Time: whoever he could throw it up to lifts a hand.)
    if (id !== "sig.maestro" || sim.ball.state !== "held" || sim.ball.holder !== me.i) return [];
    return sim.ents.filter((t) => t.side === me.side && t !== me && upToHim(sim, me, t)).map((t) => ({ k: "man" as const, e: t.i, how: "hand" as const }));
  },
};
