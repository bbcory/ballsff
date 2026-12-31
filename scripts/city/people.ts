/**
 * City · the first street corner — who is on it. Data only, for the pictures of scripts/city: nothing in the app reads it. Four full
 * people drawn as arcade players, and sixteen looks for the simple standing figures of the courts' crowds. All of them are made up.
 * Colors go with the corner: coral, cream, brick, teal water. `night` is the same person after sundown, with something light over it.
 */
import type { WayName } from "./stances";
import type { Outfit } from "@/components/park/clothes/wear";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";

const [CORAL, CREAM, BRICK, TEAL, SEA] = ["#e8735a", "#f3e6cc", "#a5533c", "#1f8f95", "#8fd0cc"];
const [NAVY, DENIM, SAND, SLATE, INK, WHITE, SUN, OLIVE, ROSE, BROWN] = ["#27324f", "#4a6f9e", "#d8c39a", "#5d6673", "#20242c", "#f4f4f0", "#f0b84a", "#69704a", "#e7a79a", "#6d4a35"];

export type Arm = "side" | "pocket" | "hip" | "back";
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
  /** The number on their shirt, where they wear one that isn't a team's uniform (a fan in his jersey). */
  num?: string;
  look: LookPatch;
  day: Outfit;
  night: Outfit;
  /** A move of the arcade player to stand (or sit) in; `pack` = the pack it is in. */
  pose: string;
  pack?: "nba-offball";
  /** How they stand, over `pose` (stances.ts): weight on one leg, arms with something to do. Not for those who walk or sit. */
  way?: WayName;
  holds: "dribble" | "ball" | "pass" | "spatula" | "toolbox" | "dog" | "cup" | "phone" | "bag" | null;
  /** Where a hand with nothing to do is (left, right), for somebody standing: by the side (left out), in the pocket, on the hip, behind the back. */
  arms?: readonly [Arm, Arm];
  /** Walking, one hand stays in its pocket. */
  pocketed?: boolean;
  /** Lipstick. */
  lips?: string;
  /** Who of FIGURES this is, near the camera: that one stays away then. */
  from?: string;
  /** Where the hands go (his left, his right), in heights: to the left +, up, forward. */
  reach?: [[number, number, number] | null, [number, number, number] | null];
  /** The head: back +, toward the left shoulder +, turned left + (radians). */
  tilt?: [number, number, number];
  /** Caught in the middle of a step: 1 with the left foot ahead, -1 with the right. */
  walks?: 1 | -1;
  /** A plate with a fish on the left hand, held out; a spatula is in the right one then. */
  serves?: boolean;
  /** In uniform (basketball, or football with pads and no helmet on) instead of `day` and `night`. */
  uniform?: { body: string; edge: string; num: string; pants?: string };
  /** What the face does just now: brows up +, brows' outer ends up + (angry) or down - (sad), eyes to the left + and up +, how far the lids are open (1). */
  mood?: { up?: number; slant?: number; look?: [number, number]; open?: number };
  /** Bends forward from the waist up (radians). */
  bow?: number;
  /** White tape round the left wrist, with something written on it or not; tape round the left ankle; the hood up, in this color. */
  tape?: "words" | "blank";
  ankle?: boolean;
  hood?: string;
  /** Laughs out loud: an open mouth (extras.ts). */
  laughs?: boolean;
  /** Smaller hands and feet, legs closer together (radians). */
  hands?: number;
  feet?: number;
  close?: number;
  /** A skirt from the waist down to this height, over whatever is worn below. */
  skirt?: { color: string; low: number };
  earrings?: string;
  /** His head against the rest of him (a child's is big). */
  head?: number;
  /** A thick moustache, modelled (extras.ts), in this color. */
  walrus?: string;
  /** An apron over the clothes (extras.ts), in this color. */
  apron?: string;
}

