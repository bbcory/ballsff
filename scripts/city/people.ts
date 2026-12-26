/**
 * City · the first street corner — who is on it. Data only, for the pictures of scripts/city: nothing in the app reads it. Four full
 * people drawn as arcade players, and sixteen looks for the simple standing figures of the courts' crowds. All of them are made up.
 * Colors go with the corner: coral, cream, brick, teal water. `night` is the same person after sundown, with something light over it.
 */
import type { Outfit } from "@/components/park/clothes/wear";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";

const [CORAL, CREAM, BRICK, TEAL, SEA] = ["#e8735a", "#f3e6cc", "#a5533c", "#1f8f95", "#8fd0cc"];
const [NAVY, DENIM, SAND, SLATE, INK, WHITE, SUN, OLIVE, ROSE, BROWN] = ["#27324f", "#4a6f9e", "#d8c39a", "#5d6673", "#20242c", "#f4f4f0", "#f0b84a", "#69704a", "#e7a79a", "#6d4a35"];

export interface FullPerson {
  id: string;
  /** What people call them. */
  name: string;
  age: number;
  /** In three words. */
  doing: string;
  /** Who this is in STORY-PLAN.md and CITY-PLAN.md. */
  story: string;
  /** How tall against a player of the game (1). */
  size: number;
  look: LookPatch;
  day: Outfit;
  night: Outfit;
  /** A move of the arcade player to stand (or sit) in; `pack` = the pack it is in. */
  pose: string;
  pack?: "nba-offball";
  holds: "ball" | "spatula" | "toolbox" | null;
  /** His head against the rest of him (a child's is big). */
  head?: number;
  /** A thick moustache, modelled (extras.ts), in this color. */
  walrus?: string;
  /** An apron over the clothes (extras.ts), in this color. */
  apron?: string;
}

const wear = (top: [Outfit["top"], string, string], low: [Outfit["low"], string, string], shoe: [NonNullable<Outfit["shoes"]>, string, string, string], hat: [Outfit["hat"], string, string], more: Partial<Outfit> = {}): Outfit => ({
  top: top[0], topA: top[1], topB: top[2], topP: "plain", low: low[0], lowA: low[1], lowB: low[2], shoes: shoe[0], shoe: shoe[1], shoeB: shoe[2], sole: shoe[3], hat: hat[0], hatA: hat[1], hatB: hat[2], ...more,
});

const LOU = wear(["tee", CREAM, CORAL], ["longs", SLATE, INK], ["court", WHITE, CORAL, SAND], ["wrap", CORAL, CREAM], { topX: "bars" });
const AMOS = wear(["polo", CREAM, TEAL], ["track", TEAL, CREAM], ["runner", WHITE, TEAL, SAND], ["cap", TEAL, CREAM], { chain: "silver", glasses: "round", glassC: BROWN });
const JUNIE = wear(["tank", SUN, CORAL], ["shorts", TEAL, CREAM], ["hightop", CORAL, WHITE, WHITE], ["none", CORAL, CREAM], { front: "wave", printC: TEAL, band: "wide", bandC: CORAL, socks: "high", sockC: WHITE, wrist: "left", wristC: CORAL });
const DAD = wear(["ltee", SEA, TEAL], ["cargo", SAND, BROWN], ["boots", BROWN, INK, SAND], ["capback", BRICK, CREAM], { gloves: "both", gloveC: SUN });

