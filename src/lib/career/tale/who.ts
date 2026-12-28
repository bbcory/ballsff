/**
 * Career story · who is standing there. A scene knows a person's id and what he is called tonight; this says, for both sports, which face, build,
 * clothes and age that is, so nobody who speaks is without a face. The seven with a name of their own are in faces.ts; here are the others: the
 * coaches, the reporters, the rival in football, the fast sophomore, the kid by the fence. Data only, nothing rolls: the same person in the same
 * career is always the same one. Everybody is made up.
 *
 *   const w = whoIs(save, l.id, l.name, l.mood)!;
 *   { ...figurePlayer(w.face, w.outfit ? gearOfOutfit(w.outfit) : {}), sport: w.sport }   // no outfit: the uniform of his team, `num` on it
 */
import type { Outfit } from "@/components/park/clothes/wear";
import { mixSeed } from "@/lib/games/rng";
import type { CareerSave } from "../contract";
import { born, faceOf, HERS_FACE, HERS_SHAPE, inMood, parentFace, wear, type TaleFace } from "./faces";

const [INK, CREAM, WHITE, SAND, NAVY, SLATE, COAL, BROWN, ASH] = ["#20242c", "#f3e6cc", "#f4f4f0", "#d8c39a", "#27324f", "#5d6673", "#3a3f49", "#6d4a35", "#8b919c"];
const [GRAY, SALT, DARK] = ["#77726c", "#c9c6c0", "#241812"];
type Shoe = [NonNullable<Outfit["shoes"]>, string, string, string];
const WALK: Shoe = ["court", COAL, COAL, INK], LIGHT: Shoe = ["runner", WHITE, WHITE, SAND];
const bare: [Outfit["hat"], string, string] = ["none", INK, CREAM];

// ── coaches: his own of every year, each in his team's color (`TEAM` is put on in `whoIs`) ──
const TEAM = "#000001";
const COACHES: readonly TaleFace[] = [
  { id: "coach-1", name: "Coach", ht: 72, wt: 222, num: "",
    look: born({ skin: "#d5a27c", head: "e", frame: "thick", flesh: { belly: 0.4 }, face: { age: 0.8, fold: 0.6, bags: 0.4, lids: 0.3, brow: 0.3 }, hair: ["buzz", GRAY, "back"], beard: ["mustache", GRAY], brow: [8, GRAY], eye: "#4a6a7a", marks: { blush: 0.5, rough: 0.5 } }),
    wear: { usual: wear(["polo", TEAM, CREAM], ["longs", SAND, BROWN], LIGHT, bare) } },
  { id: "coach-2", name: "Coach", ht: 75, wt: 214, num: "",
    look: born({ skin: "#5f3a26", head: "b", frame: "natural", flesh: { belly: 0.2 }, face: { age: 0.6, fold: 0.4, brow: 0.2, smile: -0.1 }, hair: ["bald", DARK], beard: ["circle", GRAY], brow: [4, "#15110f"], eye: "#2a1509", marks: { rough: 0.3 } }),
    wear: { usual: wear(["zipped", TEAM, CREAM], ["track", INK, ASH], LIGHT, bare, { glasses: "round", glassC: INK }) } },
  { id: "coach-3", name: "Coach", ht: 70, wt: 172, num: "",
    look: born({ skin: "#c78d63", head: "t", frame: "lean", face: { age: 0.9, fold: 0.7, bags: 0.5, cheeks: -0.3, eyes: 0.15, lids: -0.2 }, hair: ["crew", SALT], beard: ["stubble", SALT], brow: [6, GRAY], eye: "#4a2a16", marks: { rough: 0.6, moles: 0.3 } }),
    wear: { usual: wear(["ltee", TEAM, CREAM], ["track", COAL, ASH], LIGHT, ["cap", TEAM, CREAM]) } },
];
/** The one from the college, in the third row: everything on him is new. */
const DUNN: TaleFace = { id: "dunn", name: "Coach Dunn", ht: 73, wt: 196, num: "",
  look: born({ skin: "#d9a684", head: "l", frame: "natural", face: { age: 0.45, fold: 0.3, smile: 0.3, lids: 0.2 }, hair: ["sidepart", SALT], beard: ["none", SALT], brow: [3, GRAY], eye: "#4a6a7a", marks: { blush: 0.2 } }),
  wear: { usual: wear(["polo", NAVY, WHITE], ["longs", SAND, BROWN], WALK, bare) } };

