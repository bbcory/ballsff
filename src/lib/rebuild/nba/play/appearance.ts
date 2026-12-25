/**
 * Rebuild NBA · Gameday — what a player looks like, as data. Everything the 3D player needs to know about hair, face,
 * accessories and build is one `Appearance`, whoever he is:
 *   1. an NBA player: his line in looks-data.ts (read off his photo) and his real height and weight;
 *   2. somebody without a line (a rookie, a made-up player): a steady made-up look, corrected by his photo if he has one;
 *   3. a created player (My Career): set `PPlayer.look` to any part of this and it wins over everything else.
 * The lists at the bottom (HAIR, FACE, …) are the menu a creation screen can show. Pure: no drawing in here.
 */
import { LOOKS } from "./looks-data";

export type HairStyle = "bald" | "buzz" | "short" | "curly" | "afro" | "twists" | "sponge" | "cornrows" | "rowtails" | "braids" | "dreads" | "longdreads" | "updreads" | "straight" | "wavy" | "long";
export type FaceHair = "none" | "stubble" | "goatee" | "circle" | "beard" | "full" | "huge";
export type Band = "none" | "wide" | "thin";
/** Which arm or leg: his own left and right. */
export type Sides = "none" | "left" | "right" | "both";

/** Everything is a multiplier around 1 (a 6'7", 215-pound man). */
export interface Build {
  shoulders: number;
  chest: number;
  waist: number;
  arms: number;
  legs: number;
  /** Arm length. */
  reach: number;
  neck: number;
}
export interface Appearance {
  /** #rrggbb */
  skin: string;
  hair: { style: HairStyle; color: string };
  face: { style: FaceHair; color: string };
  band: { kind: Band; color: string };
  goggles: boolean;
  sleeve: Sides;
  legSleeve: Sides;
  wristband: Sides;
  kneePad: Sides;
  tattoos: Sides;
  /** null = picked to go with the uniform. */
  shoe: string | null;
  sock: string | null;
  build: Build;
  /** A created player's own face: sliders −1…1 (face-shape.ts). Nobody else has one. */
  features?: Record<string, number>;
  hand: "left" | "right";
}
/** Any part of a look, for a created player: `{ hair: { style: "afro", color: "#17120f" }, build: { arms: 1.1 } }`. */
export type LookPatch = { [K in keyof Appearance]?: Appearance[K] extends string | boolean | null ? Appearance[K] : Partial<Appearance[K]> };

export const HAIR_COLORS = { black: "#15110f", brown: "#35231a", light: "#74502f", blond: "#b48a55", red: "#8a4526", platinum: "#d9cdb0", grey: "#77726c" } as const;
const PLAIN_SKIN = "#a87450";

