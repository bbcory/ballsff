/**
 * City · living sky and water: cloud shadows that drift over road and houses, glitter on the sea, the lamps' streaks moving in it at night, a few birds.
 * All of it a little math on what is drawn anyway: no new picture, no draw. `?living=0` switches it off.
 */
export const LIVING = typeof location === "undefined" || !/[?&]living=0(&|$)/.test(location.search) ? 1 : 0;