/** A man from a pro club with a pad on his knee: he says nothing he doesn't have to. */
const SCOUT: TaleFace = { id: "scout", name: "A scout", ht: 71, wt: 190, num: "",
  look: born({ skin: "#a87450", head: "p", frame: "natural", face: { age: 0.6, fold: 0.4, bags: 0.3, lids: 0, eyes: 0.35, open: 0.5, smile: -0.2 }, hair: ["crew", GRAY], beard: ["shadow", GRAY], brow: [8, "#35231a"], eye: "#2a1509", marks: { rough: 0.3 } }),
  wear: { usual: wear(["zipped", COAL, ASH], ["longs", SLATE, INK], WALK, ["cap", COAL, ASH]) } };

// ── the two reporters: the one with the notebook (a woman or a man, by the name of this career), and the one with the light ──
const NOTEBOOK_HER: TaleFace = { id: "writer-her", name: "The reporter", ht: 65, wt: 138, num: "",
  look: born({ skin: "#8d5a3c", head: "f", frame: "slight", face: { ...HERS_FACE, age: 0.45, fold: 0.3, bags: 0.3, smile: 0.1, lids: 0.15 }, hair: ["long", DARK], beard: ["none", DARK], brow: [5, DARK], eye: "#2a1509", shape: HERS_SHAPE }),
  wear: { usual: wear(["zipped", "#d98a7c", CREAM], ["jeans", INK, SAND], ["boots", BROWN, BROWN, INK], bare, { glasses: "round", glassC: INK, bag: "yes", bagC: BROWN }) } };
const NOTEBOOK_HIM: TaleFace = { id: "writer-him", name: "The reporter", ht: 70, wt: 168, num: "",
  look: born({ skin: "#c78d63", head: "k", frame: "slight", face: { age: 0.55, fold: 0.4, bags: 0.6, smile: 0.05, lids: 0.3 }, hair: ["messy", "#4f3322"], beard: ["shadow", "#4f3322"], brow: [9, "#35231a"], eye: "#4a2a16" }),
  wear: { usual: wear(["jacket", BROWN, SAND], ["jeans", NAVY, SAND], WALK, bare, { glasses: "round", glassC: BROWN, bag: "yes", bagC: SLATE }) } };
/** Dale Crispin: the light finds him before he finds you. */
const LAMP: TaleFace = { id: "lamp", name: "Dale Crispin", ht: 74, wt: 186, num: "",
  look: born({ skin: "#d08f62", head: "c", frame: "vshape", face: { smile: 0.9, cheeks: 0.3, jaw: 0.3, chinp: 0.4, age: 0.2, open: 0.3 }, hair: ["slick", "#4f3322"], beard: ["none", DARK], brow: [3, "#35231a"], eye: "#4a6a7a" }),
  wear: { usual: wear(["zipped", "#6a2f4a", CREAM], ["longs", INK, ASH], WALK, bare, { chain: "gold" }) } };
/** Dale Pruitt of The Ledger: every high school gym in the county, for thirty years. */
const PRUITT: TaleFace = { id: "pruitt", name: "Dale Pruitt", ht: 69, wt: 204, num: "",
  look: born({ skin: "#d5a27c", head: "h", frame: "soft", flesh: { belly: 0.5 }, face: { age: 0.95, bags: 0.8, fold: 0.7, earsz: 0.4, smile: 0.1 }, hair: ["straight", SALT, "back"], beard: ["none", SALT], brow: [9, SALT], eye: "#4a6a7a", marks: { blush: 0.6 } }),
  wear: { usual: wear(["jacket", "#69704a", SAND], ["longs", BROWN, SAND], WALK, ["bucket", SAND, BROWN], { glasses: "round", glassC: SLATE, bag: "yes", bagC: BROWN }) } };

