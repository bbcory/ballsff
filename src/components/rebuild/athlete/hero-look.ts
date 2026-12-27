/**
 * Everything a player's looks can be, as data: heads, face sliders, skin, eyes, brows, hair, beards, tattoos. The creator
 * shows these lists; hero.ts and hero-hair.ts draw whatever is picked. Pure: no drawing in here.
 *
 * Ids already saved in old careers (the hair and beard ids, the eleven old sliders) keep their meaning.
 */
import type { GearPick } from "@/lib/career/contract";
import type { Appearance } from "@/lib/rebuild/nba/play/appearance";
import type { HERO_SHAPES } from "./hero-data";

/** What the new model can show beyond `Appearance`. Any part may be missing. */
export interface HeroLook {
  head?: string;
  /** Sliders −1…1 on top of the head. */
  face?: Record<string, number>;
  /** Hair ids beyond the old sixteen, and how it is cut. */
  hair?: { style: string; color: string; tips?: string; line?: string; fade?: string };
  beard?: { style: string; color: string };
  brow?: { style: number; color?: string; cut?: string };
  eye?: string;
  /** Freckles, blush, moles, lines…: 0…1. */
  marks?: Record<string, number>;
  /** Body type (FRAMES), and extra flesh here and there −1…1 (FLESH). */
  frame?: string;
  flesh?: Record<string, number>;
  /** Design by place: armL, armR, legL, legR, neck, chest. */
  ink?: Record<string, string>;
}
declare module "@/lib/rebuild/nba/play/appearance" {
  interface Appearance {
    hero?: HeroLook;
  }
}

type Named = { v: string; label: string };

// ── heads ───────────────────────────────────────────────────────────────────

type Shape = (typeof HERO_SHAPES)[number];
/** A slider's name without its end, or a one-way shape. */
export type Weights = Record<string, number>;
/** Ready-made heads: how far each shape goes. Made up, nobody real. */
export const HEADS: { v: string; label: string; w: Weights }[] = [
  { v: "a", label: "1", w: {} },
  { v: "b", label: "2", w: { afro: 0.7, square: 0.6, nose: 0.5, lips: 0.4, brow: 0.4, jaw: 0.4, heft: 0.2 } },
  { v: "c", label: "3", w: { euro: 1, rect: 0.4, nose: -0.4, lips: -0.4, bridge: 0.3, bones: -0.2, eyes: 0.1 } },
  { v: "d", label: "4", w: { asia: 1, round: 0.3, epi: 0.8, bridge: -0.3, lids: 0.5, bones: 0.2 } },
  { v: "e", label: "5", w: { euro: 0.9, square: 0.7, jaw: 0.6, chinp: 0.5, brow: 0.6, nhump: 0.3, lips: -0.5, cleft: 0.7 } },
  { v: "f", label: "6", w: { afro: 1, heart: 0.6, bones: 0.6, lips: 0.5, eyes: 0.4, nose: 0.3, headl: 0.3, jaw: -0.4 } },
  { v: "g", label: "7", w: { euro: 0.5, asia: 0.3, diamond: 0.4, nose: 0.2, lids: 0.2, lips: 0.2, browa: 0.3 } },
  { v: "h", label: "8", w: { euro: 0.6, round: 0.7, heft: 0.8, cheeks: 0.6, nose: 0.5, nball: 0.6, jaw: 0.3 } },
  { v: "i", label: "9", w: { afro: 0.8, rect: 0.5, headl: 0.5, nlen: 0.4, chin: 0.4, lips: 0.2, nose: 0.1, cheeks: -0.4 } },
  { v: "j", label: "10", w: { euro: 1, round: 0.4, nball: 0.4, ntip: 0.3, eyea: -0.3, cheeks: 0.3, brow: -0.3, lips: -0.1 } },
  { v: "k", label: "11", w: { asia: 1, rect: 0.4, jaw: 0.3, epi: 0.6, bones: 0.5, nlen: 0.3, headw: -0.2, chin: 0.2 } },
  { v: "l", label: "12", w: { euro: 0.6, diamond: 0.3, nhump: 0.7, bridge: 0.5, nlen: 0.3, brow: 0.3, browy: -0.3, lips: 0.1 } },
  { v: "m", label: "13", w: { afro: 0.5, diamond: 0.6, jaw: -0.3, bones: 0.5, eyea: 0.4, nose: -0.1, lips: 0.4, age: -0.6 } },
  { v: "n", label: "14", w: { afro: 0.6, square: 0.5, heft: 1, cheeks: 0.7, jaw: 0.7, nose: 0.7, brow: 0.4, eyes: -0.2, under: 0.2 } },
  { v: "o", label: "15", w: { euro: 1, heart: 0.4, jaw: 0.1, ntip: 0.5, nlen: -0.3, eyes: 0.3, lips: -0.2, age: -0.5, chin: -0.1 } },
  { v: "p", label: "16", w: { euro: 0.4, square: 0.4, brow: 0.5, nose: 0.4, nroot: 0.4, lips: 0.4, jaw: 0.4, bones: 0.2, open: -0.3 } },
  { v: "q", label: "17", w: { afro: 0.9, round: 0.6, nose: 0.6, flare: 0.5, lips: 0.6, eyes: 0.3, gap: 0.3, chin: -0.3, age: -0.4 } },
  { v: "r", label: "18", w: { afro: 0.3, rect: 0.4, age: 1, bags: 0.7, fold: 0.8, brow: 0.4, cheeks: -0.6, slope: -0.2 } },
  { v: "s", label: "19", w: { asia: 0.4, afro: 0.2, round: 0.5, heft: 0.7, nose: 0.6, nball: 0.4, lips: 0.4, jaw: 0.5, bones: 0.3, headw: 0.4 } },
  { v: "t", label: "20", w: { euro: 0.8, tri: 0.3, bones: 0.5, cheeks: -0.5, nhump: 0.4, lips: 0.1, eyea: -0.1, headl: 0.3, chinp: 0.4 } },
];