export const wear = (top: [Outfit["top"], string, string], low: [Outfit["low"], string, string], shoe: [NonNullable<Outfit["shoes"]>, string, string, string], hat: [Outfit["hat"], string, string], more: Partial<Outfit> = {}): Outfit => ({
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
    day: LOU, night: { ...LOU, top: "ltee", topA: CREAM, topB: CORAL }, pose: "i_tall", holds: "spatula", serves: true, reach: [[0.1, 0.7, 0.3], [-0.2, 0.66, 0.2]], tilt: [0, 0, 0.05], apron: TEAL, walrus: "#8d867d", head: 1.08,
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
    day: JUNIE, night: { ...JUNIE, top: "hoodie", topA: CORAL, topB: CREAM, wrist: "none" }, pose: "i_tall", holds: "ball", tilt: [0.32, 0, 0.5], head: 1.24,
  },
  {
    id: "city-dad", name: "Dad", age: 47, doing: "Home from work", story: "Your parent (\"Mom\" or \"Dad\" in the story), straight from the boatyard. In a career the skin and head follow your own player; this is one of them.",
    size: 0.95,
    look: {
      skin: "#bd8157", build: { shoulders: 0.95, chest: 0.9, waist: 1, arms: 0.86, legs: 0.92, neck: 0.95 },
      hero: {
        head: "p", face: { age: 0.9, bags: 0.5, fold: 0.7, jaw: 0.3, nhump: 0.6, nlen: 0.2, brow: 0.2, smile: 0.35, eyea: -0.3, browa: -0.4, chinp: 0.2 }, frame: "soft", flesh: { belly: 0.15, guns: -0.4 },
        hair: { style: "straight", color: "#77726c" }, beard: { style: "stubble", color: "#77726c" }, brow: { style: 11, color: "#241812" }, eye: "#7b6a35", marks: { rough: 0.6 },
      },
    },
    day: DAD, night: { ...DAD, top: "jacket", topA: BRICK, topB: CREAM }, pose: "i_tall", walks: -1, reach: [[0.24, 0.44, 0.03], null], holds: "toolbox", head: 1.06,
  },
];

/**
 * What makes a woman read as one from the front, on a body that is a man's: narrow shoulders and arms, small hands and feet, legs close
 * together, hips a little wider than the waist; a small jaw, no brow bone, high thin brows, big eyes, full lips; hair with some volume; clothes
 * with a waist or a skirt. The chest stays flat, as everybody's.
 */
