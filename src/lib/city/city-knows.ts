/**
 * City · 345: the town knows more of what happened to him (a title, an award, an injury, the bench, being done) and stops
 * talking about what is long over. New look only. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

export const CITY_KNOWS = { on: true };
export const cityKnows = () => CITY_KNOWS.on && arcadeOn();

type Filed = { k: string; s: number };
/** From an earlier season than the newest thing on file. */
export const stale = (facts: readonly Filed[], f: Filed) => facts.some((x) => x.s > f.s);
/** Things after which a game is old talk. */
const PAST = new Set(["retire", "cut", "trade", "freeagent", "draft.pick", "draft.undrafted", "commit"]);
/** Whether his life has gone past the game filed at `at` (how many facts there were when it was kept). */
export function movedOn(facts: readonly Filed[], at: number | undefined): boolean {
  if (at === undefined) return false;
  const then = facts[at - 1]?.s;
  return facts.slice(at).some((f) => PAST.has(f.k) || (then !== undefined && f.s > then));
}
