/**
 * The two the story turns on (STORY-FIRST-PIECE.md, STORY-FIRST-PIECE-FOOTBALL.md), for a sheet on paper: Marcus Bell, the rival, and Manny Reyes,
 * the best friend. Made up, both of them. In the game their names come from the career's seed, so these faces are for "this kind of man".
 */
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import { type FullPerson, wear } from "./people";

type Hero = NonNullable<LookPatch["hero"]>;
export interface Beat {
  p: FullPerson;
  /** Over the picture, and what the piece says at that moment. */
  title: string;
  line: string;
}
const [INK, CREAM, WHITE, PLUM, BRICK, SUN, CORAL, DENIM, ASH, COAL] = ["#20242c", "#f3e6cc", "#f4f4f0", "#4b2142", "#7d332c", "#f0b84a", "#e8735a", "#4a6f9e", "#8b919c", "#3a3f49"];

/** Narrow and hard: everything on this face has been worked for. Rows that take an hour, a cut brow, tired eyes, a mouth that gives nothing away. */
const bell: Hero = {
  head: "i", face: { headw: -0.2, cheeks: 0.15, bones: 0.15, jaw: -0.35, chin: -0.25, nose: -0.35, nlen: -0.35, bridge: -0.2, brow: -0.1, age: -0.35, bags: 0.1, lids: 0.2, lips: -0.1, smile: -0.35, eyes: 0.15, heft: 0, ears: 0.1 }, frame: "wiry",
  hair: { style: "cornrows", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 0, color: "#15110f", cut: "one" }, eye: "#2a1509", marks: { rough: 0.1 },
};
/** Round and quick: big eyes, thick brows that never stay put, ears that stick out, a wide mouth, hair he has given up on. */
const manny: Hero = {
  head: "j", face: { headw: 0.1, cheeks: 0.1, headl: 0.3, jaw: 0.05, eyes: 0.25, open: 0.3, gap: 0.2, nball: 0.5, nose: 0.15, mouth: 0.6, lips: 0.2, smile: 0.4, ears: 1, earsz: 0.45, brow: -0.5, chin: 0.1 }, frame: "natural",
  hair: { style: "curlfringe", color: "#241812" }, beard: { style: "shadow", color: "#241812" }, brow: { style: 8, color: "#241812" }, eye: "#4a2a16", marks: { freckles: 0.35, blush: 0.4 },
};
const with_ = (h: Hero, face: Record<string, number>): Hero => ({ ...h, face: { ...h.face, ...face } });

const HOODIE = wear(["hoodie", ASH, COAL], ["joggers", INK, ASH], ["runner", "#d9d6cc", PLUM, WHITE], ["none", ASH, COAL]);
const SUNDAY = wear(["tee", ASH, COAL], ["shorts", INK, ASH], ["runner", "#d9d6cc", PLUM, WHITE], ["none", ASH, COAL], { socks: "high", sockC: WHITE, wrist: "right", wristC: PLUM });
const LOUD = wear(["tee", SUN, CORAL], ["jeans", DENIM, SUN], ["hightop", CORAL, WHITE, WHITE], ["none", SUN, CORAL], { front: "smile", printC: CORAL });
const CLEATS = wear(["tee", SUN, CORAL], ["jeans", DENIM, SUN], ["runner", WHITE, BRICK, WHITE], ["none", SUN, CORAL]);
const BB = { body: PLUM, edge: CREAM, num: "43" };
const FB = { body: BRICK, edge: "#a9d6ea", num: "27", pants: CREAM };

