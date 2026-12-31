/**
 * Career: the late years (Dec 31). Nobody plays until 62. From about 34 (a running back 30, a passer 38) the trainer
 * says so, the body goes a little faster each year, offers shrink to one year and then to a camp invite, and at the
 * end comes one last season, said before it is played. Nobody is thrown out from one day to the next: a career from
 * before that is already past the age gets that last season too. New look only. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerPos } from "./contract";

export const LATE = { on: true };
export const lateOn = () => LATE.on && arcadeOn();

/** A career this good (the Legacy score; 74 is a strong Hall case) may go longer in basketball. */
export const GREAT = 90;
const FOOTBALL: string[] = ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"];

/** The age of the first late season. */
export const lateFrom = (pos: CareerPos) => (pos === "QB" ? 38 : pos === "RB" ? 30 : 34);
/** The age of the latest season he can start. */
export function lateCap(pos: CareerPos, score: number): number {
  if (!FOOTBALL.includes(pos)) return score >= GREAT ? 42 : 38;
  return pos === "QB" ? 41 : 38;
}

export type Late = "no" | "smaller" | "camp" | "last" | "over" | "quiet";
/** What the season he'd play at `age` is. `lastDone`: the one called his last has been played. */
export function lateStep(pos: CareerPos, age: number, score: number, lastDone: boolean): Late {
  if (!lateOn()) return "no";
  if (lastDone) return "over";
  if (age < lateFrom(pos)) return "no";
  const cap = lateCap(pos, score);
  return age >= cap ? "last" : age >= cap - 1 ? "camp" : "smaller";
}

/** What is left of his price, 1 before the late years. */
export const lateMoney = (pos: CareerPos, age: number) => (!lateOn() || age < lateFrom(pos) ? 1 : Math.max(0.4, 1 - 0.1 * (age - lateFrom(pos) + 1)));
/** How much faster the body goes at this birthday. */
export const lateFade = (pos: CareerPos, age: number) => (!lateOn() || age < lateFrom(pos) ? 1 : 1 + 0.12 * (age - lateFrom(pos) + 1));

/**
 * Basketball: whether any camp will have him for a season at `age`. Past the first late season it is not sure: the lower he
 * is rated and the older, the likelier the phone stays quiet, so careers end anywhere from about 34 to 38. A very great one
 * is always asked. `u` is a seeded 0 to 1. (Only ever asked of a man who has had the trainer's word a season before.)
 */
export function campCalls(pos: CareerPos, age: number, ovr: number, score: number, u: number): boolean {
  if (!lateOn() || age <= lateFrom(pos) || score >= GREAT) return true;
  return u < Math.min(1, Math.max(0.05, 0.6 + (ovr - (62 + 2 * (age - 35))) / 12));
}

/** What the trainer tells him before it. */
export function trainerLine(step: Late, pos: CareerPos, age: number): string {
  if (step === "smaller")
    return ["The trainer is honest with you: you take a day longer to come back than you did.", "The trainer has you on a new program. The old one would break you now.", "The trainer has stopped saying you look great. He says you look ready enough."][Math.min(2, Math.max(0, age - lateFrom(pos)))]!;
  if (step === "camp") return "The trainer thinks your body has a camp in it. He won't promise more than that.";
  if (step === "last") return "The trainer sits down with you. Make this next one the last, and know it going in.";
  if (step === "quiet") return "The phone didn't ring this summer. No camp wants you, and the trainer had seen it coming.";
  if (step === "over") return "That was the last one. The trainer doesn't argue it, and neither do you.";
  return "";
}
