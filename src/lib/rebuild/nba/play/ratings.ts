/**
 * Rebuild NBA · Gameday — what a Career man's own ratings do in the arcade game that a person can feel. Pure.
 *
 * Every one is for the person's own man, in a career game with the arcade rules, and nowhere else: today's games, the franchise, solo and
 * online keep their formulas. Each is one plain thing, so that nothing he can put points in does nothing.
 */
import { fineOf } from "./career";
import { clamp } from "./court";
import type { Ent, HoopSim } from "./sim";

export const FEEL = {
  /** Stamina: how much quicker or slower he tires for each point away from 78, and the least and most of it. */
  tires: [0.028, 0.45, 1.55],
  /** His legs (1 fresh, 0 empty) where it starts to show, and where it is all there. (A coach sits him at 0.26.) */
  legs: [0.62, 0.26],
  /** All there: what it takes off his speed, his jump, his jump shot (make chance) and his perfect window (steps). */
  tired: { speed: 0.11, jump: 0.16, shot: 0.12, window: 0.8 },
} as const;

/** He is the person's own man in an arcade career. */
export const isHim = (sim: HoopSim, e: Ent): boolean => sim.career !== null && sim.arc !== null && e.team === sim.career.team && e.pl.id === sim.career.id && !!e.pl.cx;

/** Stamina: how fast his legs go against an ordinary man's. */
export const tiring = (e: Ent): number => clamp(1 - (fineOf(e.pl).sta - 78) * FEEL.tires[0], FEEL.tires[1], FEEL.tires[2]);
/** How tired he is where it shows: 0 = fine, 1 = running on nothing. */
export function tired(sim: HoopSim, e: Ent): number {
  if (!isHim(sim, e)) return 0;
  const legs = sim.energy[e.team][e.ri] ?? 1;
  return clamp((FEEL.legs[0] - legs) / (FEEL.legs[0] - FEEL.legs[1]), 0, 1);
}
