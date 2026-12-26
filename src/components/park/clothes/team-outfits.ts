/**
 * What each of the computer's eight teams wears in Park, man by man in the order of `players` in lib/park/game/teams.ts. Looks only.
 * A team is one color on top, so you always know who is who, and dresses like the people it is described as.
 */
import type { Outfit } from "./wear";

type Three = readonly [Outfit, Outfit, Outfit];
/** A team's own look, and what each man changes about it. */
const three = (all: Outfit, a: Partial<Outfit> = {}, b: Partial<Outfit> = {}, c: Partial<Outfit> = {}): Three => [{ ...all, ...a }, { ...all, ...b }, { ...all, ...c }];
const hoodie = { top: "hoodie", low: "joggers", hat: "none", topP: "plain" } as const;
const tee = { top: "tee", low: "shorts", hat: "none", topP: "plain" } as const;

export const TEAM_OUTFITS: Readonly<Record<string, Three>> = {
  // Twenty years of Sundays: warm, comfortable, nothing to prove.
  sunday: three(
    { ...hoodie, topA: "#c9772b", topB: "#f4e3c1", lowA: "#6b5a48", lowB: "#f4e3c1", hatA: "#f4e3c1", hatB: "#8a4f1c", shoe: "#f4e3c1", shoeB: "#8a4f1c", sole: "#e9e2d2" },
    { top: "polo", low: "cargo", hat: "cap", glasses: "square", glassC: "#4b4038", shoes: "court" },
    { top: "vest", number: true, low: "jeans", lowA: "#3f5675", lowB: "#c98a3a", hat: "beanie", hatA: "#8a4f1c", hatB: "#f4e3c1" },
    { top: "ltee", low: "track", lowA: "#4b4038", hat: "cap", hatA: "#8a4f1c", hatB: "#f4e3c1", shoes: "runner" },
  ),
  // Young legs: bare arms, big numbers, gold.
  rattlers: three(
    { ...tee, topA: "#b3261e", topB: "#1b1b1b", lowA: "#1b1b1b", lowB: "#e2372d", hatA: "#1b1b1b", hatB: "#e2372d", shoe: "#e2372d", shoeB: "#1b1b1b", sole: "#f4f4f2", number: true, wrist: "both", wristC: "#1b1b1b" },
    { hat: "capback", chain: "gold", shoes: "hightop", wrist: "right", sleeve: "left", sleeveC: "#1b1b1b" },
    { top: "tank", topP: "slash", number: false, chain: "gold", shoes: "court" },
    { wrist: "left", band: "wide", bandC: "#1b1b1b", socks: "high" },
  ),
  // Out there all day, letting it go: light and loose. (Pale on top: their blue is too near your squad's.)
  deep: three(
    { ...tee, topA: "#e8f4ff", topB: "#1f6fb5", lowA: "#1f6fb5", lowB: "#e8f4ff", hatA: "#1f6fb5", hatB: "#e8f4ff", shoe: "#ffffff", shoeB: "#1f6fb5", sole: "#cfe6fa", number: true },
    { top: "ltee", hat: "capback", number: false, front: "wave", printC: "#1f6fb5", shoes: "court" },
    { topP: "stripes", number: false, hat: "bucket", glasses: "shades", glassC: "#1f6fb5", socks: "high", shoes: "slides" },
    { topP: "slash", number: false, chain: "silver", shoes: "runner" },
  ),
  // You don't see them coming.
  hands: three(
    { ...hoodie, topA: "#2e8b57", topB: "#0f1f17", topP: "patches", lowA: "#0f1f17", lowB: "#2e8b57", hatA: "#0f1f17", hatB: "#2e8b57", shoe: "#0f1f17", shoeB: "#5fd193", sole: "#5fd193" },
    { top: "zipped", low: "track", hat: "beanie", shoes: "court" },
    { low: "shorts", hat: "capback", shoes: "runner" },
    { top: "tee", chain: "silver", band: "tie", bandC: "#5fd193", sleeve: "both", sleeveC: "#0f1f17" },
  ),
  // Harbor people, and the big man everybody can see from anywhere.
  light: three(
    { ...hoodie, topA: "#e3b23c", topB: "#22313f", topP: "stripes", lowA: "#22313f", lowB: "#e3b23c", hatA: "#22313f", hatB: "#e3b23c", shoe: "#f3ead2", shoeB: "#22313f", sole: "#f3ead2" },
    { top: "puffer", number: true, low: "cargo", hat: "bucket", shoes: "boots" },
    { top: "ltee", low: "track", hat: "beanie", hatA: "#e3b23c", hatB: "#22313f" },
    { ...tee, number: true, wrist: "both", wristC: "#f3ead2", band: "wide", bandC: "#f3ead2", shoes: "hightop", socks: "high" },
  ),
  // The two who run the play are dressed alike, the third man isn't: the clothes tell you who to watch. (Pale on top: at night their
  // purple is too near your squad's blue.)
  screen: three(
    { ...hoodie, topA: "#efe9ff", topB: "#6a4fb3", topP: "slash", low: "shorts", lowA: "#6a4fb3", lowB: "#efe9ff", hatA: "#6a4fb3", hatB: "#efe9ff", hat: "capback", shoe: "#efe9ff", shoeB: "#6a4fb3", sole: "#ffffff", shoes: "hightop" },
    {},
    { top: "polo", topP: "plain", low: "track", lowA: "#2c2440", lowB: "#6a4fb3", hat: "none", number: true, shoes: "plain", glasses: "round", glassC: "#2c2440" },
    {},
  ),
  // All alike and quiet: dark, with their pale blue only where the game's camera looks down on them (shoulders, sleeves, hats), because on the
  // Cage at night an all-dark man is gone.
  watch: three({ ...hoodie, topA: "#2b2f4a", topB: "#9fb4ff", topP: "block", lowA: "#1d2034", lowB: "#9fb4ff", hat: "beanie", hatA: "#9fb4ff", hatB: "#2b2f4a", shoe: "#1d2034", shoeB: "#9fb4ff", sole: "#9fb4ff", low: "track", shoes: "court" }, { top: "zipped" }, {}, { glasses: "visor" }),
  // Their court: black and gold, each in his own way.
  regulars: three(
    { ...hoodie, topA: "#101010", topB: "#d4af37", topP: "block", lowA: "#101010", lowB: "#d4af37", hatA: "#101010", hatB: "#d4af37", shoe: "#d4af37", shoeB: "#101010", sole: "#f4f4f2", chain: "gold" },
    { top: "jacket", topP: "plain", number: true, low: "jeans", lowA: "#23262e", hat: "capback", glasses: "shades" },
    { ...tee, topP: "stripes", wrist: "right", wristC: "#d4af37", band: "thin", bandC: "#d4af37" },
    { top: "zipped", topP: "stripes", low: "track", hat: "beanie", hatA: "#d4af37", hatB: "#101010", shoes: "court" },
  ),
};