/** The sliders, by part of the face. `lo`/`hi` say what the ends are. */
export const FACE_GROUPS: { g: string; list: { k: string; name: string; lo: string; hi: string }[] }[] = [
  { g: "Shape", list: [
    { k: "headw", name: "Width", lo: "Narrow", hi: "Wide" },
    { k: "headl", name: "Length", lo: "Short", hi: "Long" },
    { k: "heft", name: "Weight", lo: "Lean", hi: "Heavy" },
    { k: "age", name: "Age", lo: "Younger", hi: "Older" },
    { k: "fore", name: "Forehead", lo: "Low", hi: "High" },
    { k: "slope", name: "Forehead slope", lo: "Back", hi: "Forward" },
    { k: "temple", name: "Temples", lo: "Hollow", hi: "Full" },
  ] },
  { g: "Eyes", list: [
    { k: "eyes", name: "Size", lo: "Small", hi: "Big" },
    { k: "gap", name: "Spacing", lo: "Close", hi: "Wide" },
    { k: "eyey", name: "Height", lo: "Low", hi: "High" },
    { k: "eyea", name: "Tilt", lo: "Down", hi: "Up" },
    { k: "open", name: "Open", lo: "Narrow", hi: "Wide" },
    { k: "lids", name: "Lids", lo: "Light", hi: "Heavy" },
    { k: "bags", name: "Under-eyes", lo: "Smooth", hi: "Bags" },
  ] },
  { g: "Brow", list: [
    { k: "brow", name: "Brow bone", lo: "Flat", hi: "Heavy" },
    { k: "browy", name: "Height", lo: "Low", hi: "High" },
    { k: "browa", name: "Angle", lo: "Down", hi: "Up" },
  ] },
  { g: "Nose", list: [
    { k: "nose", name: "Width", lo: "Narrow", hi: "Wide" },
    { k: "bridge", name: "Size", lo: "Small", hi: "Big" },
    { k: "nlen", name: "Length", lo: "Short", hi: "Long" },
    { k: "nhump", name: "Bridge", lo: "Scooped", hi: "Bump" },
    { k: "nroot", name: "Bridge width", lo: "Thin", hi: "Thick" },
    { k: "ntip", name: "Tip", lo: "Down", hi: "Up" },
    { k: "nball", name: "Tip shape", lo: "Fine", hi: "Round" },
    { k: "flare", name: "Nostrils", lo: "Slim", hi: "Flared" },
  ] },
  { g: "Mouth", list: [
    { k: "mouth", name: "Width", lo: "Small", hi: "Wide" },
    { k: "lips", name: "Lips", lo: "Thin", hi: "Full" },
    { k: "ulip", name: "Upper lip", lo: "Thin", hi: "Full" },
    { k: "bow", name: "Lip curve", lo: "Flat", hi: "Curved" },
    { k: "mouthy", name: "Height", lo: "Low", hi: "High" },
    { k: "smile", name: "Corners", lo: "Down", hi: "Up" },
    { k: "fold", name: "Smile lines", lo: "Soft", hi: "Deep" },
  ] },
  { g: "Jaw", list: [
    { k: "jaw", name: "Jaw", lo: "Narrow", hi: "Wide" },
    { k: "chin", name: "Chin length", lo: "Short", hi: "Long" },
    { k: "chinp", name: "Chin", lo: "Back", hi: "Forward" },
    { k: "cleft", name: "Chin cleft", lo: "Smooth", hi: "Deep" },
    { k: "under", name: "Bite", lo: "Over", hi: "Under" },
    { k: "cheeks", name: "Cheeks", lo: "Hollow", hi: "Full" },
    { k: "bones", name: "Cheekbones", lo: "Flat", hi: "Strong" },
    { k: "bonesy", name: "Cheekbone height", lo: "Low", hi: "High" },
  ] },
  { g: "Ears", list: [
    { k: "earsz", name: "Size", lo: "Small", hi: "Big" },
    { k: "ears", name: "Set", lo: "Flat", hi: "Out" },
    { k: "lobe", name: "Lobes", lo: "Small", hi: "Big" },
  ] },
];
export const FACE_KEYS = FACE_GROUPS.flatMap((g) => g.list.map((s) => s.k));

