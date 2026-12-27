/**
 * How loud everything in the arcade look is, as a share of what comes out of the mix: the one number to turn it all. It comes after the
 * squeeze and the stop, so turning it changes nothing but how loud. 0.7 = 3 dB down (the film Cory called a bit loud was about 3 dB over the mix: this is 6 dB under that).
 */
export const LOUDNESS = 0.7;
/** The dribble a little under that again (2 dB): it is always there. */
export const DRIBBLE = 0.8;
export const levelOf = (id: string) => (id === "woodHard" || id === "stoneHard" ? DRIBBLE : 1);
