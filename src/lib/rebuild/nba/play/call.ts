/**
 * Rebuild NBA · Gameday — what kind of basket it was, for the arcade games: one answer, on the `make` event, that the word, the light, the
 * buzz and the sound all go by. Pure. The rare ones are rare: a jump shot let go on the very step ("perfect"), and a dunk with a man
 * really under it ("over"). Everything else needs no word.
 */
import { CT, rimDist } from "./court";
import type { Ent, Flight, HoopSim } from "./sim";

export type Call = "layup" | "roll" | "jumper" | "perfect" | "dunk" | "over";
export const CALL = {
  /** From further out than this (feet) a lucky moment is a heave, not a perfect shot. */
  range: 29,
  /** A man in the air this near (feet) and no further from the rim than the dunker has it going in over him. */
  under: 0.85,
  /** Or he put him on the floor on the way (steps before it went in). */
  floor: 90,
} as const;

/**
 * A jump shot let go on the very step, by a thumb. In the Park it goes in, unless somebody gets a hand on it. `rhythm`: his last one was perfect,
 * so this one may be a step off. (A step is the narrowest there is, and with it alone a good thumb got only 1.7 times as many as an ordinary one.
 * Rhythm is what a steady thumb has: twice as many, one in four against one in eight.)
 */
export const isPerfect = (kind: string, auto: boolean, err: number, dist: number, rhythm = false) => kind === "jumper" && !auto && Math.abs(err) <= (rhythm ? 1 : 0) && dist <= CALL.range;

/** Who that dunk went down over, or null. */
export function overWhom(sim: HoopSim, e: Ent): Ent | null {
  const put = sim.arc!.put;
  if (put.by === e.i && sim.n - put.n < CALL.floor) return sim.ents[put.e] ?? null;
  let who: Ent | null = null;
  let near: number = CALL.under;
  for (const d of sim.ents) {
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    if (d.side !== e.side && !d.down && d.jump > 0 && r < near && rimDist(d.x, d.y) < Math.hypot(e.x - CT.rimX, e.y - CT.rimY) + 0.3) [who, near] = [d, r];
  }
  return who;
}
/** What it is called, and over whom. */
export function callOf(sim: HoopSim, e: Ent, f: Flight): { call: Call; under?: number } {
  if (f.kind === "dunk") {
    const d = overWhom(sim, e);
    return d ? { call: "over", under: d.i } : { call: "dunk" };
  }
  if (f.kind !== "jumper") return { call: "layup" };
  return { call: f.perfect ? "perfect" : f.swish ? "jumper" : "roll" };
}
