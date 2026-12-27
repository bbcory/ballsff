/**
 * Career · which message the ride shows: what tale/ride.ts needs to know, read from the career's facts, and the ids this phone has shown. No engines, no drawing.
 */
import type { FiledFact, Stage } from "../contract";
import type { RideNow, RideSport } from "./ride";

/** The last game as the facts tell it; none yet in this stage: nothing. */
export function rideNow(sport: RideSport, stage: Stage, facts: readonly FiledFact[], starts: boolean, seen: readonly string[]): RideNow {
  let i = facts.length - 1;
  while (i >= 0 && facts[i]!.k !== "game.win" && facts[i]!.k !== "game.loss") i--;
  const f = facts[i];
  // (What else was said about that same game stands in the same season and step.)
  const also = (k: string) => !!f && facts.some((x) => x.k === k && x.s === f.s && x.at === f.at);
  return {
    sport,
    stage,
    ...(f ? { last: { won: f.k === "game.win", night: also("game.big") ? ("big" as const) : also("game.dud") ? ("bad" as const) : ("middling" as const), started: starts } } : {}),
    seen,
    turn: facts.length,
  };
}

type Store = Pick<Storage, "getItem" | "setItem">;
const key = (career: string) => `bb.career.ride.${career}`;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
export function rideSeen(career: string, s: Store | null = store()): string[] {
  try {
    const v = JSON.parse(s?.getItem(key(career)) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function keepSeen(career: string, id: string, s: Store | null = store()): void {
  try {
    s?.setItem(key(career), JSON.stringify([...rideSeen(career, s).filter((x) => x !== id), id].slice(-60)));
  } catch {
    // (Nothing kept: it may come again.)
  }
}