const b = (id: string, hero: Hero, more: Partial<FullPerson>): FullPerson => ({
  id: `two-bell-${id}`, name: "Marcus Bell", age: 17, doing: "Counts his shots", story: "The rival", size: 0.95,
  look: { skin: "#6f442d", build: { shoulders: 0.95, chest: 0.9, waist: 0.88, arms: 0.88, legs: 0.92, neck: 0.95 }, hero }, day: HOODIE, night: HOODIE, pose: "i_tall", holds: null, hands: 0.88, ...more,
});
const m = (id: string, hero: Hero, more: Partial<FullPerson>): FullPerson => ({
  id: `two-manny-${id}`, name: "Manny Reyes", age: 17, doing: "Narrates his catches", story: "The best friend", size: 0.94,
  look: { skin: "#c78d63", build: { shoulders: 0.96, chest: 0.96, waist: 0.98, arms: 0.93, legs: 0.96, neck: 0.95 }, hero }, day: LOUD, night: LOUD, pose: "i_tall", holds: null, head: 1.05, ...more,
});
/** Street, uniform as one meets him, best day, worst day. The faces are the last three. */
export const BELL: readonly Beat[] = [
  { title: "As you meet him", line: "\"Four lines. I counted.\"", p: b("meet", bell, { uniform: BB, holds: "ball", mood: { slant: 0.3, up: -0.2, look: [0.45, 0], open: 0.84 }, tilt: [0.1, 0, 0] }) },
  { title: "Street clothes", line: "Top row. Hood up.", p: b("street", bell, { hood: ASH, close: 0.05, mood: { up: 0.1, look: [0.5, 0], open: 0.9 }, tilt: [0, 0.1, 0] }) },
  { title: "His best day", line: "\"Sundays. Seven. In the morning.\"", p: b("best", with_(bell, { smile: 0.2, mouth: 0.1, bags: 0, cheeks: 0.2 }), { day: SUNDAY, night: SUNDAY, holds: "pass", mood: { slant: -0.1, up: 0.15, look: [0.12, 0], open: 0.9 }, tilt: [0.02, 0.06, 0] }) },
  { title: "His worst day", line: "The ankle. He says he's playing Friday.", p: b("worst", with_(bell, { smile: -0.6, bags: 0.5, lids: 0.5, brow: -0.3 }), { uniform: BB, ankle: true, pose: "b_sit", pack: "nba-offball", mood: { slant: -1.25, up: 0.6, look: [0.1, -1], open: 0.8 }, tilt: [-0.22, 0, 0] }) },
];
export const MANNY: readonly Beat[] = [
  { title: "As you meet him", line: "\"Five schools. Alphabetical.\"", p: m("meet", with_(manny, { mouth: 0.1, smile: 0.25 }), { tape: "words", laughs: true, mood: { up: 0.8, slant: -0.15, open: 1.05 }, tilt: [0.06, 0.12, 0], reach: [[0.19, 0.86, 0.17], null] }) },
  { title: "In uniform", line: "Two stars. Never quiet.", p: m("game", with_(manny, { smile: 0.9 }), { uniform: FB, day: CLEATS, night: CLEATS, tape: "words", pose: "i_hips", mood: { up: 0.5, slant: 0.1 }, tilt: [0.08, -0.08, 0] }) },
  { title: "His best day", line: "\"He said the E.\"", p: m("best", with_(manny, { smile: 1.35, open: 1, cheeks: 0.75, mouth: 0.9, lids: -0.5 }), { uniform: FB, day: CLEATS, night: CLEATS, tape: "words", mood: { up: 1.6, slant: -0.9, look: [0, 0.35], open: 1.18 }, tilt: [0.1, 0.05, 0], reach: [[0.15, 1.02, -0.03], null] }) },
  { title: "His worst day", line: "Nothing written on the tape.", p: m("worst", with_(manny, { smile: -0.35, mouth: -0.2, lids: 0.3, open: -0.1, brow: -1, browa: -0.8, eyea: -0.5 }), { uniform: FB, day: CLEATS, night: CLEATS, tape: "blank", pose: "b_sit", pack: "nba-offball", mood: { up: 1.1, slant: -2.1, look: [-0.75, -0.9], open: 0.86 }, tilt: [-0.3, 0, 0.12], bow: 0.12 }) },
];
