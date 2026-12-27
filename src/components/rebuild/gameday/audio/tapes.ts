/** What is on each sport's tape of recordings. The list itself is written by scripts/sound/pack.ts: don't change it by hand. */
import type { SoundId } from "./bodies";

export type Sport = "hoops" | "foot";
/** Where a take is on the tape, in seconds: from, how long. */
export type Cut = readonly [from: number, long: number];
export interface Tape {
  file: string;
  cuts: Partial<Record<SoundId, readonly Cut[]>>;
  /** Against the others (1, or not there = as the game says it). */
  loud?: Partial<Record<SoundId, number>>;
}
/** Empty until Cory has said yes to the recordings: then nothing is fetched at all. */
export const TAPES: Partial<Record<Sport, Tape>> = {
  hoops: {
    file: "/sounds/hoops-824506c6.m4a",
    cuts: {
      woodHard: [
        [0.12, 0.2],
        [0.44, 0.2],
        [0.76, 0.2],
        [1.08, 0.2],
        [1.4, 0.2],
        [1.72, 0.2],
        [2.04, 0.2],
      ],
      stoneHard: [
        [2.36, 0.2],
        [2.68, 0.2],
        [3, 0.2],
        [3.32, 0.2],
        [3.64, 0.2],
        [3.96, 0.2],
        [4.28, 0.2],
      ],
      swish: [
        [4.6, 0.6],
        [5.32, 0.6],
        [6.04, 0.6],
        [6.76, 0.6],
      ],
      chainNet: [
        [7.48, 0.6],
        [8.2, 0.6],
        [8.92, 0.6],
      ],
      rim: [
        [9.64, 0.6],
        [10.36, 0.6],
        [11.08, 0.6],
      ],
      glass: [[11.8, 0.2]],
      squeak: [[12.12, 0.3]],
      whistle: [[12.54, 0.8]],
      horn: [[13.46, 1.054]],
      posterRoar: [[14.634, 2.6]],
    },
    loud: {
      swish: 0.9,
      chainNet: 0.9,
      glass: 0.9,
      squeak: 0.5,
      whistle: 0.6,
      horn: 0.8,
      posterRoar: 0.45,
    },
  },
  foot: {
    file: "/sounds/foot-85e7e3ba.m4a",
    cuts: {
      catchTwo: [
        [0.12, 0.12],
        [0.36, 0.12],
        [0.6, 0.12],
        [0.84, 0.12],
      ],
      pads: [
        [1.08, 0.2],
        [1.4, 0.2],
        [1.72, 0.2],
        [2.04, 0.18],
      ],
      padsHard: [
        [2.34, 0.24],
        [2.7, 0.24],
      ],
      downGrass: [
        [3.06, 0.22],
        [3.4, 0.22],
        [3.74, 0.22],
        [4.08, 0.22],
      ],
      downStone: [
        [3.06, 0.22],
        [3.4, 0.22],
        [3.74, 0.22],
        [4.08, 0.22],
      ],
      posterRoar: [[4.42, 2.6]],
      whistle: [[7.14, 0.506]],
    },
    loud: {
      catchTwo: 0.71,
      pads: 0.87,
      padsHard: 0.8,
      downGrass: 0.55,
      downStone: 0.55,
      posterRoar: 0.45,
      whistle: 4.6,
    },
  },
};
