/**
 * The runner's moves of the second pack (nfl-jukes2, scripts/athlete/football/pk_jukes2.py), arcade look only: what he is about to do, for the
 * man in front of him to read; two moves run together when one follows straight on another; and more ways of doing what football-moves.ts
 * picks. That file still picks first: this one keeps its pick or swaps it for one of its own. Like there, nothing here is left to chance
 * that both phones don't know, and a Career player's chosen set always wins.
 */
import { arcadeFootball } from "../athlete/football-set";
import { choose, type Man } from "./football-moves";

export type BallKind = "juke" | "spin" | "truck" | "stiff" | "hurdle" | "dive";
/** The move he made before this one, and how long ago it began (seconds). */
export interface Before {
  kind: BallKind;
  ago: number;
}
/** One move this soon after another is one movement. */
export const STRING = 1.1;
const up = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));

/** `base` = what football-moves.ts picked. Jukes and spins come without their direction, as there. */
export function runnerMove(kind: BallKind, base: string, m: Man, when: number, last: string | undefined, set: string | undefined, o: { before?: Before | undefined; goal?: boolean; side?: boolean } = {}): string {
  if (!arcadeFootball() || set !== undefined) return base;
  const quick = up(m.agi, 66, 92);
  const strong = up(m.pow, 62, 90);
  const b = o.before && o.before.ago < STRING ? o.before.kind : null;
  if (kind === "spin") {
    // Out of the move he was in, into this one.
    if (b === "juke") return "spin6";
    if (b === "stiff") return "spin7";
    if (b === "truck") return "spin8";
    return base;
  }
  if (kind === "juke") return choose([[base, 3], ["juke13", 0.35 + quick * 0.5], ["juke12", 0.35 + quick * 0.4]], m.seed, when, last);
  if (kind === "truck") return /^stiff/.test(base) ? base : choose([[base, 2], ["truck5", 0.4 + (1 - strong) * 0.4]], m.seed, when, last);
  if (kind === "stiff") return choose([["stiff2", 1], ["stiff4", 0.9]], m.seed, when, last);
  // (Not the sideways one: a man at his knees is right in front of him.)
  if (kind === "hurdle") return choose([["hurdle", 1], ["hurdle4", 0.9], ["hurdle2", 0.6], ["hurdle3", 0.4]], m.seed, when, last);
  return o.goal ? choose([[base, 1], ["dive4", 1], ["dive5", 0.7]], m.seed, when, last) : base;
}

/** Hit high from one side and still going: now and then it spins him round. */
export function staggerSpin(base: string, m: Man, when: number, last: string | undefined, by: { low: boolean; side: boolean }): string {
  if (!arcadeFootball()) return base;
  // (A hand on a man at his knees, or over him.)
  if (by.low) return choose([[base, 1.6], ["stiff5", 1]], m.seed, when, last);
  return by.side ? choose([[base, 1.8], ["spin5", 1]], m.seed, when, last) : base;
}

/** In one of these he is showing it already, or is past showing anything. (Not the end of a handoff: what is coming matters more.) */
const BUSY = /^(juke|spin|truck|stiff|hurdle|stagger|dive|slide|tk|ct)/;
/** What he shows a person on defense before he does it (`sim.cue`): null when he has nothing to show, or is in a move already. */
export const cueOf = (cue: "cut" | "power" | null, doing: string): string | null => (!arcadeFootball() || !cue || BUSY.test(doing) ? null : cue === "cut" ? "cueCut" : "cuePower");