/** How much of each stored shape his face takes. */
export function weightsOf(head: string | undefined, face: Weights | undefined): Partial<Record<Shape, number>> {
  const base = HEADS.find((h) => h.v === head)?.w ?? {};
  const out: Partial<Record<Shape, number>> = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(face ?? {})])) {
    const v = Math.max(-1.35, Math.min(1.35, (base[k] ?? 0) + (face?.[k] ?? 0)));
    if (!v) continue;
    const one = ONE_WAY.has(k);
    if (one) out[k as Shape] = Math.max(0, v);
    else out[`${k}${v < 0 ? "-" : "+"}` as Shape] = Math.abs(v);
  }
  return out;
}
const ONE_WAY = new Set(["round", "square", "rect", "diamond", "tri", "heart", "epi", "euro", "asia", "afro"]);

// ── bodies ──────────────────────────────────────────────────────────────────

/** Ways to be built, at any weight. `fat` = how much of his extra weight is soft rather than muscle. */
export const FRAMES: { v: string; label: string; fat: number; w: Weights; /** Thickness of his chest, arms and legs. */ k: [number, number, number] }[] = [
  { v: "natural", label: "Athletic", fat: 0.2, w: { taper: 0.45, delts: 0.35, pecs: 0.25, calves: 0.2 }, k: [1, 0.97, 0.97] },
  { v: "lean", label: "Lean", fat: 0.1, w: { thin: 0.55, taper: 0.4, sticks: 0.25, chicken: 0.3 }, k: [0.93, 0.87, 0.89] },
  { v: "wiry", label: "Wiry", fat: 0, w: { thin: 0.8, sticks: 0.5, chicken: 0.55, delts: 0.35, taper: 0.3 }, k: [0.9, 0.82, 0.84] },
  { v: "slight", label: "Slight", fat: 0.2, w: { thin: 1, sticks: 0.9, chicken: 0.8 }, k: [0.86, 0.74, 0.79] },
  { v: "cut", label: "Cut", fat: 0, w: { taper: 1, pecs: 0.6, lats: 0.6, delts: 0.75, arms: 0.65, thighs: 0.25, calves: 0.4 }, k: [1.01, 1.05, 0.97] },
  { v: "vshape", label: "V shape", fat: 0, w: { taper: 1, delts: 1, lats: 1, pecs: 0.35, chicken: 0.3 }, k: [1.04, 1.03, 0.9] },
  { v: "strong", label: "Powerful", fat: 0.1, w: { heavy: 0.45, pecs: 0.75, arms: 0.95, delts: 0.95, lats: 0.7, thighs: 0.6, calves: 0.5, taper: 0.4 }, k: [1.08, 1.17, 1.07] },
  { v: "top", label: "Big up top", fat: 0.2, w: { barrel: 0.45, pecs: 0.95, arms: 1, delts: 0.8, chicken: 0.95, taper: 0.4 }, k: [1.12, 1.17, 0.86] },
  { v: "legs", label: "Power legs", fat: 0.2, w: { thighs: 1, seat: 0.9, calves: 0.9, taper: 0.4, sticks: 0.15 }, k: [0.96, 0.92, 1.15] },
  { v: "barrel", label: "Barrel chest", fat: 0.5, w: { barrel: 1, belly: 0.2, arms: 0.4, chicken: 0.3, lats: 0.4 }, k: [1.15, 1.04, 0.93] },
  { v: "thick", label: "Thick", fat: 0.4, w: { heavy: 0.6, thighs: 0.5, seat: 0.45, barrel: 0.4, arms: 0.4 }, k: [1.1, 1.13, 1.13] },
  { v: "soft", label: "Soft", fat: 0.9, w: { soft: 0.5, belly: 0.3, fat: 0.2, seat: 0.3 }, k: [1.04, 1.02, 1.03] },
  { v: "belly", label: "Big belly", fat: 1, w: { belly: 0.95, fat: 0.55, barrel: 0.4, seat: 0.3, chicken: 0.2 }, k: [1.09, 1.05, 0.98] },
  { v: "wide", label: "Wide body", fat: 0.7, w: { fat: 0.5, heavy: 0.45, seat: 0.75, thighs: 0.7, barrel: 0.5, belly: 0.35 }, k: [1.15, 1.13, 1.16] },
];
/** Extra sliders for the body: more or less of one thing. */
export const FLESH: { k: string; name: string; more: string; less?: string }[] = [
  { k: "belly", name: "Belly", more: "belly", less: "taper" },
  { k: "pecs", name: "Chest muscle", more: "pecs" },
  { k: "guns", name: "Arm muscle", more: "arms", less: "sticks" },
  { k: "delts", name: "Shoulder muscle", more: "delts" },
  { k: "thighs", name: "Thighs", more: "thighs", less: "chicken" },
  { k: "calves", name: "Calves", more: "calves", less: "chicken" },
  { k: "seat", name: "Glutes", more: "seat" },
];
/** Who tends to be built how, from slight (−1) through ordinary (0) to very heavy (1 and up). */
const POOLS: [number, string][] = [[-0.45, "lean wiry slight lean natural"], [-0.1, "lean wiry natural cut vshape legs lean"], [0.3, "natural cut vshape legs top strong soft natural"], [0.75, "strong thick barrel legs top soft cut thick"], [9, "belly wide barrel thick strong belly wide soft"]];

