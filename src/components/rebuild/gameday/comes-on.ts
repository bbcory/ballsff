/**
 * A Career player's takeover coming on (arcade look only): the short move he makes of it, once, between plays (pack nfl-stars). Which of the six
 * goes by what the takeover is about, not by its name. Only a picture: the snap never waits for it, and it stops as soon as somebody moves him.
 */
export const COMES = ["toRun", "toPass", "toHands", "toRush", "toHit", "toCover"] as const;
export type Comes = (typeof COMES)[number];
/** By the slice the takeover belongs to (career/nfl/engine/slices.ts), where it isn't simply what his position does. */
const OWN: Record<string, Record<string, Comes>> = {
  QB: { run: "toRun" },
  RB: { catch: "toHands", block: "toHit" },
  WR: { yac: "toRun" },
  TE: { move: "toRun", block: "toHit" },
  EDGE: { run: "toHit", drop: "toCover" },
  LB: { cover: "toCover", blitz: "toRush", mind: "toCover" },
  CB: { press: "toHit" },
  S: { box: "toHit" },
};
const USUAL: Record<string, Comes> = { QB: "toPass", RB: "toRun", WR: "toHands", TE: "toHands", EDGE: "toRush", LB: "toHit", CB: "toCover", S: "toCover" };
export const comesOn = (pos: string, slice: string | undefined): Comes | undefined => OWN[pos]?.[slice ?? ""] ?? USUAL[pos];
