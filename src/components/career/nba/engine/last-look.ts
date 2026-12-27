/**
 * Career · Basketball: the moment after a stretch of his is over. What was played is in the box score already; the
 * floor goes on under the picture until everybody is back on it. (It used to stand still: a man on his way down from
 * a dunk or a rebound hung in the air for more than a second.)
 */
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Seconds the last play is looked at, and the most it waits for somebody still in the air. */
export const LOOK = 1.3;
const MOST = 2;

/** One step of a floor nothing counts on any more. */
export function runOn(sim: HoopSim) {
  if (sim.phase !== "final") return sim.step();
  // (After the last horn the game itself doesn't move: they come down, and run out their last steps.)
  for (const e of sim.ents) {
    if (e.jump > 0) {
      e.jump--;
      const u = 1 - e.jump / 28;
      e.z = Math.min(e.z, 2.1 * 4 * u * (1 - u));
    }
    e.x += e.vx / 60;
    e.y += e.vy / 60;
    e.vx *= 0.93;
    e.vy *= 0.93;
  }
}
/** Looked at long enough, `t` seconds after it was over? */
export const looked = (sim: HoopSim, t: number) => t >= MOST || (t >= LOOK && !sim.ents.some((e) => e.jump > 0 || (e.shot && sim.phase !== "final")));
