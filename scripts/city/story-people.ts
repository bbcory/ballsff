/**
 * City — the story's people who aren't already on the street (STORY-CHAPTER-1.md and 2): made up, nobody's likeness, data only. Lou, Junie
 * small, Dad, Coach Amos, the barber and the chairs are on the street (people.ts, crowd-full.ts); Marcus Bell is in two.ts.
 * A scene takes one, puts them where it happens and builds them with `person` / `alive` (full.ts).
 */
import { wear, type FullPerson } from "./people";

const [CORAL, CREAM, BRICK, TEAL, SEA] = ["#e8735a", "#f3e6cc", "#a5533c", "#1f8f95", "#8fd0cc"];
const [NAVY, DENIM, SAND, SLATE, INK, WHITE, SUN, OLIVE, PLUM, BROWN] = ["#27324f", "#4a6f9e", "#d8c39a", "#5d6673", "#20242c", "#f4f4f0", "#f0b84a", "#69704a", "#6b4a75", "#6d4a35"];

const TAY = wear(["hoodie", PLUM, CREAM], ["cargo", SLATE, INK], ["hightop", CREAM, PLUM, WHITE], ["beanie", INK, PLUM]);
const JUNIE_GROWN = wear(["tank", CORAL, CREAM], ["shorts", TEAL, CREAM], ["hightop", CORAL, WHITE, WHITE], ["none", CORAL, CREAM], { number: true, band: "thin", bandC: CREAM, socks: "high", sockC: WHITE });
const DEZ = wear(["tee", SLATE, CREAM], ["joggers", INK, SLATE], ["court", CREAM, SLATE, SAND], ["none", SLATE, CREAM], { wrist: "right", wristC: CREAM });
const SUNNY = wear(["tank", SUN, TEAL], ["shorts", TEAL, SUN], ["runner", WHITE, SUN, WHITE], ["wrap", TEAL, SUN], { wrist: "both", wristC: TEAL });
const RENNER = wear(["polo", NAVY, WHITE], ["longs", SAND, BROWN], ["court", WHITE, NAVY, SAND], ["none", NAVY, WHITE]);
const VANCE = wear(["zipped", TEAL, CREAM], ["longs", INK, TEAL], ["court", BROWN, CREAM, SAND], ["none", TEAL, CREAM], { glasses: "round", glassC: SUN });
const PIKE = wear(["polo", CREAM, OLIVE], ["longs", SLATE, INK], ["court", INK, SLATE, SLATE], ["none", OLIVE, CREAM], { glasses: "square", glassC: SLATE });

const who = (id: string, name: string, doing: string, age: number, size: number, look: FullPerson["look"], o: FullPerson["day"], more: Partial<FullPerson> = {}): FullPerson =>
  ({ id: "story-" + id, name, age, doing, story: "Of the career story.", size, look, day: o, night: o, pose: "i_tall", holds: null, ...more });

