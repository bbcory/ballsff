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
