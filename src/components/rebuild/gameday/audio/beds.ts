/**
 * The place's own quiet under a game: one recording a place, gone round without end. The list is written by scripts/sound/pack.ts (`bed`).
 * A place with no recording is silent between plays.
 */
import { parkCourt } from "@/lib/park/court";
import type { Venue } from "./ear";

export interface Bed {
  file: string;
  /** The stretch that goes round (s): the file holds a little more at both ends, so whatever the decoder adds, the seam can't be heard. */
  from: number;
  long: number;
}
/**
 * How high each place's bed stands, against its file. Set so that its quiet moments come out at −45 dBFS (the 20th percentile of 50 ms
 * RMS), Cory, by ear: at −39 "still too loud". 0 makes a place silent.
 */
export const BED: Record<Venue, number> = {
  cage: 0.0725,
  lot: 0.0725,
  arena: 0.066,
  gym: 0.066,
  stadium: 0.0675,
  empty: 0,
  // (The sea, Dec 28: a little under the others, its quiet moments at −47 dBFS by day.)
  shore: 0.066,
};
/** The Shore after dark: the sea 3 dB further back. */
const NIGHT = 0.71;
/** How high a place's bed stands now. */
export const bedHeight = (venue: Venue): number =>
  BED[venue] * (venue === "shore" && parkCourt()?.night ? NIGHT : 1);
export const BEDS: Partial<Record<Venue, Bed>> = {
  cage: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  lot: { file: "/sounds/bed-street-070bad17.m4a", from: 0.25, long: 45 },
  arena: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  gym: { file: "/sounds/bed-hall-a293f670.m4a", from: 0.25, long: 45 },
  stadium: { file: "/sounds/bed-stadium-308f0859.m4a", from: 0.25, long: 45 },
  shore: { file: "/sounds/bed-shore-6f3214ce.m4a", from: 0.25, long: 30 },
};