// ── players with a name in football ──
/** Emory Tull: everything about him is ironed. */
const TULL: TaleFace = { id: "tull", name: "Emory Tull", ht: 75, wt: 208, num: "1", game: { game: "1" },
  look: born({ skin: "#dcae8c", head: "o", frame: "vshape", face: { jaw: 0.35, chinp: 0.3, smile: 0.15, lids: -0.1, browy: -0.2 }, hair: ["sidepart", "#94693a"], beard: ["none", "#94693a"], brow: [3, "#74502f"], eye: "#4a6a7a" }),
  wear: { usual: wear(["polo", WHITE, NAVY], ["longs", NAVY, WHITE], ["court", WHITE, WHITE, WHITE], bare, { wrist: "left", wristC: NAVY }) } };
const TRE: TaleFace = { id: "tre", name: "Tre Coles", ht: 70, wt: 165, num: "6", game: { game: "6" },
  look: born({ skin: "#6f442d", head: "m", frame: "wiry", face: { age: -0.7, smile: 0.2, eyes: 0.2 }, hair: ["twistfade", "#15110f"], beard: ["none", "#15110f"], brow: [0, "#15110f"], eye: "#2a1509" }),
  wear: { usual: wear(["tank", INK, WHITE], ["shorts", INK, WHITE], LIGHT, bare, { band: "thin", bandC: WHITE }) } };

// ── the kid by the fence, who is the rookie of the late years: one face, two ages ──
const KID_FACE = { eyes: 0.35, smile: 0.3, ears: 0.3, earsz: 0.3 };
const kid = (grown: boolean): TaleFace => ({ id: grown ? "kid-grown" : "kid", name: "The kid", ht: grown ? 77 : 58, wt: grown ? 205 : 86, num: grown ? "11" : "", ...(grown ? { game: { game: "11" } } : {}),
  look: born({ skin: "#a87450", head: "q", frame: grown ? "cut" : "soft", face: grown ? { ...KID_FACE, age: -0.5 } : { ...KID_FACE, eyes: 0.6, open: 0.4, jaw: -0.4, brow: -1, nose: -0.5, nlen: -0.5, headl: -0.3, age: -1 },
    hair: [grown ? "afrofade" : "miniafro", DARK], beard: [grown ? "shadow" : "none", DARK], brow: [7, DARK], eye: "#4a2a16", ...(grown ? {} : { shape: { shoulders: 0.82, chest: 0.86, waist: 0.92, arms: 0.88, legs: 0.92, neck: 0.8 } }) }),
  wear: { usual: wear(["tee", "#f0b84a", CREAM], ["shorts", NAVY, CREAM], ["hightop", "#e8735a", "#e8735a", WHITE], bare, { socks: "high", sockC: WHITE }) } });

