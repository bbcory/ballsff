/**
 * City · THE SHOE WALL from the inside (a trial; nothing in the app, nothing sold). Twelve pairs in twelve lit boxes, him on the bench in
 * front of them: a tap on a box puts that pair on, a second tap on it gives back what he came in with. Pure: no drawing. Feet; the wall is
 * at z = -7, he sits at z = 0 and looks out at whoever looks in.
 */
import type { Outfit } from "@/components/park/clothes/wear";

export interface Pair {
  name: string;
  /** In BB Coins. Shown; nothing is sold yet. */
  coins: number;
  set: Pick<Outfit, "shoes" | "shoe" | "shoeB" | "sole"> & Partial<Pick<Outfit, "shoeX" | "shoeC2">>;
}
/** `shoeB` draws the marks the shapes have on their sides (a wave, a slant, a round patch, bars). Real shoes are known by such marks, so here
 *  it is always the shoe's own color and none is seen: a pair is told by its shape, its colors, its pattern and its sole. */
const pair = (name: string, coins: number, shoes: NonNullable<Outfit["shoes"]>, shoe: string, sole: string, shoeX = "none", shoeC2 = sole): Pair => ({ name, coins, set: { shoes, shoe, shoeB: shoe, sole, shoeX, shoeC2 } });
/** Row by row from the top, left to right. No two alike: another shape or other colors, told apart at the size of a box on a phone. */
export const PAIRS: readonly Pair[] = [
  pair("Coral high tops", 300, "hightop", "#e8735a", "#27324f"),
  pair("Midnight high tops", 300, "hightop", "#1b1e26", "#6d4bb8"),
  pair("Leopard high tops", 420, "hightop", "#d9a55c", "#3a2416", "leopard", "#3a2416"),
  pair("Sky high", 340, "hightop", "#7fc4e8", "#1f2a5c", "starry", "#f4f4f2"),
  pair("Sun runners", 220, "runner", "#f0b84a", "#e8735a"),
  pair("Lime runners", 260, "runner", "#b6e63c", "#1b1e26", "splatter", "#1b1e26"),
  pair("Pink runners", 240, "runner", "#e06a9c", "#7fc4e8"),
  pair("Tie-dye lows", 280, "court", "#6d4bb8", "#f0b84a", "dye", "#e06a9c"),
  pair("Cloud lows", 200, "court", "#f4f4f2", "#9be0c1"),
  pair("Forest lows", 230, "court", "#2f8f5b", "#f0b429"),
  pair("Berry boots", 320, "boots", "#7a1c2b", "#e0d3b8"),
  pair("Teal slides", 90, "slides", "#1f8f95", "#e8735a"),
];
export const COLS = 4;
export const ROWS = PAIRS.length / COLS;
/** A box of the wall: how far apart they are, and how wide and tall each is inside. */
export const BOX = { stepX: 2.4, stepY: 2.45, wide: 2.16, tall: 2.02, deep: 0.9 };
export const WALL_Z = -7;
/** Upright the wall stands over his head; sideways it is lower, and he sits left of it. */
export interface Stand { wallX: number; wallY: number; youX: number; keeperX: number; from: [number, number, number]; to: [number, number, number]; fov: number }
export const standOf = (aspect: number): Stand => {
  if (aspect > 1) {
    // (Sideways he fills the picture from the floor to over his head, and the wall behind him just fits with it.)
    const [z, half] = [14, 3.9];
    return { wallX: 2.6, wallY: 1.25, youX: -4.5, keeperX: 9.2, from: [0, half - 0.65, z], to: [0, half - 0.65, WALL_Z], fov: (2 * Math.atan(half / z) * 180) / Math.PI };
  }
  // (Upright the wall fits from side to side, and the camera is as high as leaves the floor in front of his feet in the picture.)
  const z = 20, tan = (COLS * BOX.stepX + 0.3) / aspect / 2 / (z - WALL_Z), y = Math.min(7.6, tan * z - 0.9);
  return { wallX: 0, wallY: y + ((6.6 - y) * (z - WALL_Z)) / z + 0.1, youX: -0.4, keeperX: 3.6, from: [0, y, z], to: [0, y, WALL_Z], fov: (2 * Math.atan(tan) * 180) / Math.PI };
};
/** The middle of box `i`, in the room, for a wall whose lower edge is at `wallY`. */
export const boxAt = (i: number, s: Pick<Stand, "wallX" | "wallY">): [number, number] => [s.wallX + ((i % COLS) - (COLS - 1) / 2) * BOX.stepX, s.wallY + (ROWS - 1 - Math.floor(i / COLS) + 0.5) * BOX.stepY];

/** What is on his feet: a pair of the wall, or null for his own. */
export const tapped = (on: number | null, box: number): number | null => (box < 0 || box >= PAIRS.length || on === box ? null : box);
/** His clothes with it: only the shoes change, and his own come back just as they were. */
export const feet = (own: Outfit, on: number | null): Outfit => (on === null ? own : { ...own, ...PAIRS[on]!.set });

/** What he does with them, `t` seconds after they are on: turns a foot, gets up, bounces once, looks a while, sits down. */
export const DOES = { turn: 0.75, up: 0.9, bounce: 0.42, stay: 2.2 };
export type Doing = "sit" | "turn" | "up" | "bounce" | "stand";
export function doing(t: number, standing: boolean): Doing {
  // (Already up: no need to get up again.)
  const [a, b] = standing ? [0, 0] : [DOES.turn, DOES.up];
  if (t < a) return "turn";
  if (t < a + b) return "up";
  if (t < a + b + DOES.bounce) return "bounce";
  return t < a + b + DOES.bounce + DOES.stay ? "stand" : "sit";
}
/** How high he is off the floor in the bounce (feet), `k` 0 to 1. */
export const hop = (k: number): number => (k <= 0 || k >= 1 ? 0 : 0.42 * 4 * k * (1 - k));
/** How far the foot is turned out (radians) and lifted (a share), `k` 0 to 1: there, held a moment so both sides are seen, and back. */
export const footTurn = (k: number): number => {
  const s = (x: number) => x * x * (3 - 2 * x), c = Math.min(1, Math.max(0, k));
  return c < 0.35 ? s(c / 0.35) : c < 0.65 ? 1 : s((1 - c) / 0.35);
};
