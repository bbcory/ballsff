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
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerSave } from "../contract";
import { AGENTS, castName } from "../nfl/world/util";
import { born, faceOf, HERS_FACE, HERS_SHAPE, inMood, parentFace, wear, type TaleFace } from "./faces";

const [INK, CREAM, WHITE, SAND, NAVY, SLATE, COAL, BROWN, ASH] = ["#20242c", "#f3e6cc", "#f4f4f0", "#d8c39a", "#27324f", "#5d6673", "#3a3f49", "#6d4a35", "#8b919c"];
const [GRAY, SALT, DARK] = ["#77726c", "#c9c6c0", "#241812"];
type Shoe = [NonNullable<Outfit["shoes"]>, string, string, string];
const WALK: Shoe = ["court", COAL, COAL, INK], LIGHT: Shoe = ["runner", WHITE, WHITE, SAND];
const bare: [Outfit["hat"], string, string] = ["none", INK, CREAM];

// ── coaches: his own of every year, each in his team's color (`TEAM` is put on in `whoIs`) ──
type Hair = Parameters<typeof born>[0]["hair"];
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

// ── football's chapter 1 (nfl/tale/call.ts): declaring to draft night. Ids are the lines' own `who`. ──
const SUIT = (jacket: string, shirt: string, more: Partial<Outfit> = {}) => wear(["jacket", jacket, shirt], ["longs", INK, ASH], WALK, bare, more);
/** Cold hands and a form. */
const PRUETT = man("Doc Pruett", "Doc Pruett", 66, 138, { skin: "#dcae8c", head: "f", frame: "lean", face: { ...HERS_FACE, age: 0.65, fold: 0.5, smile: -0.3, lids: 0.3 }, hair: ["long", GRAY], beard: ["none", GRAY], brow: [5, GRAY], eye: "#4a6a7a", shape: HERS_SHAPE }, wear(["jacket", WHITE, SLATE], ["track", NAVY, ASH], LIGHT, bare, { glasses: "round", glassC: SLATE }));
/** A watch in each hand. */
const RUSK = man("Rusk", "Rusk", 70, 176, { skin: "#d08f62", head: "t", frame: "lean", face: { age: 0.75, fold: 0.6, cheeks: -0.4, smile: -0.2 }, hair: ["crew", GRAY], beard: ["none", GRAY], brow: [9, GRAY], eye: "#4a6a7a", marks: { rough: 0.6, blush: 0.4 } }, wear(["zipped", "#2e4a6b", WHITE], ["track", INK, WHITE], LIGHT, ["cap", WHITE, "#2e4a6b"]));
const SPOTTER = man("Spotter", "Spotter", 72, 255, { skin: "#8d5a3c", head: "e", frame: "thick", face: { age: 0.2, open: 0.4, smile: 0.5, jaw: 0.3 }, hair: ["shaved", DARK], beard: ["beard", DARK], brow: [8, DARK], eye: "#2a1509" }, wear(["tank", INK, ASH], ["shorts", COAL, ASH], LIGHT, bare));
const RECEIVER = man("Receiver", "Receiver", 72, 190, { skin: "#603a26", head: "g", frame: "cut", face: { age: -0.5, smile: 0.2, eyes: 0.15 }, hair: ["cornrows", "#15110f"], beard: ["none", "#15110f"], brow: [0, "#15110f"], eye: "#2a1509" }, wear(["ltee", "#f0b84a", INK], ["shorts", INK, ASH], LIGHT, bare));
/** Has been told he was rude. */
const ABEL = man("Mr. Abel", "Mr. Abel", 69, 210, { skin: "#d9a684", head: "r", frame: "soft", flesh: { belly: 0.4 }, face: { age: 0.95, bags: 0.7, fold: 0.7, brow: 0.3, smile: -0.4 }, hair: ["straight", SALT, "back"], beard: ["none", SALT], brow: [8, SALT], eye: "#4a6a7a", marks: { blush: 0.5 } }, wear(["polo", "#7d332c", CREAM], ["longs", SAND, BROWN], WALK, bare, { glasses: "round", glassC: BROWN }));
const HEAD = man("Head coach", "Head coach", 74, 218, { skin: "#a87450", head: "k", frame: "natural", face: { age: 0.55, fold: 0.4, lids: 0.45, smile: -0.35, jaw: 0.3 }, hair: ["sidepart", DARK], beard: ["shadow", DARK], brow: [4, DARK], eye: "#4a2a16", marks: { rough: 0.3 } }, wear(["zipped", INK, WHITE], ["longs", SLATE, INK], WALK, bare));
const CLIPBOARD = man("Woman with a clipboard", "Woman with a clipboard", 67, 145, { skin: "#6f442d", head: "j", frame: "slight", face: { ...HERS_FACE, age: 0.3, smile: -0.1, lids: 0.2 }, hair: ["longbraids", "#15110f"], beard: ["none", "#15110f"], brow: [5, "#15110f"], eye: "#2a1509", shape: HERS_SHAPE }, wear(["polo", CREAM, NAVY], ["longs", INK, ASH], WALK, bare, { glasses: "round", glassC: INK }));
/** Somebody's: everything on him was bought for him. */
const SON = man("Somebody's son", "Somebody's son", 71, 165, { skin: "#dcae8c", head: "a", frame: "slight", face: { age: -0.4, smile: 0.35, jaw: -0.3, ears: 0.4 }, hair: ["slick", "#74502f"], beard: ["none", "#74502f"], brow: [3, "#74502f"], eye: "#4a6a7a" }, wear(["polo", WHITE, "#e8735a"], ["longs", SAND, BROWN], WALK, bare));
/** One man from a club, in shoes that are wrong for grass. */
const THE_MAN = man("The man", "The man", 72, 200, { skin: "#c78d63", head: "c", frame: "natural", face: { age: 0.6, fold: 0.4, smile: -0.1, brow: 0.2 }, hair: ["slick", "#35231a"], beard: ["shadow", "#35231a"], brow: [6, "#35231a"], eye: "#4a2a16" }, SUIT(COAL, WHITE));
const DESK = man("Desk", "Desk", 64, 150, { skin: "#c78d63", head: "h", frame: "soft", face: { ...HERS_FACE, age: 0.55, fold: 0.4, smile: 0.25, lids: 0.35 }, hair: ["bigcurl", "#4f3322"], beard: ["none", "#4f3322"], brow: [5, "#4f3322"], eye: "#4a2a16", shape: HERS_SHAPE }, wear(["ltee", "#d98a7c", CREAM], ["jeans", NAVY, SAND], WALK, bare, { glasses: "round", glassC: BROWN }));
/** Does the money. */
const KOVAL = man("Mr. Koval", "Mr. Koval", 68, 172, { skin: "#d5a27c", head: "l", frame: "slight", face: { age: 0.7, cheeks: -0.3, lids: 0.2, smile: -0.15 }, hair: ["bald", DARK], beard: ["none", DARK], brow: [3, "#35231a"], eye: "#2a1509" }, SUIT(NAVY, WHITE, { glasses: "round", glassC: INK }));
const DOUG = man("Doug", "Doug", 73, 225, { skin: "#d9a684", head: "p", frame: "thick", flesh: { belly: 0.3 }, face: { age: 0.45, smile: 0.1, jaw: 0.2 }, hair: ["messy", "#8a4526"], beard: ["circle", "#8a4526"], brow: [8, "#74502f"], eye: "#4a6a7a", marks: { freckles: 0.6, blush: 0.4 } }, wear(["zipped", "#69704a", SAND], ["track", COAL, ASH], LIGHT, bare));
const CALL_PEOPLE = [PRUETT, RUSK, SPOTTER, RECEIVER, ABEL, HEAD, CLIPBOARD, SON, THE_MAN, DESK, KOVAL, DOUG];
// ── the three agents: which one he has is told by his name (nfl/world/run.ts castName) ──
const AGENT_FACES: Readonly<Record<string, TaleFace>> = {
  deal: man("agent-deal", "Your agent", 71, 180, { skin: "#8d5a3c", head: "o", frame: "lean", face: { age: 0.65, fold: 0.45, bags: 0.3, lids: 0.3, smile: -0.2, bones: 0.2 }, hair: ["sidepart", "#15110f"], beard: ["circle", "#15110f"], brow: [4, "#15110f"], eye: "#2a1509" }, SUIT("#27324f", WHITE, { glasses: "round", glassC: INK })),
  // (A man: every name the football world makes for an agent is a man's.)
  brand: man("agent-brand", "Your agent", 72, 188, { skin: "#d9a684", head: "c", frame: "natural", face: { age: 0.8, fold: 0.6, bags: 0.45, jaw: 0.3, smile: 0.5 }, hair: ["slick", GRAY], beard: ["circle", GRAY], brow: [8, GRAY], eye: "#4a6a7a" }, SUIT("#e8735a", CREAM)),
  steady: man("agent-steady", "Your agent", 72, 205, { skin: "#a87450", head: "r", frame: "natural", flesh: { belly: 0.25 }, face: { age: 0.8, fold: 0.5, bags: 0.5, smile: 0.2 }, hair: ["crew", GRAY], beard: ["stubble", GRAY], brow: [6, GRAY], eye: "#4a2a16" }, SUIT(BROWN, SAND)),
};

