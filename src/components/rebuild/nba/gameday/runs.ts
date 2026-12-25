/**
 * How each man runs, the arcade way (pack nba-runs, scripts/athlete/anim/arcade_runs.py). It is his for as long as he plays, by his
 * build and who he is, so it is the same on both phones. Between plays some of them drag themselves back.
 */
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { roll } from "./finishes";

const WAYS: readonly [string, (big: boolean, small: boolean) => number][] = [
  ["", () => 1],
  ["big", (big, small) => (big ? 3 : small ? 0 : 0.5)],
  ["glide", (big, small) => (big ? 0.3 : small ? 1.6 : 1.4)],
  ["pump", (big, small) => (big ? 0.2 : small ? 1.4 : 1)],
  ["loose", () => 1],
  ["prowl", (big) => (big ? 0.4 : 1)],
];
/** `stop`: which stop in play this is, while the ball is dead. */
export function gaitOf(p: Pick<PPlayer, "id" | "ht">, dead: boolean, stop: number): string {
  if (dead && roll("tired", p.id, stop) < 0.3) return "tired";
  const all = WAYS.map(([id, w]) => [id, w(p.ht >= 81, p.ht <= 75)] as const);
  let u = roll("gait", p.id) * all.reduce((t, x) => t + x[1], 0);
  return (all.find((x) => (u -= x[1]) <= 0) ?? all[0]!)[0];
}

/** What he is running for, from what anybody can see: the arcade game that never stops has men at full speed most of the time. */
export interface Run {
  id: string;
  /** Which few seconds of the game these are: he doesn't ask for it every time. */
  turn: number;
  /** Feet a second, and whether that is towards the basket this end (the one being attacked). */
  speed: number;
  home: boolean;
  guard: boolean;
  has: boolean;
  /** Where the ball is from the way he faces: 0 straight ahead, positive to his left, π behind him. */
  ball: number;
  /** Feet in from the nearest sideline. */
  wide: number;
  held: boolean;
}
/** Over his left shoulder, or (-) his right. */
export type Why = "" | "back" | "back-" | "lane" | "lane-";
/**
 * Getting back with an eye on the ball over one shoulder, or up the sideline with a hand up for it. `was` = what he is doing now and
 * for how long: he goes on with it down to a slower speed than he starts it at, and changes shoulder only for good reason.
 */
export function whyOf(r: Run, was: { why: Why; t: number }): Why {
  const on = was.why !== "";
  const away = Math.abs(r.ball);
  if (r.has || r.speed < (on ? 10.5 : 13.5) || away < (on ? 0.6 : 0.95)) return "";
  const lane = !r.guard && r.home;
  if (lane && (!r.held || r.wide > (on ? 17 : 13))) return "";
  // (The team that scored turns and runs before the floor has turned round.)
  if (r.guard && !r.home) return "";
  const left = r.ball > 0;
  // (Straight behind him is over whichever shoulder he is looking already.)
  const stay = on && (was.t < 0.7 || away > 2.7 || away < 0.8);
  const side = (stay ? !was.why.endsWith("-") : left) ? "" : "-";
  const kind = on ? was.why.slice(0, 4) : lane && roll("ask", r.id, r.turn) < 0.7 ? "lane" : "back";
  return `${kind}${side}` as Why;
}

/** Over a run, waist up: what a man does who has just scored and is on his way back. */
export const RUN_CHEERS = ["er_fist", "er_point", "er_tap", "er_arms", "er_ear"] as const;
export const runCheerOf = (id: string, n: number): string => RUN_CHEERS[Math.floor(roll("runcheer", id, n) * RUN_CHEERS.length)]!;
