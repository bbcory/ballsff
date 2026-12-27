/**
 * A match on two phones, before its very first down: does the phone that runs it start without the other one's pick? As ever once the pick clock has run out and
 * four seconds more; only not while the other phone says that its field is still loading, and that for a minute in all at the most, counted here (park/net/dark.ts).
 * From the first down on, in the classic look, and with an older version on the other side it is exactly as it always was. Pure.
 */
import { DARK, DarkWait } from "@/lib/park/net/dark";

export const FIRST_DOWN = { /** The word is said this often, and counts for so long (ms). */ says: 1000, fresh: 3500, most: DARK.most, /** The pick clock and so many seconds more. */ over: 4 } as const;

export class FirstDown {
  private readonly far = new DarkWait(FIRST_DOWN.fresh);
  /** The other phone says its field is still loading. */
  heard(now: number) {
    this.far.heard(now);
  }
  /** `left`: seconds on the pick clock (below zero: over). `called`: this phone's own pick is in. `snap`: how many downs there have been. */
  goesOn(o: { left: number; called: boolean; snap: number }, now: number): boolean {
    return o.called && o.left <= -FIRST_DOWN.over && !(o.snap === 0 && this.far.waits(now));
  }
}
/** Does this phone say it? Only in the arcade look (the classic field is there at once), before the first down, until its field is there, for a minute. */
export const saysDark = (o: { arcade: boolean; up: boolean; snap: number; since: number }): boolean => o.arcade && !o.up && o.snap === 0 && o.since < FIRST_DOWN.most;
