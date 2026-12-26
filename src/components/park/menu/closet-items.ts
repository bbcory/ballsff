/** What hangs in the closet: every tab, every thing in it as a change to an outfit, and which colors it has. No screen in here. */
import type { Outfit } from "@/components/park/clothes/wear";
import { type Art, LEGS, NUMBERS, PRINTS, SHADES, SHOES, TILES } from "@/components/park/clothes/art";
import type { Part } from "./squad-stage-view";

export interface Item {
  label: string;
  /** What changes when you put it on. */
  put: Partial<Outfit>;
}
export interface Shelf {
  title?: string;
  items: readonly Item[];
  /** Only with some clothes: a number needs a T-shirt, a headband no hat. */
  when?: (o: Outfit) => boolean;
}
export interface Tint {
  label: string;
  of: "topA" | "topB" | "lowA" | "lowB" | "hatA" | "hatB" | "shoe" | "shoeB" | "sole" | "bandC" | "glassC" | "wristC" | "sockC" | "sleeveC" | "bagC" | "printC" | "shoeC2";
  when?: (o: Outfit) => boolean;
}
export interface Tab {
  id: string;
  label: string;
  /** Where the camera goes. */
  part: Part;
  shelves: readonly Shelf[];
  tints: readonly Tint[];
}
/** A shelf with every one of a list of drawings or patterns (clothes/art.ts), and nothing first. */
const every = (k: keyof Outfit, l: readonly Art[], none = "None"): Item[] => [{ label: none, put: { [k]: "none" } }, ...l.map((x) => ({ label: x.label, put: { [k]: x.v } }))];
const has = (v: string | undefined) => !!v && v !== "none";
const bare = (o: Outfit) => o.hat === "none";
/** Bare arms. */
const arms = (o: Outfit) => o.top === "tee" || o.top === "tank" || o.top === "vest";
const shirt = (o: Outfit) => o.top !== "hoodie";
export const TABS: readonly Tab[] = [
  {
    id: "tops", label: "Tops", part: "top",
    shelves: [
      { items: [{ label: "T-shirt", put: { top: "tee" } }, { label: "Tank top", put: { top: "tank" } }, { label: "Hoodie", put: { top: "hoodie" } }, { label: "Jacket", put: { top: "jacket" } }, { label: "Vest", put: { top: "vest" } }] },
      { title: "Pattern", when: (o) => o.top !== "jacket" && o.top !== "vest", items: [{ label: "Plain", put: { topP: "plain" } }, { label: "Two colors", put: { topP: "block" } }, { label: "Stripes", put: { topP: "stripes" } }, { label: "Slash", put: { topP: "slash" } }, { label: "Patches", put: { topP: "patches" } }] },
      { title: "Number", when: shirt, items: [{ label: "Your number", put: { number: true } }, { label: "No number", put: { number: false } }] },
      { title: "Number style", when: (o) => shirt(o) && !!o.number, items: NUMBERS.map((x) => ({ label: x.label, put: { numX: x.v } })) },
      { title: "On the front", items: every("front", PRINTS) },
      { title: "On the back", items: every("back", PRINTS) },
      { title: "All over", items: every("topX", [...TILES, ...SHADES]) },
    ],
    tints: [{ label: "Main", of: "topA" }, { label: "Second", of: "topB" }, { label: "Print", of: "printC", when: (o) => has(o.front) || has(o.back) || has(o.topX) || has(o.lowX) || has(o.hatF) || (has(o.numX) && o.numX !== "solid") }],
  },
  {
    id: "pants", label: "Pants", part: "legs",
    shelves: [{ items: [{ label: "Shorts", put: { low: "shorts" } }, { label: "Joggers", put: { low: "joggers" } }, { label: "Jeans", put: { low: "jeans" } }, { label: "Long shorts", put: { low: "longs" } }] },
      { title: "All over", items: every("lowX", [...LEGS, ...TILES]) }],
    tints: [{ label: "Main", of: "lowA" }, { label: "Stripe", of: "lowB" }, { label: "Print", of: "printC", when: (o) => has(o.lowX) }],
  },
  {
    id: "hats", label: "Hats", part: "head",
    shelves: [
      { items: [{ label: "No hat", put: { hat: "none" } }, { label: "Cap", put: { hat: "cap" } }, { label: "Cap, backwards", put: { hat: "capback" } }, { label: "Beanie", put: { hat: "beanie" } }, { label: "Bucket hat", put: { hat: "bucket" } }, { label: "Head wrap", put: { hat: "wrap" } }, { label: "Headphones", put: { hat: "phones" } }] },
      { title: "On the front", when: (o) => !bare(o) && o.hat !== "phones", items: every("hatF", PRINTS) },
      { title: "Hat pattern", when: (o) => !bare(o) && o.hat !== "phones", items: every("hatX", TILES) },
      { title: "Headband", when: bare, items: [{ label: "None", put: { band: "none" } }, { label: "Wide", put: { band: "wide" } }, { label: "Thin", put: { band: "thin" } }, { label: "Tied", put: { band: "tie" } }] },
    ],
    tints: [{ label: "Main", of: "hatA", when: (o) => !bare(o) }, { label: "Second", of: "hatB", when: (o) => !bare(o) }, { label: "Headband", of: "bandC", when: (o) => bare(o) && (o.band ?? "none") !== "none" }],
  },
  {
    id: "shoes", label: "Shoes", part: "feet",
    shelves: [{ items: [{ label: "Classic", put: { shoes: "plain" } }, { label: "Runner", put: { shoes: "runner" } }, { label: "High-top", put: { shoes: "hightop" } }, { label: "Boots", put: { shoes: "boots" } }] },
      { title: "Colorway", when: (o) => has(o.shoes) && o.shoes !== "plain", items: every("shoeX", [...SHOES, ...TILES], "Plain") },
      { title: "Socks", when: (o) => o.low === "shorts", items: [{ label: "Short", put: { socks: "low" } }, { label: "High", put: { socks: "high" } }] }],
    tints: [{ label: "Main", of: "shoe" }, { label: "Second", of: "shoeB" }, { label: "Third", of: "shoeC2", when: (o) => has(o.shoeX) && o.shoes !== "plain" }, { label: "Sole", of: "sole" }, { label: "Socks", of: "sockC", when: (o) => o.low === "shorts" && o.socks === "high" }],
  },
  {
    id: "extras", label: "Extras", part: "head",
    shelves: [
      { title: "Glasses", items: [{ label: "None", put: { glasses: "none" } }, { label: "Round", put: { glasses: "round" } }, { label: "Square", put: { glasses: "square" } }, { label: "Shades", put: { glasses: "shades" } }, { label: "Visor", put: { glasses: "visor" } }] },
      { title: "Chain", items: [{ label: "None", put: { chain: "none" } }, { label: "Gold", put: { chain: "gold" } }, { label: "Silver", put: { chain: "silver" } }] },
      { title: "Bag", when: (o) => o.top !== "vest", items: [{ label: "None", put: { bag: "none" } }, { label: "Shoulder bag", put: { bag: "yes" } }] },
      { title: "Arm sleeve", when: arms, items: [{ label: "None", put: { sleeve: "none" } }, { label: "Left", put: { sleeve: "left" } }, { label: "Right", put: { sleeve: "right" } }, { label: "Both", put: { sleeve: "both" } }] },
      { title: "Wristbands", when: arms, items: [{ label: "None", put: { wrist: "none" } }, { label: "Left", put: { wrist: "left" } }, { label: "Right", put: { wrist: "right" } }, { label: "Both", put: { wrist: "both" } }] },
    ],
    tints: [{ label: "Glasses", of: "glassC", when: (o) => (o.glasses ?? "none") !== "none" }, { label: "Wristbands", of: "wristC", when: (o) => arms(o) && (o.wrist ?? "none") !== "none" }, { label: "Bag", of: "bagC", when: (o) => o.top !== "vest" && o.bag === "yes" }, { label: "Sleeve", of: "sleeveC", when: (o) => arms(o) && (o.sleeve ?? "none") !== "none" }],
  },
];
/** Cloth, not app theme. */
export const SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: "#f4f4f2", name: "White" }, { hex: "#e0d3b8", name: "Sand" }, { hex: "#8b92a3", name: "Grey" }, { hex: "#1b1e26", name: "Black" },
  { hex: "#1d4ed8", name: "Blue" }, { hex: "#7fc4e8", name: "Sky" }, { hex: "#1f2a5c", name: "Navy" }, { hex: "#2f8f5b", name: "Green" }, { hex: "#4b5b3a", name: "Olive" },
  { hex: "#f0b429", name: "Yellow" }, { hex: "#e8702a", name: "Orange" }, { hex: "#c22f2f", name: "Red" }, { hex: "#e06a9c", name: "Pink" }, { hex: "#6d4bb8", name: "Purple" }, { hex: "#6b4630", name: "Brown" },
  { hex: "#c9cdd6", name: "Silver" }, { hex: "#4a4f5c", name: "Charcoal" }, { hex: "#0f7f86", name: "Teal" }, { hex: "#9be0c1", name: "Mint" }, { hex: "#b6e63c", name: "Lime" }, { hex: "#c9b4f0", name: "Lavender" },
  { hex: "#f7b89a", name: "Peach" }, { hex: "#d9357e", name: "Magenta" }, { hex: "#7a1c2b", name: "Wine" }, { hex: "#b8862f", name: "Mustard" }, { hex: "#3d63a8", name: "Denim" },
];
/** What an outfit has when it doesn't say. */
const PLAIN: Partial<Outfit> = { shoes: "plain", band: "none", glasses: "none", chain: "none", wrist: "none", socks: "low", sleeve: "none", bag: "none", number: false, numX: "solid", front: "none", back: "none", topX: "none", lowX: "none", hatF: "none", hatX: "none", shoeX: "none" };
export const wearing = (o: Outfit, i: Item): boolean => Object.entries(i.put).every(([k, v]) => (o[k as keyof Outfit] ?? PLAIN[k as keyof Outfit]) === v);
export const tintOf = (o: Outfit, t: Tint): string => o[t.of] ?? (t.of === "bandC" || t.of === "wristC" || t.of === "sleeveC" ? o.topB : t.of === "sockC" ? "#f4f4f2" : t.of === "bagC" ? "#1b1e26" : t.of === "printC" ? o.topB : t.of === "shoeC2" ? (o.printC ?? o.topA) : "#15171c");
/** Where a picture of a thing is taken from: a chain hangs on his chest, wristbands and glasses are not in the same place. */
export const shotPart = (tab: Tab, s: Shelf): Part => (s.title === "Chain" || s.title === "Bag" ? "top" : s.title === "Wristbands" || s.title === "Arm sleeve" ? "full" : s.title === "Socks" ? "legs" : tab.part);