/** How much of each stored body shape he takes. `size`: how heavy he is for his height (0 ordinary, 1 very). */
export function fleshOf(h: HeroLook, size: number, seed: number, made: boolean): { w: Weights; k: [number, number, number] } {
  const pool = POOLS.find(([m]) => size < m)![1].split(" ");
  const f = FRAMES.find((x) => x.v === h.frame) ?? (made ? FRAMES[0]! : FRAMES.find((x) => x.v === pool[(seed >>> 3) % pool.length])!);
  const out: Weights = { ...f.w };
  const add = (k: string, v: number) => (out[k] = (out[k] ?? 0) + v);
  if (size < 0) add("thin", Math.min(0.8, -size));
  else {
    add("fat", Math.min(1.1, size) * f.fat * 0.75);
    add("belly", Math.min(1.1, size) * f.fat * 0.5);
    add("heavy", Math.min(1.1, size) * (1 - f.fat) * 0.7);
  }
  // Nobody is a type exactly: each part of him a little more or less.
  if (!made) for (const [i, k] of ["pecs", "arms", "delts", "thighs", "calves", "seat", "belly", "barrel", "taper", "lats"].entries()) if (out[k]) out[k] = out[k]! * (0.55 + (((Math.imul(seed ^ (i * 0x9e3779b1), 2654435761) >>> 11) & 1023) / 1023) * 0.9);
  for (const s of FLESH) {
    const v = h.flesh?.[s.k] ?? 0;
    if (v > 0) add(s.more, v);
    else if (v < 0) (add(s.more, v * (out[s.more] ?? 0)), s.less && add(s.less, -v * 0.8));
  }
  // Opposites don't add up.
  for (const [a, b] of [["arms", "sticks"], ["calves", "chicken"], ["belly", "taper"]] as const) {
    const m = Math.min(out[a] ?? 0, out[b] ?? 0);
    if (m > 0) ((out[a] = out[a]! - m), (out[b] = out[b]! - m));
  }
  const push: Record<string, number> = { thin: 1.5, sticks: 1.7, chicken: 1.6, belly: 1.25, fat: 1.35, taper: 1.35, soft: 1.2, seat: 1.2 };
  for (const k of Object.keys(out)) out[k] = Math.max(0, Math.min(1.7, out[k]! * (push[k] ?? 1.15)));
  const j = (n: number) => (made ? 1 : 0.95 + (((seed >>> n) & 31) / 31) * 0.1);
  return { w: out, k: [f.k[0] * j(5), f.k[1] * j(12), f.k[2] * j(19)] };
}

// ── skin, eyes, brows ───────────────────────────────────────────────────────

export const SKINS = ["#ecc9b0", "#e5bb9d", "#ddae8d", "#d5a27c", "#ce9770", "#c78d63", "#bd8157", "#a87450", "#9a6845", "#8d5a3c", "#7d4e34", "#6f442d", "#603a26", "#533121", "#46281b", "#3a2017"] as const;
export const MARKS = [
  { k: "freckles", name: "Freckles" },
  { k: "moles", name: "Beauty marks" },
  { k: "blush", name: "Warm cheeks" },
  { k: "rough", name: "Skin texture" },
] as const;
export const EYES: { v: string; label: string }[] = [
  { v: "#2a1509", label: "Dark brown" }, { v: "#4a2a16", label: "Brown" }, { v: "#7a4a1e", label: "Amber" }, { v: "#7b6a35", label: "Hazel" }, { v: "#4d6b3a", label: "Green" }, { v: "#4a7a8c", label: "Blue green" }, { v: "#4b78b0", label: "Blue" }, { v: "#8aa3b5", label: "Pale blue" }, { v: "#7d848a", label: "Grey" }, { v: "#121010", label: "Black" },
];
export const BROWS = ["Straight", "Soft arch", "Arched", "High arch", "Thin", "Slim arch", "Full", "Rounded", "Bushy", "Angled", "Fine", "Natural"].map((label, i) => ({ v: i, label }));
export const BROW_CUTS: Named[] = [{ v: "none", label: "No cut" }, { v: "one", label: "One slit" }, { v: "two", label: "Two slits" }];

// ── hair ────────────────────────────────────────────────────────────────────

