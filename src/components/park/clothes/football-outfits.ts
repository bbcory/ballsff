/**
 * What the computer's eight football teams wear in Park, man by man in the order of `men` in lib/park/football/teams.ts: thrower, snapper,
 * runner, two receivers. Street clothes, no pads and no helmets. A team is one color on top and dresses like its name. Each of them has one thing
 * he is known by, on his head, arms or legs, that is seen from behind (with his hair and build: lib/park/football/lot-looks.ts). Looks only.
 */
import { alike, apart } from "@/lib/park/colors";
import type { PasserId } from "@/lib/park/football/lot-looks";
import { footballTeam } from "@/lib/park/football/teams";
import { sideOutfits } from "./mine";
import { leaveYours, PLAIN } from "./one-outfits";
import type { Outfit } from "./wear";

const five = (all: Outfit, ...each: Partial<Outfit>[]): readonly Outfit[] => Array.from({ length: 5 }, (_, i) => ({ ...all, ...each[i] }));
const tee = { top: "tee", low: "shorts", hat: "none", topP: "plain" } as const;
const hoodie = { top: "hoodie", low: "joggers", hat: "none", topP: "plain" } as const;
const jacket = { top: "jacket", low: "jeans", hat: "none", topP: "plain" } as const;

export const FOOTBALL_OUTFITS: Readonly<Record<string, readonly Outfit[]>> = {
  // Teachers, straight from work.
  night: five(
    { ...hoodie, topA: "#8a2f3d", topB: "#f1dfb8", low: "jeans", lowA: "#3a4358", lowB: "#c98a3a", hatA: "#f1dfb8", hatB: "#8a2f3d", shoe: "#5a4030", shoeB: "#f1dfb8", sole: "#e9e2d2" },
    { top: "polo", low: "cargo", glasses: "square", glassC: "#3a2a20", shoes: "court", bag: "yes", bagC: "#f1dfb8", lowA: "#d8c9a8" },
    { top: "tee", low: "shorts", number: true, hat: "cap", socks: "high", sockC: "#f4f4f2", shoes: "runner" },
    { top: "tee", low: "joggers", lowA: "#8b92a3", lowB: "#f1dfb8", band: "wide", bandC: "#f1dfb8", shoes: "runner" },
    { ...jacket, topA: "#8a2f3d", number: true, glasses: "round", glassC: "#3a2a20", gloves: "both", gloveC: "#f4f4f2" },
    { topP: "stripes", hat: "beanie", hatA: "#e0a02c", hatB: "#f1dfb8", lowA: "#1b1e26" },
  ),
  // They carry sofas.
  moving: five(
    { ...tee, topA: "#d9622b", topB: "#262a33", lowA: "#262a33", lowB: "#d9622b", hatA: "#262a33", hatB: "#d9622b", shoe: "#4d5a3f", shoeB: "#23262e", sole: "#2a2018", shoes: "boots", low: "jeans" },
    { hat: "cap", hatA: "#f4f4f2", hatB: "#262a33", lowA: "#d8c9a8" },
    { number: true, wrist: "both", wristC: "#f4f4f2" },   // (Not a tank top: on 338 pounds it stands out like a plate.)
    { top: "ltee", low: "cargo", lowA: "#c9a66b" },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#f4f4f2" },
    { top: "puffer", hat: "beanie", hatA: "#2ab7a9", hatB: "#262a33", low: "joggers" },
  ),
  // They work in a freezer.
  cold: five(
    { ...hoodie, topA: "#5fb6d6", topB: "#173042", lowA: "#173042", lowB: "#5fb6d6", hatA: "#173042", hatB: "#e8f6fb", shoe: "#e8f6fb", shoeB: "#173042", sole: "#ffffff", shoes: "boots" },
    { top: "puffer", number: true, hat: "beanie", hatA: "#d8342c", hatB: "#d8342c" },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#e8f6fb" },
    { topP: "stripes", lowA: "#8b92a3", lowB: "#173042" },
    { glasses: "visor", glassC: "#12151c", top: "tee", low: "cargo", lowA: "#12151c", shoe: "#12151c", shoes: "court" },
    { top: "jacket", number: true, low: "jeans", lowA: "#d8e6ee", lowB: "#173042" },
  ),
  // Two brothers, two cousins, and the passenger, who isn't dressed for it.
  double: five(
    { ...jacket, topA: "#c5283d", topB: "#f4f4f2", lowA: "#23262e", lowB: "#c5283d", hatA: "#23262e", hatB: "#f4f4f2", shoe: "#f4f4f2", shoeB: "#c5283d", sole: "#f4f4f2", number: true },
    { ...tee, hat: "capback", hatA: "#ff9d2a", hatB: "#23262e", wrist: "both", wristC: "#ff9d2a", shoe: "#ff9d2a", shoeB: "#23262e", low: "joggers" },
    { ...tee, low: "longs", lowA: "#f4f4f2" },
    { top: "zipped", number: false, low: "track", shoes: "hightop", hat: "beanie", hatA: "#f4f4f2", hatB: "#23262e" },
    { glasses: "shades", glassC: "#23262e", shoes: "court", chain: "silver" },
    { ...tee, low: "longs", lowA: "#c9b58a", hat: "bucket", hatA: "#ecd9a4", hatB: "#7a5a34", number: false, socks: "high", shoes: "slides", bag: "yes", bagC: "#23262e" },
  ),
  // Always running for it.
  bus: five(
    { ...tee, topA: "#f2b705", topB: "#1f2430", lowA: "#1f2430", lowB: "#f2b705", hatA: "#1f2430", hatB: "#f2b705", shoe: "#1f2430", shoeB: "#f2b705", sole: "#f4f4f2", shoes: "runner", number: true },
    { hat: "phones", hatA: "#f4f4f2", hatB: "#f4f4f2", number: false, lowA: "#1b1e26", low: "track" },
    { ...hoodie, hat: "beanie" },
    { top: "tank", socks: "high", sockC: "#f4f4f2", band: "wide", bandC: "#e2352b", shoe: "#e2352b", shoeB: "#f4f4f2" },
    { top: "ltee", low: "track", topP: "stripes", number: false, lowA: "#f4f4f2", lowB: "#1f2430" },
    { low: "joggers", bag: "yes", bagC: "#1f2430", hat: "cap", hatA: "#f4f4f2", number: false, lowA: "#8b92a3" },
  ),
  // White lines on green.
  cross: five(
    { ...tee, topA: "#2f8f5b", topB: "#f4f4f2", lowA: "#1b1e26", lowB: "#f4f4f2", hatA: "#f4f4f2", hatB: "#2f8f5b", shoe: "#f4f4f2", shoeB: "#2f8f5b", sole: "#f4f4f2", socks: "high" },
    { hat: "cap", hatA: "#e23b2e", hatB: "#1b1e26", gloves: "both", gloveC: "#ffb01f" },
    { top: "vest", band: "wide", bandC: "#f4f4f2", low: "cargo", lowA: "#8b92a3" },
    { top: "tank", low: "longs", number: true },
    { topP: "stripes", top: "polo", shoes: "court", low: "track", lowA: "#f4f4f2", lowB: "#1b1e26" },
    { low: "longs", number: true, sleeve: "left", sleeveC: "#ff8a1f" },
  ),
  // Quiet until the count is over.
  fuse: five(
    { ...tee, topA: "#7a4fd0", topB: "#ffd447", lowA: "#1c1730", lowB: "#ffd447", hatA: "#1c1730", hatB: "#ffd447", shoe: "#f4f4f2", shoeB: "#1c1730", sole: "#1c1730", shoes: "hightop" },
    { low: "joggers", lowA: "#e6c98f", lowB: "#7a4fd0" },
    { number: true, hat: "phones", hatA: "#ffd447", hatB: "#ffd447" },
    { front: "bolt", printC: "#ffd447", socks: "high", sockC: "#ffd447", shoes: "court" },
    { top: "vest", number: true, sleeve: "both", sleeveC: "#f4f4f2", hat: "capback", hatA: "#f4f4f2", hatB: "#1c1730" },
    { low: "longs", number: true, lowA: "#ffd447", lowB: "#1c1730", shoe: "#ffd447" },
  ),
  // Their lot. All in black on top, with the light on their hats, legs and shoes, because the lot is dark.
  keys: five(
    { ...jacket, topA: "#15171c", topB: "#39d0a0", lowA: "#8b92a3", lowB: "#39d0a0", hatA: "#39d0a0", hatB: "#15171c", shoe: "#39d0a0", shoeB: "#15171c", sole: "#f4f4f2", number: true },
    { hat: "cap", hatA: "#e0b23a", hatB: "#15171c", chain: "gold" },
    { ...tee, topP: "stripes", low: "longs", number: false, hat: "beanie", hatA: "#b9bec6", hatB: "#15171c" },
    { top: "puffer", low: "track", lowA: "#39d0a0", lowB: "#15171c", hat: "wrap", shoes: "hightop" },
    { glasses: "shades", low: "jeans", lowA: "#c9ced8" },
    { ...hoodie, top: "zipped", low: "track", number: false, shoes: "court", band: "wide", bandC: "#39d0a0" },
  ),
};

