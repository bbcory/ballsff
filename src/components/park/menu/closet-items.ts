/**
 * What hangs in the closet, by kind: every thing as a change to an outfit, and which colors it has. No screen in here. A kind shows all it has
 * at once, so a thing is two taps away: its kind, and itself.
 */
import { SHOE_WAYS } from "./closet-colors";
import { PRINT_COLORS, PRINT_THINGS } from "./closet-prints";
import type { Part } from "./squad-stage-view";
import { apart } from "@/components/park/clothes/mine";
import { closed, type Outfit } from "@/components/park/clothes/wear";

export interface Item {
  label: string;
  /** What changes when you put it on. */
  put: Partial<Outfit>;
  when?: (o: Outfit) => boolean;
}
export type ColorField = "topA" | "topB" | "lowA" | "lowB" | "hatA" | "hatB" | "shoe" | "shoeB" | "sole" | "bandC" | "glassC" | "wristC" | "sleeveC" | "bagC";
export interface Things {
  /** What these are, for somebody who can't see them. */
  what: string;
  items: readonly Item[];
  /** How many in a row. More than that (`swipe`) go on sideways, half of the next one showing. */
  row: number;
  swipe?: boolean;
  /** Something to turn on or off that belongs to them, set apart in front: his number. */
  toggle?: Item & { off: Partial<Outfit> };
  /** Told by their pictures alone. */
  quiet?: boolean;
  /** Where their pictures are taken from. */
  part: Part;
  when?: (o: Outfit) => boolean;
}
export interface Colors {
  label: string;
  of: ColorField;
  when?: (o: Outfit) => boolean;
}
export type KindId = "fits" | "tops" | "pants" | "shoes" | "hats" | "prints" | "face" | "chains" | "arms" | "bags";
export interface Kind {
  id: KindId;
  label: string;
  /** Where the camera goes, and how far he turns (0.3 is how he always stands, 3 his back). */
  part: Part;
  turn?: number;
  things: readonly Things[];
  colors: readonly Colors[];
}
/** Bare arms. */
const arms = (o: Outfit) => o.top === "tee" || o.top === "polo" || o.top === "tank" || o.top === "vest";
/** Takes a pattern: a jacket and a vest are cut from their two colors. */
const soft = (o: Outfit) => o.top !== "jacket" && !closed(o.top);
const hatted = (o: Outfit) => o.hat !== "none";
const banded = (o: Outfit) => !hatted(o) && (o.band ?? "none") !== "none";
const sides = (of: "wrist" | "sleeve"): Item[] => (["none", "left", "right", "both"] as const).map((v) => ({ label: `${v === "none" ? "No" : v === "both" ? "Both" : v === "left" ? "Left" : "Right"} ${of === "wrist" ? "band" : "sleeve"}${v === "both" ? "s" : ""}`, put: { [of]: v } }));
export const KINDS: readonly Kind[] = [
  { id: "fits", label: "Fits", part: "full", things: [], colors: [] },
  {
    id: "tops", label: "Tops", part: "top",
    things: [
      { what: "Tops", row: 5, part: "top", items: [{ label: "T-shirt", put: { top: "tee" } }, { label: "Long", put: { top: "ltee" } }, { label: "Tank", put: { top: "tank" } }, { label: "Polo", put: { top: "polo" } }, { label: "Hoodie", put: { top: "hoodie" } }, { label: "Open", put: { top: "zipped" } }, { label: "Jacket", put: { top: "jacket" } }, { label: "Puffer", put: { top: "puffer" } }, { label: "Vest", put: { top: "vest" } }] },
      { what: "Pattern", row: 4, swipe: true, part: "chest", toggle: { label: "Number", put: { number: true }, off: { number: false }, when: (o) => o.top !== "hoodie" && o.top !== "zipped" }, items: ([["Plain", "plain"], ["Halves", "block"], ["Stripes", "stripes"], ["Slash", "slash"], ["Patches", "patches"]] as const).map(([label, topP]) => ({ label, put: { topP }, when: soft })) },
    ],
    colors: [{ label: "Main", of: "topA" }, { label: "Trim", of: "topB" }],
  },
  {
    id: "pants", label: "Pants", part: "legs",
    things: [{ what: "Pants", row: 3, part: "legs", items: [{ label: "Shorts", put: { low: "shorts" } }, { label: "Long", put: { low: "longs" } }, { label: "Joggers", put: { low: "joggers" } }, { label: "Jeans", put: { low: "jeans" } }, { label: "Track", put: { low: "track" } }, { label: "Cargo", put: { low: "cargo" } }] }],
    colors: [{ label: "Main", of: "lowA" }, { label: "Trim", of: "lowB" }],
  },
  {
    id: "shoes", label: "Shoes", part: "shoes", turn: 0.75,
    things: [
      { what: "Shoes", row: 6, part: "feet", items: [{ label: "Classic", put: { shoes: "plain" } }, { label: "Runner", put: { shoes: "runner" } }, { label: "Low", put: { shoes: "court" } }, { label: "High-top", put: { shoes: "hightop" } }, { label: "Boots", put: { shoes: "boots" } }, { label: "Slides", put: { shoes: "slides" } }] },
      { what: "Colors that go together", row: 6, swipe: true, quiet: true, part: "feet", items: SHOE_WAYS.map(({ name, ...put }) => ({ label: name, put })) },
      { what: "Socks", row: 4, part: "calves", when: (o) => o.low === "shorts", items: [{ label: "Short", put: { socks: "low" } }, { label: "White", put: { socks: "high", sockC: "#f4f4f2" } }, { label: "Black", put: { socks: "high", sockC: "#1b1e26" } }, { label: "Red", put: { socks: "high", sockC: "#c22f2f" } }] },
    ],
    colors: [{ label: "Main", of: "shoe" }, { label: "Trim", of: "shoeB" }],
  },
  {
    id: "hats", label: "Hats", part: "head",
    things: [{
      what: "Hats and headbands", row: 5, part: "head",
      items: [
        { label: "None", put: { hat: "none", band: "none" } }, { label: "Cap", put: { hat: "cap" } }, { label: "Backward", put: { hat: "capback" } }, { label: "Beanie", put: { hat: "beanie" } }, { label: "Bucket", put: { hat: "bucket" } },
        { label: "Wrap", put: { hat: "wrap" } }, { label: "Phones", put: { hat: "phones" } }, { label: "Wide", put: { hat: "none", band: "wide" } }, { label: "Thin", put: { hat: "none", band: "thin" } }, { label: "Tied", put: { hat: "none", band: "tie" } },
      ],
    }],
    colors: [{ label: "Main", of: "hatA", when: hatted }, { label: "Trim", of: "hatB", when: hatted }, { label: "Band", of: "bandC", when: banded }],
  },
  // (Drawings and patterns for all of it: only once there are some.)
  ...(PRINT_THINGS.length ? [{ id: "prints", label: "Prints", part: "top", things: PRINT_THINGS, colors: PRINT_COLORS } as const] : []),
  {
    id: "face", label: "Face", part: "head",
    things: [{ what: "Glasses", row: 5, part: "head", items: [{ label: "None", put: { glasses: "none" } }, { label: "Round", put: { glasses: "round" } }, { label: "Square", put: { glasses: "square" } }, { label: "Shades", put: { glasses: "shades" } }, { label: "Visor", put: { glasses: "visor" } }] }],
    colors: [{ label: "Frame", of: "glassC", when: (o) => (o.glasses ?? "none") !== "none" }],
  },
  {
    id: "chains", label: "Chains", part: "top",
    // (A vest and a puffer are closed up to his chin: a chain would be under it.)
    things: [{ what: "Chains", row: 3, part: "chest", when: (o) => !closed(o.top), items: [{ label: "None", put: { chain: "none" } }, { label: "Gold", put: { chain: "gold" } }, { label: "Silver", put: { chain: "silver" } }] }],
    colors: [],
  },
  {
    id: "arms", label: "Arms", part: "arms",
    things: [{ what: "Arm sleeves", row: 4, part: "arms", when: arms, items: sides("sleeve") }, { what: "Wristbands", row: 4, part: "arms", when: arms, items: sides("wrist") }],
    colors: [{ label: "Sleeve", of: "sleeveC", when: (o) => arms(o) && (o.sleeve ?? "none") !== "none" }, { label: "Band", of: "wristC", when: (o) => arms(o) && (o.wrist ?? "none") !== "none" }],
  },
  {
    id: "bags", label: "Bags", part: "top", turn: 2.7,
    things: [{ what: "Bags", row: 3, part: "top", when: (o) => !closed(o.top), items: [{ label: "None", put: { bag: "none" } }, { label: "Shoulder", put: { bag: "yes" } }] }],
    colors: [{ label: "Bag", of: "bagC", when: (o) => !closed(o.top) && o.bag === "yes" }],
  },
];
/** Why a kind has nothing to pick right now. */
export const WHY_EMPTY: Partial<Record<KindId, string>> = { chains: "Not with a zip up to his chin", arms: "Only with bare arms", bags: "Not with a zip up to his chin" };
/** What an outfit has when it doesn't say. */
const PLAIN: Partial<Outfit> = { shoes: "plain", band: "none", glasses: "none", chain: "none", wrist: "none", socks: "low", sockC: "#f4f4f2", sleeve: "none", bag: "none", number: false };
export const wearing = (o: Outfit, i: Item): boolean =>
  Object.entries(i.put).every(([k, v]) => {
    const has = o[k as keyof Outfit] ?? PLAIN[k as keyof Outfit];
    return typeof has === "string" && typeof v === "string" ? has.toLowerCase() === v.toLowerCase() : has === v;
  });
/** Two colors worn against each other: a pattern, a number or a stripe in the same color as the cloth is gone. */
const PAIRS: readonly (readonly [ColorField, ColorField])[] = [["topA", "topB"], ["lowA", "lowB"], ["hatA", "hatB"], ["shoe", "shoeB"]];
/** A color picked. When it is what the other half has already, the other half takes the old one: the two change places. */
export function dye(o: Outfit, of: ColorField, hex: string): Partial<Outfit> {
  const pair = PAIRS.find((p) => p.includes(of));
  const other = pair && (pair[0] === of ? pair[1] : pair[0]);
  return { [of]: hex, ...(other && apart(tintOf(o, other), hex) < 24 ? { [other]: tintOf(o, of) } : {}) };
}
export const tintOf = (o: Outfit, of: ColorField): string => o[of] ?? (of === "bandC" || of === "wristC" || of === "sleeveC" ? o.topB : of === "bagC" ? "#1b1e26" : "#15171c");
