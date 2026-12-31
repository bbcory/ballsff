/**
 * Hands with no ball near (arcade, only the drawing): at a free throw the men round the lane stand as men do who wait for the shot, the two teams
 * don't go through their ways of standing in step, and in a dead ball one man in four walks about with his hands on his hips.
 */
import { roll } from "./finishes";

/** (A film of before and after turns it off.) */
export const IDLE = { on: true };
// (Six: with five, acts2.ts `turn` can put two of one five in the same.)
export const LANE = ["w_knees", "i_hips", "w_shorts", "w_toes", "w_loose", "w_peek"] as const;

/** The list a man goes round: the short one by the lane at a free throw; the second team starts half a list on, so no two opposite are in the same. */
export function listFor(list: readonly string[], team: number, lane = false): readonly string[] {
  if (!IDLE.on) return list;
  const l: readonly string[] = lane ? LANE : list;
  const k = team ? Math.ceil(l.length / 2) : 0;
  return [...l.slice(k), ...l.slice(0, k)];
}

/** From his id, so both phones say the same. */
export const onHips = (id: string): boolean => IDLE.on && roll("hips", id) < 0.25;
