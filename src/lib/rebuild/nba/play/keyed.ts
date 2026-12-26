/**
 * Rebuild NBA · Gameday — how a defense keys on the person's man in an arcade career, for a player from the open builder. Pure.
 *
 * It used to look at his points alone, so whoever scored more than a man of his rating "should" was squeezed back to that number, a good thumb
 * the same as a poor one, only sooner. Now it looks at how he gets them. Points on few shots bring less of it, volume brings more. It costs him
 * most when he forces one over it, hardly anything when he is open, and the pass out of it finds a teammate alone.
 */
import { clamp } from "./court";

/** What an ordinary thumb puts up at his rating: points a minute, and points for each shot. */
export interface Usual {
  pts: number;
  shot: number;
  /** How hard they hold on to him: a star is what the whole plan is about (1 = an ordinary starter). */
  grip: number;
}
export const KEY = {
  /** Points before anybody minds, the share of his usual pace that is his for free, and how many more until all of them are on him. */
  from: 2,
  free: 0.8,
  span: 5,
  /**
   * How much each point above (or below) his usual for the shots he took counts for him (or against him), and the most of it. (1.2 until Dec 26: somebody
   * who waited for his man's feet to be wrong was guarded as if he had six points less, and a 97 got to 39 a game.)
   */
  how: 0.35,
  most: 6,
  /** All of it on him: what a look costs (make chance), by how open it is: this much with a man near him, more covered, less open. */
  cost: 0.44,
  even: 0.8,
  open: 0.9,
  least: 0.2,
  /** How much harder they hold on for each point over an ordinary starter's 78. */
  grip: 0.105,
  /** And what it is worth to the man he finds. */
  pass: 0.15,
};
/** Points a game at each rating in the pros for an ordinary thumb, 32 minutes: a 97 is one of the best seasons anybody has had. */
const PRO: readonly (readonly [number, number])[] = [[60, 9], [70, 14], [80, 20], [88, 22.5], [92, 25.5], [97, 30], [99, 31]];
export function usualPro(ovr: number): Usual {
  let i = 1;
  while (i < PRO.length - 1 && ovr > PRO[i]![0]) i++;
  const [a, b] = [PRO[i - 1]!, PRO[i]!];
  const pts = a[1] + ((clamp(ovr, a[0], 99) - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  return { pts: pts / 32, shot: 0.95 + (ovr - 78) * 0.011, grip: 1 + Math.max(0, ovr - 78) * KEY.grip };
}
/** 0 = he is guarded like anybody, 1 = the whole defense is on him. */
export function keying(u: Usual, pts: number, fga: number, min: number): number {
  const how = clamp((pts - u.shot * fga) * KEY.how, -KEY.most, KEY.most);
  return clamp((pts - how - KEY.from - u.pts * KEY.free * min) / KEY.span, 0, 1);
}
/** What it takes off his look. */
export const keyedCost = (u: Usual, attention: number, open: number): number => attention * KEY.cost * u.grip * clamp(KEY.even - open * KEY.open, KEY.least, 1.6);
