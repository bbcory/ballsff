/** Twenty-four ready-made fits: each a whole look of its own, a place to start from or to wear as it is. */
import type { Outfit } from "./wear";

export interface Fit {
  id: string;
  label: string;
  o: Outfit;
}
const [WHITE, BLACK, SAND, GREY, SILVER, COAL] = ["#f4f4f2", "#1b1e26", "#e0d3b8", "#8b92a3", "#c9cdd6", "#4a4f5c"];
const [BLUE, SKY, NAVY, GREEN, OLIVE, TEAL, MINT, LIME] = ["#1d4ed8", "#7fc4e8", "#1f2a5c", "#2f8f5b", "#4b5b3a", "#0f7f86", "#9be0c1", "#b6e63c"];
const [YELLOW, ORANGE, RED, PINK, PURPLE, BROWN, LAVENDER, PEACH, MAGENTA, WINE, MUSTARD, DENIM] = ["#f0b429", "#e8702a", "#c22f2f", "#e06a9c", "#6d4bb8", "#6b4630", "#c9b4f0", "#f7b89a", "#d9357e", "#7a1c2b", "#b8862f", "#3d63a8"];
const fit = (id: string, label: string, top: [Outfit["top"], string, string], low: [Outfit["low"], string, string], shoe: [NonNullable<Outfit["shoes"]>, string, string, string], hat: [Outfit["hat"], string, string], more: Partial<Outfit> = {}): Fit => ({
  id, label, o: { top: top[0], topA: top[1], topB: top[2], topP: "plain", low: low[0], lowA: low[1], lowB: low[2], shoes: shoe[0], shoe: shoe[1], shoeB: shoe[2], sole: shoe[3], hat: hat[0], hatA: hat[1], hatB: hat[2], ...more },
});
export const FITS: readonly Fit[] = [
  fit("hothand", "Hot hand", ["tee", BLACK, YELLOW], ["shorts", BLACK, ORANGE], ["runner", ORANGE, YELLOW, BLACK], ["none", BLACK, BLACK], { front: "fireball", printC: ORANGE, lowX: "blaze", band: "wide", bandC: ORANGE }),
  fit("ranger", "Ranger", ["hoodie", "#8a8f5c", OLIVE], ["joggers", OLIVE, "#8a8f5c"], ["boots", BROWN, BLACK, SAND], ["beanie", OLIVE, BLACK], { topX: "camo" }),
  fit("lumber", "Cabin", ["jacket", RED, BLACK], ["jeans", DENIM, SAND], ["boots", MUSTARD, BROWN, BLACK], ["beanie", BLACK, RED], { topX: "plaid", printC: WHITE, glasses: "round", glassC: BLACK }),
  fit("race", "Race day", ["tank", WHITE, BLACK], ["longs", BLACK, WHITE], ["hightop", WHITE, BLACK, RED], ["capback", RED, WHITE], { topX: "checks", lowX: "band" }),
  fit("spill", "Paint spill", ["tee", WHITE, BLUE], ["jeans", WHITE, BLUE], ["hightop", WHITE, PINK, WHITE], ["bucket", WHITE, BLUE], { topX: "splatter", lowX: "splatter", printC: PINK, hatX: "splatter" }),
  fit("summer", "Summer 93", ["tee", WHITE, PURPLE], ["shorts", LAVENDER, PURPLE], ["runner", WHITE, YELLOW, PURPLE], ["bucket", YELLOW, PURPLE], { topX: "dye", printC: YELLOW, glasses: "round", glassC: PURPLE, socks: "high", sockC: WHITE }),
  fit("bigcat", "Big cat", ["vest", MUSTARD, BROWN], ["joggers", BLACK, MUSTARD], ["hightop", BLACK, MUSTARD, BLACK], ["none", BLACK, BLACK], { topX: "leopard", chain: "none", glasses: "shades", glassC: BLACK, shoeX: "leopard", shoeC2: MUSTARD }),
  fit("stripes", "Stripes", ["hoodie", WHITE, BLACK], ["joggers", WHITE, BLACK], ["runner", BLACK, WHITE, WHITE], ["phones", BLACK, WHITE], { topX: "zebra", lowX: "zebra" }),
  fit("nightsky", "Night sky", ["hoodie", NAVY, SILVER], ["joggers", NAVY, SILVER], ["hightop", NAVY, SILVER, WHITE], ["beanie", NAVY, SILVER], { topX: "starry", printC: YELLOW, back: "planet" }),
  fit("chief", "Bandana", ["tee", RED, WHITE], ["jeans", BLACK, WHITE], ["runner", WHITE, RED, WHITE], ["wrap", RED, WHITE], { topX: "bandana", chain: "silver", lowX: "rips" }),
  fit("arcade", "Arcade", ["tank", PURPLE, MAGENTA], ["shorts", BLACK, LIME], ["hightop", LIME, MAGENTA, BLACK], ["phones", LIME, MAGENTA], { topX: "pixels", printC: LIME, glasses: "visor", glassC: MAGENTA }),
  fit("clubhouse", "Clubhouse", ["vest", MINT, WHITE], ["longs", SAND, WHITE], ["runner", WHITE, TEAL, SAND], ["cap", WHITE, TEAL], { topX: "argyle", printC: TEAL, socks: "low" }),
  fit("storm", "Storm", ["hoodie", COAL, YELLOW], ["joggers", COAL, YELLOW], ["boots", BLACK, YELLOW, BLACK], ["capback", YELLOW, BLACK], { front: "bolt", printC: YELLOW, lowX: "bolts" }),
  fit("sunset", "Sunset", ["tee", ORANGE, PURPLE], ["shorts", PURPLE, PINK], ["runner", PINK, ORANGE, WHITE], ["none", PURPLE, PINK], { topX: "fade", lowX: "fade", band: "thin", bandC: PINK, glasses: "shades", glassC: ORANGE }),
  fit("jester", "Half and half", ["hoodie", BLUE, RED], ["joggers", RED, BLUE], ["hightop", BLUE, RED, WHITE], ["beanie", BLUE, RED], { topX: "split", lowX: "split", shoeX: "half", shoeC2: RED }),
  fit("rugby", "Wide bars", ["tee", GREEN, WHITE], ["longs", WHITE, GREEN], ["runner", GREEN, WHITE, BROWN], ["cap", GREEN, WHITE], { topX: "bars", socks: "low" }),
  fit("night", "Night shift", ["jacket", BLACK, SILVER], ["jeans", COAL, SILVER], ["boots", BLACK, SILVER, BLACK], ["beanie", COAL, BLACK], { front: "night", back: "skull", printC: YELLOW, chain: "silver" }),
  fit("beach", "Beach", ["tank", SKY, WHITE], ["shorts", PEACH, WHITE], ["plain", WHITE, SKY, SAND], ["bucket", SAND, SKY], { front: "palm", printC: ORANGE, lowX: "zigzag", glasses: "shades", glassC: WHITE }),
  fit("den", "The den", ["hoodie", WINE, SAND], ["joggers", SAND, WINE], ["runner", WINE, SAND, WHITE], ["none", WINE, SAND], { front: "bear", printC: BROWN, lowX: "twin", band: "tie", bandC: SAND }),
  fit("patchwork", "Patchwork", ["tee", SAND, BROWN], ["jeans", DENIM, SAND], ["hightop", SAND, BROWN, WHITE], ["capback", BROWN, SAND], { front: "smile", printC: YELLOW, lowX: "patch", bag: "yes", bagC: BROWN }),
  fit("neon", "Neon", ["vest", LIME, MAGENTA], ["shorts", MAGENTA, LIME], ["runner", LIME, MAGENTA, WHITE], ["none", LIME, MAGENTA], { lowX: "dots", band: "wide", bandC: LIME, sleeve: "both", sleeveC: MAGENTA, socks: "high", sockC: LIME }),
  fit("cleanup", "All white", ["hoodie", WHITE, SILVER], ["joggers", WHITE, SILVER], ["runner", WHITE, SILVER, WHITE], ["cap", WHITE, SILVER], { front: "wings", printC: SILVER, chain: "gold" }),
  fit("sixth", "Sixth man", ["tank", BLUE, WHITE], ["longs", BLUE, WHITE], ["hightop", WHITE, BLUE, ORANGE], ["none", BLUE, WHITE], { number: true, numX: "slant", printC: ORANGE, lowX: "knee", back: "none", band: "wide", bandC: ORANGE, wrist: "both", wristC: ORANGE }),
  fit("marble", "Marble", ["jacket", TEAL, WHITE], ["longs", BLACK, TEAL], ["hightop", BLACK, TEAL, WHITE], ["bucket", TEAL, BLACK], { topX: "marble", printC: MINT, lowX: "marble", glasses: "square", glassC: BLACK }),
];
