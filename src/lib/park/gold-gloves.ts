/**
 * Gold gloves: the one piece of clothing that comes only by a deed, a score at ONE ON ONE. Nothing is bought or drawn for it. Switched off
 * until the game's real rules are in and it is counted how often a good thumb gets there (about one go in forty is the aim), and until Cory
 * has seen it: off, they are nowhere, not on the card, not in the closet and not on anybody.
 */
import { bestOne } from "./football/one/kept";

/**
 * `at` is the only place the number stands: what a good thumb reaches in one go of forty, counted (600 goes, the duel of 2e649786c, Dec 26, 2026) in
 * the running ONE ON ONE starts with, "quick" (B). In "instant" (C) it would be 20: once one of the two is chosen, its own number.
 */
export const GOLD: { on: boolean; readonly at: number; readonly name: string; readonly hex: string } = { on: false, at: 22, name: "Gold gloves", hex: "#e0a92e" };
/** His: he has had that score, also before there were any. */
export const goldMine = (best: number = bestOne()): boolean => GOLD.on && best >= GOLD.at;
/** This go is the one that got them. */
export const goldNow = (score: number, was: number): boolean => goldMine(score) && was < GOLD.at;
/** What the card says of them. */
export const goldPrize = () => (GOLD.on ? { name: GOLD.name, at: GOLD.at } : undefined);
