/**
 * What hangs in the closet, by kind: every thing as a change to an outfit, and which colors it has. No screen in here. A kind has its shapes on
 * top and one tray under them; the tray's tabs say what lies in it (Main, Trim, Pattern…), so nothing goes on out of sight: a thing is two taps
 * away, a color of it three.
 */
import { SHOE_WAYS } from "./closet-colors";
import type { Part } from "./squad-stage-view";
import { type Art, LEGS, NUMBERS, PRINTS, SHADES, SHOES as SHOE_LOOKS, TILES } from "@/components/park/clothes/art";
import { apart } from "@/components/park/clothes/mine";
import { closed, type Outfit } from "@/components/park/clothes/wear";
import { GOLD, goldMine } from "@/lib/park/gold-gloves";
import { type PieceKind, TEAM_PIECES, type TeamPiece } from "@/lib/park/team-pieces";
import { arcadeOn } from "@/lib/rebuild/arcade";

export interface Item {
  label: string;
  /** Printed under the tile when the label is too long for it; such a tile is two wide. */
  short?: string;
  /** What changes when you put it on. */
  put: Partial<Outfit>;
  /** Shown flat, as a little piece of the cloth: which drawing or pattern (print-tile.tsx). */
  art?: string;
  when?: (o: Outfit) => boolean;
  /** Only by a deed: until it is his it is a dark shape with the deed under it. */
  deed?: { says: string; have: () => boolean };
}
export type ColorField = "topA" | "topB" | "lowA" | "lowB" | "hatA" | "hatB" | "shoe" | "shoeB" | "sole" | "bandC" | "glassC" | "wristC" | "sleeveC" | "bagC" | "gloveC" | "printC" | "shoeC2";
export interface Things {
  /** What these are, for somebody who can't see them. */
  what: string;
  items: readonly Item[];
  /** How many in a row. */
  row: number;
  /** It lies in the tray, under this tab. Without one it is a shape, on top. */
  tab?: string;
  /** The color it has, in the tray with it. */
  color?: Colors;
  /** Something to turn on or off that belongs to them, set apart in front: his number. */
  toggle?: Item & { off: Partial<Outfit> };
  /** Little flat pieces, in the colors of this. */
  cloth?: "top" | "low" | "hat" | "shoe" | "print";
  /** Which side of him they are for: he turns there when one is picked. */
  turn?: number;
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
  /** Tabs of their own in the tray, before the things that lie there (after them where the things are what it is about). */
  colors: readonly Colors[];
  colorsLast?: true;
}
/** Bare arms. */
const arms = (o: Outfit) => o.top === "tee" || o.top === "polo" || o.top === "tank" || o.top === "vest";
/** Takes a pattern: a jacket and a vest are cut from their two colors. */
const soft = (o: Outfit) => o.top !== "jacket" && !closed(o.top);
const has = (v: string | undefined) => !!v && v !== "none";
/** Every one of a list of drawings or patterns, and nothing first. */
const every = (k: "lowX" | "hatX" | "hatF" | "shoeX", l: readonly Art[]): Item[] => [{ label: "None", put: { [k]: "none" }, art: "plain" }, ...l.map((x) => ({ label: x.label, put: { [k]: x.v }, art: x.v }))];
/** A pattern on a top is one of the first five or one of art.ts, never both. */
const TOP_PATTERNS: Item[] = [
  { label: "Plain", put: { topP: "plain", topX: "none" }, art: "plain" },
  ...([["Halves", "block"], ["Stripes", "stripes"], ["Slash", "slash"], ["Clouds", "patches"]] as const).map(([label, topP]) => ({ label, put: { topP, topX: "none" }, art: topP, when: soft })),
  ...[...SHADES, ...TILES].map((x) => ({ label: x.label, put: { topP: "plain" as const, topX: x.v }, art: x.v })),
];
/** On his chest or his back there is a drawing or his number. */
const drawings = (k: "front" | "back"): Item[] => [{ label: "None", put: { [k]: "none" }, art: "plain" }, ...PRINTS.filter((x) => x.v !== "drip").map((x) => ({ label: x.label, put: { [k]: x.v, number: false }, art: x.v }))];
const numbered = (o: Outfit) => o.top !== "hoodie" && o.top !== "zipped";
const hatted = (o: Outfit) => o.hat !== "none";
/** Has cloth to print on. */
const covers = (o: Outfit) => hatted(o) && o.hat !== "phones";
const banded = (o: Outfit) => !hatted(o) && (o.band ?? "none") !== "none";
const sides = (of: "wrist" | "sleeve"): Item[] => (["none", "left", "right", "both"] as const).map((v) => ({ label: `${v === "none" ? "No" : v === "both" ? "Both" : v === "left" ? "Left" : "Right"} ${of === "wrist" ? "band" : "sleeve"}${v === "both" ? "s" : ""}`, put: { [of]: v } }));
/** What a piece won from a team puts on him. */
export const PIECE_PUT: Record<PieceKind, (p: TeamPiece) => Partial<Outfit>> = {
  headband: (p) => ({ hat: "none", band: "wide", bandC: p.c }),
  wristbands: (p) => ({ wrist: "both", wristC: p.c }),
  sleeve: (p) => ({ sleeve: "right", sleeveC: p.c }),
  gloves: (p) => ({ gloves: "both", gloveC: p.c }),
  socks: (p) => ({ socks: "high", sockC: p.c }),
  shoes: (p) => ({ shoes: "court", shoe: p.c, shoeB: p.c2 }),
  cap: (p) => ({ hat: "cap", hatA: p.c, hatB: p.c2 }),
  jacket: (p) => ({ top: "jacket", topA: p.c, topB: p.c2 }),
};
/** Both sports' pieces of one kind, after the plain ones (new look). */
const won = (kind: PieceKind): Item[] => TEAM_PIECES.filter((p) => p.kind === kind).map((p) => ({ label: p.name, short: p.says.replace(/^Beat (The )?/, ""), put: PIECE_PUT[kind](p), when: () => arcadeOn(), deed: { says: p.says, have: p.have } }));
export const KINDS: readonly Kind[] = [
  { id: "fits", label: "Fits", part: "full", things: [], colors: [] },
  {
    id: "tops", label: "Tops", part: "top",
    things: [
      { what: "Tops", row: 5, part: "top", items: [{ label: "T-shirt", put: { top: "tee" } }, { label: "Long", put: { top: "ltee" } }, { label: "Tank", put: { top: "tank" } }, { label: "Polo", put: { top: "polo" } }, { label: "Hoodie", put: { top: "hoodie" } }, { label: "Open", put: { top: "zipped" } }, { label: "Jacket", put: { top: "jacket" } }, { label: "Puffer", put: { top: "puffer" } }, { label: "Vest", put: { top: "vest" } }, ...won("jacket")] },
      { what: "Pattern", tab: "Pattern", row: 7, cloth: "top", part: "chest", items: TOP_PATTERNS },
    ],
    colors: [{ label: "Main", of: "topA" }, { label: "Trim", of: "topB" }, { label: "Third", of: "printC", when: (o) => has(o.topX) && !["fade", "split", "bars"].includes(o.topX!) }],
  },
  {
    id: "pants", label: "Pants", part: "legs",
    things: [{ what: "Pants", row: 6, part: "legs", items: [{ label: "Shorts", put: { low: "shorts" } }, { label: "Long", put: { low: "longs" } }, { label: "Joggers", put: { low: "joggers" } }, { label: "Jeans", put: { low: "jeans" } }, { label: "Track", put: { low: "track" } }, { label: "Cargo", put: { low: "cargo" } }] },
      { what: "Pattern", tab: "Pattern", row: 7, cloth: "low", part: "legs", items: every("lowX", [...LEGS, ...TILES]) }],
    colors: [{ label: "Main", of: "lowA" }, { label: "Trim", of: "lowB" }, { label: "Third", of: "printC", when: (o) => has(o.lowX) && !LEGS.some((x) => x.v === o.lowX) }],
  },
  {
    id: "shoes", label: "Shoes", part: "shoes", turn: 0.75,
    things: [
      { what: "Shoes", row: 6, part: "feet", items: [{ label: "Classic", put: { shoes: "plain" } }, { label: "Runner", put: { shoes: "runner" } }, { label: "Low", put: { shoes: "court" } }, { label: "High-top", put: { shoes: "hightop" } }, { label: "Boots", put: { shoes: "boots" } }, { label: "Slides", put: { shoes: "slides" } }, ...won("shoes")] },
      { what: "Colors that go together", tab: "Sets", row: 3, quiet: true, part: "feet", items: SHOE_WAYS.map(({ name, ...put }) => ({ label: name, put })) },
      { what: "Pattern", tab: "Pattern", row: 7, cloth: "shoe", part: "feet", when: (o) => (o.shoes ?? "plain") !== "plain", items: every("shoeX", [...SHOE_LOOKS, ...TILES.filter((x) => x.v !== "checks")]) },
      { what: "Socks", tab: "Socks", row: 4, part: "calves", when: (o) => o.low === "shorts", items: [{ label: "Short", put: { socks: "low" } }, { label: "White", put: { socks: "high", sockC: "#f4f4f2" } }, { label: "Black", put: { socks: "high", sockC: "#1b1e26" } }, { label: "Red", put: { socks: "high", sockC: "#c22f2f" } }, ...won("socks")] },
    ],
    colors: [{ label: "Main", of: "shoe" }, { label: "Trim", of: "shoeB" }, { label: "Third", of: "shoeC2", when: (o) => has(o.shoeX) && (o.shoes ?? "plain") !== "plain" }],
  },
  {
    id: "hats", label: "Hats", part: "head",
    things: [
      {
      what: "Hats and headbands", row: 6, part: "head",
      items: [
        { label: "None", put: { hat: "none", band: "none" } }, { label: "Cap", put: { hat: "cap" } }, { label: "Backward", put: { hat: "capback" } }, { label: "Beanie", put: { hat: "beanie" } }, { label: "Bucket", put: { hat: "bucket" } },
        { label: "Durag", put: { hat: "wrap" } }, { label: "Bandana", put: { hat: "bandana" } }, { label: "Phones", put: { hat: "phones" } }, { label: "Wide", put: { hat: "none", band: "wide" } }, { label: "Thin", put: { hat: "none", band: "thin" } }, { label: "Tied", put: { hat: "none", band: "tie" } }, ...won("headband"), ...won("cap"),
      ],
    },
      { what: "On the front of it", tab: "Drawing", row: 7, cloth: "print", part: "head", when: covers, items: every("hatF", PRINTS.filter((x) => x.v !== "drip")) },
      { what: "Pattern", tab: "Pattern", row: 7, cloth: "hat", part: "head", when: covers, items: every("hatX", TILES) },
    ],
    colors: [{ label: "Main", of: "hatA", when: hatted }, { label: "Trim", of: "hatB", when: hatted }, { label: "Print", of: "printC", when: (o) => covers(o) && (has(o.hatF) || has(o.hatX)) }, { label: "Band", of: "bandC", when: banded }],
  },
  {
    id: "face", label: "Face", part: "head",
    things: [{ what: "Glasses", row: 5, part: "head", items: [{ label: "None", put: { glasses: "none" } }, { label: "Round", put: { glasses: "round" } }, { label: "Square", put: { glasses: "square" } }, { label: "Shades", put: { glasses: "shades" } }, { label: "Visor", put: { glasses: "visor" } }] }],
    colors: [{ label: "Frame", of: "glassC", when: (o) => (o.glasses ?? "none") !== "none" }],
  },
  {
    // (Both sides of him in one place: picked for his back, he turns round to show it. A button called Back was taken for the way out.)
    id: "prints", label: "Prints", part: "top",
    things: [
      { what: "Front", tab: "Front", turn: 0.3, row: 7, cloth: "print", part: "chest", items: drawings("front") },
      { what: "Back", tab: "Back", turn: 3.1, row: 7, cloth: "print", part: "chest", items: drawings("back") },
      { what: "Number", tab: "Number", turn: 0.3, row: 5, cloth: "print", part: "chest", when: numbered, toggle: { label: "Number", put: { number: true, front: "none", back: "none" }, off: { number: false } }, items: NUMBERS.map((x) => ({ label: x.label, put: { number: true, numX: x.v, front: "none", back: "none" }, art: `num-${x.v}` })) },
    ],
    colorsLast: true,
    colors: [{ label: "Print", of: "printC" }, { label: "Trim", of: "topB" }],
  },
  {
    id: "chains", label: "Chains", part: "top",
    // (A vest and a puffer are closed up to his chin: a chain would be under it.)
    things: [{ what: "Chains", row: 3, part: "chest", when: (o) => !closed(o.top), items: [{ label: "None", put: { chain: "none" } }, { label: "Gold", put: { chain: "gold" } }, { label: "Silver", put: { chain: "silver" } }] }],
    colors: [],
  },
  {
    id: "arms", label: "Arms", part: "arms",
    things: [
      { what: "Arm sleeves", tab: "Sleeves", row: 4, part: "arms", when: arms, items: [...sides("sleeve"), ...won("sleeve")], color: { label: "Sleeve", of: "sleeveC", when: (o) => (o.sleeve ?? "none") !== "none" } },
      { what: "Wristbands", tab: "Bands", row: 4, part: "hands", when: arms, items: [...sides("wrist"), ...won("wristbands")], color: { label: "Band", of: "wristC", when: (o) => (o.wrist ?? "none") !== "none" } },
      { what: "Gloves", tab: "Gloves", row: 4, part: "hands", items: [{ label: "No gloves", put: { gloves: "none" } }, { label: "Gloves", put: { gloves: "both" } }, { label: GOLD.name, put: { gloves: "gold" }, when: () => GOLD.on, deed: { says: `${GOLD.at} at One on one`, have: () => goldMine() } }, ...won("gloves")], color: { label: "Gloves", of: "gloveC", when: (o) => o.gloves === "both" } },
    ],
    colors: [],
  },
  {
    id: "bags", label: "Bags", part: "top", turn: 2.7,
    things: [{ what: "Bags", row: 3, part: "top", when: (o) => !closed(o.top), items: [{ label: "None", put: { bag: "none" } }, { label: "Shoulder", put: { bag: "yes" } }] }],
    colors: [{ label: "Bag", of: "bagC", when: (o) => !closed(o.top) && o.bag === "yes" }],
  },
];
/** One tab of the tray, and what lies in it for what he has on now. */
export interface Tray {
  tab: string;
  thing?: Things;
  color?: Colors;
  /** The colors of his top for this too, in one tap. */
  match?: Partial<Outfit>;
}
const on = <T extends { when?: (o: Outfit) => boolean }>(o: Outfit) => (x: T) => x.when?.(o) ?? true;
const cut = (o: Outfit) => (t: Things): Things => ({ ...t, items: t.items.filter(on(o)) });
/** The shapes on top. */
export const shapesOf = (k: Kind, o: Outfit): Things[] => k.things.filter((t) => !t.tab && on(o)(t)).map(cut(o));
export function traysOf(k: Kind, o: Outfit): Tray[] {
  const colors = k.colors.filter(on(o)).map((color): Tray => {
    const match = matching(o, color.of);
    return { tab: color.label, color, ...(match ? { match } : {}) };
  });
  const things = k.things
    .filter((t) => t.tab && on(o)(t))
    .map((t): Tray => ({ tab: t.tab!, thing: cut(o)(t), ...(t.color && on(o)(t.color) ? { color: t.color } : {}) }));
  return k.colorsLast ? [...things, ...colors] : [...colors, ...things];
}
/** Shoes, pants or a hat in the colors of his top. */
export const matching = (o: Outfit, of: ColorField): Partial<Outfit> | undefined =>
  of === "shoe" ? { shoe: o.topA, shoeB: o.topB, shoeX: "none" } : of === "lowA" ? { lowA: o.topA, lowB: o.topB, lowX: "none" } : of === "hatA" ? { hatA: o.topA, hatB: o.topB, hatX: "none" } : undefined;
/** Why a kind has nothing to pick right now. */
export const WHY_EMPTY: Partial<Record<KindId, string>> = { chains: "Not with a zip up to his chin", arms: "Only with bare arms", bags: "Not with a zip up to his chin" };
/** What an outfit has when it doesn't say. */
const PLAIN: Partial<Outfit> = { shoes: "plain", band: "none", glasses: "none", chain: "none", wrist: "none", socks: "low", sockC: "#f4f4f2", sleeve: "none", gloves: "none", bag: "none", number: false, numX: "solid", front: "none", back: "none", topX: "none", lowX: "none", hatF: "none", hatX: "none", shoeX: "none" };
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
export const tintOf = (o: Outfit, of: ColorField): string => o[of] ?? (of === "bandC" || of === "wristC" || of === "gloveC" || of === "sleeveC" || of === "printC" ? o.topB : of === "shoeC2" ? (o.printC ?? o.topA) : of === "bagC" ? "#1b1e26" : "#15171c");
