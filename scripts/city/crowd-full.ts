/**
 * City — more of Coral Street's people, made in full as the grandmother with the dog is (people.ts NEAR): three at the shop windows you walk past,
 * the busker, somebody at the fence, and five at the court in place of eight plain ones who stood in one clump in the same white and navy. corner-scene.ts gives each a place
 * (MORE_AT), corner.ts makes them with the others.
 */
import { HERS, wear, type FullPerson } from "./people";

const [CORAL, CREAM, BRICK, TEAL, SEA] = ["#e8735a", "#f3e6cc", "#a5533c", "#1f8f95", "#8fd0cc"];
const [NAVY, DENIM, SAND, SLATE, INK, WHITE, SUN, OLIVE, ROSE, BROWN] = ["#27324f", "#4a6f9e", "#d8c39a", "#5d6673", "#20242c", "#f4f4f0", "#f0b84a", "#69704a", "#e7a79a", "#6d4a35"];

const KID = wear(["tee", SUN, BRICK], ["shorts", NAVY, SUN], ["hightop", BRICK, WHITE, WHITE], ["capback", NAVY, SUN], { topP: "block", front: "bolt", printC: NAVY, socks: "high", sockC: WHITE, wrist: "left", wristC: CORAL });
const WINDOW = wear(["ltee", OLIVE, SAND], ["cargo", SLATE, INK], ["boots", SAND, BROWN, INK], ["beanie", BRICK, CREAM]);
const SHOPPER = wear(["tee", ROSE, CREAM], ["jeans", DENIM, SAND], ["runner", WHITE, ROSE, WHITE], ["bucket", CREAM, ROSE], { glasses: "shades", glassC: INK, topX: "checks", bag: "yes", bagC: TEAL });
const PASSER = wear(["tank", CORAL, CREAM], ["shorts", INK, CORAL], ["hightop", WHITE, CORAL, SAND], ["none", CORAL, CREAM], { number: true, band: "thin", bandC: CREAM, socks: "high", sockC: WHITE });
const CATCHER = wear(["tee", TEAL, SEA], ["shorts", SLATE, TEAL], ["hightop", TEAL, CREAM, WHITE], ["none", TEAL, SEA], { wrist: "both", wristC: SEA });
const LEANER = wear(["hoodie", OLIVE, CREAM], ["joggers", SAND, OLIVE], ["court", CREAM, OLIVE, SAND], ["phones", CREAM, OLIVE], { topX: "split", bag: "yes", bagC: BRICK, front: "wave", printC: CREAM });
const BARBER = wear(["jacket", WHITE, WHITE], ["longs", SLATE, INK], ["court", INK, WHITE, WHITE], ["none", NAVY, WHITE], { glasses: "square", glassC: INK });
const CLIENT = wear(["tee", SAND, BROWN], ["jeans", DENIM, SAND], ["runner", WHITE, DENIM, WHITE], ["none", SAND, BROWN]);
// The two who are always in the other chairs: one for you (the town's coral and teal, on their sleeve), one never (grey, buttoned up).
const CHEERS = wear(["vest", CORAL, TEAL], ["track", TEAL, CORAL], ["runner", WHITE, CORAL, TEAL], ["cap", TEAL, CORAL], { wrist: "both", wristC: CORAL });
const NEVER = wear(["zipped", SLATE, INK], ["longs", INK, SLATE], ["court", BROWN, INK, SAND], ["none", SLATE, INK], { glasses: "square", glassC: INK });
const TURNED = wear(["tank", CREAM, BRICK], ["longs", BRICK, CREAM], ["hightop", BRICK, CREAM, SAND], ["wrap", TEAL, CREAM], { chain: "gold" });
const BUSKER = wear(["ltee", CREAM, OLIVE], ["jeans", SLATE, SAND], ["boots", BROWN, INK, SAND], ["bandana", BRICK, CREAM], { glasses: "round", glassC: BROWN, topX: "plaid", chain: "silver" });
const HOOPER = wear(["tank", NAVY, SUN], ["shorts", SUN, NAVY], ["hightop", SUN, NAVY, WHITE], ["none", SUN, NAVY], { number: true, wrist: "right", wristC: SUN });
const BENCH = wear(["zipped", SEA, TEAL], ["track", NAVY, SEA], ["runner", CORAL, WHITE, WHITE], ["cap", SEA, NAVY]);

