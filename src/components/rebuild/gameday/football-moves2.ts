/**
 * Picks from the arcade catalog's packs (scripts/athlete/football/two_*.py): releases and cuts so far. Each gives null when
 * the switch is off or the pack isn't here yet, and football-moves.ts picks as it always has. The same rules as there: only
 * things both phones know, never Math.random, never the same one twice running for one man.
 */
import { arcadeFootball } from "../athlete/football-set";
import { has } from "../athlete/packs";
import { choose, type Choice, type Man } from "./football-moves";

const up = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));
const pick = (of: readonly Choice[], m: Man, when: number, last: string | undefined) => {
  if (!arcadeFootball()) return null;
  const got = of.filter(([id, w]) => w > 0 && has(id, "nfl"));
  return got.length > 1 ? choose(got, m.seed, when, last) : null;
};

/** Off the line. `won` = he beat the man in his face, `held` = he was slowed by him, `free` = nobody touched him. */
export function release2(m: Man, when: number, last: string | undefined, how: "won" | "held" | "free"): string | null {
  const quick = up(m.agi, 68, 92);
  const strong = up(m.wt, 200, 250);
  if (how === "held") return pick([["rlSwipe", 1], ["rlHop", 0.7 + quick * 0.4], ["rlUnder", 0.6 + strong * 0.6]], m, when, last);
  if (how === "won") return pick([["rlOver", 0.8 + strong * 0.4], ["rlUnder", 0.8 + strong * 0.4], ["rlSell", 0.7 + quick * 0.7], ["rlSwipe", 0.8], ["rlStack", 0.6]], m, when, last);
  return pick([["rlBlast", 1.2], ["rlHop", 0.5 + quick * 0.6], ["rlSkip", 0.7], ["rlSell", 0.3 + quick * 0.5]], m, when, last);
}

export interface Cut {
  /** Radians round, either way. */
  turn: number;
  /** Yards past the line. */
  deep: number;
  /** He settles there and waits for the ball. */
  sits: boolean;
  /** The second corner of a double move. */
  again: boolean;
}
/** A corner in his route. */
export function cut2(m: Man, when: number, last: string | undefined, c: Cut): string | null {
  const a = Math.abs(c.turn);
  const quick = up(m.agi, 68, 92);
  const long = c.deep > 9;
  if (c.sits && a > 1) return pick(c.deep > 10 ? [["brBrake", 1.2], ["brTurf", 0.4 + quick * 0.6], ["brCurl", 1], ["brPivot", 0.6]] : [["brHitch", 1.2], ["brCurl", 1], ["brPivot", 0.5 + quick * 0.4]], m, when, last);
  if (c.again) return pick([["brGo", 1], ["brIdle", 0.8], ["brDuck", 0.5], ["brWhip", 0.4]], m, when, last);
  if (a > 2.1) return pick([["brWhip", 1], ["brDuck", 0.8], ["brTurf", 0.8], ["brBrake", 0.6]], m, when, last);
  if (a > 1.25) return pick([["brOut", 1.1], ["brLean", 0.8], ["brClub", 0.8], ["brCross", 0.8], ["brShake", long ? 0.6 + quick * 0.5 : 0.3], ["brRock", long ? 0.3 + quick * 0.4 : 0]], m, when, last);
  return pick(long ? [["brPost", 1.1], ["brCorner", 1], ["brBound", 0.8], ["brSlant", 0.4]] : [["brSlant", 1.3], ["brChop", 0.9], ["brBound", 0.4], ["brCorner", 0.3], ["brLean", 0.5]], m, when, last);
}
