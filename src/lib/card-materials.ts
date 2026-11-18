/**
 * Cards 2.1 — what a card is made of.
 *
 * Player Cards are cut from a material that climbs with the tier: three polished
 * metals, three cut gems, Diamond, and Eclipse (black obsidian with an aurora
 * inside). Set Cards are card stock printed with a scene; the finish is the foil
 * the print carries. These tables feed the WebGL renderer (`card-gl.ts`) and the
 * 2D fallback (`card-art.ts`) so both agree on color. Pure and tested.
 */
import { CARD_TIERS, type CardTier } from "./cards";
import type { Finish, MultiplierFinish, SetDesign } from "./packs";

/* ---------------------------------------------------------------- player */

export type MaterialKind = "metal" | "gem" | "diamond" | "opal";

export interface Material {
  /** The tier's display name doubles as the material's. */
  name: string;
  /** Second hallmark line engraved under BB SPORTS. */
  hallmark: string;
  kind: MaterialKind;
  /** Sheen family inside the metal kind: 0 bronze patina, 1 silver mirror, 2 gold guilloché. */
  signature: 0 | 1 | 2;
  light: string;
  mid: string;
  dark: string;
  /** Color the card throws onto what's around it, and the back-light behind the number. */
  glow: string;
  /** Strength of the thin-film rainbow on the surface, 0–1. */
  irid: number;
  /** Refractive index: how hard light bends inside. Metals ignore it. */
  ior: number;
  /** Chance a tilt through a sweet spot fires a flash, 0–1. */
  flash: number;
  /** Whether the stone keeps moving on its own when the phone is still. */
  idle: boolean;
}

export const MATERIALS: Record<CardTier, Material> = {
  base: { name: "Bronze", hallmark: "CAST BRONZE · PATINA", kind: "metal", signature: 0, light: "#f6d3b0", mid: "#b8733c", dark: "#3e2010", glow: "#d98c4a", irid: 0.5, ior: 1.5, flash: 0, idle: false },
  bronze: { name: "Silver", hallmark: "STERLING 925 · MIRROR", kind: "metal", signature: 1, light: "#ffffff", mid: "#c4ccd6", dark: "#3f4854", glow: "#dbe4ee", irid: 0.4, ior: 1.5, flash: 0.25, idle: false },
  silver: { name: "Gold", hallmark: "FINE GOLD 999 · GUILLOCHÉ", kind: "metal", signature: 2, light: "#fff4c6", mid: "#e0b03a", dark: "#5e400a", glow: "#ffd766", irid: 0.5, ior: 1.5, flash: 0.45, idle: false },
  gold: { name: "Emerald", hallmark: "EMERALD · VVS", kind: "gem", signature: 0, light: "#c9ffe4", mid: "#12b86b", dark: "#02301b", glow: "#4dffae", irid: 0.5, ior: 1.58, flash: 0.6, idle: false },
  platinum: { name: "Sapphire", hallmark: "SAPPHIRE · VVS", kind: "gem", signature: 0, light: "#dcedff", mid: "#2466ee", dark: "#04174f", glow: "#6fb0ff", irid: 0.5, ior: 1.77, flash: 0.7, idle: false },
  diamond: { name: "Amethyst", hallmark: "AMETHYST · VVS", kind: "gem", signature: 0, light: "#f4e2ff", mid: "#9347f0", dark: "#23074a", glow: "#cf9bff", irid: 0.6, ior: 1.55, flash: 0.8, idle: false },
  legend: { name: "Diamond", hallmark: "DIAMOND · FL", kind: "diamond", signature: 0, light: "#ffffff", mid: "#eef4fb", dark: "#5a7398", glow: "#dff2ff", irid: 1, ior: 2.42, flash: 1, idle: true },
  goat: { name: "Eclipse", hallmark: "ECLIPSE · OBSIDIAN", kind: "opal", signature: 0, light: "#4a3f66", mid: "#0e0a16", dark: "#000000", glow: "#b48cff", irid: 1, ior: 1.45, flash: 1, idle: true },
};

export const MATERIAL_KIND_INDEX: Record<MaterialKind, number> = { metal: 0, gem: 1, diamond: 2, opal: 3 };

export function materialFor(tier: CardTier): Material {
  return MATERIALS[tier];
}

/** The material one tier up, for the level-up reveal. */
export function nextMaterial(tier: CardTier): Material | null {
  const i = CARD_TIERS.indexOf(tier);
  const next = CARD_TIERS[i + 1];
  return next ? MATERIALS[next] : null;
}

/* ------------------------------------------------------------------ foil */