export const HERS = { build: { shoulders: 0.8, chest: 0.84, waist: 0.86, arms: 0.8, legs: 0.86, neck: 0.8 }, face: { jaw: -0.4, chin: -0.02, heft: 0.1, brow: -1, browy: 0.5, eyes: 0.4, open: 0.2, lips: 0.5, bow: 0.4, nose: -0.45, nlen: -0.3, bridge: -0.4, headw: -0.15 } } as const;
const NURSE = wear(["zipped", TEAL, CREAM], ["joggers", TEAL, SEA], ["runner", WHITE, CORAL, WHITE], ["none", TEAL, SEA], { topP: "block" });
const MOTHER = wear(["tee", CREAM, BRICK], ["shorts", BRICK, BRICK], ["court", SAND, BROWN, WHITE], ["wrap", SUN, TEAL], { topX: "dots" });
const LADY = wear(["jacket", ROSE, "#7a3f5c"], ["joggers", CREAM, ROSE], ["runner", CORAL, WHITE, WHITE], ["none", ROSE, CREAM], { glasses: "round", glassC: CORAL });
const MOE = wear(["tee", SUN, NAVY], ["shorts", NAVY, SUN], ["runner", BROWN, CREAM, WHITE], ["none", SEA, NAVY], { topP: "stripes" });
/** Four of the sixteen, in full, for close by. */
export const NEAR: readonly FullPerson[] = [
  {
    id: "city-renata", from: "nurse", name: "Renata", age: 45, doing: "Tells it again", story: "The nurse from the night shift. Has seen everything, and can tell it so that you laugh.",
    size: 0.84,
    look: {
      skin: "#9a6845", build: { ...HERS.build, shoulders: 0.76, waist: 0.88, legs: 0.88 },
      hero: {
        head: "a", face: { ...HERS.face, smile: 0.3, open: -0.1, lids: -0.4, eyea: -0.35, browa: -0.4, cheeks: 0.3 }, frame: "lean", flesh: { seat: 0.35, guns: -0.6 },
        hair: { style: "locbun", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 7, color: "#15110f" }, eye: "#2a1509", marks: { blush: 0.2 },
      },
    },
    day: NURSE, night: { ...NURSE, top: "zipped", topA: CREAM, topB: TEAL }, pose: "i_tall", way: "tells", holds: null, lips: "#a8434e", head: 1.1, hands: 0.8, feet: 0.84, close: 0.07, earrings: SUN,
    skirt: { color: TEAL, low: 0.485 },
    reach: [[0.13, 0.9, 0.3], null], tilt: [0.1, -0.12, 0], laughs: true,
  },
  {
    id: "city-moe", from: "big-man", name: "Moe", age: 41, doing: "Laughs at everything", story: "Loudest laugh on the street. Never heard to say no, or to be on time.",
    size: 1.09,
    look: {
      skin: "#7a4a33", build: { shoulders: 1.16, chest: 1.2, waist: 1.34, arms: 1, legs: 1, neck: 1.05 },
      hero: {
        head: "n", face: { smile: 0.3, cheeks: 0.2, brow: -0.6, browy: 0.6, fold: 0.4, open: -0.6, eyea: -0.5, browa: -0.3 }, frame: "soft", flesh: { belly: 1 },
        hair: { style: "bald", color: "#15110f" }, beard: { style: "beard", color: "#241812" }, brow: { style: 6, color: "#15110f" }, eye: "#2a1509", marks: { blush: 0.3 },
      },
    },
    day: MOE, night: { ...MOE, top: "zipped", topA: NAVY, topB: CORAL }, pose: "i_tall", way: "laughs", holds: null, head: 1.04,
    tilt: [0.3, 0.1, 0], laughs: true,
  },
  {
    id: "city-dee", from: "mother", name: "Dee", age: 37, doing: "Takes the fish", story: "Mother of the twins. Two fish, no onion, and one more because somebody will drop theirs.",
    size: 0.91,
    look: {
      skin: "#8d5a3c", build: HERS.build,
      hero: {
        head: "a", face: { ...HERS.face, smile: 0.6, bones: 0.2, cheeks: 0.25, open: 0.4, lids: -0.5, eyea: -0.1, browa: -0.4 }, frame: "lean", flesh: { seat: 0.35, guns: -0.6 },
        hair: { style: "long", color: "#241812" }, beard: { style: "none", color: "#241812" }, brow: { style: 7, color: "#241812" }, eye: "#4a2a16", marks: {},
      },
    },
    day: MOTHER, night: { ...MOTHER, top: "ltee", topA: DENIM, topB: CREAM, topX: "bars" }, pose: "i_tall", holds: null, head: 1.1, hands: 0.8, feet: 0.84, close: 0.09, skirt: { color: BRICK, low: 0.2 }, earrings: SUN,
    reach: [[0.07, 0.715, 0.3], null], tilt: [-0.02, 0.08, 0],
  },
  {
    id: "city-pell", from: "sunhat", name: "Mrs. Pell", age: 63, doing: "Walks with Biscuit", story: "Knows every door on the street. The dog, Biscuit, knows every kitchen.",
    size: 0.79,
    look: {
      skin: "#ddae8d", build: { ...HERS.build, waist: 0.98, chest: 0.88 },
      hero: {
        head: "a", face: { ...HERS.face, age: 0.75, fold: 0.5, bags: 0.35, smile: 0.7, cheeks: 0.35, lips: 0.2 }, frame: "soft", flesh: { belly: 0.1, seat: 0.4, guns: -0.8, calves: -0.5 },
        hair: { style: "bigcurl", color: "#c9c6c0" }, beard: { style: "none", color: "#c9c6c0" }, brow: { style: 5, color: "#77726c" }, eye: "#4a7a8c", marks: { blush: 0.5 },
      },
    },
    day: LADY, night: { ...LADY, top: "jacket", topA: TEAL, topB: CREAM }, pose: "i_tall", walks: 1, holds: "dog", bow: 0.15, lips: "#c0566a", head: 1.16, hands: 0.8, feet: 0.84, close: 0.07, earrings: TEAL,
    reach: [[0.19, 0.55, 0.17], null], tilt: [-0.06, 0.1, 0.1],
  },
];

/** Half of them in one plain colour: with nearly everybody in checks or two halves a knot of people reads as blotches (the walk of Dec 30). */
const PAINTS = [0, 1, 0, 3, 0, 2, 0, 4] as const;

/**
 * What one of the plain ones has on, from their name: the same far off (figures.ts paints it) and near (near-far.ts dresses them in it).
 * `paint`: 0 plain, 1 stripes, 2 two halves, 3 checks, 4 a second color over the shoulders, 5 a vest.
 */
export function styleOf(id: string): { n: number; paint: number; bag: boolean } {
  const n = id.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  return id === "porter" ? { n, paint: 5, bag: false } : { n, paint: PAINTS[n % PAINTS.length]!, bag: n % 6 === 0 };
}

