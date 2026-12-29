/** The admin page's working-out: what a build would be worth after a change, and the steps to an overall. Pure. */
import { RATING, type BuildCopy } from "./admin";
import type { BuilderTable, Ratings } from "./contract";
import { openNorm, overallFor } from "./open";
import { capOf } from "./math";

type Copy = BuildCopy["player"];
const at = (v: number) => Math.max(RATING.low, Math.min(RATING.high, v));

export function ratedWith(t: BuilderTable, p: Copy, by: Record<string, number>): { now: Ratings; ovr: number } {
  const now: Ratings = { ...p.now }, ceil: Ratings = { ...p.ceil };
  for (const [k, d] of Object.entries(by)) {
    if (now[k] === undefined || !d) continue;
    now[k] = at(now[k]! + d);
    ceil[k] = Math.max(ceil[k] ?? 0, now[k]!);
  }
  const measured = p.open && p.norm === undefined ? { ...p, norm: openNorm(t, p.ceil) } : p;
  return { now, ovr: Math.min(capOf(p), Math.round(overallFor(t, { ...measured, ceil }, now))) };
}

/** Every rating moved by the same amount until the overall gets there. `ovr` short of `want`: as far as it goes. */
export function stepsTo(t: BuilderTable, p: Copy, want: number): { by: Record<string, number>; ovr: number } {
  const from = ratedWith(t, p, {}).ovr, dir = want > from ? 1 : -1;
  let best = { by: {} as Record<string, number>, ovr: from };
  if (want === from) return best;
  for (let d = 1; d <= RATING.high - RATING.low; d++) {
    const by = Object.fromEntries(Object.keys(p.now).map((k) => [k, dir * d]));
    const { now, ovr } = ratedWith(t, p, by);
    if (ovr !== best.ovr) best = { by: Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v - p.now[k]!]).filter(([, v]) => v)), ovr };
    if (dir > 0 ? ovr >= want : ovr <= want) break;
  }
  return best;
}
