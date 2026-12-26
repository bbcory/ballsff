/**
 * What the computer's eight football teams wear in Park, man by man in the order of `men` in lib/park/football/teams.ts: thrower, snapper,
 * runner, two receivers. Street clothes, no pads and no helmets. A team is one color on top and dresses like its name. Looks only.
 */
import { footballTeam } from "@/lib/park/football/teams";
import { sideOutfits } from "./mine";
import type { Outfit } from "./wear";

const five = (all: Outfit, ...each: Partial<Outfit>[]): readonly Outfit[] => Array.from({ length: 5 }, (_, i) => ({ ...all, ...each[i] }));
const tee = { top: "tee", low: "shorts", hat: "none", topP: "plain" } as const;
const hoodie = { top: "hoodie", low: "joggers", hat: "none", topP: "plain" } as const;
const jacket = { top: "jacket", low: "jeans", hat: "none", topP: "plain" } as const;

export const FOOTBALL_OUTFITS: Readonly<Record<string, readonly Outfit[]>> = {
  // Teachers, straight from work.
  night: five(
    { ...hoodie, topA: "#8a2f3d", topB: "#f1dfb8", low: "jeans", lowA: "#3a4358", lowB: "#c98a3a", hatA: "#f1dfb8", hatB: "#8a2f3d", shoe: "#5a4030", shoeB: "#f1dfb8", sole: "#e9e2d2" },
    { top: "polo", low: "cargo", glasses: "square", glassC: "#3a2a20", shoes: "court" },
    { top: "vest", number: true, hat: "cap" },
    { top: "tee", low: "joggers", lowA: "#3a4358", lowB: "#f1dfb8", band: "wide", bandC: "#f1dfb8", shoes: "runner" },
    { ...jacket, topA: "#8a2f3d", number: true, glasses: "round", glassC: "#3a2a20" },
    { topP: "stripes", hat: "beanie" },
  ),
  // They carry sofas.
  moving: five(
    { ...tee, topA: "#d9622b", topB: "#262a33", lowA: "#262a33", lowB: "#d9622b", hatA: "#262a33", hatB: "#d9622b", shoe: "#b9813f", shoeB: "#4a3220", sole: "#2a2018", shoes: "boots", low: "jeans" },
    { hat: "cap" },
    { number: true, wrist: "both", wristC: "#262a33", band: "tie", bandC: "#262a33" },   // (Not a tank top: on 338 pounds it stands out like a plate.)
    { top: "ltee", low: "cargo", lowA: "#262a33", hat: "wrap" },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#262a33" },
    { hat: "beanie", topP: "stripes" },
  ),
  // They work in a freezer.
  cold: five(
    { ...hoodie, topA: "#5fb6d6", topB: "#173042", lowA: "#173042", lowB: "#5fb6d6", hat: "beanie", hatA: "#173042", hatB: "#e8f6fb", shoe: "#e8f6fb", shoeB: "#173042", sole: "#ffffff", shoes: "boots" },
    { top: "puffer", number: true },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#173042" },
    { topP: "stripes" },
    { hatA: "#e8f6fb", hatB: "#173042", glasses: "visor", glassC: "#173042", top: "puffer", low: "cargo" },
    { top: "jacket", number: true, low: "jeans", lowB: "#e8f6fb" },
  ),
  // Two brothers, two cousins, and the passenger, who isn't dressed for it.
  double: five(
    { ...jacket, topA: "#c5283d", topB: "#f4f4f2", lowA: "#23262e", lowB: "#c5283d", hatA: "#23262e", hatB: "#f4f4f2", hat: "capback", shoe: "#f4f4f2", shoeB: "#c5283d", sole: "#f4f4f2", number: true },
    { chain: "silver" },
    {},
    { top: "zipped", number: false, low: "track", shoes: "hightop" },
    { glasses: "shades", shoes: "court" },
    { ...tee, low: "longs", hat: "bucket", number: false, socks: "high", shoes: "slides", bag: "yes", bagC: "#23262e" },
  ),
  // Always running for it.
  bus: five(
    { ...tee, topA: "#f2b705", topB: "#1f2430", lowA: "#1f2430", lowB: "#f2b705", hatA: "#1f2430", hatB: "#f2b705", shoe: "#1f2430", shoeB: "#f2b705", sole: "#f4f4f2", shoes: "runner", number: true },
    { hat: "phones", topP: "stripes", number: false },
    { band: "wide", bandC: "#1f2430" },
    { top: "tank", socks: "high", sockC: "#f4f4f2" },
    { top: "ltee", low: "track", hat: "capback" },
    { low: "joggers", bag: "yes", bagC: "#1f2430", number: false },
  ),
  // White lines on green.
  cross: five(
    { ...tee, topA: "#2f8f5b", topB: "#f4f4f2", topP: "stripes", lowA: "#1b1e26", lowB: "#f4f4f2", hatA: "#f4f4f2", hatB: "#2f8f5b", shoe: "#f4f4f2", shoeB: "#2f8f5b", sole: "#f4f4f2", socks: "high" },
    { hat: "cap" },
    { band: "wide", bandC: "#f4f4f2", wrist: "both", wristC: "#f4f4f2" },
    { top: "tank", sleeve: "right", sleeveC: "#f4f4f2" },
    { top: "polo", hat: "bucket", hatA: "#1b1e26", hatB: "#f4f4f2", shoes: "court" },
    { low: "longs", hat: "wrap", hatA: "#1b1e26", hatB: "#f4f4f2" },
  ),
  // Quiet until the count is over.
  fuse: five(
    { ...tee, topA: "#7a4fd0", topB: "#ffd447", lowA: "#1c1730", lowB: "#ffd447", hatA: "#1c1730", hatB: "#ffd447", shoe: "#ffd447", shoeB: "#7a4fd0", sole: "#1c1730", shoes: "hightop" },
    { hat: "capback", glasses: "shades" },
    { top: "tank", number: true, chain: "gold", band: "tie", bandC: "#ffd447" },
    { topP: "plain", front: "bolt", printC: "#ffd447", socks: "high", sockC: "#ffd447", hat: "wrap", shoes: "court" },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#1c1730" },
    { low: "longs", number: true },
  ),
  // Their lot. All in black, with the light on their hats, shoulders and shoes, because the lot is dark.
  keys: five(
    { ...jacket, topA: "#15171c", topB: "#39d0a0", lowA: "#15171c", lowB: "#39d0a0", hatA: "#39d0a0", hatB: "#15171c", shoe: "#39d0a0", shoeB: "#15171c", sole: "#f4f4f2", number: true, chain: "gold" },
    { hat: "beanie" },
    { ...tee, topP: "stripes", low: "longs", number: false, band: "wide", bandC: "#39d0a0" },
    { top: "puffer", low: "cargo", hat: "capback", shoes: "hightop" },
    { hat: "wrap", glasses: "shades" },
    { ...hoodie, top: "zipped", topP: "stripes", low: "track", number: false, hat: "beanie", shoes: "court" },
  ),
};

