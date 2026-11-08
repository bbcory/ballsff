import { bestLineup, type FillSlot } from "./lineup-fill";

/**
 * "You left X points on your bench": for a finished week, re-seat everyone by
 * the points they actually scored (same optimizer as the Best lineup button,
 * with nobody locked) and compare with the starters you used. IR stays out.
 */
export function benchPointsLeft(
  slots: { slotId: string; slot: string; playerId: string | null }[],
  points: Map<string, number>,
  accepts: (slot: string, playerId: string) => boolean,
  flexibility: (slot: string) => number,
): { actual: number; best: number; left: number } {
  const isStarter = (s: string) => s !== "BN" && s !== "IR";
  const actual = slots.reduce((t, s) => t + (isStarter(s.slot) && s.playerId ? points.get(s.playerId) ?? 0 : 0), 0);
  const fill: FillSlot[] = slots.filter((s) => s.slot !== "IR").map((s) => ({ id: s.slotId, slot: s.slot, playerId: s.playerId }));
  const meta = new Map(
    fill.flatMap((s) => (s.playerId ? [[s.playerId, { id: s.playerId, projected: points.get(s.playerId) ?? 0, available: true, locked: false }] as const] : [])),
  );
  const seated = bestLineup(fill, meta, accepts, flexibility);
  const bestRaw = seated.reduce((t, s) => t + (isStarter(s.slot) && s.playerId ? points.get(s.playerId) ?? 0 : 0), 0);
  // The optimizer is greedy; never report a "best" below what was actually started.
  const best = Math.max(bestRaw, actual);
  const r = (n: number) => Math.round(n * 10) / 10;
  return { actual: r(actual), best: r(best), left: r(best - actual) };
}
