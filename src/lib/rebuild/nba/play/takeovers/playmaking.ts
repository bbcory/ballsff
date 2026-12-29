/**
 * Rebuild NBA · Gameday — the three playmaking takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Dime Time (sig.maestro): a lob to anybody near the rim. Ankle Breaker (hot.ply): two different moves in a row sit his man down. Everybody Eats (pure.ply): the free man glows and shoots at once.
 */
import { fineOf } from "../career";
import { clamp } from "../court";
import type { Ent, HoopSim } from "../sim";
import { owns, rare, type Kind } from "./base";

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

export const PLAYMAKING: Kind = {};
