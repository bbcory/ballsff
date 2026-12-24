/**
 * What every card is made of (Cards 4). A design brings its own materials; a finish
 * replaces them. Colours are what you'd see on screen ("#RRGGBB"), turned into light here.
 */
import type { CardTier } from "../cards";
import type { InsertType } from "../card-types";
import type { Finish, SetDesign } from "../packs";
import { FX } from "./shader";

/** One material: colour, metal 0–1, roughness 0–1, clear coat 0–1, its own light, texture (0 none, 1 stone, 2 paper). */
export type Mat = [color: string, metal: number, rough: number, coat?: number, light?: number, texture?: 0 | 1 | 2];
export interface Look {
  back: Mat; alt: Mat; front: Mat; trim: Mat; num: Mat; side: Mat; sky: Mat; name: Mat;
  glow: string; /** Colour of the light strips when it isn't the glow. */ strip?: string; ink: string; accent: string;
  /** Strength of the light strips. */
  glowK: number;
  fx: number;
  /** The number: 0 raised, 1 a neon tube, 3 cut like a jewel. */
  numMode: 0 | 1 | 3;
}
export type PlateName = SetDesign | InsertType | "metal" | "gem" | "diamond" | "eclipse" | "multiplier" | "moment" | "pack";

const hx = (c: string): [number, number, number] => { const n = parseInt(c.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (x: string, y: string, t: number) => { const a = hx(x), b = hx(y); return `#${[0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * t).toString(16).padStart(2, "0")).join("")}`; };
export const lum = (c: string) => { const [r, g, b] = hx(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** Screen colour → light. */
export const lin = (c: string): [number, number, number] => hx(c).map((v) => Math.pow(v / 255, 2.2)) as [number, number, number];
export const teamHex = (c: string | undefined, or = "#2f6fd6") => (/^#?[0-9a-f]{6}$/i.test(c ?? "") ? (c!.startsWith("#") ? c! : `#${c}`) : or);
/** A team colour strong enough to glow: dark ones are lifted, grey ones left alone. */
export function vivid(c: string, to = 0.42): string {
  const [r, g, b] = hx(c), m = Math.max(r, g, b, 1), k = 255 / m; const full = `#${[r, g, b].map((v) => Math.round(v * k).toString(16).padStart(2, "0")).join("")}`;
  const l = lum(full); return l < to ? mix(full, "#ffffff", (to - l) * 0.75) : full;
}

const GOLD = "#ffc766", GOLD_D = "#c98a2c", STEEL = "#dfe3ea", BLACK = "#0b0b0e";
const metal = (c: string, r = 0.16): Mat => [c, 1, r];

function setBase(d: SetDesign, team: string, set: string): Look {
  const v = vivid(team), deep = mix(team, "#05060a", 0.35);
  switch (d) {
    case "pinstripe": return { back: [mix(team, "#000000", 0.1), 0.45, 0.34, 0.7], alt: [BLACK, 0, 0.4, 0.6], front: ["#efece4", 0, 0.5, 0.45], trim: metal(set, 0.24), num: ["#f7f5ef", 0, 0.35, 0.9, 0.16], side: [mix(team, "#000000", 0.45), 0.3, 0.4, 0.3], sky: metal("#f0f1f4", 0.28), name: ["#15161b", 0.2, 0.35, 0.6], glow: set, ink: "#2a2c33", accent: mix(set, "#7a2a00", 0.25), glowK: 0.8, fx: FX.none, numMode: 0 };
    case "rings": { const navy = mix("#0e1a3a", team, 0.3); return { back: [mix(navy, "#2c4a9a", 0.25), 0.7, 0.3, 0.5], alt: [navy, 0.4, 0.4, 0.4], front: [mix(navy, "#000000", 0.35), 0, 0.4, 0.8], trim: metal("#f0c568"), num: metal("#ffd27a", 0.14), side: metal("#7c5516", 0.35), sky: metal("#d9a544", 0.3), name: metal("#ffdf9a", 0.24), glow: "#ffb84a", ink: "#f1e7cf", accent: "#f0c568", glowK: 0.6, fx: FX.none, numMode: 0 }; }
    case "circuit": return { back: [mix("#0a1322", team, 0.18), 0.5, 0.35, 0.6], alt: ["#0c0d12", 0.2, 0.3, 0.8], front: ["#07080d", 0, 0.25, 1], trim: metal("#a9b4c4", 0.3), num: [v, 0, 0.3], side: ["#04050a", 0, 0.3, 0.8], sky: ["#090b14", 0.4, 0.3, 0.5], name: ["#eef8ff", 0.1, 0.4, 0.4, 0.45], glow: v, ink: "#cfe0ee", accent: v, glowK: 1.1, fx: FX.none, numMode: 1 };
    case "monolith": return { back: ["#a39c90", 0, 0.8, 0.05, 0, 1], alt: ["#837c71", 0, 0.8, 0.05, 0, 1], front: ["#c9c3b8", 0, 0.75, 0.12, 0, 1], trim: metal("#7f6a4c", 0.38), num: [mix(team, "#101014", 0.25), 0.25, 0.22, 1, 0.06], side: [mix(team, "#000000", 0.65), 0, 0.5, 0.3], sky: ["#5d574e", 0, 0.7, 0.1, 0, 1], name: ["#23211f", 0.2, 0.3, 0.7], glow: mix(v, "#fff2d8", 0.5), ink: "#3a3631", accent: mix(team, "#1a1208", 0.2), glowK: 0.25, fx: FX.none, numMode: 0 };
    case "halo": return { back: ["#23232a", 0.85, 0.3, 0.2], alt: [BLACK, 0, 0.4, 0.6], front: ["#0a0a0d", 0, 0.28, 1], trim: metal("#f2cb77"), num: metal("#ffd98c", 0.12), side: metal("#6d4c14", 0.35), sky: metal("#d9ad55", 0.25), name: ["#f4ead2", 0.75, 0.28, 0.2, 0.12], glow: "#ffbf55", ink: "#d8ccb2", accent: "#f2cb77", glowK: 1.1, fx: FX.none, numMode: 0 };
    case "wave": return { back: [mix(team, "#ffffff", 0.06), 0, 0.7, 0.12, 0, 2], alt: ["#f1e8d4", 0, 0.8, 0, 0, 2], front: ["#ece2cc", 0, 0.8, 0.05, 0, 2], trim: [set, 0.15, 0.5, 0.25], num: ["#fbf6ea", 0, 0.7, 0.1, 0.16, 2], side: [deep, 0, 0.7, 0], sky: [mix(team, "#05060a", 0.6), 0, 0.7, 0, 0, 2], name: ["#1c1a1c", 0, 0.6, 0.2], glow: "#ffd9a8", ink: "#4b443d", accent: set, glowK: 0.2, fx: FX.none, numMode: 0 };
  }
}
function insertBase(t: InsertType, team: string, team2: string): Look {
  const v = vivid(team);
  switch (t) {
    case "city": return { back: ["#2b2a5c", 0.35, 0.4, 0.5], alt: ["#15142c", 0.3, 0.4, 0.4], front: ["#0b0a18", 0, 0.3, 1], trim: metal("#ff8ad8", 0.26), num: [v, 0, 0.3], side: ["#06060f", 0, 0.3, 0.6], sky: ["#ffb3e6", 0.1, 0.4, 0.2, 0.7], name: ["#fff0fa", 0.2, 0.4, 0.3, 0.4], glow: v, strip: "#ffcf8f", ink: "#ffd6f5", accent: "#ff7ad9", glowK: 0.95, fx: FX.none, numMode: 1 };
    case "boom": return { back: ["#ffd52e", 0, 0.5, 0.4, 0.1], alt: ["#22091a", 0, 0.5, 0.4], front: ["#1b0a14", 0, 0.35, 0.8], trim: ["#ff3a1e", 0.1, 0.4, 0.5, 0.08], num: ["#fffdf2", 0, 0.4, 0.8, 0.3], side: ["#d0121f", 0, 0.5, 0.3], sky: ["#ff2f45", 0.1, 0.35, 0.8, 0.12], name: ["#ffd52e", 0.1, 0.35, 0.5, 0.3], glow: "#ff5a1f", ink: "#ffeeb0", accent: "#ff5a3c", glowK: 0.8, fx: FX.none, numMode: 0 };
    case "milestone": return { back: ["#1c1a20", 0.2, 0.5, 0.4], alt: ["#d8d2c6", 0, 0.5, 0.4, 0, 1], front: ["#e4dfd4", 0, 0.45, 0.6, 0, 1], trim: metal("#f5c767"), num: metal("#eef2f8", 0.12), side: metal("#59606b", 0.3), sky: metal(GOLD), name: ["#1d1a16", 0.3, 0.3, 0.7], glow: "#ffcf80", ink: "#4a4238", accent: "#a8741c", glowK: 0.5, fx: FX.none, numMode: 0 };
    case "rookie": return { back: [mix(STEEL, team, 0.35), 0.95, 0.2, 0.2], alt: ["#14161c", 0.6, 0.3, 0.6], front: ["#eef1f5", 0.25, 0.35, 0.7], trim: metal("#ffcf6e"), num: metal("#f7f9fc", 0.1), side: metal(mix(team, "#000000", 0.3), 0.3), sky: [mix(team, "#05060a", 0.45), 0.3, 0.3, 0.8], name: ["#14161c", 0.4, 0.3, 0.7], glow: v, ink: "#343a45", accent: mix(team, "#000000", 0.1), glowK: 0.9, fx: FX.none, numMode: 0 };
    case "duo": return { back: [team, 0.55, 0.3, 0.6], alt: [team2, 0.55, 0.3, 0.6], front: ["#0b0b10", 0, 0.28, 1], trim: metal("#f3f5f9", 0.14), num: metal("#f7f9fc", 0.12), side: metal("#454b57", 0.3), sky: metal(STEEL), name: metal("#f3f5f9", 0.22), glow: "#dff0ff", ink: "#d7dce6", accent: "#ffcf6e", glowK: 1.1, fx: FX.none, numMode: 0 };
    case "holiday": return { back: ["#0f5a38", 0.45, 0.35, 0.6], alt: ["#f4f8ff", 0, 0.7, 0.2, 0.1], front: ["#8e1220", 0, 0.35, 0.9], trim: metal("#ffd27a"), num: ["#fbfdff", 0.1, 0.3, 0.9, 0.2], side: ["#8fb4cf", 0.2, 0.4, 0.4], sky: ["#a5121f", 0.1, 0.4, 0.6], name: metal("#ffe3a6", 0.22), glow: "#ffe2b0", ink: "#ffeedd", accent: "#ffd27a", glowK: 1, fx: FX.holiday, numMode: 0 };
  }
}
/** A finish laid over a design's own materials. */
export function finish(base: Look, f: Finish, team: string): Look {
  const v = vivid(team), tube = base.numMode === 1;
  const dark = { alt: ["#101116", 0.3, 0.35, 0.6] as Mat, ink: "#e6e9ef" };
  switch (f) {
    case "base": return base;
    case "holo": return { ...base, ...dark, back: [mix(STEEL, v, 0.42), 1, 0.13], alt: [mix("#8b93a0", v, 0.3), 1, 0.2], front: ["#16181e", 0.9, 0.22, 0.7], trim: metal("#f4f6fa", 0.08), num: metal("#fbfcfe", 0.07), side: metal("#6a7280", 0.25), sky: metal("#aeb6c2", 0.14), name: metal("#f7f9fc", 0.14), glow: mix(v, "#ffffff", 0.55), accent: mix(v, "#ffffff", 0.35), glowK: 0.6, fx: FX.chrome, numMode: 0 };
    case "refractor": return { ...base, ...dark, back: metal("#c9cedb", 0.18), alt: metal("#7d8494", 0.24), front: ["#0e0f16", 0.6, 0.2, 1], trim: metal("#f4f6fa", 0.1), num: metal("#ffffff", 0.08), side: metal("#565d6c", 0.25), sky: metal("#20232c", 0.2), name: metal("#ffffff", 0.16), glow: mix(v, "#ffffff", 0.5), accent: "#bfe3ff", glowK: 0.6, fx: FX.prism, numMode: 0 };
    case "ice": return { ...base, ...dark, back: ["#0a0a0e", 0.3, 0.18, 1], alt: ["#0d0e13", 0.3, 0.25, 0.8], front: ["#08080c", 0.2, 0.2, 1], trim: metal(mix(v, "#ffffff", 0.15), 0.18), num: metal("#f4f6fa", 0.09), side: metal(mix(v, "#000000", 0.25), 0.25), sky: metal(mix(v, "#ffffff", 0.1), 0.22), name: metal(mix(v, "#ffffff", 0.45), 0.2), glow: v, accent: v, glowK: 0.8, fx: FX.etch, numMode: 0 };
    case "glass": return { ...base, back: ["#33302a", 0.4, 0.5], alt: ["#2a2722", 0.4, 0.5], front: ["#17140f", 0.35, 0.5, 0.4], trim: metal("#e0b060", 0.26), num: metal("#ffd98a", 0.14), side: metal("#3a2a12", 0.4), sky: ["#17130f", 0.7, 0.45], name: metal("#ffdf9c", 0.22), glow: "#ffe2a8", ink: "#eadcc0", accent: "#ffcf7a", glowK: 0.45, fx: FX.glass, numMode: 0 };
    case "nebula": return { ...base, back: ["#06070f", 0, 0.4], alt: ["#0a0b18", 0.2, 0.4, 0.4], front: ["#0b0a18", 0.1, 0.22, 1], trim: metal("#cfd2ff", 0.14), num: metal("#eef0ff", 0.1), side: metal("#5b4a9a", 0.25), sky: ["#05050c", 0.2, 0.4, 0.3], name: metal("#e9e6ff", 0.18), glow: "#a88bff", ink: "#cfcbe8", accent: "#b9a2ff", glowK: 0.7, fx: FX.nebula, numMode: tube ? 1 : 0 };
    case "goldfoil": case "moment": return { ...base, back: metal("#95531a", 0.22), alt: metal("#663a10", 0.28), front: ["#0b0a0a", 0, 0.24, 1], trim: metal(GOLD, 0.13), num: metal("#ffcf74", 0.10), side: metal("#6e440e", 0.3), sky: metal(GOLD_D, 0.24), name: metal("#ffd68a", 0.18), glow: "#ff9a2e", ink: "#e9cf9a", accent: GOLD, glowK: 0.95, fx: FX.gold, numMode: 0 };
    case "molten": return { ...base, back: ["#2a2220", 0.1, 0.75, 0.1, 0, 1], alt: ["#1c1715", 0.1, 0.75, 0.1, 0, 1], front: ["#171313", 0.2, 0.55, 0.35, 0, 1], trim: ["#c4602a", 0.9, 0.35, 0, 0.10], num: ["#5a443a", 0.9, 0.3], side: ["#2a120a", 0.6, 0.5], sky: ["#0d0908", 0.2, 0.6], name: ["#ff9a4a", 0.7, 0.3, 0, 0.35], glow: "#ff6a1a", ink: "#ffc9a0", accent: "#ff8a3a", glowK: 0.95, fx: FX.molten, numMode: 0 };
    case "super": return { ...base, back: metal("#e0a03a", 0.2), alt: metal("#a86e1c", 0.25), front: ["#120d06", 0.5, 0.2, 1], trim: metal("#ffe3a4", 0.08), num: metal("#fff8ea", 0.05), side: metal("#8a5a18", 0.25), sky: ["#120d08", 0.6, 0.25, 0.5], name: metal("#fff0cc", 0.14), glow: "#ffd98a", ink: "#ffe9bd", accent: "#ffd27a", glowK: 0.8, fx: FX.apex, numMode: 3 };
    case "black": return { ...base, back: ["#060607", 0, 0.12, 1], alt: ["#0a0a0c", 0, 0.14, 1], front: ["#040405", 0, 0.1, 1], trim: metal(GOLD, 0.12), num: metal("#ffd27a", 0.08), side: metal("#6e440e", 0.3), sky: metal("#e0a848", 0.2), name: metal("#ffd68a", 0.16), glow: "#ffc061", ink: "#e9cf9a", accent: GOLD, glowK: 0.35, fx: FX.black, numMode: 3 };
  }
}
export function setLook(design: SetDesign, type: InsertType | "base", f: Finish, team: string, team2: string, set: string): Look {
  return finish(type === "base" ? setBase(design, team, set) : insertBase(type, team, team2), f, team);
}

/** The eight levels of a Player Card: three metals, three cut stones, Diamond and Eclipse. */
export function tierLook(t: CardTier): { plate: PlateName; look: Look } {
  const tierMetal = (c: string, d: string, r: number, ink: string): Look => ({ back: metal(c, r), alt: metal(d, 0.3), front: [mix(d, "#050506", 0.72), 0.55, 0.3, 0.8], trim: metal(mix(c, "#ffffff", 0.18), 0.1), num: metal(mix(c, "#ffffff", 0.42), 0.08), side: metal(mix(d, "#000000", 0.35), 0.35), sky: metal(d, 0.3), name: metal(mix(c, "#ffffff", 0.35), 0.16), glow: mix(c, "#ffd9a0", 0.25), ink, accent: mix(c, "#ffffff", 0.2), glowK: 0.55, fx: FX.none, numMode: 0 });
  const stone = (mid: string, hi: string, trim: string, glow: string): Look => ({ back: [mid, 0, 0.05], alt: [hi, 0, 0.05], front: [mix(mid, "#040406", 0.86), 0.2, 0.2, 1], trim: metal(trim, 0.1), num: metal(mix(trim, "#ffffff", 0.45), 0.07), side: metal(mix(trim, "#000000", 0.55), 0.3), sky: metal(trim), name: metal(mix(trim, "#ffffff", 0.5), 0.14), glow, ink: mix(hi, "#ffffff", 0.35), accent: glow, glowK: 0.75, fx: FX.gem, numMode: 0 });
  switch (t) {
    case "base": return { plate: "metal", look: tierMetal("#c9793e", "#6b3718", 0.3, "#f0cfb4") };
    case "bronze": return { plate: "metal", look: tierMetal("#d3d9e2", "#6c7684", 0.15, "#dde3ea") };
    case "silver": return { plate: "metal", look: tierMetal("#f5b944", "#8a5a14", 0.18, "#f4dfa8") };
    case "gold": return { plate: "gem", look: stone("#0fbf6c", "#a8ffd4", "#f5cf7e", "#37ff9e") };
    case "platinum": return { plate: "gem", look: stone("#1f62f5", "#b7d6ff", "#e6edf6", "#5fa8ff") };
    case "diamond": return { plate: "gem", look: stone("#8f3df5", "#ecccff", "#f3c3ae", "#c78bff") };
    case "legend": return { plate: "diamond", look: { ...stone("#dce9f7", "#ffffff", "#f4f7fb", "#cfe8ff"), front: ["#10141b", 0.4, 0.2, 1], fx: FX.diamond, numMode: 3, glowK: 1 } };
    case "goat": return { plate: "eclipse", look: { back: ["#15101f", 0.7, 0.25, 0.4], alt: ["#020203", 0, 0.08, 1], front: ["#07060b", 0.2, 0.14, 1], trim: metal("#ffcf8a", 0.12), num: metal("#fff1dc", 0.05), side: metal("#6a4a8a", 0.25), sky: metal("#ffcf8a"), name: metal("#ffe4bd", 0.14), glow: "#b07bff", ink: "#dccdf2", accent: "#c99bff", glowK: 1.25, fx: FX.eclipse, numMode: 3 } };
  }
}
export function multiplierLook(f: "base" | "holo" | "goldfoil" | string, set: string): Look {
  const v = vivid(set); const b: Look = { back: ["#2a2d36", 0.9, 0.26, 0.2], alt: [mix("#1a1c22", v, 0.25), 0.8, 0.3], front: ["#0b0c10", 0, 0.26, 1], trim: metal("#cfd5de", 0.16), num: metal(mix(v, "#ffffff", 0.55), 0.09), side: metal(mix(v, "#000000", 0.6), 0.3), sky: metal(STEEL), name: metal(mix(v, "#ffffff", 0.35), 0.2), glow: v, ink: "#d5dae2", accent: v, glowK: 1.15, fx: FX.none, numMode: 0 };
  if (f === "base") return b;
  return { ...finish(b, f === "goldfoil" ? "goldfoil" : "refractor", v), glowK: 1.1 };
}
export function momentLook(r: "highlight" | "signature" | "historic"): Look {
  const mk = (back: Mat, trim: string, glow: string, ink: string, fx: number): Look => ({ back, alt: ["#0b0c10", 0, 0.3, 0.8], front: ["#08090d", 0.1, 0.2, 1], trim: metal(trim, 0.12), num: metal(mix(trim, "#ffffff", 0.4), 0.08), side: metal(mix(trim, "#000000", 0.6), 0.3), sky: metal(mix(trim, "#ffffff", 0.45), 0.1), name: metal(mix(trim, "#ffffff", 0.35), 0.15), glow, ink, accent: glow, glowK: 1.1, fx, numMode: r === "historic" ? 3 : 0 });
  if (r === "highlight") return mk(metal("#2f87aa", 0.2), "#d9f3ff", "#5fd6ff", "#cfe9f5", FX.none);
  if (r === "signature") return mk(metal("#9a5c12", 0.24), GOLD, "#ffb04a", "#f0dcb0", FX.gold);
  return mk(["#0a0a0b", 0, 0.12, 1], GOLD, "#ffcf7a", "#ecd9b0", FX.none);
}
