/**
 * How loud everything in the arcade look is, as a share of what comes out of the mix: the one number to turn it all. It comes after the
 * squeeze and the stop, so turning it changes nothing but how loud. 0.8 = 2 dB down (the film Cory called a bit loud was 4 dB over the mix: this is 6 dB under that).
 */
export const LOUDNESS = 0.8;
/** The dribble a little under that again (2 dB): it is always there. */
export const DRIBBLE = 0.8;
/** Football's catch, hits and landings well under the rest (8 dB): Cory, Dec 27, "just lower the sounds". */
export const FOOT = 0.4;
const QUIET: Record<string, number> = {
  woodHard: DRIBBLE,
  stoneHard: DRIBBLE,
  catchTwo: FOOT,
  pads: FOOT,
  padsHard: FOOT,
  downGrass: FOOT,
  downStone: FOOT,
};
export const levelOf = (id: string) => QUIET[id] ?? 1;
