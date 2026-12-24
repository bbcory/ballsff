/**
 * How every card is finished (Cards 4). The scene itself is a picture rendered in Blender
 * (beauty.py), one per design and finish; this says which one, what the lettering on top is
 * made of, and the colours of the light and the print. Colours are what you'd see on screen.
 */
import type { CardTier } from "../cards";
import type { InsertType } from "../card-types";
import type { Finish, SetDesign } from "../packs";
import { FX } from "./shader";

/** The polished balls in the balls picture, in order. */
export const BALLS = ["enamel", "chrome", "gold", "paleg", "rose", "steel", "iron", "violet", "copper", "silver", "black", "jewel"] as const;
export type Ball = (typeof BALLS)[number];
export interface Look {
  /** The rendered scene. */
  art: string;
  /** What the number's face, its cut edge, and the name are made of. */
  face: Ball; edge: Ball; name: Ball;
  /** Light that comes off the card; ink of the small print; colour of the few words that stand out. */
  glow: string; ink: string; accent: string;
  /** How much the light on the scene moves as the card tilts, 0 to 1. */
  sheen: number;
  fx: number;
  /** The number: 0 raised, 1 cut like a jewel. */
  cut: 0 | 1;
}
export type PlateName = SetDesign | InsertType | "metal" | "gem" | "diamond" | "eclipse" | "multiplier" | "moment";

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
/** The team colour as paint: true to the team, but never so dark (or so white) that the scene disappears. */
export function paint(c: string): string { const l = lum(c); return l > 0.72 ? mix(c, "#5a6270", 0.45) : mix(c, vivid(c), l < 0.3 ? 0.42 - l * 0.9 : 0.1); }

const GOLD = "#ffc766";
type Of = Omit<Look, "art">;
const base = (glow: string, over: Partial<Of> = {}): Of => ({ face: "enamel", edge: "chrome", name: "enamel", glow, ink: "#dfe3ec", accent: mix(glow, "#ffffff", 0.35), sheen: 0.45, fx: FX.none, cut: 0, ...over });
const gold = (glow: string, over: Partial<Of> = {}) => base(glow, { face: "gold", edge: "gold", name: "gold", ink: "#f0e4c8", accent: GOLD, ...over });

function setBase(d: SetDesign, v: string): Of {
  switch (d) {
    case "pinstripe": case "circuit": return base(v);
    case "rings": case "halo": return gold("#ffb84a");
    case "monolith": return base("#ffd9a0", { ink: "#e9e4da", accent: "#f0cf94", edge: "gold" });
    case "wave": return gold("#ffc070");
  }
}
function insertBase(t: InsertType, v: string): Of {
  switch (t) {
    case "city": return base("#ff8ad8", { accent: "#ff9ade", ink: "#ecdcf2" });
    case "boom": return base("#ff6a2a", { edge: "black", accent: "#ffd24a", ink: "#ffeed0" });
    case "milestone": return gold("#ffcf80");
    case "rookie": return base(v, { edge: "gold", accent: GOLD });
    case "duo": return base("#dff0ff", { face: "chrome", accent: GOLD });
    case "holiday": return base("#ffe2b0", { edge: "gold", accent: GOLD, ink: "#ffeedd", name: "gold" });
  }
}
/** The rendered finish each finish in the game uses. */
const ART: Record<Finish, string> = { base: "base", holo: "chrome", refractor: "prism", ice: "etch", glass: "glass", nebula: "nebula", goldfoil: "gold", moment: "gold", molten: "molten", super: "apex", black: "black" };
/** A finish laid over a design. */
export function finish(b: Of, f: Finish, team: string): Of {
  const v = vivid(team), chrome = { face: "chrome", edge: "chrome", name: "chrome" } as const;
  switch (f) {
    case "base": return b;
    case "holo": return base(mix(v, "#ffffff", 0.4), { ...chrome, sheen: 0.9, fx: FX.chrome });
    case "refractor": return base("#cfe6ff", { ...chrome, accent: "#c6e6ff", sheen: 0.8, fx: FX.prism });
    case "ice": return base(v, { ...chrome, sheen: 1, fx: FX.etch });
    case "glass": return gold("#ffd890", { sheen: 0.5, fx: FX.glass });
    case "nebula": return base("#a88bff", { face: "violet", edge: "violet", name: "violet", ink: "#d8d3f0", accent: "#c4b0ff", sheen: 0.35, fx: FX.nebula });
    case "goldfoil": case "moment": return gold("#ff9a2e", { sheen: 0.8, fx: FX.gold });
    case "molten": return gold("#ff6a1a", { face: "iron", edge: "iron", ink: "#ffd8b8", accent: "#ff9a4a", sheen: 0.3, fx: FX.molten });
    case "super": return gold("#ffd98a", { face: "silver", sheen: 0.8, fx: FX.apex, cut: 1 });
    case "black": return gold("#ffc061", { sheen: 0.7, fx: FX.black, cut: 1 });
  }
}
export function setLook(design: SetDesign, type: InsertType | "base", f: Finish, team: string): Look {
  const v = vivid(team); return { ...finish(type === "base" ? setBase(design, v) : insertBase(type, v), f, team), art: `art-${type === "base" ? design : type}-${ART[f]}` };
}