export interface Foil {
  name: string;
  /** Shader finish index. 0 base, 1 holo, 2 refractor, 3 cracked ice, 4 gold foil, 5 superfractor, 6 moment. */
  index: number;
  /** Short line under the finish name in the binder and on the pack odds table. */
  blurb: string;
  /** Whether copies are numbered. */
  numbered: boolean;
  /** Ambient color the card throws when it's the focus. */
  glow: string;
  /** Reveal weight in the pack rip: 0 quiet … 3 the room goes dark first. */
  reveal: 0 | 1 | 2 | 3;
}

export const FOILS: Record<Finish, Foil> = {
  base: { name: "Base", index: 0, blurb: "Matte print. Satin on the frame and number.", numbered: false, glow: "#f0a040", reveal: 0 },
  holo: { name: "Chrome", index: 1, blurb: "Mirror chrome stock with a polished silver frame. Reflections slide across it as you tilt.", numbered: false, glow: "#9fd4ff", reveal: 1 },
  refractor: { name: "Prism", index: 2, blurb: "Chrome cut with fine circular grooves: rainbow arms sweep around the number as you tilt.", numbered: false, glow: "#c9b6ff", reveal: 1 },
  ice: { name: "Etch", index: 3, blurb: "Black chrome engraved by machine, a new pattern every set, team-color foil in the cuts. 250 printed.", numbered: true, glow: "#bfefff", reveal: 2 },
  glass: { name: "Stained Glass", index: 10, blurb: "A gothic window of hammered cathedral glass, lit from behind. 150 printed.", numbered: true, glow: "#ffb347", reveal: 2 },
  nebula: { name: "Nebula", index: 8, blurb: "Deep space, a ringed planet and shooting stars. Watch for the UFO. 99 printed.", numbered: true, glow: "#b18cff", reveal: 2 },
  goldfoil: { name: "Gold", index: 4, blurb: "The whole print re-struck in gold, with fine engraving and black lacquer. 50 printed.", numbered: true, glow: "#ffd766", reveal: 2 },
  molten: { name: "Molten", index: 9, blurb: "Cracked basalt, flowing lava and a molten-gold number that drips. 25 printed.", numbered: true, glow: "#ff6a1a", reveal: 3 },
  super: { name: "Apex", index: 5, blurb: "A turning gold spiral that splits the light into color, with god rays behind the number. The chase. 10 printed.", numbered: true, glow: "#ff9adf", reveal: 3 },
  moment: { name: "Moment", index: 6, blurb: "A game people will talk about. 10 printed.", numbered: true, glow: "#f5cd57", reveal: 3 },
  black: { name: "Black 1/1", index: 11, blurb: "Black chrome, gold leaf and a diamond border. One copy per game, ever.", numbered: true, glow: "#e7c778", reveal: 3 },
};

export function foilFor(finish: Finish | MultiplierFinish): Foil {
  return FOILS[finish];
}

/* ----------------------------------------------------------------- scene */

/** Time of day and weather the set paints over the team's city. */
export interface SkyPreset {
  /** Sky stops top → horizon → below the horizon. */
  sky: [string, string, string, string];
  /** Sun or moon disc color, or null for none. */
  disc: string | null;
  /** Where the disc sits, 0–1 across the card. */
  discX: number;
  /** Light rays from the disc. */
  rays: boolean;
  /** Weather layer. */
  weather: "clear" | "rain" | "fog" | "snow" | "heat";
  /** Buildings and their window light. */
  silhouette: string;
  windows: string;
  /** Floor reflection tint. */
  floor: string;
  /** Default frame/accent metal for the set when the finish is Base. */
  accent: string;
  /** Lit windows per 100 px of skyline. */
  windowDensity: number;
}

