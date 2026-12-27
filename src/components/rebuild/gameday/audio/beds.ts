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
/**
 * How high each place's bed stands, against its file. Set so that its quiet moments come out at −39 dBFS (the 20th percentile of 50 ms
 * RMS), which Cory picked by ear: "a little under soft". 0 makes a place silent.
 */
export const BED: Record<Venue, number> = {
  cage: 0.145,
  lot: 0.145,
  arena: 0.132,
  gym: 0.132,
  stadium: 0.135,
  empty: 0,
  shore: 0,
};
export const BEDS: Partial<Record<Venue, Bed>> = {
  cage: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  lot: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  arena: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  gym: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  stadium: { file: "/sounds/bed-stadium-308f0859.m4a", from: 0.25, long: 45 },
};