export const FULL: readonly FullPerson[] = [
  {
    id: "city-lou", name: "Lou", age: 52, doing: "Flips the fish", story: "The cook at the only stand there is (the scene \"Two orders\"). Hears everything, looks up for nobody.",
    size: 0.93,
    look: {
      skin: "#d5a27c", build: { shoulders: 1, chest: 1.05, waist: 1.12, arms: 1.02, legs: 0.98, neck: 1.05 },
      hero: {
        head: "h", face: { age: 0.7, bags: 0.6, fold: 0.7, nose: 0.3, nball: 0.4, lids: 0.7, smile: -0.35, headw: 0.2, earsz: 0.3 }, frame: "soft", flesh: { belly: 0.45 },
        hair: { style: "buzz", color: "#77726c", line: "back" }, beard: { style: "stubble", color: "#77726c" }, brow: { style: 8, color: "#35231a" }, eye: "#4a2a16", marks: { blush: 0.6, rough: 0.5 },
      },
    },
    day: LOU, night: { ...LOU, top: "ltee", topA: CREAM, topB: CORAL }, pose: "i_tall", holds: "spatula", apron: TEAL, walrus: "#5b4a3e", head: 1.08,
  },
  {
    id: "city-amos", name: "Coach Amos", age: 71, doing: "Watches, says little", story: "The court keeper, who coached half the town. Remembers every year you came back; can be the one who hands it on.",
    size: 0.95,
    look: {
      skin: "#603a26", build: { shoulders: 0.95, chest: 0.94, waist: 1.02, arms: 0.88, legs: 0.9, neck: 0.92 },
      hero: {
        head: "r", face: { age: 1, bags: 0.6, fold: 0.6, cheeks: -0.3, nlen: 0.3, earsz: 0.6, lobe: 0.7, eyea: -0.4, smile: 0.3, chin: 0.3 }, frame: "lean", flesh: { belly: 0.25 },
        hair: { style: "shaved", color: "#c9c6c0", line: "back" }, beard: { style: "beard", color: "#d9d6d0" }, brow: { style: 6, color: "#c9c6c0" }, eye: "#2a1509", marks: { moles: 0.7, rough: 0.6 },
      },
    },
    day: AMOS, night: { ...AMOS, top: "zipped", topA: TEAL, topB: CREAM, chain: "none" }, pose: "b_sit", pack: "nba-offball", holds: null,
  },
  {
    id: "city-junie", name: "Junie", age: 11, doing: "Waits for next", story: "The kid. Wants to be you; years later, the rookie who takes your minutes.",
    size: 0.74,
    look: {
      skin: "#a87450", build: { shoulders: 0.8, chest: 0.86, waist: 0.94, arms: 0.9, legs: 0.92, neck: 0.8 },
      hero: {
        head: "q", face: { eyes: 0.5, open: 0.35, jaw: -0.35, chin: -0.05, heft: 0.25, brow: -1, browy: 0.4, browa: -0.35, eyea: -0.1, nose: -0.5, nlen: -0.5, bridge: -0.5, lips: -0.3, cheeks: 0.15, bones: -0.6, smile: 0.35, headl: -0.3 }, frame: "soft", flesh: { belly: -0.4 },
        hair: { style: "longbraids", color: "#241812" }, beard: { style: "none", color: "#241812" }, brow: { style: 7, color: "#35231a" }, eye: "#7a4a1e", marks: { freckles: 0.8, blush: 0.4 },
      },
    },
    day: JUNIE, night: { ...JUNIE, top: "hoodie", topA: CORAL, topB: CREAM, wrist: "none" }, pose: "i_tall", holds: "ball", head: 1.24,
  },
  {
    id: "city-dad", name: "Dad", age: 47, doing: "Home from work", story: "Your parent (\"Mom\" or \"Dad\" in the story), straight from the boatyard. In a career the skin and head follow your own player; this is one of them.",
    size: 0.95,
    look: {
      skin: "#bd8157", build: { shoulders: 1.02, chest: 0.98, waist: 1.02, arms: 0.98, legs: 0.96, neck: 1 },
      hero: {
        head: "p", face: { age: 0.5, bags: 0.35, fold: 0.5, jaw: 0.3, nhump: 0.6, nlen: 0.2, brow: 0.2, smile: 0.35, eyea: -0.3, browa: -0.4, chinp: 0.2 }, frame: "natural", flesh: { belly: 0.2 },
        hair: { style: "straight", color: "#35231a" }, beard: { style: "stubble", color: "#4a413b" }, brow: { style: 11, color: "#241812" }, eye: "#7b6a35", marks: { rough: 0.6 },
      },
    },
    day: DAD, night: { ...DAD, top: "jacket", topA: BRICK, topB: CREAM }, pose: "i_hips", holds: "toolbox", head: 1.06,
  },
];

