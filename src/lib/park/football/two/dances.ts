/**
 * TWO ON TWO: after a touchdown he picks how he celebrates, one of five (Cory, Dec 26). Pure: which five, what each is called on
 * the button, and how long the end of the drive waits for him.
 */
/** The one switch. Off: nobody is asked, and a touchdown ends as it did. The lead turns it on. */
const ON = false;
/** (Picture pages on this PC can look at it early with ?td=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env.DEV && typeof window !== "undefined" && window.location.search.includes("td=1");
export const twoDancesOn = (): boolean => ON || early();
/** The button's word and the move of the catalogue (components/rebuild/gameday/football-moves.ts; the pack is nfl-cheer). */
export const TWO_DANCES = [
  ["Spike", "clSpike"],
  ["Flex", "clFlex"],
  ["Dance", "clShimmy"],
  ["Point up", "clSky"],
  ["Salute", "clSalute"],
] as const;
/** Seconds: how long the five stand there before the drive's end comes without a pick, and how long his pick is looked at. */
export const TWO_DANCE = { asks: 2.6, shown: 1.8 } as const;
export interface Picking {
  /** Since when the five stand there (seconds on any clock); null: not asked. */
  since: number | null;
  /** What he picked, when, and whether his man has been told. */
  move: string | null;
  at: number;
  told: boolean;
}
export const noPick = (): Picking => ({ since: null, move: null, at: 0, told: false });
/** The drive's end may come: he was not asked, he has let it pass, or his pick has been looked at. */
export const pickOver = (p: Picking, now: number): boolean => p.since === null || (p.move ? now - p.at >= TWO_DANCE.shown : now - p.since >= TWO_DANCE.asks);
/** The move to start now, once. */
export function pickNow(p: Picking): string | null {
  if (!p.move || p.told) return null;
  p.told = true;
  return p.move;
}
