/**
 * Career · Basketball: what is heard as a stretch of his is over. The game itself says nothing then: the sounds of a foul,
 * a violation or a quarter's end come from its events, and most of his short trips have none.
 */
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Ticks within which a whistle or a horn of the game's own still counts as this one. */
const JUST = 120;

/** The referee's whistle? Not where the next trip follows straight on, at the night's end, or on top of one already blown. */
export function stretchEnd(
  sim: Pick<HoopSim, "phase" | "n" | "events">,
  more: boolean,
  straightOn: boolean,
): boolean {
  if (!more || straightOn || sim.phase === "final") return false;
  return !sim.events.some(
    (e) => sim.n - e.n < JUST && /^(foul|charge|clock|period|final)$/.test(e.k),
  );
}