/** What is on somebody's head: the courts' own (courts/people.ts), and four new ones. */
export type FigureHead = "hood" | "cap" | "short" | "big" | "beanie" | "back" | "sun" | "bald" | "bun" | "tail" | "long";
/** The courts' poses. */
export type FigurePose = "fence" | "fold" | "film" | "pocket" | "sitA" | "sitB" | "rail" | "sitG";
export interface FigureLook {
  id: string;
  age: number;
  /** In three words. */
  doing: string;
  /** Height, in the figure's own scale (a grown man about 1), and width against that. */
  size: number;
  wide: number;
  pose: FigurePose;
  head: FigureHead;
  skin: string;
  hair: string;
  shirt: string;
  legs: string;
  /** The second cloth: a hat. */
  second: string;
  shoes: string;
  /** Bare arms by day; shorts. */
  bare?: boolean;
  /** Not in the mood. */
  stern?: boolean;
  shorts?: boolean;
  night: { shirt: string; second?: string; head?: FigureHead };
}
const f = (id: string, age: number, doing: string, body: [size: number, wide: number], pose: FigurePose, head: FigureHead, [skin, hair, shirt, legs, second, shoes]: readonly [string, string, string, string, string, string], night: FigureLook["night"], more: Pick<FigureLook, "bare" | "shorts" | "stern"> = {}): FigureLook => ({ id, age, doing, size: body[0], wide: body[1], pose, head, skin, hair, shirt, legs, second, shoes, night, ...more });

export const FIGURES: readonly FigureLook[] = [
  f("grandpa", 74, "Reads the menu", [0.93, 1.02], "pocket", "cap", ["#e5bb9d", "#c9c6c0", SAND, BROWN, TEAL, BROWN], { shirt: BRICK }),
  f("sunhat", 63, "Feeds the gulls", [0.88, 1.08], "rail", "sun", ["#8d5a3c", "#77726c", ROSE, CREAM, SUN, WHITE], { shirt: TEAL, head: "bun" }, { bare: true }),
  f("skater", 16, "Films a trick", [0.95, 0.84], "film", "beanie", ["#ddae8d", "#94693a", WHITE, INK, CORAL, SUN], { shirt: OLIVE }, { bare: true }),
  f("twin-a", 8, "Drips ice cream", [0.66, 0.96], "fold", "big", ["#7d4e34", "#241812", SUN, TEAL, WHITE, CORAL], { shirt: CORAL }, { bare: true, shorts: true }),
  f("twin-b", 8, "Wants another one", [0.65, 0.92], "pocket", "tail", ["#7d4e34", "#241812", TEAL, CORAL, WHITE, SUN], { shirt: CREAM }, { bare: true, shorts: true }),
  f("runner", 34, "Catches her breath", [0.96, 0.82], "rail", "tail", ["#c78d63", "#35231a", CORAL, NAVY, INK, SEA], { shirt: SEA }, { bare: true, shorts: true }),
  f("big-man", 41, "Laughs at everything", [1.03, 1.18], "fold", "bald", ["#533121", "#15110f", SEA, DENIM, WHITE, BROWN], { shirt: NAVY }, { bare: true }),
  f("student", 20, "Studies on steps", [0.94, 0.9], "sitA", "long", ["#ecc9b0", "#8a4526", OLIVE, DENIM, CREAM, WHITE], { shirt: SUN }),
  f("fisher", 58, "Minds two rods", [0.97, 1.12], "rail", "beanie", ["#ce9770", "#c9c6c0", NAVY, OLIVE, BRICK, INK], { shirt: SUN }, { stern: true }),
  f("nurse", 45, "Off night shift", [0.9, 1.04], "sitB", "bun", ["#9a6845", "#15110f", TEAL, TEAL, WHITE, WHITE], { shirt: CREAM }, { bare: true }),
  f("hooper", 24, "Got next game", [1.09, 0.92], "fence", "short", ["#46281b", "#15110f", BRICK, INK, CREAM, CORAL], { shirt: SLATE, head: "hood" }, { bare: true, shorts: true }),
  f("painter", 29, "Sizes up walls", [0.98, 0.88], "fold", "back", ["#d5a27c", "#4f3322", CREAM, SLATE, TEAL, BRICK], { shirt: ROSE }, { bare: true }),
  f("mother", 37, "Counts the kids", [0.91, 0.98], "fold", "long", ["#7d4e34", "#241812", CREAM, BRICK, TEAL, SAND], { shirt: DENIM }, { bare: true }),
  f("busker", 50, "Between two songs", [0.99, 0.95], "sitB", "sun", ["#bd8157", "#77726c", INK, SAND, BROWN, BRICK], { shirt: CORAL }),
  f("teen", 14, "Pretends not looking", [0.87, 0.86], "pocket", "hood", ["#ecc9b0", "#d9b878", ROSE, SLATE, WHITE, WHITE], { shirt: TEAL }, { stern: true }),
  f("shopkeeper", 66, "Airs his shop", [0.89, 1.16], "pocket", "bald", ["#c78d63", "#c9c6c0", BRICK, SAND, CREAM, INK], { shirt: OLIVE }),
];
