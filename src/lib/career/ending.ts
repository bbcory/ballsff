/**
 * Career: mends to how a career ends (236, Dec 31). New look only: every place asks `endingOn()`, so with the new look or
 * this switch off the screens say what they always did.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { arcadeOn } from "@/lib/rebuild/arcade";

export const ENDING = { on: true };
export const endingOn = () => ENDING.on && arcadeOn();

/** The Hall's room for this career: the very number the vote is drawn with when he retires (both worlds draw it from "hof"). */
export const hallMood = (seed: number): number => makeRng(mixSeed(seed, "hof")).next();

/** His teams, the one he played longest for first (a tie keeps the earlier one first). */
export function byYears(teams: readonly string[]): string[] {
  const n = new Map<string, number>();
  for (const t of teams) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)!);
}

/** The nights worth keeping: never a poor shooting line, and one a season, a winner before the rest. */
export function bigNights<T extends { k: string; s: number; t?: string }>(facts: readonly T[]): T[] {
  const plain = (f: T) => /^\d+ of \d+ shooting/.test(f.t ?? "");
  const rank = (f: T) => (/winning|\bwon\b/i.test(f.t ?? "") ? 1 : 0);
  const best = new Map<number, T>();
  for (const f of facts) {
    if (f.k !== "game.big" || plain(f)) continue;
    const had = best.get(f.s);
    if (!had || rank(f) > rank(had)) best.set(f.s, f);
  }
  const keep = new Set(best.values());
  return facts.filter((f) => f.k !== "game.big" || keep.has(f));
}