// ── everybody else who speaks: a face of their own for each, so that no name is ever given whatever body comes (a child got a grown man's) ──
/** A child is a child: small, round in the face, narrow in the shoulders. */
const child = (id: string, name: string, skin: string, head: string, hair: Hair, usual: Outfit, her = false): TaleFace => ({ id, name, ht: 54, wt: 72, num: "",
  look: born({ skin, head, frame: "soft", face: { ...(her ? HERS_FACE : {}), eyes: 0.6, open: 0.4, jaw: -0.4, brow: -1, nose: -0.5, nlen: -0.5, headl: -0.3, age: -1, smile: 0.3 }, hair, beard: ["none", hair[1]], brow: [her ? 5 : 7, hair[1]], eye: "#4a2a16", shape: { shoulders: 0.82, chest: 0.86, waist: 0.92, arms: 0.88, legs: 0.92, neck: 0.86 } }),
  wear: { usual } });
/** A grown one: age 0 is about twenty-five, 1 is old. */
const grown = (id: string, name: string, ht: number, wt: number, skin: string, head: string, hair: Hair, age: number, usual: Outfit, more: { her?: boolean; beard?: string; frame?: Parameters<typeof born>[0]["frame"]; num?: string } = {}): TaleFace =>
  man(id, name, ht, wt, { skin, head, frame: more.frame ?? (more.her ? "slight" : "natural"), face: { ...(more.her ? HERS_FACE : {}), age, fold: Math.max(0, age - 0.2), bags: Math.max(0, age - 0.4), smile: 0.1 }, hair, beard: [more.beard ?? "none", hair[1]], brow: [more.her ? 5 : 6, hair[1]], eye: "#2a1509", ...(more.her ? { shape: HERS_SHAPE } : {}) }, usual, more.num ?? "");