/** What is on somebody's head: the courts' own (courts/people.ts), and four new ones. */
export type FigureHead = "hood" | "cap" | "short" | "big" | "beanie" | "back" | "sun" | "bald" | "bun" | "tail" | "long";
/** The courts' poses, and two of a step (figures.ts): walking, and walking with a box in both arms. */
export type FigurePose = "fence" | "fold" | "film" | "pocket" | "sitA" | "sitB" | "rail" | "sitG" | "walk" | "carry" | "push";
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
  /** A team's own clothes, worn near by day and night (the Cage's five). */
  outfit?: Outfit;
  night: { shirt: string; second?: string; head?: FigureHead };
}
const f = (id: string, age: number, doing: string, body: [size: number, wide: number], pose: FigurePose, head: FigureHead, [skin, hair, shirt, legs, second, shoes]: readonly [string, string, string, string, string, string], night: FigureLook["night"], more: Pick<FigureLook, "bare" | "shorts" | "stern"> = {}): FigureLook => ({ id, age, doing, size: body[0], wide: body[1], pose, head, skin, hair, shirt, legs, second, shoes, night, ...more });

export const FIGURES: readonly FigureLook[] = [
  f("grandpa", 74, "Reads the menu", [0.93, 1.02], "pocket", "cap", ["#e5bb9d", "#c9c6c0", "#69704a", BROWN, TEAL, BROWN], { shirt: BRICK }),
  f("sunhat", 63, "Feeds the gulls", [0.88, 1.08], "rail", "sun", ["#8d5a3c", "#77726c", ROSE, CREAM, SUN, WHITE], { shirt: TEAL, head: "bun" }, { bare: true }),
  f("skater", 16, "Films a trick", [0.95, 0.84], "film", "beanie", ["#ddae8d", "#94693a", WHITE, INK, CORAL, SUN], { shirt: OLIVE }, { bare: true }),
  f("twin-a", 8, "Drips ice cream", [0.66, 0.96], "fold", "big", ["#8d5a3c", "#241812", SUN, TEAL, WHITE, CORAL], { shirt: CORAL }, { bare: true, shorts: true }),
  f("twin-b", 8, "Wants another one", [0.65, 0.92], "pocket", "tail", ["#8d5a3c", "#241812", TEAL, CORAL, WHITE, SUN], { shirt: CREAM }, { bare: true, shorts: true }),
  f("runner", 34, "Catches her breath", [0.96, 0.82], "rail", "tail", ["#c78d63", "#35231a", "#1f8f95", NAVY, INK, SEA], { shirt: SEA }, { bare: true, shorts: true }),
  f("big-man", 41, "Laughs at everything", [1.03, 1.18], "fold", "bald", ["#7a4a33", "#15110f", SEA, DENIM, WHITE, BROWN], { shirt: NAVY }, { bare: true }),
  f("student", 20, "Studies on steps", [0.94, 0.9], "sitA", "long", ["#ecc9b0", "#8a4526", OLIVE, DENIM, CREAM, WHITE], { shirt: SUN }),
  f("fisher", 58, "Minds two rods", [0.97, 1.12], "rail", "beanie", ["#ce9770", "#c9c6c0", NAVY, OLIVE, CREAM, INK], { shirt: "#8fd0cc" }, { stern: true }),
  f("nurse", 45, "Off night shift", [0.9, 1.04], "sitB", "bun", ["#9a6845", "#15110f", TEAL, TEAL, WHITE, WHITE], { shirt: CREAM }, { bare: true }),
  f("hooper", 24, "Got next game", [1.09, 0.92], "pocket", "short", ["#6f442d", "#15110f", "#4a6f9e", INK, CREAM, CORAL], { shirt: SUN }, { bare: true, shorts: true }),
  f("painter", 29, "Sizes up walls", [0.98, 0.88], "fold", "back", ["#d5a27c", "#4f3322", CREAM, SLATE, "#d99a2b", BRICK], { shirt: "#8fd0cc" }, { bare: true }),
  f("mother", 37, "Counts the kids", [0.91, 0.98], "fold", "long", ["#7d4e34", "#241812", CREAM, BRICK, TEAL, SAND], { shirt: DENIM }, { bare: true }),
  f("busker", 50, "Between two songs", [0.99, 0.95], "sitB", "sun", ["#bd8157", "#77726c", INK, SAND, BROWN, BRICK], { shirt: "#1f8f95" }),
  f("teen", 14, "Pretends not looking", [0.87, 0.86], "pocket", "short", ["#ecc9b0", "#d9b878", "#6b5a8e", SLATE, WHITE, WHITE], { shirt: TEAL, head: "hood" }, { stern: true }),
  f("shopkeeper", 66, "Airs his shop", [0.89, 1.16], "pocket", "bald", ["#c78d63", "#c9c6c0", "#4a6f9e", SAND, CREAM, INK], { shirt: OLIVE }),
];
