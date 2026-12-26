/** How free football feels under the thumb: A as it was first, B tight, C tightest (BB Players/FEEL.md). A rule of the game and not a setting of one screen. */
export type Feel = "A" | "B" | "C";
export const FEELS: readonly Feel[] = ["A", "B", "C"];
export const isFeel = (x: unknown): x is Feel => FEELS.includes(x as Feel);
