/**
 * The place's own quiet under a game: one recording a place, gone round without end. The list is written by scripts/sound/pack.ts (`bed`).
 * A place with no recording is silent between plays.
 */
import type { Venue } from "./ear";

export interface Bed {
  file: string;
  /** The stretch that goes round (s): the file holds a little more at both ends, so whatever the decoder adds, the seam can't be heard. */
  from: number;
  long: number;
}
/** Against the file, packed at a fixed height (−20 dB): some 30 dB under a dribble. */
export const BED = 0.07;
export const BEDS: Partial<Record<Venue, Bed>> = {
  cage: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  lot: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  arena: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  gym: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  stadium: { file: "/sounds/bed-stadium-308f0859.m4a", from: 0.25, long: 45 },
};
