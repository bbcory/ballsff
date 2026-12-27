/**
 * A defender who got broken or dunked on (packs nba-falls and nba-falls2, scripts/athlete/anim/arcade_falls.py and arcade_falls_more.py): which fall, which way round, and which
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
  ankles: ["bk_sit", "bk_knees", "bk_back", "bk_split", "bk_reach", "bk_spin", "bk_head", "bk_crawl", "bk_side"],
  flat: ["pf_star", "pf_over", "pf_plank"],
  carried: ["pf_fold", "pf_belly", "pf_cover"],
  sat: ["pf_sat", "pf_rock", "pf_cover"],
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

/**
 * The park: dunked on, and by the rules still on his feet. The ball is dead after it anyway (a check up top), so he goes down in the picture alone, and
 * is up and on his way before it is live. `T` steps in all; then so long (seconds) to be back where the game has him; how fast he slides (feet a second).
 */
export const DUNKED = { T: 60, back: 0.85, slides: 9 } as const;
/** Not the man who has to bring the ball up, nor one who is down already. */
export const downToo = (over: number | undefined, check: { top: number; gets?: number } | null | undefined, isDown: boolean): over is number =>
  over !== undefined && !!check && check.top !== over && check.gets !== over && !isDown;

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
