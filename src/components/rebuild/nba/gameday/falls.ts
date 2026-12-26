/**
 * A defender who got broken or dunked on (pack nba-falls, scripts/athlete/anim/arcade_falls.py): which fall, which way round, and which
 * moment of it to show. The game says how he went down, which way he slides and for how long; none of this changes any of that.
 */
import { infoOf, type Move } from "@/components/rebuild/athlete/athlete";
import { ready } from "@/components/rebuild/athlete/packs";
import { roll } from "./finishes";

export type Fell = "stumble" | "ankles" | "flat" | "sat" | "spun" | "carried";
/** And two that are nobody's word but the picture's: a man who stood there and took it, and the one who ran into him. */
export type Falls = Fell | "braced" | "bounced";
export const FALLS: Readonly<Record<Falls, readonly string[]>> = {
  stumble: ["bk_reel", "bk_hop", "bk_dip"],
  ankles: ["bk_sit", "bk_knees", "bk_back", "bk_split", "bk_reach", "bk_spin"],
  flat: ["pf_star", "pf_over"],
  carried: ["pf_fold", "pf_belly"],
  sat: ["pf_sat", "pf_rock"],
  spun: ["pf_top", "pf_knee"],
  // (Nobody is held after a charge: short, on his feet, and he can go.)
  braced: ["pf_brace", "pf_skid"],
  bounced: ["bk_reel", "bk_hop"],
};
/** Not the same one twice running for anybody (`last` = the fall before this one). */
export function fallOf(how: Falls, id: string, n: number, last = "", here: (x: string) => boolean = () => true): string {
  // (Only from those that are here and pass: the one it is like would do for none of them.)
  const can = FALLS[how].filter(here);
  const all = (can.length ? can : FALLS[how]).filter((x) => x !== last || can.length === 1);
  return all[Math.floor(roll("fall", id, n) * all.length)]!;
}
/**
 * The frame to show `k` steps (sixtieths) after he was beaten, of `T` in all. Falling and getting up take the time they were drawn in;
 * on the floor he stays as long as is left between. With too little time for that, all of it goes faster.
 */
export function fallAt(marks: readonly number[], k: number, T: number): number {
  const [, , rest, rise, end] = marks as [number, number, number, number, number];
  const [down, up] = [rest * 2, (end - rise) * 2];
  const q = Math.min(1, T / (down + up));
  const [a, b] = [down * q, T - up * q];
  if (k <= a) return (k / a) * rest;
  if (k >= b) return Math.min(end, rise + ((k - b) / (T - b)) * (end - rise));
  return rest + ((k - a) / (b - a)) * (rise - rest);
}

export interface Fall {
  id: Move;
  k: number;
  T: number;
  marks: readonly number[];
  n: number;
}
/** `left`: how far to his left he slides, −1 … 1. (Drawn going to his right; straight back, either way round.) */
export function startFall(how: Falls, id: string, n: number, T: number, left: number, last: string, only = ""): Fall & { mirror: boolean; own: string } {
  const own = only && ready<string>(only, "nba") === only ? only : fallOf(how, id, n, last, (x) => ready<string>(x, "nba") === x);
  const m = ready<Move>(own, "nba");
  return { id: m, own, k: 0, T, marks: infoOf(m).marks as readonly number[], n: infoOf(m).n, mirror: Math.abs(left) > 0.3 ? left > 0 : roll("fallside", id, n) < 0.5 };
}
