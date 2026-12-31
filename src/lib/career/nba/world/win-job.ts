/**
 * Winning a place in the one college season a short career plays, at a school where he'd sit (156, basketball; football's is
 * nfl/world/win-job.ts): camp can move him up, never into the starters; in games that are over early the bench gets real minutes and
 * good grades there count; and once a season the man ahead of him may get hurt or benched. None of it is promised.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { makeRng, mixSeed } from "@/lib/games/rng";

export const WIN_JOB_NBA = { on: true };
export const winJobNew = (): boolean => WIN_JOB_NBA.on && arcadeOn();
/** This career has it: one that signed with the switch on (nobody already in college gets it). */
export const jobOpen = (w: { short?: boolean; job?: boolean }): boolean => winJobNew() && !!w.short && !!w.job;

/** Teams this far apart (program strength) and the game is over early. */
export const DECIDED = 12;
export const decidedGame = (us: number, them: number): boolean => Math.abs(us - them) >= DECIDED;
/** His share of the minutes in one of those, sitting on the bench. */
export const MOP_UP = 0.3;
/** What a good night in mop-up minutes is worth with the coaches (rating points). */
export const EARNED = { good: 1, great: 2 } as const;
/** The most such nights can add up to: a top school plays many of them, so without a ceiling everybody would end up starting. */
export const mostEarned = (stars: number): number => (stars >= 5 ? 6 : stars >= 4 ? 3 : 1);

const dice = (seed: number, key: string) => makeRng(mixSeed(seed, key));

/** A three-star at one of the best programs waits behind the older men as a freshman: rating points taken off his standing there. */
export const WAIT = { stars: 3, top: 25, points: 2, share: 0.45, until: 10 } as const;

/** Rating points camp gives him: more stars, better odds of more. */
export function campLift(seed: number, key: string, stars: number): number {
  const r = dice(seed, `camp:${key}`).next();
  if (stars >= 5) return r < 0.6 ? 4 : 2;
  if (stars >= 4) return r < 0.25 ? 4 : r < 0.8 ? 2 : 0;
  return r < 0.1 ? 1 : 0;
}

/** The week the man ahead of him is hurt or benched, if he is at all this season. */
export function door(seed: number, key: string, stars: number): { week: number; hurt: boolean } | null {
  const rng = dice(seed, `door:${key}`);
  if (rng.next() >= (stars >= 5 ? 0.35 : stars >= 4 ? 0.22 : 0.12)) return null;
  return { week: 4 + rng.int(8), hurt: rng.next() < 0.5 };
}

export const LINES = {
  wait: "This is a big program and Coach leans on the older guys. Make him play you.",
  camp: "Camp's over and you moved up. Coach says keep pushing.",
  snaps: "This one could get away early, so stay loose. You might get real minutes.",
  earned: "You looked good out there, and Coach noticed. More of it in practice now.",
  hurt: (name: string) => `${name} rolled an ankle in practice. The spot is yours.`,
  benched: (name: string) => `Coach sat ${name} down this week. He wants to see what you can do.`,
};