const HAIR_CODE: Record<string, HairStyle> = { b: "bald", z: "buzz", s: "short", c: "curly", a: "afro", t: "sponge", T: "twists", k: "cornrows", r: "rowtails", v: "braids", d: "dreads", D: "longdreads", p: "updreads", m: "straight", w: "wavy", l: "long" };
const FACE_CODE: Record<string, FaceHair> = { "0": "none", "1": "stubble", g: "goatee", h: "circle", f: "beard", F: "full", X: "huge" };
const COLOR_CODE: Record<string, string> = { N: HAIR_COLORS.brown, L: HAIR_COLORS.light, Y: HAIR_COLORS.blond, R: HAIR_COLORS.red, P: HAIR_COLORS.platinum };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Height (inches) and weight (pounds) to a build. `note`: m strong, s soft, l long arms. */
export function buildOf(ht: number, wt: number, note = ""): Build {
  // How heavy he is for a man his height: Chet Holmgren about 0.8, most men near 1, Zion Williamson about 1.34.
  const k = clamp(wt / (215 * (ht / 78.6) ** 2.3), 0.74, 1.4);
  const g = k ** 0.9;
  const strong = note.includes("m") ? 1 : 0;
  const soft = note.includes("s") ? 1 : 0;
  const long = note.includes("l") ? 1 : 0;
  return {
    shoulders: 1 + (g - 1) * 0.6 + strong * 0.055 - soft * 0.01,
    chest: 1 + (g - 1) * 0.95 + strong * 0.045,
    waist: 1 + (g - 1) * 1.05 - strong * 0.03 + soft * 0.075,
    arms: 1 + (g - 1) * 1.05 + strong * 0.13 - soft * 0.03,
    legs: 1 + (g - 1) * 0.9 + strong * 0.05,
    reach: 1 + long * 0.06,
    neck: 1 + (g - 1) * 0.7 + strong * 0.06,
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

let table: Map<string, string[]> | null = null;
function lineOf(id: string): string[] | undefined {
  if (!table) {
    table = new Map();
    for (const l of LOOKS.trim().split("\n")) {
      const f = l.split(" ");
      table.set(f[0]!, f);
    }
  }
  return table.get(id);
}
/** His look was read by eye, so his photo has nothing to add. */
export const knownLook = (id: string) => !!lineOf(id);
/**
 * A skin color read off a photo, for the arcade man: his lights and paint make every tone 1.15 (fair) to 1.3 (dark) times
 * brighter than it is written (measured), and the colors were read off the lighter half of each face. So it is written that
 * much deeper and comes out as he looks in the photo.
 */
export function arcadeSkin(hex: string): string {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const l = v[0]! * 0.3 + v[1]! * 0.59 + v[2]! * 0.11;
  const k = 0.71 + 0.12 * clamp((l - 100) / 75, 0, 1);
  return `#${v.map((c) => Math.round(c * k).toString(16).padStart(2, "0")).join("")}`;
}
/** The notes on his line (m strong, s soft, …), or null when he has none. */
export const lineNote = (id: string) => (lineOf(id) ? (lineOf(id)![3] ?? "") : null);

/** What a photo can tell about somebody who has no line (looks.ts reads it). */
export interface PhotoLook {
  skin: string;
  hair: string;
  /** 0 shaved, 1 short, 2 big. */
  top: 0 | 1 | 2;
  beard: boolean;
}
export interface Who {
  id: string;
  ht: number;
  wt?: number | undefined;
  look?: LookPatch | undefined;
}

export function appearanceOf(p: Who, photo?: PhotoLook | null): Appearance {
  const h = hash(p.id);
  const line = lineOf(p.id);
  const wt = p.wt && p.wt > 120 ? p.wt : Math.round(215 * (p.ht / 78.6) ** 2.3 * (0.93 + ((h >>> 4) % 15) / 100));
  const a: Appearance = {
    skin: PLAIN_SKIN,
    hair: { style: "short", color: HAIR_COLORS.black },
    face: { style: "none", color: HAIR_COLORS.black },
    band: { kind: "none", color: "#f4f4f2" },
    goggles: false,
    sleeve: "none",
    legSleeve: "none",
    wristband: "none",
    kneePad: "none",
    tattoos: "none",
    shoe: null,
    sock: null,
    build: buildOf(p.ht, wt, line?.[3]),
    hand: "right",
  };
  if (line) {
    const t = line[1]!;
    const note = line[3] ?? "";
    const flags = t.slice(2);
    const col = COLOR_CODE[[...flags].find((c) => COLOR_CODE[c]) ?? ""] ?? HAIR_COLORS.black;
    a.skin = `#${line[2]}`;
    a.hair = { style: HAIR_CODE[t[0]!] ?? "short", color: col };
    a.face = { style: FACE_CODE[t[1]!] ?? "none", color: col === HAIR_COLORS.platinum || col === HAIR_COLORS.blond ? HAIR_COLORS.brown : col };
    if (flags.includes("W")) a.band = { kind: "wide", color: "#f4f4f2" };
    if (flags.includes("B")) a.band = { kind: "wide", color: "#15171c" };
    if (flags.includes("T")) a.band = { kind: "thin", color: "#f4f4f2" };
    if (flags.includes("X")) a.band = { kind: "thin", color: "#15171c" };
    a.goggles = flags.includes("G");
    if (note.includes("h")) a.hand = "left";
    if (note.includes("i")) a.tattoos = "both";
    if (note.includes("e")) a.sleeve = "left";
  } else {
    const short: HairStyle[] = ["short", "short", "curly", "sponge", "cornrows", "rowtails"];
    const tall: HairStyle[] = ["afro", "twists", "braids", "dreads", "curly"];
    const top = photo ? photo.top : ((h >>> 6) % 5 === 0 ? 2 : 1);
    a.hair.style = top === 0 ? "buzz" : (top === 2 ? tall : short)[(h >>> 9) % (top === 2 ? tall.length : short.length)]!;
    a.face.style = (photo ? photo.beard : (h >>> 13) % 3 === 0) ? "beard" : (["none", "stubble", "goatee", "circle"] as const)[(h >>> 15) % 4]!;
    if (photo) {
      a.skin = photo.skin;
      a.hair.color = a.face.color = photo.hair;
    } else a.skin = ["#c98f6b", "#a87450", "#8a5a3c", "#6f452e", "#54331f", "#dcae8c"][(h >>> 18) % 6]!;
    a.hand = (h >>> 27) % 10 === 0 ? "left" : "right";
  }
  return p.look ? withLook(a, p.look) : a;
}

/** Put a created player's choices over a look. Whatever he didn't choose stays. */
export function withLook(a: Appearance, l: LookPatch): Appearance {
  return { ...a, ...l, hair: { ...a.hair, ...l.hair }, face: { ...a.face, ...l.face }, band: { ...a.band, ...l.band }, build: { ...a.build, ...l.build } } as Appearance;
}

// ── the menu, for a creation screen ─────────────────────────────────────────
export const HAIR: { v: HairStyle; label: string }[] = [
  { v: "bald", label: "Bald" },
  { v: "buzz", label: "Buzz cut" },
  { v: "short", label: "Short fade" },
  { v: "curly", label: "Curly top" },
  { v: "afro", label: "Afro" },
  { v: "sponge", label: "Short twists" },
  { v: "twists", label: "Big twists" },
  { v: "cornrows", label: "Cornrows" },
  { v: "rowtails", label: "Cornrows with tails" },
  { v: "braids", label: "Box braids" },
  { v: "dreads", label: "Dreads" },
  { v: "longdreads", label: "Long dreads" },
  { v: "updreads", label: "Dreads tied up" },
  { v: "straight", label: "Short straight" },
  { v: "wavy", label: "Wavy" },
  { v: "long", label: "Long straight" },
];
export const FACE: { v: FaceHair; label: string }[] = [
  { v: "none", label: "Clean shaven" },
  { v: "stubble", label: "Stubble" },
  { v: "goatee", label: "Chin beard" },
  { v: "circle", label: "Goatee" },
  { v: "beard", label: "Short beard" },
  { v: "full", label: "Full beard" },
  { v: "huge", label: "Huge beard" },
];
/** How far each part of a build can sensibly go before a uniform stops fitting. */
export const BUILD_RANGE: Record<keyof Build, [number, number]> = { shoulders: [0.88, 1.16], chest: [0.82, 1.28], waist: [0.82, 1.32], arms: [0.78, 1.4], legs: [0.84, 1.28], reach: [0.95, 1.08], neck: [0.85, 1.25] };