/** Short hair and afros are grown strand by strand in thin layers; locks, twists and braids are modelled. */
export interface HairDef extends Named {
  group: "Short" | "Curls" | "Braids and locs" | "Long";
  /** Offered in the arcade look only. New ones go at the end: the creator's picture sheets go by place in the list. */
  more?: boolean;
  /** Longest strand, in heights (0.001 is about 2 mm). */
  len: number;
  /** Strand length on the sides against the top, when there is no fade. */
  side?: number;
  many?: number;
  curl?: number;
  thick?: number;
  /** How clumped: 0 even … 1 tufts. */
  tuft?: number;
  /** Combed: 0 not … 1 flat, and which way. */
  comb?: number;
  way?: "front" | "back" | "side" | "down";
  /** A pattern cut into it: waves, rows (cornrows), sponge. */
  pat?: "waves" | "rows" | "sponge";
  /** Grown to a level top, or only a strip down the middle. */
  flat?: number;
  strip?: number;
  /** Locks: how many, length, thickness, and how they go. */
  locks?: { n: number; len: number; r: number; go: "stand" | "hang" | "tails" | "up" | "bun" | "pony" | "ribbon"; twist?: number };
  /** A modelled piece over it (pack.py CARDS). */
  card?: "short01" | "short02" | "short04" | "ponytail01" | "long01";
  /** The cut it comes with, until he picks another. */
  fade?: string;
  low?: boolean;
}
export const HAIRS: HairDef[] = [
  { v: "bald", label: "Bald", group: "Short", len: 0 },
  { v: "shaved", label: "Shaved", group: "Short", len: 0.0008, many: 820, curl: 0.2 },
  { v: "buzz", label: "Buzz cut", group: "Short", len: 0.0017, many: 760, curl: 0.4, fade: "none" },
  { v: "buzzfade", label: "Buzz fade", group: "Short", len: 0.002, many: 740, curl: 0.5, fade: "mid" },
  { v: "waves", label: "Waves", group: "Short", len: 0.0022, many: 700, curl: 0.3, pat: "waves", fade: "low" },
  { v: "short", label: "Short fade", group: "Short", len: 0.0054, many: 520, curl: 1, tuft: 0.6, fade: "mid" },
  { v: "caesar", label: "Caesar", group: "Short", len: 0.0042, many: 560, curl: 0.3, comb: 0.8, way: "front", fade: "low" },
  { v: "straight", label: "Short straight", group: "Short", len: 0.0085, side: 0.5, many: 420, curl: 0.1, comb: 0.7, way: "front", tuft: 0.5, fade: "none" },
  { v: "crew", label: "Crew cut", group: "Short", len: 0.0075, many: 440, curl: 0.1, comb: 0.25, way: "back", tuft: 0.4, fade: "mid" },
  { v: "sidepart", label: "Side part", group: "Short", len: 0.0125, side: 0.4, many: 380, curl: 0.1, comb: 0.9, way: "side", tuft: 0.5, fade: "low" },
  { v: "slick", label: "Slicked back", group: "Short", len: 0.0145, side: 0.5, many: 380, curl: 0, comb: 1, way: "back", tuft: 0.4, fade: "low" },
  { v: "spiky", label: "Textured top", group: "Short", len: 0.015, side: 0.3, many: 330, curl: 0.2, comb: 0.25, way: "front", tuft: 1, fade: "mid" },
  { v: "curly", label: "Curly top", group: "Curls", len: 0.0135, many: 300, curl: 1, thick: 1.1, tuft: 0.9, fade: "mid" },
  { v: "bigcurl", label: "Big curls", group: "Curls", len: 0.026, side: 0.6, many: 210, curl: 1, thick: 1.2, tuft: 1, fade: "none" },
  { v: "curlfringe", label: "Curly fringe", group: "Curls", len: 0.021, side: 0.25, many: 230, curl: 1, thick: 1.15, tuft: 1, comb: 0.5, way: "front", fade: "mid" },
  { v: "miniafro", label: "Mini afro", group: "Curls", len: 0.0155, side: 0.9, many: 330, curl: 1, tuft: 0.35, fade: "none" },
  { v: "afro", label: "Afro", group: "Curls", len: 0.03, side: 0.85, many: 330, curl: 1, thick: 1.1, tuft: 0.35, fade: "none" },
  { v: "bigafro", label: "Big afro", group: "Curls", len: 0.048, side: 0.95, many: 330, curl: 1, thick: 1.1, tuft: 0.35, fade: "none" },
  { v: "afrofade", label: "Afro fade", group: "Curls", len: 0.024, many: 330, curl: 1, thick: 1.1, tuft: 0.35, fade: "low" },
  { v: "hightop", label: "High top", group: "Curls", len: 0.05, many: 380, curl: 1, tuft: 0.1, flat: 1.024, fade: "high" },
  { v: "frohawk", label: "Frohawk", group: "Curls", len: 0.032, many: 320, curl: 1, thick: 1.1, tuft: 0.5, strip: 0.021, fade: "high" },
  { v: "mohawk", label: "Mohawk", group: "Short", len: 0.02, many: 380, curl: 0.2, tuft: 0.6, strip: 0.0125, fade: "high" },
  { v: "sponge", label: "Short twists", group: "Braids and locs", len: 0.006, many: 420, curl: 1, tuft: 0.6, fade: "mid", locks: { n: 120, len: 0.0125, r: 0.0034, go: "stand", twist: 1 } },
  { v: "twists", label: "Big twists", group: "Braids and locs", len: 0.006, side: 0.8, many: 420, curl: 1, fade: "none", locks: { n: 110, len: 0.034, r: 0.0046, go: "stand", twist: 1 } },
  { v: "twistfade", label: "Twist fade", group: "Braids and locs", len: 0.006, many: 420, curl: 1, fade: "high", locks: { n: 84, len: 0.029, r: 0.0044, go: "stand", twist: 1 } },
  { v: "cornrows", label: "Cornrows", group: "Braids and locs", len: 0.0052, side: 0.9, many: 560, curl: 0.4, pat: "rows", fade: "none" },
  { v: "rowtails", label: "Cornrows with tails", group: "Braids and locs", len: 0.0052, side: 0.9, many: 560, curl: 0.4, pat: "rows", fade: "none", locks: { n: 9, len: 0.055, r: 0.0036, go: "tails", twist: 2 } },
  { v: "rowbun", label: "Cornrows and bun", group: "Braids and locs", len: 0.0052, side: 0.9, many: 560, curl: 0.4, pat: "rows", fade: "none", locks: { n: 16, len: 0.05, r: 0.0036, go: "bun", twist: 2 } },
  { v: "braids", label: "Box braids", group: "Braids and locs", len: 0.005, side: 0.9, many: 520, curl: 0.6, fade: "none", locks: { n: 58, len: 0.075, r: 0.0036, go: "hang", twist: 2 } },
  { v: "longbraids", label: "Long braids", group: "Braids and locs", len: 0.005, side: 0.9, many: 520, curl: 0.6, fade: "none", locks: { n: 58, len: 0.14, r: 0.0034, go: "hang", twist: 2 } },
  { v: "braidpony", label: "Braids tied back", group: "Braids and locs", len: 0.0055, side: 0.9, many: 520, curl: 0.4, pat: "rows", fade: "none", locks: { n: 22, len: 0.12, r: 0.0034, go: "pony", twist: 2 } },
  { v: "dreads", label: "Dreads", group: "Braids and locs", len: 0.006, side: 0.9, many: 420, curl: 1, fade: "none", locks: { n: 62, len: 0.085, r: 0.0046, go: "hang", twist: 0.5 } },
  { v: "longdreads", label: "Long dreads", group: "Braids and locs", len: 0.006, side: 0.9, many: 420, curl: 1, fade: "none", locks: { n: 62, len: 0.15, r: 0.0046, go: "hang", twist: 0.5 } },
  { v: "locfade", label: "Dreads with fade", group: "Braids and locs", len: 0.006, many: 420, curl: 1, fade: "high", locks: { n: 46, len: 0.062, r: 0.0046, go: "hang", twist: 0.5 } },
  { v: "updreads", label: "Dreads tied up", group: "Braids and locs", len: 0.0065, side: 0.9, many: 420, curl: 1, fade: "none", locks: { n: 30, len: 0.055, r: 0.0044, go: "up", twist: 0.5 } },
  { v: "locbun", label: "Loc bun", group: "Braids and locs", len: 0.0065, side: 0.9, many: 420, curl: 1, fade: "none", locks: { n: 20, len: 0.06, r: 0.005, go: "bun", twist: 0.5 } },
  { v: "wavy", label: "Wavy", group: "Long", len: 0.003, side: 1, many: 520, curl: 0.2, low: true, fade: "none", card: "short02" },
  { v: "swept", label: "Swept back", group: "Long", len: 0.003, side: 1, many: 520, curl: 0.1, low: true, fade: "none", card: "short04" },
  { v: "messy", label: "Messy", group: "Long", len: 0.003, side: 1, many: 520, curl: 0.2, low: true, fade: "none", card: "short01" },
  { v: "long", label: "Long straight", group: "Long", len: 0.003, side: 1, many: 520, curl: 0.1, low: true, fade: "none", card: "long01" },
  { v: "manbun", label: "Man bun", group: "Long", len: 0.0085, side: 0.8, many: 380, curl: 0, comb: 1, way: "back", low: true, fade: "none", locks: { n: 22, len: 0.05, r: 0.0042, go: "bun" } },
  { v: "bunfade", label: "Top knot", group: "Long", len: 0.0085, many: 380, curl: 0, comb: 1, way: "back", fade: "high", locks: { n: 18, len: 0.042, r: 0.0042, go: "bun" } },
  { v: "pony", label: "Ponytail", group: "Long", len: 0.003, side: 1, many: 520, curl: 0.1, low: true, fade: "none", card: "ponytail01" },
  { v: "fauxhawk", label: "Faux hawk", group: "Short", more: true, len: 0.019, many: 400, curl: 0.15, comb: 0.3, way: "back", tuft: 0.9, strip: 0.022, fade: "mid" },
  { v: "freeform", label: "Short thick locs", group: "Braids and locs", more: true, len: 0.006, many: 420, curl: 1, fade: "mid", locks: { n: 34, len: 0.03, r: 0.0072, go: "hang", twist: 0.5 } },
  { v: "microbraids", label: "Small braids", group: "Braids and locs", more: true, len: 0.0045, side: 0.9, many: 520, curl: 0.6, fade: "none", locks: { n: 100, len: 0.095, r: 0.0022, go: "hang", twist: 2 } },
  { v: "shortbraids", label: "Short braids", group: "Braids and locs", more: true, len: 0.005, many: 520, curl: 0.6, fade: "low", locks: { n: 46, len: 0.032, r: 0.0042, go: "hang", twist: 2 } },
  { v: "locpony", label: "Dreads tied back", group: "Braids and locs", more: true, len: 0.006, side: 0.9, many: 420, curl: 1, fade: "none", locks: { n: 30, len: 0.11, r: 0.0046, go: "pony", twist: 0.5 } },
];
export const hairDef = (v: string | undefined) => HAIRS.find((h) => h.v === v) ?? HAIRS.find((h) => h.v === "short")!;

