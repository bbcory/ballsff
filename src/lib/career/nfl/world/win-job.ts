/**
 * The one college season a short career plays, at a school where he'd sit (Cory, Dec 30): camp can move him up a place
 * or two, never into the starters; in games that are decided early he gets real snaps, and good grades there count; and
 * once a season the man ahead of him may get hurt or benched. None of it is promised: some years he sits.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { rngFor } from "./util";

export const WIN_JOB = { on: false };
export const winJobNew = (): boolean => WIN_JOB.on && arcadeOn();

/** Teams this far apart and the game is over early: the backups go in. */
export const DECIDED = 12;
export const decidedGame = (us: number, them: number): boolean => Math.abs(us - them) >= DECIDED;
/** His share of the snaps in one of those, sitting on the bench. */
export const MOP_UP = 0.3;

/** Places camp moves him up: more stars, better odds of two. */
export function campMove(seed: number, ab: string, year: number, stars: number): number {
  const r = rngFor(seed, "camp", ab, year).next();
  if (stars >= 5) return r < 0.6 ? 2 : 1;
  if (stars >= 4) return r < 0.25 ? 2 : r < 0.8 ? 1 : 0;
  return r < 0.4 ? 1 : 0;
}

/** The week the man ahead is hurt or benched this season, if he is at all. */
export function door(seed: number, ab: string, year: number, stars: number): { week: number; hurt: boolean } | null {
  const rng = rngFor(seed, "door", ab, year);
  if (rng.next() >= (stars >= 5 ? 0.35 : stars >= 4 ? 0.22 : 0.12)) return null;
  return { week: 3 + rng.int(7), hurt: rng.next() < 0.5 };
}

export const LINES = {
  camp: (place: string) => `Camp's over and you climbed to ${place}. Coach says keep pushing him.`,
  snaps: "This one could get away early, so stay loose. You might get real snaps.",
  earned: "You looked good out there, and Coach noticed. You're getting more of it in practice.",
  hurt: (name: string) => `${name} rolled an ankle in practice. Looks like Saturday's yours.`,
  benched: (name: string) => `Coach sat ${name} down this week. He wants to see what you can do.`,
};