// ── the football rookie season's own people (nfl/tale/rookie.ts) ──
const man = (id: string, name: string, ht: number, wt: number, look: Parameters<typeof born>[0], usual: Outfit, num = ""): TaleFace => ({ id, name, ht, wt, num, ...(num ? { game: { game: num } } : {}), look: born(look), wear: { usual } });
const HOUSE = wear(["polo", SLATE, WHITE], ["longs", SAND, BROWN], WALK, bare);
/** Two who play, the rest who don't. */
const CRANDALL = man("crandall", "Crandall", 74, 228, { skin: "#a87450", head: "e", frame: "thick", face: { age: 0.7, fold: 0.4, bags: 0.5 }, hair: ["buzz", DARK], beard: ["circle", DARK], brow: [4, DARK], eye: "#2a1509" }, HOUSE, "54");
const SUT = man("sut", "Sut", 72, 196, { skin: "#d9a684", head: "l", frame: "lean", face: { age: -0.3, eyes: 0.2, smile: 0.1 }, hair: ["messy", "#4f3322"], beard: ["shadow", "#4f3322"], brow: [3, GRAY], eye: "#4a6a7a" }, HOUSE, "83");
const MULGREW = man("mulgrew", "Coach Mulgrew", 70, 204, { skin: "#d5a27c", head: "h", frame: "soft", flesh: { belly: 0.4 }, face: { age: 0.7, bags: 0.5, fold: 0.5 }, hair: ["crew", SALT], beard: ["mustache", SALT], brow: [6, GRAY], eye: "#4a6a7a" }, wear(["zipped", INK, ASH], ["track", INK, ASH], LIGHT, ["cap", INK, ASH]));
const HOLLINGS = man("hollings", "Coach Hollings", 75, 210, { skin: "#5f3a26", head: "b", frame: "lean", face: { age: 0.8, fold: 0.6, brow: 0.3, smile: -0.2 }, hair: ["bald", DARK], beard: ["none", DARK], brow: [4, DARK], eye: "#2a1509" }, wear(["polo", NAVY, WHITE], ["longs", INK, ASH], LIGHT, bare, { glasses: "round", glassC: INK }));
const MARI = man("mari", "Mari", 65, 140, { skin: "#c78d63", head: "f", frame: "slight", face: { ...HERS_FACE, age: 0.3, smile: 0.2 }, hair: ["long", DARK], beard: ["none", DARK], brow: [5, DARK], eye: "#2a1509", shape: HERS_SHAPE }, wear(["polo", CREAM, NAVY], ["track", NAVY, CREAM], LIGHT, bare));
const HAROLD = man("harold", "Harold", 68, 182, { skin: "#8d5a3c", head: "t", frame: "natural", face: { age: 0.95, fold: 0.7, bags: 0.7 }, hair: ["crew", SALT], beard: ["stubble", SALT], brow: [6, GRAY], eye: "#4a2a16" }, wear(["ltee", ASH, INK], ["longs", BROWN, SAND], WALK, bare));
const BARBER = man("barber", "The barber", 71, 190, { skin: "#6f442d", head: "m", frame: "natural", face: { age: 0.5, smile: 0.4 }, hair: ["twistfade", "#15110f"], beard: ["circle", "#15110f"], brow: [0, "#15110f"], eye: "#2a1509" }, wear(["tee", CREAM, NAVY], ["jeans", INK, SAND], WALK, bare));
const CHAIR = man("chair", "Chair Two", 73, 232, { skin: "#a87450", head: "p", frame: "thick", flesh: { belly: 0.5 }, face: { age: 0.6, smile: -0.2 }, hair: ["buzz", GRAY], beard: ["mustache", GRAY], brow: [7, DARK], eye: "#4a2a16" }, wear(["jacket", BROWN, SAND], ["jeans", NAVY, SAND], WALK, ["cap", BROWN, SAND]));
const PLAYERS = [CRANDALL, SUT];
const ROOKIE_STAFF = [MULGREW, HOLLINGS, MARI, HAROLD, BARBER, CHAIR];

export const OTHERS: readonly TaleFace[] = [...COACHES, DUNN, SCOUT, NOTEBOOK_HER, NOTEBOOK_HIM, LAMP, PRUITT, TULL, TRE, kid(false), kid(true), ...PLAYERS, ...ROOKIE_STAFF];

/** First names the story gives to women (story/engine.ts); everybody else on its list is a man. */
export const HERS = new Set(["Dana", "Renee", "Carla", "Denise", "Monica", "Tamika", "Elena", "Janelle", "Patrice", "Nadia", "Bianca", "Gwen", "Yolanda", "Sofia"]);
/** A story's moods, for those who have none of that name themselves. */
const MOODS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  easy: { smile: 0.6, browy: 0.3, cheeks: 0.2 }, proud: { smile: 0.9, browy: 0.5, cheeks: 0.5 }, hurt: { smile: -0.8, browy: 0.4, browa: -0.9, lids: 0.3 }, tense: { smile: -0.5, browy: -0.5, browa: 0.7, lids: 0.3 },
};
const feeling = (f: TaleFace, mood?: string): TaleFace => {
  if (!mood) return f;
  if (f.moods?.[mood]) return inMood(f, mood);
  const m = MOODS[mood];
  return m ? { ...f, look: { ...f.look, face: { ...f.look.face, ...m } } } : f;
};