const PLAIN = (top: Outfit["top"], color: string, trim: string, low: Outfit["low"] = "jeans", more: Partial<Outfit> = {}) => wear([top, color, trim], [low, low === "jeans" ? NAVY : COAL, SAND], WALK, bare, more);
/** By the id the lines give them. Those in a uniform have a number. */
const UNIFORMED = [
  grown("Perry", "Perry", 77, 205, "#8d5a3c", "g", ["twistfade", "#15110f"], -0.5, PLAIN("hoodie", SLATE, WHITE), { num: "3", frame: "cut" }),
  grown("A kid", "A kid", 76, 195, "#d9a684", "a", ["messy", "#4f3322"], -0.6, PLAIN("tee", "#4a6a5a", CREAM), { num: "24", frame: "lean" }),
  grown("A rookie", "A rookie", 78, 210, "#603a26", "m", ["cornrows", "#15110f"], -0.5, PLAIN("hoodie", INK, ASH, "track"), { num: "9", frame: "cut" }),
  grown("The rookie", "The rookie", 74, 215, "#c78d63", "c", ["buzz", "#35231a"], -0.5, PLAIN("hoodie", SLATE, WHITE, "track"), { num: "41", frame: "cut" }),
  grown("A teammate", "A teammate", 77, 225, "#a87450", "r", ["shaved", "#15110f"], 0.2, PLAIN("zipped", INK, ASH, "track"), { num: "17", beard: "circle" }),
  grown("Dooley", "Dooley", 76, 312, "#d9a684", "p", ["buzz", "#8a4526"], 0.25, PLAIN("tee", "#69704a", SAND, "longs"), { num: "68", beard: "beard", frame: "thick" }),
  grown("Vickery", "Vickery", 74, 214, "#dcae8c", "o", ["sidepart", "#74502f"], -0.35, PLAIN("polo", NAVY, WHITE, "longs"), { num: "14" }),
];
/** The one who knows whose number he is wearing (before.ts): a young man with no beard, not the "A teammate" above. */
const TEAM_KID = grown("A kid on the team", "A kid on the team", 75, 205, "#a87450", "r", ["buzz", "#15110f"], -0.5, PLAIN("zipped", INK, ASH, "track"), { num: "17", frame: "lean" });
const EXTRAS: readonly TaleFace[] = [
  child("A boy with cereal", "A boy with cereal", "#c78d63", "q", ["curly", "#35231a"], wear(["tee", "#f0b84a", CREAM], ["shorts", NAVY, CREAM], WALK, bare)),
  child("A girl in the front row", "A girl in the front row", "#8d5a3c", "f", ["longbraids", "#15110f"], wear(["ltee", "#d98a7c", CREAM], ["jeans", NAVY, SAND], LIGHT, bare), true),
  child("A child you don't know", "A child you don't know", "#d9a684", "a", ["messy", "#74502f"], wear(["hoodie", "#4a6a7a", CREAM], ["jeans", INK, SAND], LIGHT, bare)),
  grown("quade", "Quade", 79, 236, "#6f442d", "b", ["bald", "#241812"], 0.6, PLAIN("zipped", "#6a2f4a", CREAM, "longs"), { beard: "circle" }),
  grown("oduya", "Mr. Oduya", 70, 184, "#5f3a26", "h", ["crew", SALT], 0.75, SUIT(NAVY, WHITE, { glasses: "round", glassC: INK }), { beard: "mustache" }),
  grown("ray", "Cousin Ray", 72, 228, "#a87450", "e", ["shaved", "#15110f"], 0.25, PLAIN("tee", "#a5533c", CREAM, "shorts", { hat: "cap", hatA: INK, hatB: CREAM }), { beard: "stubble", frame: "thick" }),
  grown("farrell", "Ms. Farrell", 66, 148, "#d5a27c", "f", ["bigcurl", "#8a4526"], 0.55, SUIT("#4a4f5c", CREAM, { glasses: "round", glassC: BROWN }), { her: true }),
  grown("middle", "Middle pullover", 73, 205, "#d9a684", "l", ["buzz", "#74502f"], 0.35, PLAIN("zipped", SLATE, WHITE, "longs")),
  grown("left", "Left pullover", 69, 170, "#8d5a3c", "j", ["sidepart", "#15110f"], 0.15, PLAIN("zipped", COAL, ASH, "longs", { glasses: "round", glassC: INK })),
  grown("The man with the lanyard", "The man with the lanyard", 71, 200, "#d08f62", "t", ["slick", "#35231a"], 0.45, PLAIN("polo", NAVY, WHITE, "longs")),
  grown("The man beside you", "The man beside you", 70, 215, "#d5a27c", "h", ["straight", SALT, "back"], 0.8, PLAIN("ltee", "#69704a", SAND, "longs"), { frame: "soft" }),
  grown("Man in chair three", "Man in chair three", 69, 178, "#603a26", "k", ["bald", "#241812"], 0.9, PLAIN("polo", BROWN, CREAM, "longs", { glasses: "round", glassC: BROWN }), { beard: "stubble" }),
  grown("A writer", "A writer", 70, 165, "#d9a684", "k", ["messy", "#4f3322"], 0.4, SUIT(BROWN, SAND, { glasses: "round", glassC: BROWN }), { beard: "shadow" }),
  grown("Man with a tape", "Man with a tape", 72, 190, "#c78d63", "c", ["crew", GRAY], 0.65, wear(["jacket", "#69704a", SAND], ["cargo", BROWN, SAND], WALK, ["cap", BROWN, SAND]), { beard: "stubble" }),
  grown("The painter", "The painter", 68, 150, "#8d5a3c", "j", ["manbun", "#15110f"], 0.3, wear(["ltee", CREAM, SLATE], ["cargo", "#4a6a7a", CREAM], WALK, ["bucket", CREAM, SLATE])),
  grown("Man with oranges", "Man with oranges", 67, 160, "#a87450", "t", ["straight", SALT], 0.95, PLAIN("jacket", SLATE, CREAM, "longs", { bag: "yes", bagC: BROWN }), { beard: "mustache" }),
  grown("A radio man", "A radio man", 71, 205, "#dcae8c", "r", ["sidepart", GRAY], 0.6, PLAIN("polo", "#a5533c", CREAM, "longs"), { beard: "circle" }),
  grown("A man with a brochure", "A man with a brochure", 73, 195, "#d9a684", "o", ["slick", "#94693a"], 0.35, SUIT("#4a6a7a", WHITE)),
  grown("The chairwoman", "The chairwoman", 65, 142, "#6f442d", "j", ["curly", GRAY], 0.75, SUIT("#6a2f4a", CREAM, { chain: "gold" }), { her: true }),
  grown("The chairman", "The chairman", 71, 200, "#dcae8c", "l", ["straight", SALT, "back"], 0.9, SUIT(INK, WHITE)),
  grown("The manager", "The manager", 68, 148, "#c78d63", "h", ["long", "#35231a"], 0.45, SUIT(SLATE, CREAM), { her: true }),
  grown("A voice from the league", "A voice from the league", 72, 190, "#8d5a3c", "m", ["crew", SALT], 0.6, SUIT(NAVY, CREAM)),
  grown("Woman", "Woman", 65, 140, "#d08f62", "f", ["wavy", "#4f3322"], 0.4, PLAIN("jacket", "#4a6a5a", CREAM), { her: true }),
  grown("The new caller", "The new caller", 73, 188, "#a87450", "p", ["afrofade", "#15110f"], 0.05, PLAIN("zipped", "#4a4f5c", CREAM), { beard: "shadow" }),
  grown("Ms. Orr", "Ms. Orr", 67, 150, "#603a26", "f", ["miniafro", "#241812"], 0.45, SUIT("#27324f", CREAM, { glasses: "round", glassC: INK }), { her: true }),
  grown("A man from the stadium", "A man from the stadium", 70, 210, "#d5a27c", "e", ["buzz", "#77726c"], 0.55, PLAIN("polo", "#4a6a5a", WHITE, "longs"), { frame: "thick" }),
  grown("The bus driver", "The bus driver", 69, 205, "#a87450", "e", ["buzz", "#77726c"], 0.6, PLAIN("zipped", SLATE, WHITE, "longs"), { beard: "circle" }),
  grown("The GM", "The GM", 72, 195, "#d9a684", "r", ["sidepart", "#35231a"], 0.55, SUIT("#3a3f49", WHITE, { glasses: "round", glassC: SLATE })),
  grown("A man you have never met", "A man you have never met", 69, 176, "#8d5a3c", "g", ["curly", "#35231a"], 0.3, PLAIN("ltee", "#8b919c", INK)),
  grown("The rim checker", "The rim checker", 71, 188, "#c78d63", "c", ["crew", "#74502f"], 0.5, PLAIN("zipped", SLATE, CREAM, "cargo"), { beard: "stubble" }),
  grown("The ball man", "The ball man", 68, 160, "#8d5a3c", "j", ["buzz", "#15110f"], 0.2, PLAIN("hoodie", INK, ASH, "track")),
  grown("The organ player", "The organ player", 69, 150, "#dcae8c", "r", ["sidepart", "#77726c"], 0.85, PLAIN("polo", BROWN, CREAM, "longs", { glasses: "round", glassC: BROWN })),
  grown("The mascot", "The mascot", 67, 148, "#a87450", "f", ["miniafro", "#241812"], 0.2, PLAIN("tee", "#a5533c", WHITE, "shorts"), { her: true }),
  grown("An usher", "An usher", 70, 185, "#603a26", "k", ["shaved", "#77726c"], 0.8, SUIT(NAVY, WHITE), { beard: "mustache" }),
  grown("The scorekeeper", "The scorekeeper", 65, 140, "#d9a684", "f", ["long", "#4f3322"], 0.55, PLAIN("jacket", SLATE, CREAM, "longs", { glasses: "round", glassC: INK }), { her: true }),
  grown("The trainer", "The trainer", 70, 180, "#8d5a3c", "m", ["afrofade", "#15110f"], 0.4, PLAIN("polo", NAVY, WHITE, "track")),
  grown("The popcorn seller", "The popcorn seller", 68, 195, "#d5a27c", "h", ["messy", "#35231a"], 0.35, wear(["polo", "#a5533c", CREAM], ["longs", COAL, SAND], WALK, ["cap", "#a5533c", CREAM]), { beard: "shadow" }),
  grown("The net guy", "The net guy", 72, 200, "#6f442d", "e", ["bald", "#241812"], 0.65, PLAIN("ltee", "#69704a", SAND, "cargo"), { beard: "circle" }),
  // (The spares, spare.ts: people he meets once.)
  grown("The mail carrier", "The mail carrier", 66, 152, "#8d5a3c", "j", ["curly", "#35231a"], 0.45, PLAIN("polo", "#4a6a7a", CREAM, "shorts", { bag: "yes", bagC: BROWN }), { her: true }),
  grown("A window cleaner", "A window cleaner", 70, 165, "#c78d63", "k", ["messy", "#4f3322"], 0.2, PLAIN("tee", SLATE, WHITE, "cargo"), { beard: "stubble" }),
  grown("The night guard", "The night guard", 72, 232, "#5f3a26", "e", ["shaved", SALT], 0.75, PLAIN("zipped", INK, ASH, "longs"), { beard: "mustache", frame: "thick" }),
  grown("Woman at the laundry", "Woman at the laundry", 63, 150, "#d5a27c", "f", ["bigcurl", GRAY], 0.8, PLAIN("ltee", "#d98a7c", CREAM), { her: true }),
  grown("The dentist", "The dentist", 67, 140, "#603a26", "j", ["miniafro", "#241812"], 0.35, PLAIN("polo", "#4a6a5a", WHITE, "longs", { glasses: "round", glassC: INK }), { her: true }),
  grown("The baker", "The baker", 69, 208, "#d9a684", "r", ["bald", "#241812"], 0.65, PLAIN("tee", CREAM, SAND, "longs"), { beard: "beard", frame: "soft" }),
  grown("A delivery kid", "A delivery kid", 68, 135, "#a87450", "a", ["messy", "#15110f"], -0.7, PLAIN("hoodie", "#a5533c", CREAM), { frame: "lean" }),
  grown("The intern", "The intern", 70, 150, "#dcae8c", "o", ["sidepart", "#94693a"], -0.6, PLAIN("polo", NAVY, WHITE, "longs", { glasses: "round", glassC: BROWN }), { frame: "lean" }),
  grown("A cab driver", "A cab driver", 68, 195, "#8d5a3c", "h", ["straight", SALT, "back"], 0.7, PLAIN("jacket", BROWN, SAND), { beard: "circle" }),
  grown("Man at the hardware store", "Man at the hardware store", 73, 215, "#d08f62", "p", ["buzz", GRAY], 0.85, PLAIN("zipped", "#69704a", SAND, "longs", { glasses: "round", glassC: SLATE }), { beard: "mustache" }),
  grown("The floor sweeper", "The floor sweeper", 68, 170, "#a87450", "t", ["crew", GRAY], 0.8, PLAIN("tee", SLATE, WHITE, "cargo"), { beard: "stubble" }),
  grown("The anthem singer", "The anthem singer", 65, 142, "#6f442d", "f", ["longbraids", "#15110f"], 0.15, PLAIN("jacket", "#6a2f4a", CREAM, "longs"), { her: true }),
  grown("The groundskeeper", "The groundskeeper", 71, 200, "#d5a27c", "c", ["crew", SALT], 0.7, PLAIN("ltee", "#69704a", SAND, "cargo", { hat: "cap", hatA: BROWN, hatB: SAND }), { beard: "stubble" }),
  grown("The long snapper", "The long snapper", 74, 245, "#d9a684", "l", ["buzz", "#74502f"], 0.25, PLAIN("hoodie", INK, ASH, "track"), { beard: "beard", frame: "thick" }),
  grown("The new barber", "The new barber", 70, 180, "#8d5a3c", "j", ["afrofade", "#15110f"], 0.25, PLAIN("tee", INK, ASH, "longs", { chain: "gold" }), { beard: "circle" }),
  grown("The vet", "The vet", 66, 145, "#d9a684", "f", ["wavy", "#4f3322"], 0.45, PLAIN("polo", "#4a6a5a", WHITE, "longs", { glasses: "round", glassC: INK }), { her: true }),
  grown("A third grade teacher", "A third grade teacher", 65, 138, "#603a26", "j", ["longbraids", "#15110f"], 0.3, PLAIN("jacket", "#a5533c", CREAM, "longs"), { her: true }),
  grown("The tailor", "The tailor", 68, 155, "#dcae8c", "r", ["slick", SALT], 0.85, SUIT(SLATE, CREAM, { glasses: "round", glassC: BROWN }), { beard: "mustache" }),
  grown("The plumber", "The plumber", 71, 225, "#c78d63", "e", ["buzz", "#74502f"], 0.55, PLAIN("tee", SLATE, WHITE, "cargo"), { beard: "stubble", frame: "thick" }),
  grown("The hotel porter", "The hotel porter", 67, 142, "#a87450", "a", ["sidepart", "#15110f"], -0.3, PLAIN("jacket", "#6a2f4a", CREAM, "longs"), { frame: "lean" }),
  grown("The front desk", "The front desk", 66, 140, "#d08f62", "f", ["long", "#35231a"], 0.2, SUIT(NAVY, WHITE), { her: true }),
  grown("The night cook", "The night cook", 69, 215, "#6f442d", "e", ["shaved", "#77726c"], 0.65, PLAIN("tee", CREAM, SAND, "longs"), { beard: "beard", frame: "soft" }),
  grown("The mechanic", "The mechanic", 70, 195, "#d5a27c", "c", ["crew", "#35231a"], 0.45, PLAIN("zipped", COAL, ASH, "cargo"), { beard: "stubble" }),
  grown("Your neighbor", "Your neighbor", 64, 150, "#d9a684", "f", ["bigcurl", GRAY], 0.8, PLAIN("ltee", "#69704a", SAND), { her: true }),
  grown("The photographer", "The photographer", 69, 160, "#8d5a3c", "g", ["manbun", "#15110f"], 0.25, PLAIN("zipped", INK, ASH, "longs"), { beard: "shadow" }),
  grown("The eye doctor", "The eye doctor", 68, 165, "#d9a684", "k", ["straight", SALT, "back"], 0.75, SUIT("#4a6a7a", WHITE, { glasses: "round", glassC: SLATE })),
  grown("The pharmacist", "The pharmacist", 65, 140, "#a87450", "f", ["miniafro", "#241812"], 0.4, PLAIN("polo", WHITE, SLATE, "longs", { glasses: "round", glassC: INK }), { her: true }),
  grown("A mover", "A mover", 73, 240, "#5f3a26", "l", ["bald", "#241812"], 0.35, PLAIN("tee", NAVY, WHITE, "cargo"), { beard: "circle", frame: "thick" }),
  grown("The librarian", "The librarian", 64, 135, "#dcae8c", "f", ["wavy", GRAY], 0.9, PLAIN("jacket", BROWN, CREAM, "longs", { glasses: "round", glassC: BROWN }), { her: true }),
  grown("Parking attendant", "Parking attendant", 69, 185, "#603a26", "k", ["shaved", SALT], 0.7, PLAIN("jacket", "#a5533c", CREAM, "longs"), { beard: "mustache" }),
  grown("Woman with a hose", "Woman with a hose", 65, 150, "#d08f62", "f", ["messy", GRAY], 0.85, PLAIN("tee", "#d98a7c", CREAM, "shorts"), { her: true }),
  grown("Shoe repair man", "Shoe repair man", 67, 170, "#c78d63", "h", ["crew", GRAY], 0.95, PLAIN("polo", BROWN, SAND, "longs", { glasses: "round", glassC: SLATE }), { beard: "mustache" }),
  grown("The crossing guard", "The crossing guard", 64, 160, "#6f442d", "j", ["curly", GRAY], 0.85, PLAIN("jacket", "#d98a7c", WHITE, "longs"), { her: true }),
  grown("Man in line", "Man in line", 68, 190, "#d5a27c", "t", ["straight", SALT], 0.95, PLAIN("zipped", "#69704a", SAND), { frame: "soft" }),
  grown("Coffee shop kid", "Coffee shop kid", 67, 130, "#dcae8c", "o", ["messy", "#94693a"], -0.7, PLAIN("tee", "#4a6a5a", WHITE, "longs"), { frame: "lean" }),
  grown("The ticket taker", "The ticket taker", 70, 200, "#8d5a3c", "m", ["crew", SALT], 0.6, PLAIN("zipped", NAVY, CREAM, "longs"), { beard: "stubble" }),
  grown("The sleep coach", "The sleep coach", 69, 160, "#a87450", "p", ["sidepart", "#15110f"], 0.35, PLAIN("ltee", SLATE, CREAM, "track")),
  grown("Phone store guy", "Phone store guy", 69, 150, "#d9a684", "a", ["messy", "#35231a"], -0.4, PLAIN("polo", INK, ASH, "longs"), { frame: "lean" }),
  grown("The house painter", "The house painter", 70, 175, "#c78d63", "c", ["curly", "#74502f"], 0.4, PLAIN("tee", WHITE, SLATE, "cargo"), { beard: "stubble" }),
  grown("The new kid", "The new kid", 74, 185, "#8d5a3c", "a", ["miniafro", "#15110f"], -0.6, PLAIN("hoodie", NAVY, WHITE, "track"), { frame: "lean" }),
  grown("The equipment man", "The equipment man", 68, 200, "#c78d63", "t", ["bald", "#241812"], 0.75, PLAIN("polo", SLATE, WHITE, "cargo"), { beard: "mustache" }),
  grown("The team doctor", "The team doctor", 69, 160, "#d9a684", "k", ["sidepart", GRAY], 0.7, PLAIN("polo", NAVY, WHITE, "longs", { glasses: "round", glassC: INK })),
  grown("The media intern", "The media intern", 66, 135, "#a87450", "f", ["wavy", "#35231a"], -0.5, PLAIN("jacket", "#4a6a7a", CREAM, "longs"), { her: true }),
  grown("The old gate man", "The old gate man", 68, 175, "#603a26", "k", ["shaved", SALT], 1, PLAIN("jacket", BROWN, SAND, "longs"), { beard: "beard" }),
  grown("The massage therapist", "The massage therapist", 65, 150, "#d08f62", "f", ["bigcurl", "#4f3322"], 0.5, PLAIN("tee", SLATE, WHITE, "track"), { her: true }),
  grown("A man with his son", "A man with his son", 70, 195, "#6f442d", "e", ["crew", "#15110f"], 0.45, PLAIN("zipped", "#69704a", SAND, "longs"), { beard: "circle" }),
];
/** Two of them are people the story has already made. */
const SAME: Readonly<Record<string, TaleFace>> = { "The barber": BARBER, "Man in chair two": CHAIR, "The man": THE_MAN };
// ── whoever has a name and no face made by hand: one of his own from the heads, cuts and beards there are, by the name and by nothing else ──
type Job = "coach" | "gm" | "owner" | "voice" | "agent";
/** Youngest and oldest: 0 is about twenty-five, 1 is old. (Whoever runs a club or sells players is never drawn younger than thirty-five or so: half way.) */
const AGE: Readonly<Record<Job, readonly [number, number]>> = { coach: [0.3, 1], gm: [0.5, 0.95], owner: [0.55, 1], voice: [0.2, 0.8], agent: [0.5, 0.9] };
const DEEP = ["#5f3a26", "#603a26", "#6f442d", "#8d5a3c", "#a87450"], FAIR = ["#c78d63", "#d08f62", "#d5a27c", "#d9a684", "#dcae8c"];
const COATS = ["#27324f", "#3a3f49", "#4a4f5c", "#6a2f4a", "#4a6a7a", "#6d4a35", "#5d6673", "#20242c"];
/** What people are called without being named. */
const NO_NAME = /^(your |the |a |an )?(head |position )?coach$|^(your|the|a|an) /i;
const last = (name: string) => name.trim().split(/\s+/).at(-1)!.toLowerCase();
const isHer = (name: string) => HERS.has(name.replace(/^Coach /, "").split(" ")[0]!);
const named = new Map<string, TaleFace>();
export function faceByName(name: string, job: Job): TaleFace {
  const her = isHer(name), key = `${job}|${her}|${last(name)}`, had = named.get(key);
  if (had) return had;
  // (The head goes by the name alone: the same person in another job is still the same person. The number: with it no two names the game gives look alike.)
  const r = makeRng(mixSeed(1109, `face-${her ? "her" : "him"}-${last(name)}`)), pick = <T,>(xs: readonly T[]) => xs[r.int(xs.length)]!;
  const deep = r.next() < 0.5, u = r.next(), skin = pick(deep ? DEEP : FAIR), head = pick(her ? ["f", "j", "h", "f"] : deep ? ["b", "e", "g", "h", "k", "m", "p"] : ["a", "c", "e", "h", "k", "l", "o", "p", "r", "t"]);
  const style = pick(her ? (deep ? ["long", "bigcurl", "longbraids", "miniafro", "curly"] : ["long", "bigcurl", "wavy", "straight", "curly"]) : deep ? ["bald", "buzz", "crew", "shaved", "afrofade", "twistfade", "miniafro"] : ["sidepart", "crew", "buzz", "messy", "slick", "straight", "bald"]);
  const [from, to] = AGE[job], age = from + (to - from) * u, own = deep ? "#15110f" : pick(["#35231a", "#4f3322", "#74502f", "#8a4526"]);
  const tone = age > 0.8 ? SALT : age > 0.5 ? pick([GRAY, GRAY, own]) : own, beard = her ? "none" : pick(["none", "none", "mustache", "circle", "stubble", "shadow", "beard"]);
  const build = pick(her ? (["slight", "soft", "natural"] as const) : (["natural", "thick", "lean", "soft"] as const)), glass = r.next() < 0.35 ? { glasses: "round" as const, glassC: pick([INK, BROWN, SLATE]) } : {};
  const usual = job === "coach" ? wear([pick(["polo", "zipped", "ltee"] as const), TEAM, CREAM], pick([["longs", SAND, BROWN], ["track", INK, ASH], ["longs", INK, ASH]] as const) as [Outfit["low"], string, string], LIGHT, r.next() < 0.25 ? ["cap", TEAM, CREAM] : bare, glass) : SUIT(pick(COATS), pick([WHITE, CREAM]), glass);
  const f: TaleFace = { id: `named-${job}-${her ? "her" : "him"}-${last(name)}`, name, ht: Math.round((her ? 64 : 69) + r.next() * (her ? 5 : 7)), wt: Math.round((her ? 135 : 175) + r.next() * (her ? 30 : 55)), num: "",
    look: born({ skin, head, frame: build, face: { ...(her ? HERS_FACE : {}), age, fold: Math.max(0, age - 0.25), bags: Math.max(0, age - 0.4) * r.next() * 1.4, smile: -0.2 + r.next() * 0.5, lids: r.next() * 0.35, nose: -0.3 + r.next() * 0.6, jaw: (her ? -0.4 : -0.15) + r.next() * 0.4 }, hair: style === "straight" && !her ? ["straight", tone, "back"] : [style, tone], beard: [beard, tone], brow: [her ? 5 : pick([3, 4, 6, 8, 9]), tone === SALT ? GRAY : tone], eye: pick(deep ? ["#2a1509", "#4a2a16"] : ["#4a6a7a", "#4a2a16", "#2a1509"]), ...(her ? { shape: HERS_SHAPE } : {}) }),
    wear: { usual } };
  named.set(key, f);
  return f;
}
/** Those a story has made by hand, by their last name: whoever is called that anywhere is that one. */
const MADE = new Map([...ROOKIE_STAFF, ...PLAYERS, ...UNIFORMED.filter((f) => !/^(A|The) /.test(f.name)), DUNN].map((f) => [last(f.name), f]));
const BY_ID = new Map([...UNIFORMED, ...EXTRAS].map((f) => [f.id, f]));

