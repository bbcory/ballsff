/**
 * TWO ON TWO, somebody's very first drive: what is said, by whom and when, without football words. After it only what is always there stays: the ring that turns gold, and how much closer
 * a try has brought it. Pure; where it stands: components/park/football/two-words.tsx.
 */
export type TwoWord = "there" | "away" | "open" | "his";
export const TWO_TEXT: Record<TwoWord, string> = {
  // (Not "Get the ball in there": "but I don't have the ball".)
  there: "We have to get there",
  away: "Get away from him, I throw it to you",
  open: "Open!",
  his: "His ball",
};
export const TWO_SAYS = {
  /** Before the very first snap: so long the first sentence, then the second. Seconds. */
  there: 1.3, breath: 2.9,
  /** The second one stays so long after the snap; "Open!" and "His ball" so long. */
  away: 0.7, open: 0.9, his: 1.2,
} as const;
export interface TwoSeen {
  /** Before the snap. */
  pre: boolean;
  /** Seconds this has been so: since the men line up, or since the snap. */
  t: number;
  /** The passer would throw to him now. */
  seesMe: boolean;
  /** The ball is on its way: to him, to his mate, or not at all. */
  to: "me" | "mate" | null;
}
/** What he has been told, and since when it stands. It grows as he plays. */
export interface TwoTold {
  drive: number;
  since: Partial<Record<TwoWord, number>>;
}
export const nothingTold = (): TwoTold => ({ drive: 0, since: {} });
/** The word for this picture, or none. `down`: which try of the drive; `now`: a clock in seconds that goes on. */
export function twoWord(s: TwoSeen, down: number, told: TwoTold, now: number): TwoWord | null {
  const once = (w: TwoWord, lasts: number) => {
    const at = (told.since[w] ??= now);
    return now - at < lasts ? w : null;
  };
  if (s.to === "mate") return once("his", TWO_SAYS.his);
  if (s.to === "me") return null;
  if (s.pre) return down > 1 ? null : s.t < TWO_SAYS.there ? "there" : "away";
  if (s.seesMe && (told.since.open === undefined || now - told.since.open < TWO_SAYS.open)) return once("open", TWO_SAYS.open);
  return down === 1 && s.t < TWO_SAYS.away ? "away" : null;
}
/** What a try has brought, in yards: more is closer. */
export const triedFor = (was: number, now: number, caught: boolean): string => (!caught ? "No catch" : was > now ? `${was - now} closer` : was < now ? `${now - was} back` : "No closer");
/** How many tries are left, in words. */
export const triesLeft = (down: number, of: number): string => (of - down <= 0 ? "Last try" : `${of - down + 1} tries`);
