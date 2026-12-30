/**
 * Career · mends of made-up details that break real sports (Checking's job 149; BB Players notes made-up-details-149.md). Each changes what a career records from here
 * on, so each has its own switch, off until Cory has said yes, and none ever runs in the old look. A game already played stays as it was booked.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

export const FIX = {
  /** A simmed school game never ends tied, nor a pro play-off game. (A pro regular season game may, as a real one may.) */
  overtime: false,
  /** The first play-off round is drawn after his own last result, not the league's copy of it. */
  bracket: false,
  /** He is not hurt by the league's copy of a game he played himself. */
  ownGame: false,
  /** College teammates come back the next year. */
  mates: false,
  /** A school season: twelve games, about as many at home as away. */
  schedule: false,
  /** High school players are the size of boys, freshmen to seniors. */
  sizes: false,
};
export const fixOn = (k: keyof typeof FIX): boolean => FIX[k] && arcadeOn();