export const STORY_PEOPLE: readonly FullPerson[] = [
  who("tay", "Tay", "Says the true thing", 18, 0.93, { skin: "#b9805a", build: { shoulders: 0.9, chest: 0.9, waist: 0.96, arms: 0.9, legs: 0.96, neck: 0.92 },
    hero: { head: "q", face: { brow: -0.4, smile: 0.35, nose: -0.2 }, frame: "soft", flesh: { belly: 0 }, hair: { style: "wavy", color: "#35231a" }, beard: { style: "none", color: "#35231a" }, brow: { style: 7, color: "#35231a" }, eye: "#4a2a16", marks: { freckles: 0.3 } } },
    TAY, { tilt: [0, 0.1, 0.15], head: 1.08 }),
  // Junie at twenty: the same skin, braids, eyes and freckles as at eleven, a longer face.
  who("junie", "Junie", "Holds the gate", 20, 0.97, { skin: "#a87450", build: { shoulders: 0.9, chest: 0.9, waist: 0.9, arms: 0.95, legs: 1, neck: 0.9 },
    hero: { head: "a", face: { eyes: 0.3, open: 0.2, jaw: -0.2, brow: -0.6, nose: -0.4, nlen: -0.2, lips: -0.3, smile: 0.25 }, frame: "lean", flesh: { guns: 0.1 }, hair: { style: "longbraids", color: "#241812" }, beard: { style: "none", color: "#241812" }, brow: { style: 7, color: "#35231a" }, eye: "#7a4a1e", marks: { freckles: 0.6 } } },
    JUNIE_GROWN, { holds: "ball", head: 1.06, hands: 0.88, feet: 0.92 }),
  who("dez", "Dez Hollis", "Has seen it before", 34, 1.04, { skin: "#54301f", build: { shoulders: 1.06, chest: 1.06, waist: 1.04, arms: 1.04, legs: 1.02, neck: 1.08 },
    hero: { head: "r", face: { age: 0.5, lids: 0.4, jaw: 0.3, smile: 0.05 }, frame: "soft", flesh: { belly: 0.1 }, hair: { style: "bald", color: "#15110f" }, beard: { style: "beard", color: "#8a857e" }, brow: { style: 6, color: "#241812" }, eye: "#2a1509", marks: {} } },
    DEZ),
  who("sunny", "Sunny", "Talks the whole time", 23, 0.95, { skin: "#dca880", build: { shoulders: 0.96, chest: 0.94, waist: 0.92, arms: 0.96, legs: 0.98, neck: 0.96 },
    hero: { head: "n", face: { smile: 0.9, mouth: 0.4, brow: -0.6, nlen: 0.3 }, frame: "lean", flesh: { belly: -0.3 }, hair: { style: "curly", color: "#b58a4a" }, beard: { style: "mustache", color: "#8d6a35" }, brow: { style: 5, color: "#8d6a35" }, eye: "#4a7a8c", marks: {} } },
    SUNNY, { laughs: true, tilt: [-0.05, -0.1, -0.15] }),
  who("renner", "Coach Renner", "Stops the tape", 52, 1.01, { skin: "#f0c6a6", build: { shoulders: 1, chest: 1.02, waist: 1.06, arms: 0.98, legs: 0.98, neck: 1.04 },
    hero: { head: "p", face: { age: 0.7, smile: -0.4, brow: 0.5, jaw: 0.4, fold: 0.4 }, frame: "soft", flesh: { belly: 0.25 }, hair: { style: "straight", color: "#8d8880" }, beard: { style: "none", color: "#77726c" }, brow: { style: 8, color: "#66615a" }, eye: "#4a6f9e", marks: {} } },
    RENNER, { pose: "i_hips" }),
  who("vance", "Vance", "Already on the other line", 41, 0.98, { skin: "#8d5a3c", build: { shoulders: 0.94, chest: 0.94, waist: 1, arms: 0.9, legs: 0.98, neck: 0.98 },
    hero: { head: "h", face: { smile: 0.7, brow: -0.8, cheeks: 0.3, mouth: 0.3 }, frame: "soft", flesh: { belly: 0.2 }, hair: { style: "sponge", color: "#15110f" }, beard: { style: "stubble", color: "#15110f" }, brow: { style: 6, color: "#15110f" }, eye: "#35231a", marks: {} } },
    VANCE, { tilt: [-0.08, 0.12, 0.2] }),
  who("pike", "Pike", "Writes it down", 47, 0.94, { skin: "#e2b391", build: { shoulders: 0.9, chest: 0.88, waist: 0.92, arms: 0.88, legs: 0.98, neck: 0.92 },
    hero: { head: "a", face: { age: 0.6, smile: -0.1, lids: 0.3, nlen: 0.2 }, frame: "lean", flesh: { belly: -0.1, guns: -0.4 }, hair: { style: "wavy", color: "#55504a" }, beard: { style: "none", color: "#55504a" }, brow: { style: 6, color: "#55504a" }, eye: "#4a7a8c", marks: {} } },
    PIKE),
];