export const LINES: Named[] = [{ v: "sharp", label: "Lined up" }, { v: "natural", label: "Natural" }, { v: "round", label: "Rounded" }, { v: "high", label: "High" }, { v: "peak", label: "Widow's peak" }, { v: "back", label: "Receding" }];
export const FADES: Named[] = [{ v: "none", label: "No fade" }, { v: "taper", label: "Taper" }, { v: "low", label: "Low fade" }, { v: "mid", label: "Mid fade" }, { v: "high", label: "High fade" }, { v: "skin", label: "Skin fade" }];

// ── beards ──────────────────────────────────────────────────────────────────

/** Heights above (+) or below the lips, in thousandths of his height, by angle round from the nose. */
export interface BeardDef extends Named {
  len: number;
  /** How dark the skin under it. */
  root: number;
  /** Top edge of the cheeks: [angle, height]… and bottom edge. */
  up: [number, number][];
  low?: [number, number][];
  /** Moustache: how far round it goes (degrees); 0 = none. */
  mus?: number;
  /** Longer at the chin, pulled down. */
  chin?: number;
}
const CHEEK: [number, number][] = [[0, -5], [9, -5], [12, 6], [22, 4], [32, 3], [45, 7], [60, 17], [72, 30], [82, 42], [90, 30]];
/** A chin beard stops at the bottom of the chin. */
const UNDER_CHIN: [number, number][] = [[0, -24], [25, -24], [50, -30], [90, -30]];
export const BEARDS: BeardDef[] = [
  { v: "none", label: "Clean shaven", len: 0, root: 0, up: [[0, -90]] },
  { v: "shadow", label: "Shadow", len: 0, root: 0.16, up: CHEEK, mus: 18 },
  { v: "stubble", label: "Stubble", len: 0.0008, root: 0.27, up: CHEEK, mus: 18 },
  { v: "mustache", label: "Moustache", len: 0.0022, root: 0.6, up: [[0, -90]], mus: 18 },
  { v: "pencil", label: "Pencil moustache", len: 0.0011, root: 0.45, up: [[0, -90]], mus: 15 },
  { v: "soul", label: "Soul patch", len: 0.0018, root: 0.55, up: [[0, -5], [7, -5], [10, -14], [12, -60]], low: [[0, -14], [90, -14]] },
  { v: "goatee", label: "Chin beard", len: 0.0026, root: 0.62, up: [[0, -5], [7, -6], [14, -12], [22, -18], [25, -60]], low: UNDER_CHIN },
  { v: "circle", label: "Goatee", len: 0.0024, root: 0.62, up: [[0, -5], [9, -5], [12, 7], [20, 4], [24, -8], [27, -60]], mus: 18, low: UNDER_CHIN },
  { v: "vandyke", label: "Moustache and chin", len: 0.0032, root: 0.62, up: [[0, -5], [8, -7], [13, -14], [18, -60]], mus: 18, chin: 0.003, low: UNDER_CHIN },
  { v: "strap", label: "Chinstrap", len: 0.0018, root: 0.6, up: [[0, -20], [20, -20], [38, -17], [52, -10], [64, 2], [72, 24], [82, 42], [90, 30]] },
  { v: "strapmus", label: "Chinstrap and goatee", len: 0.002, root: 0.6, up: [[0, -5], [9, -5], [12, 6], [19, 3], [26, -16], [38, -17], [52, -10], [64, 2], [72, 24], [82, 42], [90, 30]], mus: 18 },
  { v: "chops", label: "Sideburns", len: 0.0024, root: 0.6, up: [[0, -90], [36, -90], [42, -4], [52, 8], [62, 18], [72, 30], [82, 42], [90, 30]], low: [[0, 0], [40, -14], [60, -16], [90, -10]] },
  { v: "line", label: "Lined-up beard", len: 0.0024, root: 0.7, up: CHEEK, mus: 18 },
  { v: "beard", label: "Short beard", len: 0.0034, root: 0.74, up: CHEEK, mus: 18 },
  { v: "full", label: "Full beard", len: 0.0066, root: 0.8, up: CHEEK, mus: 19, chin: 0.004 },
  { v: "ducktail", label: "Pointed beard", len: 0.0078, root: 0.8, up: CHEEK, mus: 19, chin: 0.02 },
  { v: "huge", label: "Huge beard", len: 0.014, root: 0.85, up: CHEEK, mus: 20, chin: 0.018 },
];
export const beardDef = (v: string | undefined) => BEARDS.find((h) => h.v === v) ?? BEARDS[0]!;