/** What each wears by night: the same, a top with sleeves over it. */
const over = (o: FullPerson["day"], a: string, b: string): FullPerson["day"] => ({ ...o, top: "zipped", topA: a, topB: b });
const who = (id: string, name: string, doing: string, age: number, size: number, look: FullPerson["look"], day: FullPerson["day"], night: FullPerson["day"], more: Partial<FullPerson> = {}): FullPerson =>
  ({ id, name, age, doing, story: "Somebody of Coral Street.", size, look, day, night, pose: "i_tall", holds: null, ...more });

export const MORE: readonly FullPerson[] = [
  who("city-kid", "A boy", "Wants those shoes", 14, 0.68, { skin: "#c48a62", build: { shoulders: 0.84, chest: 0.88, waist: 0.96, arms: 0.9, legs: 0.94, neck: 0.85 },
    hero: { head: "q", face: { brow: -0.8, chin: -0.1, cheeks: 0.1, nose: -0.4 }, frame: "lean", flesh: { belly: -0.3 }, hair: { style: "curly", color: "#35231a" }, beard: { style: "none", color: "#35231a" }, brow: { style: 7, color: "#35231a" }, eye: "#4a2a16", marks: { freckles: 0.4 } } },
    KID, over(KID, BRICK, SUN), { head: 1.26, tilt: [-0.12, 0, 0], arms: ["pocket", "side"] }),
  who("city-looker", "A man", "Comes every day", 33, 0.98, { skin: "#54301f", build: { shoulders: 1.04, chest: 1, waist: 0.98, arms: 1, legs: 1, neck: 1 },
    hero: { head: "r", face: { jaw: 0.3, nlen: 0.2 }, frame: "lean", flesh: { belly: 0 }, hair: { style: "twists", color: "#15110f" }, beard: { style: "beard", color: "#15110f" }, brow: { style: 6, color: "#15110f" }, eye: "#2a1509", marks: {} } },
    WINDOW, over(WINDOW, SLATE, SAND)),
  who("city-shopper", "A woman", "Makes up her mind", 29, 0.91, { skin: "#e2b391", build: HERS.build,
    hero: { head: "a", face: { ...HERS.face, smile: 0.2 }, frame: "lean", flesh: { seat: 0.35, guns: -0.6 }, hair: { style: "rowbun", color: "#8a4526" }, beard: { style: "none", color: "#8a4526" }, brow: { style: 3, color: "#6d3a22" }, eye: "#4a7a8c", marks: { blush: 0.4, freckles: 1 } } },
    SHOPPER, over(SHOPPER, CORAL, CREAM), { holds: "bag", arms: ["side", "hip"], lips: "#b8404a", head: 1.1, hands: 0.8, feet: 0.84, close: 0.07, earrings: SUN }),
  who("city-passer", "A man", "Has the ball", 24, 1.03, { skin: "#8d5a3c", build: { shoulders: 1.05, chest: 1, waist: 0.94, arms: 1.02, legs: 1.02, neck: 1 },
    hero: { head: "h", face: { chin: 0.2 }, frame: "lean", flesh: { belly: -0.3 }, hair: { style: "dreads", color: "#15110f" }, beard: { style: "stubble", color: "#15110f" }, brow: { style: 8, color: "#15110f" }, eye: "#2a1509", marks: {} } },
    PASSER, over(PASSER, CORAL, INK), { holds: "pass" }),
  who("city-catcher", "A woman", "Calls for it", 22, 0.96, { skin: "#b9805a", build: { ...HERS.build, shoulders: 0.86, legs: 0.94 },
    hero: { head: "a", face: { ...HERS.face, smile: 0.5 }, frame: "lean", flesh: { guns: -0.2 }, hair: { style: "cornrows", color: "#241812" }, beard: { style: "none", color: "#241812" }, brow: { style: 7, color: "#241812" }, eye: "#4a2a16", marks: {} } },
    CATCHER, over(CATCHER, TEAL, SEA), { head: 1.08, hands: 0.85, feet: 0.9, reach: [[0.08, 0.68, 0.27], [-0.08, 0.68, 0.27]] }),
  who("city-leaner", "A man", "Waits for next", 27, 1.11, { skin: "#dca880", build: { shoulders: 0.88, chest: 0.84, waist: 0.82, arms: 0.84, legs: 0.94, neck: 0.86 },
    hero: { head: "n", face: { smile: 0.4, jaw: 0.4, chin: 0.1 }, frame: "lean", flesh: { belly: -0.3 }, hair: { style: "curly", color: "#b58a4a" }, beard: { style: "none", color: "#6d4a35" }, brow: { style: 5, color: "#6d4a35" }, eye: "#4a7a8c", marks: {} } },
    LEANER, over(LEANER, SUN, INK), { tilt: [-0.14, 0.1, -0.2], bow: -0.05, holds: "phone", arms: ["pocket", "side"] }),
  who("city-turned", "A big man", "Tells them how", 36, 1.05, { skin: "#6e432d", build: { shoulders: 1.1, chest: 1.12, waist: 1.14, arms: 1.1, legs: 1.02, neck: 1.1 },
    hero: { head: "p", face: { jaw: 0.4, cheeks: 0.3 }, frame: "soft", flesh: { belly: 0.45 }, hair: { style: "bald", color: "#15110f" }, beard: { style: "beard", color: "#241812" }, brow: { style: 6, color: "#15110f" }, eye: "#2a1509", marks: {} } },
    TURNED, over(TURNED, BRICK, CREAM), { reach: [[0.2, 0.62, 0.2], null], laughs: true }),
  who("city-sitter", "A girl", "Ties nothing, watches", 17, 0.9, { skin: "#f0c6a6", build: { ...HERS.build, shoulders: 0.82 },
    hero: { head: "a", face: { ...HERS.face }, frame: "lean", flesh: { guns: -0.4 }, hair: { style: "long", color: "#8d3a22" }, beard: { style: "none", color: "#8d3a22" }, brow: { style: 7, color: "#6d4a35" }, eye: "#4a6f9e", marks: { freckles: 0.6 } } },
    BENCH, over(BENCH, NAVY, SEA), { head: 1.1, hands: 0.8, feet: 0.86, pose: "b_sit", pack: "nba-offball" }),
  who("city-busker", "The busker", "Takes requests", 58, 1.06, { skin: "#a9714c", build: { shoulders: 0.9, chest: 0.86, waist: 0.86, arms: 0.9, legs: 0.96, neck: 0.95 },
    hero: { head: "p", face: { age: 0.8, fold: 0.5, smile: 0.4 }, frame: "lean", flesh: { belly: 0.15 }, hair: { style: "wavy", color: "#c9c6c0" }, beard: { style: "beard", color: "#c9c6c0" }, brow: { style: 6, color: "#77726c" }, eye: "#4a2a16", marks: { rough: 0.5 } } },
    BUSKER, over(BUSKER, OLIVE, CREAM), { arms: ["hip", "pocket"] }),
  who("city-hooper", "A young man", "Has been waiting a while", 19, 1.02, { skin: "#754a31", build: { shoulders: 0.98, chest: 0.94, waist: 0.9, arms: 0.96, legs: 1.04, neck: 0.96 },
    hero: { head: "n", face: { chin: 0.1, smile: -0.1 }, frame: "lean", flesh: { belly: -0.4 }, hair: { style: "sponge", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 8, color: "#15110f" }, eye: "#2a1509", marks: {} } },
    HOOPER, over(HOOPER, NAVY, SUN), { tilt: [0.05, -0.08, 0.3] }),
  // FRESH CUTS: the barber, and somebody in the middle chair under the cape.
  who("city-barber", "The barber", "Talks while he cuts", 44, 1.01, { skin: "#8d5a3c", build: { shoulders: 1, chest: 1, waist: 1.04, arms: 1, legs: 0.98, neck: 1.02 },
    hero: { head: "h", face: { age: 0.5, smile: 0.3 }, frame: "soft", flesh: { belly: 0.2 }, hair: { style: "sponge", color: "#15110f" }, beard: { style: "beard", color: "#15110f" }, brow: { style: 6, color: "#15110f" }, eye: "#2a1509", marks: {} } },
    BARBER, BARBER, { skirt: { color: WHITE, low: 0.34 }, reach: [[0.1, 0.7, 0.3], [-0.06, 0.74, 0.3]], tilt: [-0.1, 0, 0] }),
  who("city-client", "In the chair", "Holds very still", 31, 0.96, { skin: "#c48a62", build: { shoulders: 0.94, chest: 0.94, waist: 0.96, arms: 0.92, legs: 0.98, neck: 0.95 },
    hero: { head: "n", face: { brow: -0.3 }, frame: "lean", flesh: { belly: 0 }, hair: { style: "curly", color: "#35231a" }, beard: { style: "stubble", color: "#35231a" }, brow: { style: 8, color: "#35231a" }, eye: "#4a2a16", marks: {} } },
    CLIENT, CLIENT, { pose: "b_sit", pack: "nba-offball", apron: WHITE }),
  who("city-chair1", "First chair", "Was at every game", 63, 0.9, { skin: "#a9714c", build: { shoulders: 1.08, chest: 1.14, waist: 1.3, arms: 0.98, legs: 0.96, neck: 1.04 },
    hero: { head: "r", face: { age: 0.8, smile: 0.8, cheeks: 0.4, brow: -0.3 }, frame: "soft", flesh: { belly: 0.95 }, hair: { style: "curly", color: "#c9c6c0" }, beard: { style: "mustache", color: "#d9d6d0" }, brow: { style: 6, color: "#c9c6c0" }, eye: "#4a2a16", marks: {} } },
    CHEERS, CHEERS, { pose: "b_sit", pack: "nba-offball", laughs: true, holds: "cup" }),
  who("city-chair3", "Third chair", "Has seen better", 58, 1, { skin: "#dca880", build: { shoulders: 0.94, chest: 0.9, waist: 0.92, arms: 0.9, legs: 1.02, neck: 0.94 },
    hero: { head: "p", face: { age: 0.7, smile: -0.8, brow: 0.7, fold: 0.5 }, frame: "lean", flesh: { belly: -0.2 }, hair: { style: "straight", color: "#77726c" }, beard: { style: "stubble", color: "#77726c" }, brow: { style: 8, color: "#55504a" }, eye: "#4a7a8c", marks: {} } },
    NEVER, NEVER, { pose: "b_sit", pack: "nba-offball", tilt: [0.08, -0.12, 0.06] }),
];