/** The four who play with you, until they are people: four different men, whatever color your side has. */
const MATES: readonly Outfit[] = [
  { ...hoodie, topA: "#1d4ed8", topB: "#f8fafc", topP: "stripes", lowA: "#2b2f3a", lowB: "#f8fafc", hat: "beanie", hatA: "#f8fafc", hatB: "#1b1e26", shoe: "#f8fafc", shoeB: "#1b1e26", sole: "#f8fafc" },
  { ...tee, topA: "#1d4ed8", topB: "#f8fafc", lowA: "#1b1e26", lowB: "#f8fafc", hatA: "#1b1e26", hatB: "#f8fafc", shoe: "#1b1e26", shoeB: "#f8fafc", sole: "#f8fafc", number: true, band: "wide", bandC: "#f8fafc", socks: "high", shoes: "runner" },
  { ...tee, top: "vest", low: "jeans", topA: "#1d4ed8", topB: "#f8fafc", lowA: "#2c4a78", lowB: "#c98a3a", hat: "cap", hatA: "#1b1e26", hatB: "#f8fafc", shoe: "#4d5a3f", shoeB: "#23262e", sole: "#2a2018", number: true, shoes: "boots" },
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

/** What a team wears on top in the practice against somebody in its own color. (Their second color is mostly a white or a black, and white is your side.) */
const ALSO: Readonly<Record<string, string>> = { night: "#2e7d5b", moving: "#2aa198", cold: "#b57bea", double: "#2f9e5a", bus: "#7a45c9", cross: "#e8702a", fuse: "#19b8a6", keys: "#39d0a0" };
/** Your side in TWO ON TWO: the four who can throw, and your mate. Their tops are your color in the game (`topA` here stands in for it); no yellow or lime of their own. */
const all = { ...tee, topA: "#f4f4f2", topB: "#1b1e26", lowA: "#8b92a3", lowB: "#1b1e26", hatA: "#1b1e26", hatB: "#f4f4f2", shoe: "#f4f4f2", shoeB: "#1b1e26", sole: "#f4f4f2" } as const;
export const PASSER_OUTFITS: Readonly<Record<PasserId, Outfit>> = {
  calm: { ...all, ...hoodie, topA: all.topA, hat: "bucket", hatA: "#c9995a", hatB: "#5a4030", lowA: "#5a4030", lowB: "#c9995a", shoe: "#5a4030", shoes: "court" },
  loud: { ...all, number: true, sleeve: "both", sleeveC: "#ff7a1f", low: "longs", lowA: "#ff7a1f", lowB: "#1b1e26", band: "tie", bandC: "#ff7a1f", shoes: "hightop", chain: "silver" },
  old: { ...all, top: "vest", low: "jeans", lowA: "#4a5f86", lowB: "#c98a3a", shoe: "#6d4a35", shoeB: "#4a3220", sole: "#2a2018", shoes: "boots" },
  young: { ...all, low: "shorts", lowA: "#1b1e26", socks: "high", sockC: "#f4f4f2", bag: "yes", bagC: "#1b1e26", shoes: "runner" },
};
/** (His cap and shoes are dark, or white where the other team is dark: never near their color. A lime cap among yellow shirts was lost.) */
export const MATE_OUTFIT: Outfit = { ...all, top: "tank", low: "longs", number: true, hat: "cap", hatA: all.topA, hatB: all.topB, shoe: all.topA, sole: all.topA, shoes: "runner", socks: "high" };

/**
 * ONE ON ONE and TWO ON TWO at the Lot: your color is your side's. The other team is in its own, or in another when that is one like yours, and never has
 * yours on. `ours`: who is with you, by player id: their tops are your color; the ring says which of you is you.
 */
export function lotOutfits(foe: string, mine: Outfit, you: string, ours: { passer?: { id: string; look: PasserId } | undefined; mate?: string | undefined } = {}): Record<string, Outfit> {
  const t = footballTeam(foe);
  const main = [t.c, ALSO[t.id]!].find((c) => !alike(c, mine.topA)) ?? PLAIN[0];
  // (On your color: a number or a stripe has to show.)
  const second = [PLAIN[2], PLAIN[0]].find((c) => apart(c, mine.topA) > 105) ?? PLAIN[0];
  const with_ = (o: Outfit): Outfit => ({ ...o, topA: mine.topA, topB: second });
  // (Dark first: one of theirs has a white cap on, and stands right by him.)
  const trim = [PLAIN[0], PLAIN[2]].find((c) => !alike(c, mine.topA) && apart(c, main) > 105) ?? PLAIN[2];
  return {
    ...Object.fromEntries(t.men.map((m, i) => [m.id, leaveYours(FOOTBALL_OUTFITS[t.id]![i]!, main, mine.topA)])),
    ...(ours.passer ? { [ours.passer.id]: with_(PASSER_OUTFITS[ours.passer.look]) } : {}),
    ...(ours.mate ? { [ours.mate]: with_({ ...MATE_OUTFIT, hatA: trim, shoe: trim, sole: trim }) } : {}),
    [you]: mine,
  };
}