export const DYES = ["#15110f", "#241812", "#35231a", "#4f3322", "#74502f", "#94693a", "#b48a55", "#d9b878", "#d9cdb0", "#8a4526", "#a83a1c", "#77726c", "#c9c6c0", "#7d2230", "#d0342c", "#2d4f8f", "#2f9fd0", "#2f6b4a", "#c96f9d", "#5a3b82"] as const;

// ── tattoos ─────────────────────────────────────────────────────────────────

export const INK_PLACES = [{ v: "armL", label: "Left arm" }, { v: "armR", label: "Right arm" }, { v: "chest", label: "Chest and back" }, { v: "neck", label: "Neck" }, { v: "legL", label: "Left leg" }, { v: "legR", label: "Right leg" }] as const;
/** "a" is the one old careers have. */
export const INKS: Named[] = [{ v: "a", label: "Mixed sleeve" }, { v: "b", label: "Tribal bands" }, { v: "c", label: "Script and stars" }, { v: "d", label: "Geometric" }, { v: "e", label: "Feathers" }, { v: "f", label: "Roses" }];

/** The look the model draws, whoever he is. Old choices land on the nearest new one. */
export function heroOf(a: Appearance, seed: number): Required<Omit<HeroLook, "beard" | "hair" | "frame" | "flesh">> & { hair: NonNullable<HeroLook["hair"]>; beard: NonNullable<HeroLook["beard"]> } {
  const h = a.hero ?? {};
  // Nobody picked a face for him: a steady one that goes with his skin.
  const c = parseInt(a.skin.slice(1), 16);
  const light = ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
  const pool = light > 0.62 ? "cejlotgp" : light > 0.42 ? "aglpshmtd" : "abfimnqrh";
  const head = h.head ?? (a.features ? "a" : pool[(seed >>> 4) % pool.length]!);
  const rnd = (k: number) => (((Math.imul(seed ^ (k * 0x9e3779b1), 2654435761) >>> 12) & 1023) / 1023 - 0.5) * 2;
  const face = h.face ?? a.features ?? Object.fromEntries(["headw", "headl", "jaw", "chin", "cheeks", "nose", "bridge", "nlen", "brow", "eyes", "gap", "mouth", "lips", "ears"].map((k, i) => [k, rnd(i + 1) * 0.42]));
  return {
    head,
    face,
    hair: { ...a.hair, ...h.hair },
    beard: h.beard ?? a.face,
    brow: h.brow ?? { style: [0, 6, 8, 11][(seed >>> 7) % 4]! },
    eye: h.eye ?? (light > 0.62 ? EYES[[1, 3, 6, 4][(seed >>> 9) % 4]!]!.v : EYES[(seed >>> 9) % 2]!.v),
    marks: h.marks ?? {},
    ink: h.ink ?? (a.tattoos === "none" ? {} : { ...(a.tattoos !== "right" ? { armL: "abcdef"[(seed >>> 11) % 6]! } : {}), ...(a.tattoos !== "left" ? { armR: "abcdef"[(seed >>> 13) % 6]! } : {}) }),
  };
}

/** Real players' bands, sleeves and pads, in the words the gear drawing uses. */
export function gearOf(a: Appearance): GearPick {
  const g: GearPick = {};
  if (a.band.kind !== "none") [g["band"], g["bandC"]] = [a.band.kind, a.band.color];
  if (a.goggles) g["goggles"] = "clear";
  if (a.sleeve === "left" || a.sleeve === "both") g["sleeveL"] = "full";
  if (a.sleeve === "right" || a.sleeve === "both") g["sleeveR"] = "full";
  if (a.wristband !== "none") g["wrist"] = a.wristband;
  if (a.kneePad !== "none") [g["knee"], g["kneeK"]] = [a.kneePad, "pad"];
  if (a.legSleeve !== "none") g["calf"] = a.legSleeve;
  return g;
}
