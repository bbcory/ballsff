/**
 * Career story: how its people look. Data only (nothing here draws, rolls or saves), in the career's own look format, so a story screen can hand
 * a person straight to the career's figure:
 *
 *   const f = faceOf("bell")!, wear = f.wear["usual"]!;
 *   <Figure player={figurePlayer(f, gearOfOutfit(wear))} colors={...} />
 *
 * Street clothes show once `loadStreet(0)` (components/park/clothes/wear.ts) has brought them; until then he is in a plain uniform in `colors`.
 * A uniform is that too: a `Game` entry has no clothes, only its number (the colors are the team's, which the screen knows).
 * Everybody is made up. No real person's face, no brands.
 */
import type { Outfit } from "@/components/park/clothes/wear";
import type { CareerLook } from "../contract";

export interface TaleFace {
  id: string;
  name: string;
  /** Inches and pounds. */
  ht: number;
  wt: number;
  num: string;
  look: CareerLook;
  /** What they have on, by occasion. Every person but those only ever in uniform has "usual". */
  wear: Readonly<Record<string, Outfit>>;
  /** What they have with them in their own clothes: "ball", "book" or "apron:#color" (components/career/holds.ts). */
  holds?: string;
  /** In uniform on these occasions: the number on the shirt. */
  game?: Readonly<Record<string, string>>;
  /** Face sliders laid over `look.face` for a moment: faces don't move in the game, so a mood is another still face. */
  moods?: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

type Hair = [style: string, color: string, line?: string];
interface Head {
  skin: string;
  head: string;
  face: Record<string, number>;
  hair: Hair;
  beard: [string, string];
  brow: [style: number, color: string, cut?: string];
  eye: string;
  frame: string;
  flesh?: Record<string, number>;
  shape?: Record<string, number>;
  marks?: Record<string, number>;
}
export const born = (h: Head): CareerLook => ({
  skin: h.skin,
  head: h.head,
  face: h.face,
  hair: { style: h.hair[0], color: h.hair[1], ...(h.hair[2] ? { line: h.hair[2] } : {}) },
  beard: { style: h.beard[0], color: h.beard[1] },
  brow: { style: h.brow[0], color: h.brow[1], ...(h.brow[2] ? { cut: h.brow[2] } : {}) },
  eye: h.eye,
  frame: h.frame,
  flesh: h.flesh ?? {},
  marks: h.marks ?? {},
  shape: h.shape ?? {},
  tattoos: {},
});

export const wear = (top: [Outfit["top"], string, string], low: [Outfit["low"], string, string], shoe: [NonNullable<Outfit["shoes"]>, string, string, string], hat: [Outfit["hat"], string, string], more: Partial<Outfit> = {}): Outfit => ({
  top: top[0], topA: top[1], topB: top[2], topP: "plain", low: low[0], lowA: low[1], lowB: low[2], shoes: shoe[0], shoe: shoe[1], shoeB: shoe[2], sole: shoe[3], hat: hat[0], hatA: hat[1], hatB: hat[2], ...more,
});

const [INK, CREAM, WHITE, PLUM, BRICK, SUN, CORAL, DENIM, ASH, COAL] = ["#20242c", "#f3e6cc", "#f4f4f0", "#4b2142", "#7d332c", "#f0b84a", "#e8735a", "#4a6f9e", "#8b919c", "#3a3f49"];
const [TEAL, SEA, SAND, SLATE, NAVY, BROWN, ROSE, OLIVE] = ["#1f8f95", "#8fd0cc", "#d8c39a", "#5d6673", "#27324f", "#6d4a35", "#d98a7c", "#69704a"];

// ── Marcus Bell: narrow and hard. Everything on this face has been worked for. ──
const BELL_SHOE = ["runner", "#d9d6cc", PLUM, WHITE] as ["runner", string, string, string];
const BELL: TaleFace = {
  id: "bell", name: "Marcus Bell", ht: 74, wt: 172, num: "43",
  look: born({
    skin: "#6f442d", head: "i", frame: "wiry",
    face: { headw: -0.2, cheeks: 0.15, bones: 0.15, jaw: -0.35, chin: -0.25, nose: -0.35, nlen: -0.35, bridge: -0.2, brow: -0.1, age: -0.35, bags: 0.1, lids: 0.2, lips: -0.1, smile: -0.35, eyes: 0.15, ears: 0.1 },
    hair: ["cornrows", "#15110f"], beard: ["none", "#15110f"], brow: [0, "#15110f", "one"], eye: "#2a1509", marks: { rough: 0.1 },
    shape: { shoulders: 0.95, chest: 0.9, waist: 0.88, arms: 0.88, legs: 0.92, neck: 0.95 },
  }),
  wear: {
    usual: wear(["hoodie", ASH, COAL], ["joggers", INK, ASH], BELL_SHOE, ["none", ASH, COAL]),
    sunday: wear(["tee", ASH, COAL], ["shorts", INK, ASH], BELL_SHOE, ["none", ASH, COAL], { socks: "high", sockC: WHITE, wrist: "right", wristC: PLUM }),
    warmup: wear(["zipped", PLUM, CREAM], ["shorts", PLUM, CREAM], BELL_SHOE, ["none", PLUM, CREAM], { socks: "high", sockC: WHITE }),
    bag: wear(["tee", ASH, COAL], ["joggers", INK, ASH], BELL_SHOE, ["none", ASH, COAL], { bag: "yes", bagC: PLUM }),
  },
  game: { game: "43" },
  moods: { cold: { smile: -1, lids: 0.9, brow: 0.8, browy: -0.8, browa: 0.9 }, nod: { smile: 0.4, lids: 0.1, browy: 0.3 }, laugh: { smile: 1, mouth: 0.8, open: -0.6, cheeks: 0.8, browy: 0.8 }, worst: { smile: -1, bags: 1, lids: 0.8, browy: 0.6, browa: -1 } },
};

// ── Manny Reyes: round and quick. Big eyes, ears that stick out, hair he has given up on. ──
const loud = (more: Partial<Outfit> = {}) => wear(["tee", SUN, CORAL], ["jeans", DENIM, SUN], ["hightop", CORAL, WHITE, WHITE], ["none", SUN, CORAL], { front: "smile", printC: CORAL, ...more });
const MANNY: TaleFace = {
  id: "manny", name: "Manny Reyes", ht: 73, wt: 184, num: "27",
  look: born({
    skin: "#c78d63", head: "j", frame: "natural",
    face: { headw: 0.1, cheeks: 0.1, headl: 0.3, jaw: 0.05, eyes: 0.25, open: 0.3, gap: 0.2, nball: 0.5, nose: 0.15, mouth: 0.6, lips: 0.2, smile: 0.4, ears: 1, earsz: 0.45, brow: -0.5, chin: 0.1 },
    hair: ["curlfringe", "#241812"], beard: ["shadow", "#241812"], brow: [8, "#241812"], eye: "#4a2a16", marks: { freckles: 0.35, blush: 0.4 },
    shape: { shoulders: 0.96, chest: 0.96, waist: 0.98, arms: 0.93, legs: 0.96, neck: 0.95 },
  }),
  wear: {
    usual: loud(),
    practice: wear(["tee", WHITE, BRICK], ["shorts", BRICK, CREAM], ["runner", WHITE, BRICK, WHITE], ["none", SUN, CORAL], { socks: "high", sockC: WHITE, number: true, band: "wide", bandC: SUN }),
    signing: wear(["polo", CREAM, BRICK], ["jeans", NAVY, CREAM], ["court", WHITE, BRICK, WHITE], ["none", CREAM, BRICK]),
    bus: wear(["tank", SUN, CORAL], ["shorts", TEAL, CREAM], ["slides", CORAL, WHITE, CORAL], ["bucket", CREAM, CORAL], { bag: "yes", bagC: BRICK }),
    home: wear(["hoodie", CORAL, SUN], ["joggers", ASH, CORAL], ["slides", SUN, WHITE, SUN], ["none", CORAL, SUN]),
  },
  game: { game: "27" },
  moods: { brave: { smile: 0.9, mouth: 0.3, browy: 0.8, browa: -0.6, lids: 0.4 }, proud: { smile: 1, open: 1, mouth: 1, cheeks: 0.9, browy: 1, lids: -0.6 }, worst: { smile: -1, mouth: -0.4, lids: 0.8, browy: 0.6, browa: -1, eyea: -0.8 } },
};

// ── Tay: your friend. A voice on the phone for now, and somebody who is there years later. ──
const TAY: TaleFace = {
  id: "tay", name: "Tay", ht: 71, wt: 160, num: "3",
  look: born({
    skin: "#8d5a3c", head: "g", frame: "lean",
    face: { cheeks: 0.25, eyes: 0.2, smile: 0.25, nball: 0.3, chin: -0.15, ears: 0.2 },
    hair: ["miniafro", "#35231a"], beard: ["none", "#35231a"], brow: [11, "#35231a"], eye: "#4a2a16", marks: { freckles: 0.6 },
  }),
  wear: { usual: wear(["ltee", OLIVE, CREAM], ["joggers", COAL, ASH], ["runner", CREAM, OLIVE, WHITE], ["beanie", SUN, CREAM]) },
  game: { game: "3" },
};

// ── Coach Amos: 71, keeps the book, locks up the gym. ──
const AMOS: TaleFace = {
  id: "amos", name: "Coach Amos", ht: 71, wt: 180, num: "", holds: "book",
  look: born({
    skin: "#603a26", head: "r", frame: "lean", flesh: { belly: 0.25 },
    face: { age: 1, bags: 0.6, fold: 0.6, cheeks: -0.3, nlen: 0.3, earsz: 0.6, lobe: 0.7, eyea: -0.4, smile: 0.3, chin: 0.3 },
    hair: ["shaved", "#c9c6c0", "back"], beard: ["beard", "#d9d6d0"], brow: [6, "#c9c6c0"], eye: "#2a1509", marks: { moles: 0.7, rough: 0.6 },
    shape: { shoulders: 0.95, chest: 0.94, waist: 1.02, arms: 0.88, legs: 0.9, neck: 0.92 },
  }),
  wear: { usual: wear(["polo", CREAM, TEAL], ["track", TEAL, CREAM], ["runner", WHITE, TEAL, SAND], ["cap", TEAL, CREAM], { chain: "silver", glasses: "round", glassC: BROWN }) },
};

// ── Junie: eleven, always at the gym with a ball. ──
const junie = (more: Partial<Outfit> = {}) => wear(["tank", SUN, CORAL], ["shorts", TEAL, CREAM], ["hightop", CORAL, WHITE, WHITE], ["none", CORAL, CREAM], { band: "thin", bandC: TEAL, socks: "high", sockC: WHITE, wrist: "left", wristC: CORAL, ...more });
const JUNIE: TaleFace = {
  id: "junie", name: "Junie", ht: 57, wt: 82, num: "43", holds: "ball",
  look: born({
    skin: "#a87450", head: "q", frame: "soft", flesh: { belly: -0.4 },
    face: { eyes: 0.5, open: 0.35, jaw: -0.35, chin: -0.05, heft: 0.25, brow: -1, browy: 0.4, browa: -0.35, eyea: -0.1, nose: -0.5, nlen: -0.5, bridge: -0.5, lips: -0.3, cheeks: 0.15, bones: -0.6, smile: 0.35, headl: -0.3 },
    hair: ["longbraids", "#241812"], beard: ["none", "#241812"], brow: [7, "#35231a"], eye: "#7a4a1e", marks: { freckles: 0.8, blush: 0.4 },
    shape: { shoulders: 0.8, chest: 0.86, waist: 0.94, arms: 0.9, legs: 0.92, neck: 0.8 },
  }),
  wear: { usual: junie({ front: "wave", printC: TEAL }), numbered: junie({ number: true }) },
  moods: { serious: { smile: -0.3, lids: 0.5, browy: -0.7, browa: 0.5 } },
};

// ── Junie, grown (chapter 6): the same skin, hair, eyes and freckles, the teal band kept. A first-year guard, lean and quick. ──
const JUNIE_GROWN: TaleFace = {
  id: "junie-grown", name: "Junie Ellis", ht: 71, wt: 150, num: "43", game: { game: "43" },
  look: born({
    skin: "#a87450", head: "q", frame: "lean",
    face: { eyes: 0.35, open: 0.15, jaw: -0.3, chin: -0.02, brow: -0.8, browy: 0.3, browa: -0.2, eyea: -0.1, nose: -0.45, nlen: -0.3, bridge: -0.4, lips: 0.1, bones: 0.1, smile: 0.25, age: -0.3 },
    hair: ["longbraids", "#241812"], beard: ["none", "#241812"], brow: [7, "#35231a"], eye: "#7a4a1e", marks: { freckles: 0.8, blush: 0.2 },
    shape: { shoulders: 0.86, chest: 0.86, waist: 0.86, arms: 0.9, legs: 0.96, neck: 0.85 },
  }),
  wear: { usual: junie({ front: "wave", printC: TEAL }) },
};

// ── Dell (chapter 4): twenty, a guard, shy. ──
const DELL: TaleFace = {
  id: "dell", name: "Dell Amory", ht: 74, wt: 172, num: "14", game: { game: "14" },
  look: born({
    skin: "#8d5a3c", head: "g", frame: "lean",
    face: { age: -0.5, eyes: 0.2, lids: 0.3, smile: -0.05, ears: 0.35, jaw: -0.2 },
    hair: ["twists", "#15110f"], beard: ["none", "#15110f"], brow: [5, "#15110f"], eye: "#2a1509", marks: { blush: 0.2 },
  }),
  wear: { usual: wear(["hoodie", "#8b919c", "#3a3f49"], ["joggers", "#20242c", "#8b919c"], ["runner", "#f4f4f0", "#5d6673", "#f4f4f0"], ["none", "#20242c", "#f3e6cc"]) },
};

// ── Ms. Reyes: Manny's mother, in the stands with a sign. ──
export const HERS_SHAPE = { shoulders: 0.8, chest: 0.84, waist: 0.86, arms: 0.8, legs: 0.86, neck: 0.8 };
export const HERS_FACE: Record<string, number> = { jaw: -0.4, chin: -0.02, heft: 0.1, brow: -1, browy: 0.5, eyes: 0.4, open: 0.2, lips: 0.5, bow: 0.4, nose: -0.45, nlen: -0.3, bridge: -0.4, headw: -0.15 };
const REYES: TaleFace = {
  id: "reyes", name: "Ms. Reyes", ht: 65, wt: 140, num: "",
  look: born({
    skin: "#c78d63", head: "j", frame: "soft",
    face: { ...HERS_FACE, eyes: 0.45, gap: 0.2, nball: 0.35, mouth: 0.4, smile: 0.5, ears: 0.6, age: 0.6, fold: 0.4 },
    hair: ["long", "#4a362b"], beard: ["none", "#241812"], brow: [5, "#241812"], eye: "#4a2a16", marks: { freckles: 0.3, blush: 0.5 }, shape: HERS_SHAPE,
  }),
  wear: { usual: wear(["jacket", BRICK, CREAM], ["jeans", DENIM, SAND], ["court", SAND, BROWN, WHITE], ["none", CREAM, BRICK], { glasses: "round", glassC: CORAL }) },
};

// ── Lou: 52, flips the fish at the only stand there is. ──
const LOU: TaleFace = {
  id: "lou", name: "Lou", ht: 70, wt: 215, num: "", holds: `apron:${TEAL}`,
  look: born({
    skin: "#d5a27c", head: "h", frame: "soft", flesh: { belly: 0.45 },
    face: { age: 0.7, bags: 0.6, fold: 0.7, nose: 0.3, nball: 0.4, lids: 0.7, smile: -0.35, headw: 0.2, earsz: 0.3 },
    hair: ["buzz", "#77726c", "back"], beard: ["mustache", "#77726c"], brow: [8, "#35231a"], eye: "#4a2a16", marks: { blush: 0.6, rough: 0.5 },
    shape: { chest: 1.05, waist: 1.12, arms: 1.02, legs: 0.98, neck: 1.05 },
  }),
  wear: { usual: wear(["tee", CREAM, CORAL], ["longs", SLATE, INK], ["court", WHITE, CORAL, SAND], ["wrap", CORAL, CREAM], { topX: "bars" }) },
};

// ── the league story's own (nba/tale/chair.ts) ──
/** Twelve years in: gray in the beard, nothing on him that is new. */
const DEZ: TaleFace = { id: "dez", name: "Dez Hollis", ht: 78, wt: 228, num: "31",
  look: born({ skin: "#6f442d", head: "e", frame: "natural", face: { age: 0.7, fold: 0.5, bags: 0.4, lids: 0.25, smile: 0.15, brow: 0.1 }, hair: ["buzz", "#77726c"], beard: ["circle", "#c9c6c0"], brow: [6, "#77726c"], eye: "#2a1509", marks: { rough: 0.5 } }),
  wear: { usual: wear(["tee", "#3b4252", "#f1e7d0"], ["shorts", "#1d2230", "#f1e7d0"], ["court", "#2b2b30", "#2b2b30", "#1d2230"], ["none", "#1d2230", "#f1e7d0"]) } };
/** A rookie's age and nobody's pick: talks before he has thought. */
const SUNNY: TaleFace = { id: "nickel", name: "Sunny Reyes", ht: 73, wt: 176, num: "55",
  look: born({ skin: "#c78d63", head: "p", frame: "lean", face: { age: -0.45, eyes: 0.35, open: 0.3, smile: 0.4, ears: 0.3, jaw: -0.2 }, hair: ["crew", "#35231a"], beard: ["none", "#35231a"], brow: [3, "#35231a"], eye: "#4a2a16", marks: { blush: 0.3, freckles: 0.2 } }),
  wear: { usual: wear(["tee", "#6a7280", "#f1e7d0"], ["shorts", "#1d2230", "#f1e7d0"], ["court", "#f4f2ec", "#f4f2ec", "#c9b98f"], ["none", "#1d2230", "#f1e7d0"]) } };
/** The club's man with the tape and the list. */
const PIKE: TaleFace = { id: "pike", name: "Mr. Pike", ht: 68, wt: 172, num: "",
  look: born({ skin: "#d9a684", head: "l", frame: "slight", face: { age: 0.55, fold: 0.35, smile: 0.35, eyes: 0.2 }, hair: ["sidepart", "#4f3322"], beard: ["none", "#4f3322"], brow: [3, "#4f3322"], eye: "#4a6a7a", marks: { blush: 0.4 } }),
  wear: { usual: wear(["polo", "#2e4a6b", "#f4f2ec"], ["longs", "#c9b98f", "#4f3322"], ["court", "#2b2b30", "#2b2b30", "#1d2230"], ["none", "#1d2230", "#f1e7d0"], { glasses: "round", glassC: "#2b2b30" }) } };
/** The agent: a jacket, and awake at any hour. */
const VANCE: TaleFace = { id: "vance", name: "Vance", ht: 67, wt: 145, num: "",
  look: born({ skin: "#8d5a3c", head: "f", frame: "slight", face: { ...HERS_FACE, age: 0.35, smile: 0.2, lids: 0.15, bones: 0.2 }, hair: ["long", "#15110f"], beard: ["none", "#15110f"], brow: [5, "#15110f"], eye: "#2a1509", shape: HERS_SHAPE }),
  wear: { usual: wear(["jacket", "#2b2b30", "#f4f2ec"], ["longs", "#2b2b30", "#77726c"], ["court", "#2b2b30", "#2b2b30", "#1d2230"], ["none", "#1d2230", "#f1e7d0"]) } };

export const TALE_FACES: readonly TaleFace[] = [BELL, MANNY, TAY, AMOS, JUNIE, REYES, LOU, DEZ, SUNNY, PIKE, VANCE, JUNIE_GROWN, DELL];

/**
 * Who a story line's `who` means: an id ("bell"), a name ("Marcus Bell"), or an id with its sport or part in front ("nba.bell"). Undefined: nobody
 * drawn here ("you", "narrator", somebody only on the phone). The parent is not here: they look like the player (`parentFace`).
 */
export function faceOf(who: string): TaleFace | undefined {
  const k = who.toLowerCase().split(/[.:]/).pop()!.replace(/[^a-z]+/g, " ").trim();
  return TALE_FACES.find((f) => f.id === k || f.name.toLowerCase().replace(/[^a-z]+/g, " ").trim() === k || (f.id === "bell" && k === "marcus") || (f.id === "amos" && k === "coach amos"));
}

// ── Mom and Dad: they look like whoever somebody built. ──
/** What grows on a head. Everything else is dye. */
const GROWS = ["#15110f", "#241812", "#35231a", "#4f3322", "#74502f", "#94693a", "#b48a55", "#d9b878", "#8a4526", "#a83a1c", "#77726c", "#c9c6c0"];
const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
/** A skin whose hair mostly curls tight, whatever cut the player wears. */
const deep = (skin: string) => [1, 3, 5].reduce((n, i) => n + parseInt(skin.slice(i, i + 2), 16), 0) < 384;
/** The player's kind of hair, as somebody wears it who has to be at work at six. */
const CURLS = ["curly", "bigcurl", "curlfringe", "miniafro", "afro", "bigafro", "afrofade", "hightop", "frohawk"];
const LOCKS = ["sponge", "twists", "twistfade", "cornrows", "rowtails", "rowbun", "braids", "longbraids", "braidpony", "dreads", "longdreads", "locfade", "updreads", "locbun"];
const HOME_MOM = [
  wear(["ltee", TEAL, CREAM], ["cargo", NAVY, SAND], ["boots", BROWN, INK, SAND], ["none", TEAL, CREAM]),
  wear(["jacket", SLATE, CREAM], ["jeans", DENIM, SAND], ["boots", INK, BROWN, SAND], ["none", ROSE, CREAM]),
  wear(["polo", ROSE, CREAM], ["cargo", OLIVE, SAND], ["boots", BROWN, INK, SAND], ["none", ROSE, CREAM]),
] as const;
// (Never a polo or a light collar round his neck: both read as a blouse.)
const HOME_DAD = [
  wear(["ltee", "#2f5f6a", INK], ["cargo", SAND, BROWN], ["boots", BROWN, INK, SAND], ["none", TEAL, CREAM]),
  wear(["jacket", "#69704a", INK], ["cargo", "#4a4f5c", INK], ["boots", BROWN, INK, SAND], ["none", TEAL, CREAM]),
  wear(["zipped", NAVY, SLATE], ["jeans", DENIM, SAND], ["boots", INK, BROWN, SAND], ["none", TEAL, CREAM]),
] as const;
/** Something better than work clothes: a signing day, the stands. */
const DRESSED_MOM = wear(["jacket", PLUM, CREAM], ["jeans", INK, CREAM], ["court", CREAM, PLUM, WHITE], ["none", PLUM, CREAM]);
const DRESSED_DAD = wear(["jacket", NAVY, COAL], ["jeans", COAL, ASH], ["court", BROWN, CREAM, SAND], ["none", CREAM, NAVY]);

/**
 * The parent of whoever was built: the same skin, eyes and freckles; the same head with some of every slider, then forty to fifty-two years on top;
 * the hair color, now and then with the first gray in it (dyed hair is the player's own, they have what grows). Dad: a short cut, a man's jaw, mostly a beard or
 * stubble one can see. Mom: hair that reads as hers; height half of what the player is over or under an ordinary one.
 * `seed` (the career's) picks cut, beard, gray and work clothes: the same seed, the same parent.
 */
export function parentFace(player: { look: CareerLook; ht: number }, who: "mom" | "dad", seed = 0): TaleFace {
  const l = player.look, mom = who === "mom";
  const nth = Math.abs(Math.trunc(seed)) % 3;
  const grown = deep(l.skin) && !GROWS.slice(0, 3).includes(l.hair.color) ? "#241812" : GROWS.slice(0, 10).includes(l.hair.color) ? l.hair.color : "#35231a";
  const face: Record<string, number> = {};
  /** One of these, by the career and by what it is for. */
  const roll = (what: number) => ((Math.imul(Math.trunc(seed) + what * 7919, 2654435761) ^ Math.imul(what + 3, 2246822519)) >>> 8) / 2 ** 24;
  const of = <T,>(what: number, xs: readonly T[]): T => xs[Math.floor(roll(what) * xs.length)]!;
  for (const [k, v] of Object.entries(l.face)) face[k] = v * (mom ? 0.6 : 0.5);
  const add = (o: Record<string, number>, by = 1) => { for (const [k, v] of Object.entries(o)) face[k] = Math.max(-1, Math.min(1, (face[k] ?? 0) + v * by)); };
  const years = 0.42 + 0.22 * roll(1);
  if (mom) add(HERS_FACE, 0.75);
  // (A round, wide-eyed player has a Dad all the same.)
  else for (const [k, most] of [["eyes", 0], ["open", 0], ["lips", 0.1], ["bow", 0], ["browy", 0]] as const) face[k] = Math.min(face[k] ?? 0, most);
  add(mom ? { fold: 0.25, bags: 0.2, smile: 0.3, cheeks: 0.1 } : { jaw: 0.35, chinp: 0.15, brow: 0.35, eyes: -0.15, fold: 0.35, bags: 0.25, smile: 0.1, lids: 0.15, heft: 0.1 });
  if (mom) (face["jaw"] = Math.min(-0.15, face["jaw"] ?? 0)), (face["brow"] = Math.min(-0.4, face["brow"] ?? 0)), (face["cheeks"] = Math.max(-0.2, face["cheeks"] ?? 0));
  else face["jaw"] = Math.max(0.15, face["jaw"]!);
  face["age"] = years;
  const h = l.hair.style, tight = CURLS.includes(h) || LOCKS.includes(h) || deep(l.skin);
  const his = of(2, tight ? (["buzz", "buzzfade", "waves", "buzz", "bald", "shaved"] as const) : (["sidepart", "caesar", "buzz", "sidepart", "buzz", "caesar"] as const));
  const hers = of(2, LOCKS.includes(h) ? (["longbraids", "microbraids"] as const) : tight ? (["bigafro", "longbraids", "microbraids", "longbraids"] as const) : (["long"] as const));
  // (Short ones: a long beard up close, in a scene, read as scales.)
  const beard = of(3, ["strapmus", "stubble", "circle", "line", "mustache", "line", "stubble", "shadow", "stubble", "circle"] as const);
  /** Dark, or just graying. */
  const gray = Math.max(0, roll(4) - 0.35) * (mom ? 0.25 : 0.5);
  return {
    id: who, name: mom ? "Mom" : "Dad", num: "",
    ht: Math.round((mom ? 66 : 71) + (player.ht - 73) * 0.5), wt: mom ? 145 : 185,
    look: born({
      skin: l.skin, head: l.head, face, frame: mom ? "lean" : "soft", flesh: mom ? { seat: 0.35, guns: -0.4 } : { belly: 0.15, guns: -0.4 },
      shape: mom ? { ...HERS_SHAPE, waist: 0.92 } : { shoulders: 1.02, chest: 0.98, waist: 1, arms: 0.92, legs: 0.94, neck: 1.06 },
      hair: [mom ? hers : his, mix(grown, "#b9b4ac", gray)],
      beard: [mom ? "none" : beard, mix(mix(grown, "#15110f", 0.35), "#b9b4ac", gray)],
      brow: [mom ? 5 : (l.brow?.style ?? 11), grown],
      eye: l.eye ?? "#2a1509", marks: { ...(l.marks ?? {}), ...(mom ? {} : { rough: 0.5 }) },
    }),
    wear: { usual: (mom ? HOME_MOM : HOME_DAD)[nth]!, dressed: mom ? DRESSED_MOM : DRESSED_DAD },
    moods: { hiding: { smile: -0.6, mouth: -0.5, lids: 0.7, browy: -0.4 } },
  };
}

/** A person with a mood laid over their face. A mood they don't have: themselves. */
export function inMood(f: TaleFace, mood: string): TaleFace {
  const m = f.moods?.[mood];
  return m ? { ...f, look: { ...f.look, face: { ...f.look.face, ...m } } } : f;
}

/** What the career's figure takes (components/career/figure.tsx). `gear`: `gearOfOutfit(f.wear[...])`, or nothing for a plain uniform. */
export function figurePlayer(f: TaleFace, gear: Record<string, string> = {}) {
  return { id: `tale-${f.id}`, last: f.name.split(" ").pop()!, num: f.num, sport: "nba" as const, body: { ht: f.ht, wt: f.wt, arm: f.ht + 3, hand: "right" as const }, look: f.look, gear: { home: gear } };
}