export const SKY: Record<SetDesign, SkyPreset> = {
  pinstripe: { sky: ["#0b1026", "#2b2a52", "#f0a24a", "#2a1a22"], disc: "#ffdca0", discX: 0.5, rays: true, weather: "clear", silhouette: "#141a2c", windows: "rgba(255,214,150,0.55)", floor: "rgba(240,160,80,0.35)", accent: "#e7c778", windowDensity: 4 },
  rings: { sky: ["#05070f", "#0d1530", "#2a3f7a", "#0a0f1e"], disc: "#dfe8ff", discX: 0.72, rays: false, weather: "rain", silhouette: "#070a14", windows: "rgba(120,200,255,0.75)", floor: "rgba(90,150,255,0.35)", accent: "#8fb4ff", windowDensity: 9 },
  circuit: { sky: ["#070512", "#1a0b3a", "#ff3fa4", "#12061c"], disc: null, discX: 0.5, rays: false, weather: "clear", silhouette: "#0a0612", windows: "rgba(255,80,200,0.8)", floor: "rgba(255,70,180,0.35)", accent: "#ff6fcf", windowDensity: 12 },
  monolith: { sky: ["#9fb3c8", "#d9e2ea", "#ffe3c4", "#8c8f96"], disc: "#fff2d8", discX: 0.3, rays: true, weather: "fog", silhouette: "#4a5668", windows: "rgba(255,230,190,0.35)", floor: "rgba(200,210,220,0.35)", accent: "#cfd8e2", windowDensity: 2 },
  halo: { sky: ["#000000", "#0a0804", "#3a2a08", "#050402"], disc: null, discX: 0.5, rays: true, weather: "clear", silhouette: "#030302", windows: "rgba(255,210,90,0.85)", floor: "rgba(245,205,87,0.4)", accent: "#f5cd57", windowDensity: 8 },
  wave: { sky: ["#1a1030", "#6a2a4a", "#ff8a3d", "#2a1420"], disc: "#ffb070", discX: 0.62, rays: false, weather: "heat", silhouette: "#1c1020", windows: "rgba(255,200,120,0.45)", floor: "rgba(255,140,70,0.4)", accent: "#ffb27a", windowDensity: 3 },
};

/* --------------------------------------------------------------- motion */

/** Tilt positions (x, y in −1…1) where a facet lines up with a studio light. */
export const FLASH_SPOTS: ReadonlyArray<readonly [number, number]> = [[0.32, 0.18], [-0.41, -0.26], [0.12, -0.44], [-0.2, 0.38], [0.48, -0.1], [-0.05, 0.05]];

/** Seconds between idle light sweeps on the two top tiers. */
export const IDLE_SWEEP_EVERY: [number, number] = [7, 11];

/** The level-up sequence, in seconds from the start. */
export const LEVEL_UP = {
  charge: 0.7,
  crack: 1.25,
  burst: 1.9,
  spin: 2.5,
  grow: 3.9,
  land: 4.5,
} as const;

/**
 * Where a level-up is in its sequence at `t` seconds. Everything the shader and
 * the DOM need, derived in one place so the preview and the app can't drift.
 */
export interface LevelUpFrame {
  charge: number;
  crack: number;
  shatter: number;
  burst: number;
  void: number;
  /** 0–1 of a full turn. */
  spin: number;
  /** −1 off, else the crystallization radius 0–1.15. */
  grow: number;
  /** Shake strength in px. */
  jitter: number;
  /** Which material to draw: the old one until the card has turned away. */
  nextMaterial: boolean;
  done: boolean;
}

const ease = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const easeOut = (u: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);

export function levelUpFrame(t: number): LevelUpFrame {
  const z: LevelUpFrame = { charge: 0, crack: 0, shatter: 0, burst: 0, void: 0, spin: 0, grow: -1, jitter: 0, nextMaterial: false, done: false };
  if (t < 0) return z;
  if (t < LEVEL_UP.charge) { const u = t / LEVEL_UP.charge; return { ...z, charge: ease(u), jitter: u * u * 1.2 }; }
  if (t < LEVEL_UP.crack) { const u = (t - LEVEL_UP.charge) / (LEVEL_UP.crack - LEVEL_UP.charge); return { ...z, charge: 1 - u * 0.5, crack: easeOut(u), jitter: 1.2 + u * 2 }; }
  if (t < LEVEL_UP.burst) { const u = (t - LEVEL_UP.crack) / (LEVEL_UP.burst - LEVEL_UP.crack); return { ...z, shatter: ease(u), burst: Math.max(0, 1 - u * 4), void: ease(u * 1.5 - 0.5), jitter: Math.max(0, 1 - u * 2) * 3 }; }
  if (t < LEVEL_UP.spin) { const u = (t - 1.8) / (LEVEL_UP.spin - 1.8); const sp = ease(u); return { ...z, shatter: 1, void: 1, spin: sp, nextMaterial: sp > 0.5 }; }
  if (t < LEVEL_UP.grow) { const u = (t - LEVEL_UP.spin) / (LEVEL_UP.grow - LEVEL_UP.spin); return { ...z, grow: ease(u) * 1.15, void: Math.max(0, 1 - u * 3), spin: 1, nextMaterial: true }; }
  if (t < LEVEL_UP.land) return { ...z, spin: 1, nextMaterial: true };
  return { ...z, spin: 1, nextMaterial: true, done: true };
}

/** Which of the flash sweet spots a tilt is sitting in, or −1. */
export function flashSpotAt(x: number, y: number, radius = 0.05): number {
  for (let i = 0; i < FLASH_SPOTS.length; i += 1) {
    const [sx, sy] = FLASH_SPOTS[i]!;
    if (Math.hypot(x - sx, y - sy) < radius) return i;
  }
  return -1;
}
