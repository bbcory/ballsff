/**
 * Five on five, a shot in the air: who spreads his arms to box out. Before this every man on his feet near the rim spread them, and the lane
 * was one tangle. Only the drawing: nothing in the game changes. Feet, in the scene.
 */
export interface Stander {
  x: number;
  z: number;
  team: number;
}

/** An opponent this near (feet) and he boxes him out. */
export const NEAR = 3;
/** (A film of before and after turns it off.) */
export const STANCE = { on: true };

/** For each man: has he nobody to box, so that he stands as he would? */
export const nobodyToBox = (men: readonly Stander[]): boolean[] => men.map((a) => !men.some((b) => b.team !== a.team && Math.hypot(b.x - a.x, b.z - a.z) < NEAR));
