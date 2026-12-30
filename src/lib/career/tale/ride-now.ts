/**
 * Career · which message the ride shows: what tale/ride.ts needs to know, read from the career's facts, and the ids this phone has shown. No engines, no drawing.
 */
import type { FiledFact, Stage } from "../contract";
import type { RideFrom, RideNow, RideSport, RideStanding } from "./ride";

/** The last game as the facts tell it; none yet in this stage: nothing. */
export function rideNow(sport: RideSport, stage: Stage, facts: readonly FiledFact[], starts: boolean, seen: readonly string[], standing?: RideNow["standing"]): RideNow {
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
    ...(standing ? { standing } : {}),
    turn: facts.length,
  };
}

/** From how near somebody is (-100…100, the same numbers the story reads) to how they write. Somebody who has stopped talking to him sends nothing. */
const CLOSE = 40, COLD = -25;
export function rideStanding(sport: RideSport, rel: Partial<Record<RideFrom, number>>, people: Readonly<Record<string, { silent?: boolean }>> = {}): Partial<Record<RideFrom, RideStanding>> {
  const out: Partial<Record<RideFrom, RideStanding>> = {};
  for (const who of ["friend", "rival"] as const) {
    const n = rel[who];
    if (n !== undefined && n >= CLOSE) out[who] = "close";
    if (n !== undefined && n <= COLD) out[who] = "cold";
  }
  // (The ids the two league stories give them.)
  const ids = sport === "nfl" ? ({ friend: "friend", rival: "tull" } as const) : ({ friend: "tay", rival: "bell" } as const);
  for (const who of ["friend", "rival"] as const) if (people[ids[who]]?.silent) out[who] = "gone";
  return out;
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