/** The eight levels of a Player Card: three metals, three cut stones, Diamond and Eclipse. */
export function tierLook(t: CardTier): { plate: PlateName; look: Look } {
  const all = (k: Ball) => ({ face: k, edge: k, name: k });
  switch (t) {
    case "base": return { plate: "metal", look: { ...base("#ff9a5a", { ...all("copper"), ink: "#f4dcc8", accent: "#ffb98a", sheen: 0.8 }), art: "art-metal-bronze" } };
    case "bronze": return { plate: "metal", look: { ...base("#dbe6f4", { ...all("silver"), accent: "#e8f0fa", sheen: 0.8 }), art: "art-metal-silver" } };
    case "silver": return { plate: "metal", look: { ...gold("#ffbe5a", { sheen: 0.8 }), art: "art-metal-gold" } };
    case "gold": return { plate: "gem", look: { ...gold("#37ff9e", { ink: "#d6f4e4", accent: "#7dffc0", sheen: 0.6, fx: FX.gem }), art: "art-gem-emerald" } };
    case "platinum": return { plate: "gem", look: { ...base("#5fa8ff", { ...all("silver"), ink: "#d8e6fb", accent: "#9cc8ff", sheen: 0.6, fx: FX.gem }), art: "art-gem-sapphire" } };
    case "diamond": return { plate: "gem", look: { ...base("#c78bff", { ...all("rose"), ink: "#ecdcfb", accent: "#dcb4ff", sheen: 0.6, fx: FX.gem }), art: "art-gem-amethyst" } };
    case "legend": return { plate: "diamond", look: { ...base("#cfe8ff", { face: "black", edge: "chrome", name: "chrome", accent: "#cfe8ff", sheen: 0.7, fx: FX.diamond }), art: "art-diamond-diamond" } };
    case "goat": return { plate: "eclipse", look: { ...gold("#b07bff", { face: "paleg", edge: "paleg", name: "paleg", ink: "#e6daf6", accent: "#d0a8ff", sheen: 0.5, fx: FX.eclipse, cut: 1 }), art: "art-eclipse-eclipse" } };
  }
}
export function multiplierLook(f: "base" | "holo" | "goldfoil" | string, set: string): Look {
  const v = vivid(set), art = f === "base" ? "base" : f === "goldfoil" ? "gold" : "chrome";
  return { ...(f === "base" ? base(v, { sheen: 0.7 }) : finish(base(v), f === "goldfoil" ? "goldfoil" : "holo", v)), art: `art-multiplier-${art}` };
}
export function momentLook(r: "highlight" | "signature" | "historic"): Look {
  if (r === "highlight") return { ...base("#5fd6ff", { name: "chrome", accent: "#a4e8ff", sheen: 0.8 }), art: "art-moment-highlight" };
  if (r === "signature") return { ...gold("#ffb04a", { face: "enamel", sheen: 0.8, fx: FX.gold }), art: "art-moment-signature" };
  return { ...gold("#ffcf7a", { face: "enamel", edge: "paleg", name: "paleg", sheen: 0.7 }), art: "art-moment-historic" };
}