/** The four who play with you, until they are people: four different men, whatever color your side has. */
const MATES: readonly Outfit[] = [
  { ...hoodie, topA: "#1d4ed8", topB: "#f8fafc", topP: "stripes", lowA: "#2b2f3a", lowB: "#f8fafc", hat: "beanie", hatA: "#f8fafc", hatB: "#1b1e26", shoe: "#f8fafc", shoeB: "#1b1e26", sole: "#f8fafc" },
  { ...tee, topA: "#1d4ed8", topB: "#f8fafc", lowA: "#1b1e26", lowB: "#f8fafc", hatA: "#1b1e26", hatB: "#f8fafc", shoe: "#1b1e26", shoeB: "#f8fafc", sole: "#f8fafc", number: true, band: "wide", bandC: "#f8fafc", socks: "high", shoes: "runner" },
  { ...tee, top: "vest", low: "jeans", topA: "#1d4ed8", topB: "#f8fafc", lowA: "#2c4a78", lowB: "#c98a3a", hat: "cap", hatA: "#1b1e26", hatB: "#f8fafc", shoe: "#b9813f", shoeB: "#4a3220", sole: "#2a2018", number: true, shoes: "boots" },
  { ...tee, low: "longs", topA: "#1d4ed8", topB: "#f8fafc", lowA: "#1b1e26", lowB: "#f8fafc", hat: "wrap", hatA: "#1b1e26", hatB: "#f8fafc", shoe: "#f8fafc", shoeB: "#1b1e26", sole: "#f8fafc", number: true, sleeve: "left", sleeveC: "#f8fafc", shoes: "hightop" },
];
/**
 * Five on five in the lot. You in exactly what you wear, your side in your color, the other team in theirs, or in their second color when
 * the two are too near (`sideOutfits`). `squad`: your five, by player id; whoever among them has no clothes of his own gets some.
 */
export function footballOutfits(foe: string, squad: readonly { id: string; outfit?: Outfit | undefined }[], mine: Outfit, you = "you"): Record<string, Outfit> {
  const t = footballTeam(foe);
  const theirs = t.men.map((m, i) => ({ id: m.id, outfit: FOOTBALL_OUTFITS[t.id]![i]! }));
  return { ...sideOutfits([{ id: you, outfit: mine }, ...squad.filter((m) => m.id !== you).map((m, i) => ({ id: m.id, outfit: m.outfit ?? MATES[i % MATES.length] }))], theirs), [you]: mine };
}
