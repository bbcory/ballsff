/**
 * TWO ON TWO, somebody's very first drive: what is said, by whom and when, without football words. After it only what is always there stays: the ring that turns gold, and how much closer
 * a try has brought it. Pure; where it stands: components/park/football/two-words.tsx.
 */
export type TwoWord = "away" | "open" | "throws" | "step";
export const TWO_TEXT: Record<TwoWord, string> = {
  away: "Get away from him, I throw it to you",
  open: "Open!",
  throws: "Gold ring: he is open. Throw it!",
  step: "Step aside!",
};
export const TWO_SAYS = {
  /** The men stand there so long before the very first snap, to read one sentence (seconds); it stays so long after it. */
  breath: 2.2, away: 0.7,
  open: 0.9,
} as const;
export interface TwoSeen {
  /** Before the snap. */
  pre: boolean;
  /** Seconds this has been so: since the men line up, or since the snap. */
  t: number;
  /** The passer would throw to him now. */
  seesMe: boolean;
  /** The ball is on its way. */
  thrown: boolean;
  /** He is the one who throws; and the man who comes for him is about to throw himself at him. */
  throws?: boolean;
  rushed?: boolean;
}
/** When "Open!" was said, and "Step aside!", on the clock that goes on. Each is said once. */
export interface TwoTold {
  open?: number;
  step?: number;
}
/** The word for this picture, or none. `down`: which try of the drive; `now`: a clock in seconds that goes on. */
export function twoWord(s: TwoSeen, down: number, told: TwoTold, now: number): TwoWord | null {
  if (s.thrown) return null;
  if (s.throws) {
    if (s.rushed && !s.pre && now - (told.step ??= now) < TWO_SAYS.open) return "step";
    return down === 1 && (s.pre || s.t < TWO_SAYS.away) ? "throws" : null;
  }
  if (s.seesMe && !s.pre && now - (told.open ??= now) < TWO_SAYS.open) return "open";
  return down === 1 && (s.pre || s.t < TWO_SAYS.away) ? "away" : null;
}
/** What a try has brought, in yards: more is closer. */
export const triedFor = (was: number, now: number, caught: boolean): string => (!caught ? "No catch" : was > now ? `${was - now} closer` : was < now ? `${now - was} back` : "No closer");
/** How many tries are left, in words. */
export const triesLeft = (down: number, of: number): string => (of - down <= 0 ? "Last try" : `${of - down + 1} tries`);
