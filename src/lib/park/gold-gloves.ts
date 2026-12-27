/**
 * Gold gloves: the one piece of clothing that comes only by a deed, a score at ONE ON ONE. Nothing is bought or drawn for it. On since Dec 26, 2026
 * (on Cory's yes; a good thumb gets there in about one go of forty). Switched off,
 * they are nowhere: not on the card, not in the closet and not on anybody.
 */
import { bestOne } from "./football/one/kept";

/**
 * `at` is the only place the number stands: what a good thumb reaches in one go of forty, counted (600 goes, the duel of a7db34219, Dec 26, 2026):
 * the same in "quick" (B) and "instant" (C).
 */
export const GOLD: { on: boolean; readonly at: number; readonly name: string; readonly hex: string } = { on: true, at: 22, name: "Gold gloves", hex: "#e0a92e" };
/** His: he has had that score, also before there were any. */
export const goldMine = (best: number = bestOne()): boolean => GOLD.on && best >= GOLD.at;
/** This go is the one that got them. */
export const goldNow = (score: number, was: number): boolean => goldMine(score) && was < GOLD.at;
/**
 * The go that got them puts them on, so the next one is played in them: once, by that go alone (his best is at the score from then on, so it
 * never comes again). Whatever he picks in the closet afterwards stays. `said`: the end's line, true only because they are on.
 */
export const goldOn = <T extends { gloves?: string | undefined }>(worn: T): T => ({ ...worn, gloves: "gold" }) as T;
export const goldSaid = () => `${GOLD.name}. You're wearing them.`;
/** What the card says of them. */
export const goldPrize = () => (GOLD.on ? { name: GOLD.name, at: GOLD.at } : undefined);