export const OTHERS: readonly TaleFace[] = [...COACHES, DUNN, SCOUT, NOTEBOOK_HER, NOTEBOOK_HIM, LAMP, PRUITT, TULL, TRE, kid(false), kid(true), ...PLAYERS, ...ROOKIE_STAFF, ...CALL_PEOPLE, ...UNIFORMED, ...EXTRAS, ...Object.values(AGENT_FACES)];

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
  // (On his team, so in its shirt.)
  if (name === TEAM_KID.name) return { ...uniform(TEAM_KID), mate: true };
  if (football && id === "friend") return uniform(faceOf("manny")!);
  if (id === "tull") return uniform(TULL);
  if (id === "tre") return uniform(TRE);
  if (PLAYERS.some((x) => x.id === id)) return uniform(PLAYERS.find((x) => x.id === id)!);
  const staff = ROOKIE_STAFF.find((x) => x.id === id);
  if (staff) return as(staff, staff.wear["usual"], false);
  const call = football ? CALL_PEOPLE.find((x) => x.id === id) : undefined;
  if (call) return as(call, call.wear["usual"], false);
  if (football && (id === "agent" || id === "Your agent")) {
    const seed = (save.world as { seed?: number } | undefined)?.seed ?? save.seed;
    const f = AGENT_FACES[AGENTS.find((a) => castName(seed, "agent", a.id) === (id === "agent" ? name : save.tale?.people["agent"]?.name))?.id ?? "steady"]!;
    return as(f, f.wear["usual"], false);
  }
  if (id === "bell" || id === "tay" || id === "dez" || id === "nickel" || id === "dell") return uniform(faceOf(id)!);
  // Everybody with no other place here.
  const extra = BY_ID.get(id) ?? SAME[id];
  if (extra) return UNIFORMED.includes(extra) ? uniform(extra) : as(extra, extra.wear["usual"], false);
  if (id === "gm" || id === "owner" || id === "voice" || (id === "agent" && !football)) {
    const f = faceOf(name) ?? (id === "voice" && /quade/i.test(name) ? BY_ID.get("quade")! : faceByName(name || id, id));
    return as(f, f.wear["usual"], false);
  }
  // Family.
  if (id === "parent" || /^(mom|dad)$/i.test(id)) {
    const f = parentFace({ look: p.look, ht: p.body.ht }, /dad/i.test(id === "parent" ? name : id) ? "dad" : "mom", save.seed);
    return as(f, f.wear["usual"], false);
  }
  if (id === "friend.mom") return as(faceOf("reyes")!, undefined, false);
  // People of the town and the papers.
  // (Once she is on a team she is grown: nba/tale/roster.ts puts her on the floor.)
  if (id === "junie" && (save.world as { tale?: { chair?: { jn?: unknown } } } | undefined)?.tale?.chair?.jn) return uniform(faceOf("junie-grown")!);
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
    const stage = id === "coach.hs" ? 0 : id === "promiser" ? 1 : !at || at === "hs" ? 0 : at === "college" || at === "predraft" ? 1 : 2;
    // (Said without a name, it is the one he has now: by name as everywhere else. A career that doesn't know it: one of the three, by its seed.)
    const his = stage === 0 ? save.story?.cast["hsCoach"] : ((save.tale?.notes?.["base.coach"] as string | undefined) ?? save.story?.cast["coach"]);
    const called = NO_NAME.test(name) || !name ? his : name, hand = called && (faceOf(called) ?? MADE.get(last(called)));
    const f = hand || (called ? faceByName(called, "coach") : COACHES[(Math.abs(mixSeed(save.seed, "tale-coach")) + stage) % COACHES.length]!);
    const on = f.wear["usual"]!, usual = { ...on, topA: on.topA === TEAM ? team : on.topA, hatA: on.hatA === TEAM ? team : on.hatA };
    return as({ ...f, wear: { usual } }, usual, true);
  }
  // (A teammate of the old scenes who has a face in the new ones.)
  const mate_ = /^(teammate|mentor|rookie|friend|rival):/.test(id) ? MADE.get(last(name)) : undefined;
  if (mate_?.num) return uniform(mate_);
  const known = faceOf(id) ?? faceOf(name);
  return known ? as(known) : null;
}
