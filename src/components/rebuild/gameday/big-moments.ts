/**
 * What a man on defense does about a big moment (pack nfl-big, scripts/athlete/football/pk_big.py, and the ones there were). Each kind of moment has
 * its own, so a pick doesn't look like a sack, and a big lineman doesn't do what a corner does. Never what was done the time before, whoever it was.
 * The rules of football-moves2.ts: only things both phones know, null while the pack isn't here.
 */
import { arcadeFootball } from "../athlete/football-set";
import { has } from "../athlete/packs";
import { choose, type Choice, type Man } from "./football-moves";

export type Big = "sack" | "broken" | "fourth" | "strip" | "pick";
/** Each with how much a light man (under 215), one in between, and a big one (over 275) likes it. */
type Row = readonly [move: string, light: number, middle: number, big: number];
const ROWS: Record<Big, readonly Row[]> = {
  sack: [["bmSack", 0, 0.5, 1.5], ["bmBin", 0.5, 1.2, 0.4], ["bmDust", 1.2, 1.1, 0.3], ["clBeat", 0, 0.7, 1], ["clStomp", 0, 0.3, 0.8], ["clStirring", 0, 0, 0.7], ["clBox", 0.8, 0.5, 0], ["clAxe", 0.3, 0.8, 0.5]],
  broken: [["bmDoor", 1.2, 1, 0.5], ["bmWipe", 1.2, 0.8, 0], ["bmWave", 0.8, 1, 1.3], ["clNoNo", 0.6, 0.5, 0.4], ["clBox", 0.6, 0.3, 0]],
  fourth: [["bmTurn", 1.1, 1.2, 0.8], ["bmBye", 1.2, 0.8, 0.4], ["bmDig", 0.2, 0.6, 1.5], ["clSweep", 0.6, 0.6, 0.3], ["clRoar", 0.2, 0.5, 0.6]],
  strip: [["bmButter", 1, 1.2, 0.9], ["bmPocket", 1.3, 0.9, 0.3], ["clHammer", 0.2, 0.5, 0.9], ["clBell", 0.3, 0.3, 0.5]],
  pick: [["bmRead", 1.3, 1.1, 0.6], ["bmLook", 1.1, 1.1, 0.8], ["clEar", 0.8, 0.7, 0.4], ["clPlane", 0.8, 0.4, 0.5], ["clHush", 0.7, 0.5, 0]],
};
/** Every one of them has the ball in his right arm, or nothing in either. */
export const bigOnes = (what: Big) => ROWS[what].map((r) => r[0]);
export function big3(m: Man, when: number, last: string | undefined, what: Big, /** What was done the last time anybody had a moment. */ before: string | undefined): string | null {
  if (!arcadeFootball()) return null;
  const i = m.wt > 275 ? 3 : m.wt >= 215 ? 2 : 1;
  const got: Choice[] = ROWS[what].filter((r) => r[i] > 0 && r[0] !== before && has(r[0], "nfl")).map((r) => [r[0], r[i]] as const);
  return got.length > 1 ? choose(got, m, when, last) : null;
}

/** A heap on a loose ball: how far on from where he starts a man comes down (heights, pk_big.py), and how high he then lies. */
export const HEAP = { far: 0.44, moves: ["lbPile", "lbPile2"] } as const;
