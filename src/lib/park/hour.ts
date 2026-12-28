/**
 * Day or night at a Park place, one rule for all of them (the Shore, the Lot). A place has an hour of its own (the Shore the day, the Lot the
 * night); somebody who comes in from the City brings the City's hour along until he is back on the street.
 */
let city: boolean | null = null;
/** What hour it is outside, for places asked for from now on; `null` = he isn't out in the City. */
export const setParkNight = (night: boolean | null) => void (city = night);
/** Is it night at a place whose own hour is `own`? `two`: the same game on two phones, which both have to show the same: the place's own. */
export const nightIn = (own: boolean, two = false): boolean => (two ? own : (city ?? own));