/** Where each stands: x, y, z and which way they face (0 = toward +z). */
export const MORE_AT: Record<string, [number, number, number, number]> = {
  // Two at THE SHOE WALL's window, one at DRIP SHOP's.
  "city-kid": [-20.6, 0.5, -8.6, -Math.PI / 2],
  "city-looker": [-20.9, 0.5, -11.4, -Math.PI / 2 + 0.3],
  "city-shopper": [-21.2, 0.5, -33.4, -Math.PI / 2 - 0.2],
  // The court: a pass in the air between two, one with his back to the fence, one turned to the street, one on the bench.
  "city-passer": [20.2, 0.5, -58, 0.12],
  "city-catcher": [21.4, 0.5, -48.5, Math.PI + 0.15],
  "city-leaner": [15.4, 0.5, -61.5, -Math.PI / 2 + 0.35],
  "city-turned": [17.4, 0.5, -44.8, -Math.PI / 2 - 0.5],
  "city-sitter": [28.2, 0.5, -37.6, -Math.PI / 2],
  // The busker by the guitar case, and somebody at the fence who looks across the street.
  "city-busker": [-15, 0.5, -60.7, 0.2],
  "city-hooper": [14.2, 0.5, -44, -Math.PI / 2 + 0.2],
  // (The client's height is the chair's seat.)
  "city-barber": [-28.5, 0.5, -51.4, Math.PI / 2 - 0.3],
  "city-client": [-27.1, 2.75, -50.65, Math.PI / 2],
  "city-chair1": [-27.1, 2.75, -45.9, Math.PI / 2 + 0.25],
  "city-chair3": [-27.1, 2.75, -55.4, Math.PI / 2 - 0.25],
};
