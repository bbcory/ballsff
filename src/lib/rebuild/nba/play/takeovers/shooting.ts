/**
 * Rebuild NBA · Gameday — the three shooting takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Automatic (sig.zone): his spots. Tough Shot Maker (hot.sht): he hangs until the hand comes down. From Anywhere (pure.sht): range to half court. The gold and every contest stay what they are for everybody.
 */
import type { Ent, HoopSim } from "../sim";
import { SHOT } from "../shot";
import { CT, rimDist } from "../court";
import { owns, type Kind } from "./base";

/** From Anywhere, and he is somewhere it counts: past where a three gets harder, on this side of half court (from behind it a heave stays a heave). */
const far = (sim: HoopSim, e: Ent): boolean => e.y <= CT.half && rimDist(e.x, e.y) > SHOT.deepFrom && owns(sim, e, "pure.sht");
/**
 * From Anywhere: where his shot counts from. From way out it is worth what it is worth a step behind the line, straight in from where he stands: never more. A hand in
 * his face, his feet and his timing cost what they always cost.
 */
export function shotFrom(sim: HoopSim, e: Ent): readonly [x: number, y: number] {
  if (!far(sim, e)) return [e.x, e.y];
  const k = SHOT.deepFrom / rimDist(e.x, e.y);
  return [CT.rimX + (e.x - CT.rimX) * k, CT.rimY + (e.y - CT.rimY) * k];
}
/** How far that is. */
export const farAs = (sim: HoopSim, e: Ent, dist: number): number => (dist > SHOT.deepFrom && far(sim, e) ? SHOT.deepFrom : dist);
/** From Anywhere: his man can't wait for him at the line any more. */
export const comesOut = (sim: HoopSim, h: Ent): boolean => h.y <= CT.half && owns(sim, h, "pure.sht");

export const SHOOTING: Kind = {
  sights(sim, me, id) {
    if (id !== "pure.sht" || me.side !== 0) return [];
    // (Lit from the moment his team has it, so he sees where he may; brighter with him in it and the ball in his hands.)
    const his = sim.ball.state === "held" && sim.ball.holder === me.i;
    return [{ k: "zone", r: SHOT.deepFrom, at: his && far(sim, me) ? rimDist(me.x, me.y) : 0 }];
  },
};