export interface Person {
  face: TaleFace;
  /** What he has on. Missing: he is in his team's uniform. */
  outfit?: Outfit;
  /** That uniform is the player's own team's. */
  mate: boolean;
  /** Which figure to draw him with: football's always wears pads and gloves, so whoever is in his own clothes is drawn with the other. */
  sport: CareerSave["player"]["sport"];
}
/** Ids and names that are nobody one could draw. */
const NOBODY = /^(narrator|you|me|unknown number)$/i;
const COACH = /coach|promiser/i;

/**
 * Who `id` is in this career, called `name` in this scene. `team`: the color his coach wears (his team's). Null only for the narrator, the player himself
 * and a number nobody knows.
 */
export function whoIs(save: CareerSave, id: string, name: string, mood?: string, team = "#1f8f95"): Person | null {
  if (!id && !name) return null;
  if (NOBODY.test(id) || NOBODY.test(name)) return null;
  const mate = save.tale?.people[id]?.where === "team";
  const as = (f: TaleFace, o: Outfit | undefined = f.wear["usual"], own = mate): Person => ({ face: feeling({ ...f, name: name || f.name }, mood), mate: own, sport: o ? "nba" : save.player.sport, ...(o ? { outfit: o } : {}) });
  const uniform = (f: TaleFace): Person => ({ face: feeling({ ...f, name: name || f.name }, mood), mate, sport: save.player.sport });
  const p = save.player, football = p.sport === "nfl";
  // Players, in what they play in.
  if (football && id === "friend") return uniform(faceOf("manny")!);
  if (id === "tull") return uniform(TULL);
  if (id === "tre") return uniform(TRE);
  if (PLAYERS.some((x) => x.id === id)) return uniform(PLAYERS.find((x) => x.id === id)!);
  const staff = ROOKIE_STAFF.find((x) => x.id === id);
  if (staff) return as(staff, staff.wear["usual"], false);
  if (id === "bell" || id === "tay" || id === "dez" || id === "nickel") return uniform(faceOf(id)!);
  // Family.
  if (id === "parent" || /^(mom|dad)$/i.test(id)) {
    const f = parentFace({ look: p.look, ht: p.body.ht }, /dad/i.test(id === "parent" ? name : id) ? "dad" : "mom", save.seed);
    return as(f, f.wear["usual"], false);
  }
  if (id === "friend.mom") return as(faceOf("reyes")!, undefined, false);
  // People of the town and the papers.
  if (id === "amos" || id === "junie" || id === "lou") return as(faceOf(id)!, undefined, false);
  if (id === "kid") { const g = p.age >= 22; return g ? { ...uniform(kid(true)), mate: p.age >= 29 } : as(kid(false), undefined, false); }
  if (id === "dunn") return as(DUNN, undefined, false);
  if (id === "other") return as(LAMP, undefined, false);
  if (/pruitt/i.test(`${id} ${name}`)) return as(PRUITT, undefined, false);
  if (id === "writer" || /reporter|press/i.test(`${id} ${name}`)) return as(HERS.has(name.split(" ")[0]!) ? NOTEBOOK_HER : NOTEBOOK_HIM, undefined, false);
  if (/scout/i.test(`${id} ${name}`)) return as(SCOUT, undefined, false);
  if (COACH.test(`${id} ${name}`)) {
    // (Three men for three stages: high school's, the college's who made the promise, the club's. Which is which, the career's seed says.)
    const at = (save.world as { stage?: string } | undefined)?.stage;
    const stage = id === "coach.hs" ? 0 : id === "promiser" ? 1 : !at || at === "hs" ? 0 : at === "college" ? 1 : 2;
    const f = COACHES[(Math.abs(mixSeed(save.seed, "tale-coach")) + stage) % COACHES.length]!;
    const on = f.wear["usual"]!, usual = { ...on, topA: on.topA === TEAM ? team : on.topA, hatA: on.hatA === TEAM ? team : on.hatA };
    return as({ ...f, wear: { usual } }, usual, true);
  }
  const known = faceOf(id) ?? faceOf(name);
  return known ? as(known) : null;
}
