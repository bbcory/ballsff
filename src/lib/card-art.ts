/**
 * Player Card and Moment artwork, drawn on a canvas by the app. One renderer
 * for the screen and for saved images, so exports always match what you see.
 *
 * No player photos, no team or league logos, no figures: the hero is the
 * player's number, sculpted in the tier's metal inside a full-card design that
 * changes every season. Premium comes from materials, light and type. Fixed colors (not CSS theme vars) so exports never go black.
 */
import {
  MOMENT_LABEL,
  TIER_LABEL,
  tierIndex,
  type CardSport,
  type CardTier,
  type MomentRarity,
} from "./cards";
import {
  FINISH_LABEL,
  FINISH_ODDS,
  MULTIPLIER_STATS,
  PACK_KIND_LABEL,
  STAMPS,
  setCode,
  type Finish,
  type MultiplierFinish,
  type PackKind,
  type SetDesign,
  type StampKey,
} from "./packs";
import { drawPlayerOverlay, drawSetPrint, octo, PLAYER_CUT, playerMask, teamStripes } from "./card-print";
import type { CardType } from "./card-types";
import { drawGem, STILL_TILT } from "./card-gl";
import { MATERIALS } from "./card-materials";

/**
 * A Player Card face as it looks in the app: the gem material from the GPU
 * renderer plus the printed overlay, at (0,0)–(CARD_W,CARD_H). Used for saved
 * and shared images. Falls back to the 2D Signature painter without WebGL.
 */
export function drawPlayerCardFace(g: CanvasRenderingContext2D, spec: CardArtSpec) {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    const [teamA, teamB] = teamStripes(spec);
    const ok = drawGem(c, CARD_W, CARD_H, { material: MATERIALS[spec.tier], tilt: STILL_TILT, time: 1.5, mint: spec.mint === 1, teamA, teamB, flash: 0, flashUV: [0.5, 0.5], sweep: -1 }, `pm:${spec.jersey}:${spec.name}`, () => playerMask(spec));
    if (ok) {
      g.save();
      octo(g, 0, 0, CARD_W, CARD_H, PLAYER_CUT);
      g.clip();
      g.drawImage(c, 0, 0, CARD_W, CARD_H);
      g.restore();
      drawPlayerOverlay(g, spec);
      return;
    }
  }
  drawPlayerCard(g, spec);
}

export const DISPLAY_FONT = "'Bebas Neue', 'Archivo', 'Impact', sans-serif";
export const BODY_FONT = "'Barlow', 'Inter', system-ui, -apple-system, sans-serif";

/* ---------------------------------------------------------------- palettes */

export interface TierPalette {
  /** Background gradient, top → bottom. */
  bg: [string, string, string];
  /** Frame metal stops. */
  metal: string[];
  /** Highlight used for motif lines, bars and crest. */
  accent: string;
  ink: string;
  muted: string;
  glow: string | null;
}

export const TIER_PALETTE: Record<CardTier, TierPalette> = {
  base: { bg: ["#2a2f37", "#1b1f25", "#111418"], metal: ["#5b626d", "#3a4048", "#6b737e", "#3a4048"], accent: "#9aa3ae", ink: "#eef1f5", muted: "#9aa3ae", glow: null },
  bronze: { bg: ["#4a2a17", "#2a170c", "#170c06"], metal: ["#e2a06b", "#9c5a2c", "#f0b886", "#7a4220"], accent: "#e8a46e", ink: "#fff3e8", muted: "#d9a983", glow: "rgba(232,140,80,0.35)" },
  silver: { bg: ["#4d5560", "#2b3139", "#171b20"], metal: ["#f4f7fa", "#9aa3ae", "#ffffff", "#7d8691"], accent: "#e6ebf1", ink: "#ffffff", muted: "#c3cbd4", glow: "rgba(220,230,240,0.25)" },
  gold: { bg: ["#45300a", "#221804", "#0f0a02"], metal: ["#fff1b3", "#d4a32a", "#fff7d1", "#a8780f"], accent: "#ffd766", ink: "#fffaf0", muted: "#e9cf86", glow: "rgba(255,200,70,0.4)" },
  platinum: { bg: ["#5f6f80", "#2f3946", "#171d26"], metal: ["#ffffff", "#c7d3df", "#eef4fb", "#9fb0c2"], accent: "#e9f3ff", ink: "#ffffff", muted: "#cddbea", glow: "rgba(200,225,255,0.4)" },
  diamond: { bg: ["#16244f", "#0d1533", "#070b1d"], metal: ["#bff3ff", "#8fb4ff", "#f1d4ff", "#7be0ff", "#c9b6ff"], accent: "#a9ecff", ink: "#ffffff", muted: "#b9cdf5", glow: "rgba(130,200,255,0.5)" },
  legend: { bg: ["#3a0f3d", "#1b0b2e", "#090616"], metal: ["#ffd1a8", "#c86a8a", "#ffe6c9", "#8e3f74"], accent: "#ffb38a", ink: "#fff6ef", muted: "#e7b9c6", glow: "rgba(255,120,150,0.45)" },
  goat: { bg: ["#151107", "#080704", "#020202"], metal: ["#fff0b8", "#c99a22", "#ffe48a", "#7d5a09", "#f7d36a"], accent: "#f5cd57", ink: "#fff8e1", muted: "#cdb26a", glow: "rgba(245,205,87,0.5)" },
};

export const MOMENT_PALETTE: Record<MomentRarity, { bg: [string, string]; metal: string[]; accent: string; ink: string; muted: string }> = {
  highlight: { bg: ["#123447", "#081520"], metal: ["#d9f6ff", "#6fc3e0", "#ffffff", "#4a95b3"], accent: "#8fe3ff", ink: "#f2fbff", muted: "#9fc8d8" },
  signature: { bg: ["#1a1406", "#060503"], metal: ["#fff1b3", "#c9961c", "#fff7d1", "#8c650c"], accent: "#ffd766", ink: "#fffaf0", muted: "#d9c38a" },
  historic: { bg: ["#121212", "#020202"], metal: ["#ffe9a8", "#b8861a", "#fff4cc", "#6e4f0a", "#e8c25a"], accent: "#f1c75a", ink: "#fffaf0", muted: "#c9b27a" },
};

/* ------------------------------------------------------------------ specs */

export interface CardArtSpec {
  sport: CardSport;
  name: string;
  position: string;
  team: string;
  jersey: string;
  tier: CardTier;
  /** 0–1 progress toward the next tier. */
  progress: number;
  xp: number;
  mint: number;
  minted: number;
  season: string;
  games: number;
  bestScore: number;
  moments: MomentRarity[];
  owner?: string | undefined;
  /** Team's primary color ("#RRGGBB"); colors the artwork. */
  teamColor?: string | undefined;
  /** Set Cards of this player you own (shown on the card when given). */
  setCards?: number | undefined;
}

export interface MomentArtSpec {
  sport: CardSport;
  name: string;
  position: string;
  team: string;
  opponent: string;
  gameDate: string;
  finalScore: string;
  rarity: MomentRarity;
  bbScore: number;
  milestone: string;
  headline: string;
  statLine: Record<string, number>;
  copyNo: number | null;
  copies: number;
}

/* ---------------------------------------------------------------- helpers */

type Ctx = CanvasRenderingContext2D;

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function metalGradient(g: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => grad.addColorStop(i / Math.max(1, stops.length - 1), c));
  return grad;
}

function fit(g: Ctx, text: string, font: (size: number) => string, start: number, max: number, min = 20) {
  let size = start;
  g.font = font(size);
  while (size > min && g.measureText(text).width > max) {
    size -= 2;
    g.font = font(size);
  }
  return size;
}

function clip(g: Ctx, t: string, max: number) {
  if (g.measureText(t).width <= max) return t;
  let s = t;
  while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function alpha(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Rotate a color's hue (edition accent shift). */
export function shiftHue(hex: string, deg: number) {
  if (!deg) return hex;
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r1)}${to(g1)}${to(b1)}`;
}

/** Deterministic pseudo-random numbers, so a card always draws the same. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------- color helpers */

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, "0");
  return `#${to(r1)}${to(g1)}${to(b1)}`;
}

/** A team color bright enough to glow (navy and black teams still light up). */
export function vividColor(hex: string): string {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  if (s < 0.12) return hslToHex(h, s, Math.max(l, 0.62));
  return hslToHex(h, Math.max(s, 0.6), Math.min(0.62, Math.max(l, 0.5)));
}

/** The same color, much darker (for deep backgrounds). */
function deepColor(hex: string, l = 0.12): string {
  const [h, s] = rgbToHsl(...hexToRgb(hex));
  return hslToHex(h, Math.min(s, 0.7), l);
}

function validHex(c: string | undefined): string | null {
  return c && /^#[0-9a-f]{6}$/i.test(c) ? c : null;
}

/* ------------------------------------------------------------- tier extras */

/* ------------------------------------------------------------- tier extras */

function drawTierLight(g: Ctx, tier: CardTier, w: number, h: number, seed: string, accent: string) {
  const level = tierIndex(tier);
  // Silver and up: a soft diagonal sheen across the face.
  if (level >= 2) {
    const sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0.28, "rgba(255,255,255,0)");
    sheen.addColorStop(0.42, `rgba(255,255,255,${level >= 3 ? 0.12 : 0.08})`);
    sheen.addColorStop(0.5, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
  }
  if (tier === "diamond") {
    const rnd = seeded(`${seed}-facets`);
    const colors = ["#7be0ff", "#c9b6ff", "#f1d4ff", "#8fb4ff", "#bff3ff"];
    for (let i = 0; i < 38; i += 1) {
      const x = rnd() * w, y = rnd() * h * 0.75, s = 60 + rnd() * 160;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s * (rnd() - 0.2), y + s * 0.9);
      g.lineTo(x - s * (rnd() - 0.2), y + s * (0.4 + rnd() * 0.5));
      g.closePath();
      g.fillStyle = alpha(colors[i % colors.length]!, 0.06 + rnd() * 0.08);
      g.fill();
    }
  }
  if (tier === "legend") {
    for (const [cy, c, a] of [[h * 0.22, "#ff7aa8", 0.28], [h * 0.34, "#ffb38a", 0.22], [h * 0.46, "#8a6bff", 0.24]] as const) {
      const band = g.createLinearGradient(0, cy - 120, 0, cy + 120);
      band.addColorStop(0, "rgba(0,0,0,0)");
      band.addColorStop(0.5, alpha(c, a));
      band.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = band;
      g.beginPath();
      g.moveTo(0, cy);
      for (let x = 0; x <= w; x += 20) g.lineTo(x, cy + Math.sin(x / 140 + cy) * 50);
      g.lineTo(w, cy + 160); g.lineTo(0, cy + 160); g.closePath();
      g.fill();
    }
  }
  if (tier === "goat") {
    const rnd = seeded(`${seed}-dust`);
    for (let i = 0; i < 140; i += 1) {
      const x = rnd() * w, y = rnd() * h, r = 0.8 + rnd() * 2.6;
      g.fillStyle = alpha(accent, 0.25 + rnd() * 0.6);
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
}

function drawCrest(g: Ctx, tier: CardTier, x: number, y: number, size: number, metal: string[], ink: string) {
  const level = tierIndex(tier);
  g.save();
  g.translate(x, y);
  // Shield gains points as tiers climb: hexagon → shield → star-topped shield.
  g.beginPath();
  const s = size / 2;
  g.moveTo(0, -s);
  g.lineTo(s * 0.9, -s * 0.55);
  g.lineTo(s * 0.9, s * 0.25);
  g.quadraticCurveTo(s * 0.6, s * 0.85, 0, s);
  g.quadraticCurveTo(-s * 0.6, s * 0.85, -s * 0.9, s * 0.25);
  g.lineTo(-s * 0.9, -s * 0.55);
  g.closePath();
  g.fillStyle = metalGradient(g, -s, -s, s, s, metal);
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.stroke();
  g.fillStyle = "rgba(0,0,0,0.55)";
  g.font = `${Math.round(size * 0.42)}px ${DISPLAY_FONT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(tier === "goat" ? "G" : String(level + 1), 0, size * 0.03);
  if (level >= 6) {
    g.fillStyle = ink;
    for (const dx of [-s * 0.45, 0, s * 0.45]) {
      g.beginPath(); g.arc(dx, -s * 1.08, size * 0.035, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
}

/* ------------------------------------------------------------ set designs */

/**
 * Every set is a full card design of its own — frame cut, background artwork,
 * hero number treatment and name plate — not just a tint. Set Cards (from
 * packs) use these; the Player Card has its own permanent Signature design.
 */
type EditionKey = SetDesign;
type FrameKind = "round" | "chamfer" | "square";

interface Scene {
  g: Ctx;
  spec: { name: string };
  pal: TierPalette;
  /** Tier highlight after the edition's hue shift. */
  accent: string;
  /** Glow-ready team color (falls back to the accent). */
  team: string;
  /** Dark version of the team color for backgrounds. */
  teamDeep: string;
  seed: string;
  level: number;
  W: number;
  H: number;
}

interface EditionArt {
  frame: FrameKind;
  /** Name block alignment. */
  align: "left" | "center";
  /** Full-face background artwork (drawn under the tier light). */
  background: (s: Scene) => void;
  /** The hero: the player's number as a big sculpted piece. */
  hero: (s: Scene, text: string) => void;
  /** Optional art behind the surname. */
  plate?: (s: Scene) => void;
}

function framePath(g: Ctx, kind: FrameKind, x: number, y: number, w: number, h: number, r: number) {
  if (kind === "chamfer") {
    const c = Math.max(8, r * 1.15);
    g.beginPath();
    g.moveTo(x + c, y);
    g.lineTo(x + w - c, y);
    g.lineTo(x + w, y + c);
    g.lineTo(x + w, y + h - c);
    g.lineTo(x + w - c, y + h);
    g.lineTo(x + c, y + h);
    g.lineTo(x, y + h - c);
    g.lineTo(x, y + c);
    g.closePath();
    return;
  }
  rr(g, x, y, w, h, kind === "square" ? Math.max(6, r * 0.32) : r);
}

/** What the hero shows: jersey number, else his last name (never initials — they read as a code). */
export function heroText(spec: Pick<CardArtSpec, "jersey" | "name">): string {
  const j = (spec.jersey ?? "").replace(/[^0-9]/g, "").slice(0, 2);
  if (j) return j;
  const parts = spec.name.trim().split(/\s+/).filter(Boolean);
  const last = parts.filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(p)).pop() ?? parts[0] ?? "";
  return last.replace(/[^A-Za-z0-9'-]/g, "").toUpperCase() || "BB";
}

interface NumeralOpts {
  /** Target cap height-ish size in px; shrinks to fit maxW. */
  size: number;
  maxW: number;
  /** Extrusion depth in px (down-right). */
  depth: number;
  /** Italic lean (canvas skew; negative leans right). */
  skew?: number;
  face: string[];
  side: [string, string];
  rim: string;
  glow?: string | null;
  glowBlur?: number;
  /** Neon tube look: glowing outline instead of solid metal. */
  neon?: { tube: string; core: string } | undefined;
}

/** A big extruded, beveled, lit numeral centered on cx with its baseline at base. */
function drawNumeral(g: Ctx, text: string, cx: number, base: number, o: NumeralOpts) {
  g.save();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  let size = o.size;
  g.font = `${size}px ${DISPLAY_FONT}`;
  const wide = g.measureText(text).width;
  if (wide > o.maxW) { size = Math.floor((size * o.maxW) / wide); g.font = `${size}px ${DISPLAY_FONT}`; }
  g.translate(cx, base);
  if (o.skew) g.transform(1, 0, o.skew, 1, 0, 0);
  const top = -size * 0.74;

  // Cast shadow on the stage.
  g.save();
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 50;
  g.shadowOffsetX = o.depth * 0.6;
  g.shadowOffsetY = o.depth * 1.1 + 10;
  g.fillStyle = "rgba(0,0,0,0.6)";
  g.fillText(text, 0, 0);
  g.restore();

  if (o.neon) {
    // Dark glass body with glowing tubes.
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.fillText(text, 0, 0);
    g.lineJoin = "round";
    g.shadowColor = o.neon.tube;
    for (const [w, blur, a] of [[22, 60, 0.35], [12, 30, 0.7], [6, 12, 1]] as const) {
      g.shadowBlur = blur;
      g.lineWidth = w;
      g.strokeStyle = alpha(o.neon.tube, a);
      g.strokeText(text, 0, 0);
    }
    g.shadowBlur = 8;
    g.shadowColor = "#ffffff";
    g.lineWidth = 3;
    g.strokeStyle = o.neon.core;
    g.strokeText(text, 0, 0);
    g.restore();
    return;
  }

  // Extrusion: stacked layers, darkest at the back.
  const steps = Math.max(1, Math.round(o.depth / 2));
  for (let i = steps; i >= 1; i -= 1) {
    const t = i / steps;
    const side = g.createLinearGradient(0, top, 0, 0);
    side.addColorStop(0, o.side[0]);
    side.addColorStop(1, o.side[1]);
    g.fillStyle = side;
    g.globalAlpha = 1 - t * 0.25;
    g.fillText(text, i * 2 * 0.62, i * 2);
  }
  g.globalAlpha = 1;
  // Dark seam between side and face.
  g.lineJoin = "round";
  g.lineWidth = 8;
  g.strokeStyle = "rgba(0,0,0,0.55)";
  g.strokeText(text, 0, 0);

  // Face in polished metal, with a glow for higher tiers.
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowBlur ?? 70; }
  g.fillStyle = metalGradient(g, -size * 0.3, top, size * 0.25, 0, o.face);
  g.fillText(text, 0, 0);
  g.shadowBlur = 0;

  // Specular band across the upper face.
  const spec = g.createLinearGradient(0, top, 0, 0);
  spec.addColorStop(0, "rgba(255,255,255,0.0)");
  spec.addColorStop(0.18, "rgba(255,255,255,0.55)");
  spec.addColorStop(0.3, "rgba(255,255,255,0.05)");
  spec.addColorStop(0.62, "rgba(255,255,255,0)");
  spec.addColorStop(0.86, "rgba(0,0,0,0.18)");
  spec.addColorStop(1, "rgba(0,0,0,0.32)");
  g.fillStyle = spec;
  g.fillText(text, 0, 0);

  // Bevel: bright rim, then a fine inner line.
  g.lineWidth = 4;
  g.strokeStyle = o.rim;
  g.strokeText(text, 0, 0);
  g.lineWidth = 1.5;
  g.strokeStyle = "rgba(255,255,255,0.65)";
  g.strokeText(text, -1.5, -1.5);
  g.restore();
}

function numeralFor(s: Scene, extra: Partial<NumeralOpts> = {}): NumeralOpts {
  const m = s.pal.metal;
  return {
    size: 640,
    maxW: s.W - 220,
    depth: 22 + s.level * 2,
    face: m,
    side: [deepColor(s.team, 0.22), "#050608"],
    rim: alpha(m[0] ?? "#ffffff", 0.9),
    glow: s.pal.glow,
    glowBlur: 60 + s.level * 6,
    ...extra,
  };
}

/** Thin light streaks (speed lines) used by several editions. */
function streaks(g: Ctx, s: Scene, count: number, angle: number, color: string, y0: number, y1: number) {
  const rnd = seeded(`${s.seed}-streaks`);
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < count; i += 1) {
    const y = y0 + rnd() * (y1 - y0);
    const x = rnd() * s.W;
    const len = 120 + rnd() * 380;
    const grad = g.createLinearGradient(x, y, x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    grad.addColorStop(0, alpha(color, 0));
    grad.addColorStop(0.5, alpha(color, 0.18 + rnd() * 0.3));
    grad.addColorStop(1, alpha(color, 0));
    g.strokeStyle = grad;
    g.lineWidth = 1 + rnd() * 3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    g.stroke();
  }
  g.restore();
}

function glowAt(g: Ctx, x: number, y: number, r: number, color: string, a: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, alpha(color, a));
  grad.addColorStop(0.5, alpha(color, a * 0.35));
  grad.addColorStop(1, alpha(color, 0));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

const HERO_Y = 790;

const EDITION_ART: Record<EditionKey, EditionArt> = {
  /* Genesis — "Prizm Burst": shards of light explode from behind a leaning chrome number. */
  pinstripe: {
    frame: "chamfer",
    align: "left",
    background(s) {
      const { g, W, H } = s;
      const cx = W * 0.5, cy = 520;
      const rnd = seeded(`${s.seed}-burst`);
      g.save();
      const rays = 30;
      for (let i = 0; i < rays; i += 1) {
        const a0 = (i / rays) * Math.PI * 2 + rnd() * 0.05;
        const a1 = a0 + (Math.PI * 2) / rays * (0.35 + rnd() * 0.4);
        const R = H * 1.2;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
        g.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
        g.closePath();
        const grad = g.createRadialGradient(cx, cy, 40, cx, cy, R * 0.7);
        const c = i % 3 === 0 ? s.team : i % 3 === 1 ? s.accent : "#ffffff";
        grad.addColorStop(0, alpha(c, 0.42));
        grad.addColorStop(0.45, alpha(c, 0.1));
        grad.addColorStop(1, alpha(c, 0));
        g.fillStyle = grad;
        g.fill();
      }
      g.restore();
      glowAt(g, cx, cy, 420, s.team, 0.75);
      glowAt(g, cx, cy, 170, "#ffffff", 0.35);
      // Prism shards floating in front of the burst.
      for (let i = 0; i < 16; i += 1) {
        const x = rnd() * W, y = 180 + rnd() * 700, z = 30 + rnd() * 90;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + z, y + z * 0.35);
        g.lineTo(x + z * 0.4, y + z * 1.3);
        g.closePath();
        const grad = g.createLinearGradient(x, y, x + z, y + z);
        grad.addColorStop(0, alpha("#ffffff", 0.22));
        grad.addColorStop(1, alpha(i % 2 ? s.accent : s.team, 0.05));
        g.fillStyle = grad;
        g.fill();
      }
      streaks(g, s, 26, -0.42, "#ffffff", 200, 900);
    },
    hero(s, text) {
      drawNumeral(s.g, text, s.W * 0.52, HERO_Y, numeralFor(s, { skew: -0.16, size: 620, maxW: 660 }));
    },
    plate(s) {
      const { g, W } = s;
      g.save();
      g.beginPath();
      g.moveTo(40, 892);
      g.lineTo(W - 40, 862);
      g.lineTo(W - 40, 1072);
      g.lineTo(40, 1102);
      g.closePath();
      const band = g.createLinearGradient(0, 862, W, 1102);
      band.addColorStop(0, alpha(s.teamDeep, 0.95));
      band.addColorStop(0.6, alpha(deepColor(s.team, 0.2), 0.85));
      band.addColorStop(1, alpha(s.teamDeep, 0.4));
      g.fillStyle = band;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = metalGradient(g, 0, 0, W, 0, s.pal.metal);
      g.beginPath(); g.moveTo(40, 892); g.lineTo(W - 40, 862); g.stroke();
      g.beginPath(); g.moveTo(40, 1102); g.lineTo(W - 40, 1072); g.stroke();
      g.restore();
    },
  },

  /* Meridian — "Orbit": the number sits in a huge watch-bezel medallion with orbiting rings. */
  rings: {
    frame: "round",
    align: "center",
    background(s) {
      const { g, W } = s;
      const cx = W / 2, cy = 570, R = 315;
      const rnd = seeded(`${s.seed}-stars`);
      for (let i = 0; i < 120; i += 1) {
        g.fillStyle = alpha("#ffffff", 0.15 + rnd() * 0.6);
        g.beginPath(); g.arc(rnd() * W, rnd() * 1150, 0.6 + rnd() * 1.8, 0, Math.PI * 2); g.fill();
      }
      glowAt(g, cx, cy, R * 1.6, s.team, 0.55);
      // Medallion body.
      const disc = g.createRadialGradient(cx - 90, cy - 120, 30, cx, cy, R);
      disc.addColorStop(0, deepColor(s.team, 0.34));
      disc.addColorStop(0.7, deepColor(s.team, 0.13));
      disc.addColorStop(1, "#05060a");
      g.fillStyle = disc;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
      // Bezel ring in metal with ticks.
      g.lineWidth = 26;
      g.strokeStyle = metalGradient(g, cx - R, cy - R, cx + R, cy + R, s.pal.metal);
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(0,0,0,0.5)";
      g.beginPath(); g.arc(cx, cy, R - 14, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * Math.PI * 2;
        const long = i % 5 === 0;
        g.strokeStyle = alpha(s.accent, long ? 0.9 : 0.45);
        g.lineWidth = long ? 5 : 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26));
        g.lineTo(cx + Math.cos(a) * (R - (long ? 62 : 44)), cy + Math.sin(a) * (R - (long ? 62 : 44)));
        g.stroke();
      }
      // Orbits: tilted ellipses with riding dots.
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const [rx, ry, rot, c, dot] of [[470, 120, -0.32, s.accent, 0.2], [430, 95, 0.4, s.team, 2.4], [520, 150, 0.08, "#ffffff", 4.1]] as const) {
        g.lineWidth = 3;
        g.strokeStyle = alpha(c, 0.5);
        g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); g.stroke();
        const px = cx + Math.cos(dot) * rx * Math.cos(rot) - Math.sin(dot) * ry * Math.sin(rot);
        const py = cy + Math.cos(dot) * rx * Math.sin(rot) + Math.sin(dot) * ry * Math.cos(rot);
        glowAt(g, px, py, 40, c, 0.9);
        g.fillStyle = "#ffffff";
        g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    },
    hero(s, text) {
      drawNumeral(s.g, text, s.W / 2, 570 + 165, numeralFor(s, { size: 440, maxW: 470, depth: 16 + s.level * 2 }));
    },
  },

  /* Circuit — "Neon Grid": a glowing tube number over a sunset disc and a racing grid floor. */
  circuit: {
    frame: "chamfer",
    align: "left",
    background(s) {
      const { g, W } = s;
      const horizon = 700;
      const sky = g.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, "#04040a");
      sky.addColorStop(1, deepColor(s.team, 0.2));
      g.fillStyle = sky;
      g.fillRect(0, 0, W, horizon);
      // Sliced sun disc.
      const sun = g.createLinearGradient(0, 260, 0, horizon);
      sun.addColorStop(0, s.accent);
      sun.addColorStop(1, s.team);
      g.save();
      g.beginPath(); g.arc(W / 2, horizon, 330, Math.PI, 0); g.closePath(); g.clip();
      g.fillStyle = sun;
      g.globalAlpha = 0.85;
      g.fillRect(0, 300, W, horizon);
      g.globalAlpha = 1;
      g.fillStyle = "#04040a";
      for (let k = 0; k < 8; k += 1) { const y = horizon - 30 - k * 34; g.fillRect(0, y, W, 4 + (7 - k) * 1.6); }
      g.restore();
      glowAt(g, W / 2, horizon, 520, s.team, 0.5);
      // Grid floor in perspective.
      const floor = g.createLinearGradient(0, horizon, 0, 1200);
      floor.addColorStop(0, deepColor(s.team, 0.14));
      floor.addColorStop(1, "#020205");
      g.fillStyle = floor;
      g.fillRect(0, horizon, W, 600);
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = alpha(s.accent, 0.55);
      g.shadowColor = s.accent;
      g.shadowBlur = 10;
      g.lineWidth = 2;
      for (let i = -14; i <= 14; i += 1) {
        g.beginPath(); g.moveTo(W / 2 + i * 22, horizon); g.lineTo(W / 2 + i * 150, 1260); g.stroke();
      }
      for (let k = 1; k < 14; k += 1) {
        const y = horizon + Math.pow(k / 13, 2.1) * 560;
        g.globalAlpha = 0.25 + (k / 13) * 0.75;
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      }
      g.restore();
      g.fillStyle = alpha("#ffffff", 0.9);
      g.fillRect(0, horizon - 1, W, 2);
      // HUD brackets around the hero.
      g.strokeStyle = alpha(s.accent, 0.85);
      g.lineWidth = 5;
      for (const [x, y, dx, dy] of [[110, 230, 1, 1], [W - 110, 230, -1, 1], [110, 820, 1, -1], [W - 110, 820, -1, -1]] as const) {
        g.beginPath(); g.moveTo(x, y + dy * 60); g.lineTo(x, y); g.lineTo(x + dx * 60, y); g.stroke();
      }
    },
    hero(s, text) {
      drawNumeral(s.g, text, s.W / 2, 720, numeralFor(s, { size: 560, maxW: s.W - 300, skew: -0.08, neon: { tube: s.team, core: "#ffffff" } }));
    },
    plate(s) {
      const { g } = s;
      g.fillStyle = alpha(s.accent, 0.9);
      g.fillRect(70, 905, 10, 150);
      g.fillStyle = alpha("#000000", 0.45);
      g.fillRect(80, 905, s.W - 150, 150);
    },
  },

  /* Monolith — the surname stacked as a giant engraved wall, the number in a lit stone slab. */
  monolith: {
    frame: "square",
    align: "left",
    background(s) {
      const { g, W, H, spec } = s;
      const last = (spec.name.trim().split(/\s+/).pop() ?? "BB").toUpperCase();
      g.save();
      g.font = `300px ${DISPLAY_FONT}`;
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      for (let row = 0; row < 6; row += 1) {
        const y = 250 + row * 240;
        const off = (row % 2) * -180;
        g.fillStyle = alpha(s.accent, row % 2 ? 0.05 : 0.08);
        g.strokeStyle = alpha(s.accent, 0.12);
        g.lineWidth = 2;
        let x = off;
        while (x < W) { g.fillText(last, x, y); g.strokeText(last, x, y); x += g.measureText(last).width + 60; }
      }
      g.restore();
      // Slab.
      const sx = W / 2 - 230, sw = 460, sy = 250, sh = 650;
      glowAt(g, W / 2, 260, 520, s.team, 0.6);
      g.save();
      g.shadowColor = "rgba(0,0,0,0.8)";
      g.shadowBlur = 60;
      g.shadowOffsetY = 30;
      const slab = g.createLinearGradient(sx, 0, sx + sw, 0);
      slab.addColorStop(0, deepColor(s.team, 0.1));
      slab.addColorStop(0.5, deepColor(s.team, 0.24));
      slab.addColorStop(1, deepColor(s.team, 0.07));
      g.fillStyle = slab;
      g.fillRect(sx, sy, sw, sh);
      g.restore();
      g.fillStyle = metalGradient(g, sx, sy, sx + sw, sy, s.pal.metal);
      g.fillRect(sx - 6, sy, 12, sh);
      g.fillRect(sx + sw - 6, sy, 12, sh);
      g.fillRect(sx - 6, sy - 6, sw + 12, 14);
      // Light shaft down the slab.
      const shaft = g.createLinearGradient(0, sy, 0, sy + sh);
      shaft.addColorStop(0, "rgba(255,255,255,0.28)");
      shaft.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = shaft;
      g.beginPath(); g.moveTo(W / 2 - 60, sy); g.lineTo(W / 2 + 60, sy); g.lineTo(W / 2 + 200, sy + sh); g.lineTo(W / 2 - 200, sy + sh); g.closePath(); g.fill();
      void H;
    },
    hero(s, text) {
      drawNumeral(s.g, text, s.W / 2, 790, numeralFor(s, { size: 560, maxW: 400, depth: 30 + s.level * 2 }));
    },
  },

  /* Halo — a cathedral window: stained-glass panes, light rays and a glowing halo ring. */
  halo: {
    frame: "round",
    align: "center",
    background(s) {
      const { g, W } = s;
      const cx = W / 2, top = 250, bottom = 870, half = 330;
      const arch = () => {
        g.beginPath();
        g.moveTo(cx - half, bottom);
        g.lineTo(cx - half, top + 300);
        g.quadraticCurveTo(cx - half, top, cx, top - 20);
        g.quadraticCurveTo(cx + half, top, cx + half, top + 300);
        g.lineTo(cx + half, bottom);
        g.closePath();
      };
      // Rays falling out of the window.
      g.save();
      g.globalCompositeOperation = "lighter";
      for (let i = -5; i <= 5; i += 1) {
        const beam = g.createLinearGradient(0, top, 0, 1250);
        beam.addColorStop(0, alpha(i % 2 ? s.accent : s.team, 0.16));
        beam.addColorStop(1, alpha(s.team, 0));
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(cx + i * 60 - 20, top + 200);
        g.lineTo(cx + i * 60 + 20, top + 200);
        g.lineTo(cx + i * 150 + 70, 1250);
        g.lineTo(cx + i * 150 - 70, 1250);
        g.closePath();
        g.fill();
      }
      g.restore();
      // Stained glass panes inside the arch.
      g.save();
      arch();
      g.clip();
      const pcx = cx, pcy = 560;
      const rnd = seeded(`${s.seed}-glass`);
      const colors = [s.team, s.accent, vividColor(shiftHue(s.team, 40)), "#ffffff", vividColor(shiftHue(s.accent, -50))];
      for (let ring = 0; ring < 5; ring += 1) {
        const n = 8 + ring * 4;
        for (let i = 0; i < n; i += 1) {
          const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
          const r0 = ring * 110, r1 = (ring + 1) * 110;
          g.beginPath();
          g.arc(pcx, pcy, r1, a0, a1);
          g.arc(pcx, pcy, r0, a1, a0, true);
          g.closePath();
          g.fillStyle = alpha(colors[Math.floor(rnd() * colors.length)]!, 0.16 + rnd() * 0.28 - ring * 0.02);
          g.fill();
          g.strokeStyle = "rgba(0,0,0,0.75)";
          g.lineWidth = 7;
          g.stroke();
        }
      }
      glowAt(g, pcx, pcy, 300, "#ffffff", 0.25);
      g.restore();
      // Stone/metal tracery around the arch.
      g.lineWidth = 22;
      g.strokeStyle = metalGradient(g, cx - half, top, cx + half, bottom, s.pal.metal);
      arch();
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(0,0,0,0.5)";
      arch();
      g.stroke();
      // Halo ring.
      g.save();
      g.shadowColor = s.accent;
      g.shadowBlur = 40;
      g.lineWidth = 10;
      g.strokeStyle = alpha(s.accent, 0.95);
      g.beginPath(); g.ellipse(cx, 345, 140, 30, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    },
    hero(s, text) {
      drawNumeral(s.g, text, s.W / 2, 830, numeralFor(s, { size: 520, maxW: 520, glow: s.pal.glow ?? alpha(s.accent, 0.4), glowBlur: 90 }));
    },
  },

  /* Tide — sweeping ribbons of team color pour across the card; the number surges with a motion trail. */
  wave: {
    frame: "round",
    align: "left",
    background(s) {
      const { g, W } = s;
      glowAt(g, W * 0.7, 380, 600, s.team, 0.45);
      const ribbons: Array<[number, number, string, number]> = [
        [260, 140, s.team, 0.55], [430, 120, s.accent, 0.35], [600, 170, s.team, 0.7], [790, 110, "#ffffff", 0.18], [930, 150, s.accent, 0.4],
      ];
      ribbons.forEach(([y, thick, c, a], i) => {
        const amp = 120 + i * 18;
        const path = (off: number) => {
          g.beginPath();
          g.moveTo(-40, y + off);
          g.bezierCurveTo(W * 0.3, y - amp + off, W * 0.6, y + amp + off, W + 40, y - 40 + off);
        };
        g.save();
        g.lineCap = "round";
        const grad = g.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, alpha(c, 0));
        grad.addColorStop(0.35, alpha(c, a));
        grad.addColorStop(1, alpha(c, a * 0.5));
        g.strokeStyle = grad;
        g.lineWidth = thick;
        path(0);
        g.stroke();
        // Crest highlight on each ribbon.
        g.strokeStyle = alpha("#ffffff", 0.35 * a + 0.05);
        g.lineWidth = 3;
        path(-thick / 2 + 4);
        g.stroke();
        g.restore();
      });
      // Spray.
      const rnd = seeded(`${s.seed}-spray`);
      for (let i = 0; i < 90; i += 1) {
        g.fillStyle = alpha(i % 3 ? "#ffffff" : s.accent, 0.2 + rnd() * 0.5);
        g.beginPath(); g.arc(rnd() * W, 160 + rnd() * 800, 1 + rnd() * 3.5, 0, Math.PI * 2); g.fill();
      }
      streaks(g, s, 30, 0.05, "#ffffff", 250, 850);
    },
    hero(s, text) {
      const o = numeralFor(s, { skew: -0.24, size: 600, maxW: 600 });
      const g = s.g;
      // Motion trail.
      g.save();
      g.textAlign = "center";
      g.font = `${o.size}px ${DISPLAY_FONT}`;
      const wide = g.measureText(text).width;
      const size = wide > o.maxW ? Math.floor((o.size * o.maxW) / wide) : o.size;
      g.font = `${size}px ${DISPLAY_FONT}`;
      for (let k = 4; k >= 1; k -= 1) {
        g.save();
        g.translate(s.W * 0.55 - k * 46, HERO_Y);
        g.transform(1, 0, -0.24, 1, 0, 0);
        g.fillStyle = alpha(s.team, 0.1 + (4 - k) * 0.05);
        g.fillText(text, 0, 0);
        g.restore();
      }
      g.restore();
      drawNumeral(g, text, s.W * 0.55, HERO_Y, o);
    },
  },
};

/* ------------------------------------------------------ engraved details */

/** Guilloche rosette: fine rotated loops, like the engraving on a banknote. */
function drawGuilloche(g: Ctx, cx: number, cy: number, R: number, stroke: string | CanvasGradient, opts: { loops?: number; ratio?: number; width?: number } = {}) {
  const loops = opts.loops ?? 36;
  const ratio = opts.ratio ?? 0.38;
  g.save();
  g.strokeStyle = stroke;
  g.lineWidth = opts.width ?? 1.4;
  for (let k = 0; k < loops; k += 1) {
    g.beginPath();
    g.ellipse(cx, cy, R, R * ratio, (k / loops) * Math.PI, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

/** Text set around a circle (engraved ring lettering). */
function ringText(g: Ctx, text: string, cx: number, cy: number, r: number, size: number, color: string) {
  g.save();
  g.font = `${size}px ${DISPLAY_FONT}`;
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const chars = text.split("");
  const step = (Math.PI * 2) / chars.length;
  chars.forEach((ch, i) => {
    const a = -Math.PI / 2 + i * step;
    g.save();
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.rotate(a + Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  g.restore();
}

/** A laurel wreath around (cx, cy): a stem arc on each side with pointed leaves, in metal. */
function drawLaurel(g: Ctx, cx: number, cy: number, r: number, metal: string[]) {
  g.save();
  const fill = metalGradient(g, cx - r, cy - r, cx + r, cy + r, metal);
  for (const side of [-1, 1]) {
    const a0 = Math.PI / 2 + side * 0.32, a1 = Math.PI / 2 + side * 2.5;
    g.beginPath();
    g.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1));
    g.lineWidth = 5;
    g.strokeStyle = fill;
    g.stroke();
    for (let i = 0; i < 12; i += 1) {
      const t = i / 11;
      const a = a0 + (a1 - a0) * t;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const len = 46 - t * 16;
      for (const out of [1, -1]) {
        g.save();
        g.translate(x, y);
        // Leaves point along the stem toward the top, alternating outward and inward.
        g.rotate(a + side * Math.PI / 2 + out * side * 0.55);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
        g.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
        g.fillStyle = fill;
        g.fill();
        g.lineWidth = 1.2;
        g.strokeStyle = "rgba(0,0,0,0.45)";
        g.stroke();
        g.restore();
      }
    }
  }
  g.restore();
}

/** Brushed lines on a frame, inside its own path. */
function brushFrame(g: Ctx, kind: FrameKind, W: number, H: number, R: number) {
  g.save();
  framePath(g, kind, 0, 0, W, H, R);
  g.clip();
  g.globalAlpha = 0.08;
  g.strokeStyle = "#000000";
  g.lineWidth = 1;
  for (let y = 0; y < H; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 30); g.stroke(); }
  g.restore();
}

const PRISM = ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff"];

/* ------------------------------------------------- Player Card (Signature) */

export const CARD_W = 1000;
export const CARD_H = 1400;

/**
 * Draw a Player Card filling (0,0)–(CARD_W,CARD_H) of the current transform.
 * One permanent Signature design: the number sculpted in the tier's metal over
 * an engraved rosette. Each tier adds more — glow, light burst, prism
 * engraving, a laurel wreath, living light — so leveling up is the reward.
 */
export function drawPlayerCard(g: Ctx, spec: CardArtSpec) {
  const pal = TIER_PALETTE[spec.tier];
  const accent = pal.accent;
  const W = CARD_W, H = CARD_H, R = 56, F = 26;
  const seed = `${spec.sport}:${spec.name}`;
  const level = tierIndex(spec.tier);
  const teamBase = validHex(spec.teamColor) ?? accent;
  const team = vividColor(teamBase);
  const scene: Scene = { g, spec, pal, accent, team, teamDeep: deepColor(team, 0.1), seed, level, W, H };
  const cx = W / 2, cy = 560;

  g.save();
  if (pal.glow) { g.shadowColor = pal.glow; g.shadowBlur = 50; }
  framePath(g, "round", 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, pal.metal);
  g.fill();
  g.shadowBlur = 0;
  brushFrame(g, "round", W, H, R);

  // Face.
  framePath(g, "round", F, F, W - F * 2, H - F * 2, R - 16);
  g.save();
  g.clip();
  const bg = g.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, pal.bg[0]);
  bg.addColorStop(0.55, pal.bg[1]);
  bg.addColorStop(1, pal.bg[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const wash = g.createLinearGradient(0, 0, 0, H * 0.75);
  wash.addColorStop(0, alpha(scene.teamDeep, 0.8));
  wash.addColorStop(1, alpha(scene.teamDeep, 0));
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  // Fine background engraving across the whole face.
  g.save();
  g.globalAlpha = 0.5;
  for (let y = 60; y < H; y += 9) {
    g.strokeStyle = alpha(accent, 0.035 + level * 0.004);
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= W; x += 14) { const yy = y + Math.sin(x / 38 + y / 60) * 3; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
    g.stroke();
  }
  g.restore();

  // Team glow (Bronze and up) and a light burst (Gold and up).
  if (level >= 1) glowAt(g, cx, cy, 460, team, 0.32 + level * 0.05);
  if (level >= 3) {
    const rnd = seeded(`${seed}-sig`);
    g.save();
    g.globalCompositeOperation = "lighter";
    const rays = 24;
    for (let i = 0; i < rays; i += 1) {
      const a0 = (i / rays) * Math.PI * 2 + rnd() * 0.04;
      const a1 = a0 + ((Math.PI * 2) / rays) * 0.42;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a0) * 900, cy + Math.sin(a0) * 900);
      g.lineTo(cx + Math.cos(a1) * 900, cy + Math.sin(a1) * 900);
      g.closePath();
      const grad = g.createRadialGradient(cx, cy, 60, cx, cy, 640);
      grad.addColorStop(0, alpha(i % 2 ? accent : team, 0.18 + (level - 3) * 0.03));
      grad.addColorStop(1, alpha(accent, 0));
      g.fillStyle = grad;
      g.fill();
    }
    g.restore();
  }

  // The engraved rosette and ring: prism engraving at Platinum and Diamond.
  const engrave: string | CanvasGradient = level === 4 || level === 5
    ? metalGradient(g, cx - 340, cy - 340, cx + 340, cy + 340, PRISM.map((c) => alpha(c, 0.38)))
    : alpha(accent, 0.12 + level * 0.025);
  drawGuilloche(g, cx, cy, 330, engrave, { loops: 40, ratio: 0.36, width: 1.3 });
  drawGuilloche(g, cx, cy, 250, engrave, { loops: 28, ratio: 0.6, width: 1 });
  g.lineWidth = 2;
  g.strokeStyle = alpha(accent, 0.45);
  g.beginPath(); g.arc(cx, cy, 372, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1;
  g.beginPath(); g.arc(cx, cy, 352, 0, Math.PI * 2); g.stroke();
  ringText(g, `BB SIGNATURE · ${spec.sport.toUpperCase()} · BB SIGNATURE · ${spec.sport.toUpperCase()} · `, cx, cy, 362, 18, alpha(accent, 0.6));
  if (level >= 6) drawLaurel(g, cx, cy + 10, 300, pal.metal);

  drawTierLight(g, spec.tier, W, H, seed, accent);
  drawNumeral(g, heroText(spec), cx, cy + 220, numeralFor(scene, { size: 560, maxW: 600 }));

  const fade = g.createLinearGradient(0, 860, 0, H);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.35, "rgba(0,0,0,0.55)");
  fade.addColorStop(1, "rgba(0,0,0,0.85)");
  g.fillStyle = fade;
  g.fillRect(0, 860, W, H - 860);
  const head = g.createLinearGradient(0, 0, 0, 260);
  head.addColorStop(0, "rgba(0,0,0,0.55)");
  head.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = head;
  g.fillRect(0, 0, W, 260);
  const vig = g.createRadialGradient(W / 2, H * 0.42, H * 0.25, W / 2, H * 0.5, H * 0.78);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.5)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  g.restore();

  drawHairlines(g, "round", spec.tier, accent, W, H, F, R);

  // Header.
  g.save();
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 14;
  drawCrest(g, spec.tier, 140, 150, 110, pal.metal, pal.ink);
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = pal.ink;
  g.font = `64px ${DISPLAY_FONT}`;
  g.fillText(TIER_LABEL[spec.tier].toUpperCase(), 215, 150);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText("PLAYER CARD", 217, 188);
  g.textAlign = "right";
  g.fillStyle = accent;
  g.font = `44px ${DISPLAY_FONT}`;
  g.fillText("SIGNATURE", W - 90, 140);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText(`${spec.sport.toUpperCase()} · MINT #${spec.mint.toLocaleString("en-US")}`, W - 90, 180);
  g.restore();

  drawNameBlock(g, spec.name, [spec.position, spec.team, spec.jersey ? `#${spec.jersey}` : ""].filter(Boolean).join("  ·  "), "center", pal, accent);

  // Footer panel.
  const py = 1170;
  rr(g, 70, py, W - 140, 142, 24);
  g.fillStyle = "rgba(0,0,0,0.5)";
  g.fill();
  g.strokeStyle = alpha(accent, 0.3);
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = pal.muted;
  g.font = `600 22px ${BODY_FONT}`;
  g.textAlign = "left";
  g.fillText("MINT", 100, py + 38);
  g.fillText("BEST GAME", 380, py + 38);
  g.fillText("XP", 640, py + 38);
  g.fillStyle = pal.ink;
  g.font = `50px ${DISPLAY_FONT}`;
  g.fillText(`#${spec.mint.toLocaleString("en-US")}`, 100, py + 86);
  g.fillText(spec.bestScore > 0 ? spec.bestScore.toFixed(1) : "—", 380, py + 86);
  g.fillText(Math.floor(spec.xp).toLocaleString("en-US"), 640, py + 86);
  g.fillStyle = pal.muted;
  g.font = `500 20px ${BODY_FONT}`;
  g.fillText(`of ${Math.max(spec.mint, spec.minted).toLocaleString("en-US")}`, 100, py + 112);
  g.fillText(`${spec.games} game${spec.games === 1 ? "" : "s"} owned`, 380, py + 112);
  if (typeof spec.setCards === "number") g.fillText(`${spec.setCards} Set Card${spec.setCards === 1 ? "" : "s"}`, 640, py + 112);
  const bx = 100, bw = W - 200, by = py + 124;
  rr(g, bx, by, bw, 8, 4);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fill();
  rr(g, bx, by, Math.max(8, bw * Math.max(0, Math.min(1, spec.progress))), 8, 4);
  g.fillStyle = metalGradient(g, bx, 0, bx + bw, 0, pal.metal);
  g.fill();
  if (spec.moments.length) {
    const pips = spec.moments.slice(0, 8);
    let x = W - 100;
    for (const r of pips) {
      const mp = MOMENT_PALETTE[r];
      g.save();
      g.translate(x, py + 44);
      g.rotate(Math.PI / 4);
      g.fillStyle = metalGradient(g, -12, -12, 12, 12, mp.metal);
      g.fillRect(-12, -12, 24, 24);
      g.restore();
      x -= 36;
    }
  }

  g.textAlign = "center";
  g.fillStyle = alpha(pal.ink, 0.55);
  g.font = `28px ${DISPLAY_FONT}`;
  g.fillText(spec.owner ? `BB SPORTS  ·  ${spec.owner.toUpperCase()}` : "BB SPORTS", W / 2, H - 46);
  g.restore();
}

/** Inner hairlines (double at Gold+, prism at Platinum/Diamond). */
function drawHairlines(g: Ctx, kind: FrameKind, tier: CardTier | null, accent: string, W: number, H: number, F: number, R: number, prism = false) {
  const level = tier ? tierIndex(tier) : 3;
  g.lineWidth = 3;
  g.strokeStyle = alpha(accent, 0.7);
  framePath(g, kind, F + 14, F + 14, W - (F + 14) * 2, H - (F + 14) * 2, R - 26);
  g.stroke();
  if (level >= 3) {
    g.lineWidth = 1.5;
    g.strokeStyle = alpha(accent, 0.45);
    framePath(g, kind, F + 26, F + 26, W - (F + 26) * 2, H - (F + 26) * 2, R - 34);
    g.stroke();
  }
  if (prism || tier === "platinum" || tier === "diamond") {
    g.lineWidth = 4;
    g.strokeStyle = metalGradient(g, 0, 0, W, H, PRISM);
    g.globalAlpha = 0.6;
    framePath(g, kind, F + 6, F + 6, W - (F + 6) * 2, H - (F + 6) * 2, R - 20);
    g.stroke();
    g.globalAlpha = 1;
  }
}

/** First name small, surname big in polished ink, then one info line. */
function drawNameBlock(g: Ctx, name: string, info: string, align: "left" | "center", pal: { ink: string; muted: string; metal: string[] }, accent: string, W = CARD_W) {
  const parts = name.trim().split(/\s+/);
  const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
  const last = parts.length > 1 ? parts[parts.length - 1]! : parts[0] ?? "";
  const centered = align === "center";
  const nx = centered ? W / 2 : 90;
  g.save();
  g.textAlign = centered ? "center" : "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = accent;
  g.font = `600 44px ${BODY_FONT}`;
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 10;
  if (first) g.fillText(clip(g, first.toUpperCase(), W - 180), nx, 932);
  g.restore();
  g.save();
  g.textAlign = centered ? "center" : "left";
  g.textBaseline = "alphabetic";
  fit(g, last.toUpperCase(), (sz) => `${sz}px ${DISPLAY_FONT}`, 170, W - 180, 40);
  g.shadowColor = "rgba(0,0,0,0.75)";
  g.shadowBlur = 20;
  g.shadowOffsetY = 6;
  g.fillStyle = metalGradient(g, 0, 940, 0, 1060, [pal.ink, pal.ink, pal.muted]);
  g.fillText(last.toUpperCase(), centered ? nx : 86, 1088);
  g.restore();
  g.save();
  g.fillStyle = metalGradient(g, 0, 0, 200, 0, pal.metal);
  g.fillRect(centered ? W / 2 - 60 : 90, 1104, 120, 6);
  g.textAlign = centered ? "center" : "left";
  g.fillStyle = pal.ink;
  g.font = `600 32px ${BODY_FONT}`;
  g.fillText(clip(g, info, W - 180), nx, 1146);
  g.restore();
}

/* --------------------------------------------------------------- Set Cards */

export interface SetCardArtSpec {
  design: SetDesign;
  setName: string;
  setNumber: number;
  /** The set's signature color ("#RRGGBB"). */
  setColor: string;
  sport: CardSport;
  name: string;
  position: string;
  team: string;
  opponent: string;
  jersey: string;
  teamColor?: string | undefined;
  gameDate: string;
  finalScore: string;
  statLine: Record<string, number>;
  bbScore: number;
  finish: Finish;
  serial: number | null;
  printRun: number | null;
  stamps: StampKey[];
  /** Card type (insert). Missing or "base" = a regular Set Card. */
  cardType?: CardType | undefined;
  /** Duo: the teammate on the other half. */
  partnerName?: string | undefined;
  partnerJersey?: string | undefined;
  partnerStatLine?: Record<string, number> | undefined;
  /** Boom / Milestone / Holiday headline and big stat. */
  headline?: string | undefined;
  bigValue?: string | undefined;
  bigLabel?: string | undefined;
}

interface FinishLook {
  metal: string[];
  ink: string;
  muted: string;
  glow: string | null;
}

function finishLook(finish: Finish | MultiplierFinish, setColor: string): FinishLook {
  if (finish === "holo" || finish === "refractor" || finish === "ice" || finish === "super") return { metal: PRISM, ink: "#ffffff", muted: "#d6e2f2", glow: "rgba(170,210,255,0.45)" };
  if (finish === "goldfoil") return { metal: TIER_PALETTE.gold.metal, ink: "#fffaf0", muted: "#e9cf86", glow: "rgba(255,200,70,0.5)" };
  if (finish === "moment") return { metal: TIER_PALETTE.goat.metal, ink: "#fff8e1", muted: "#cdb26a", glow: "rgba(245,205,87,0.65)" };
  const c = vividColor(setColor);
  return { metal: ["#e9eef4", "#7c8692", c, "#4e5762", "#d7dde4"], ink: "#ffffff", muted: "#b9c3cf", glow: null };
}

/** Palette for a Set Card or pack: the set's color carries the art, the finish carries the frame. */
function setPalette(finish: Finish | MultiplierFinish, setColor: string): TierPalette {
  const look = finishLook(finish, setColor);
  const deep = deepColor(vividColor(setColor), 0.14);
  const bg: [string, string, string] = finish === "moment" ? ["#14110a", "#070604", "#020202"] : [deep, deepColor(vividColor(setColor), 0.08), "#05060a"];
  const accent = finish === "goldfoil" || finish === "moment" ? "#f5cd57" : vividColor(setColor);
  return { bg, metal: look.metal, accent, ink: look.ink, muted: look.muted, glow: look.glow };
}

/** A foil seal for a stamp: serrated edge, metal face, two lines of lettering. */
function drawStamp(g: Ctx, key: StampKey, x: number, y: number, r: number) {
  const playoff = key === "playoffs";
  const metal = playoff ? ["#ffd0d0", "#c0262d", "#ff8a8a", "#7a1016"] : TIER_PALETTE.gold.metal;
  g.save();
  g.translate(x, y);
  g.rotate(-0.18);
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 16;
  g.shadowOffsetY = 6;
  g.beginPath();
  const teeth = 28;
  for (let i = 0; i <= teeth * 2; i += 1) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr2 = i % 2 ? r : r * 0.9;
    if (i === 0) g.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); else g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
  }
  g.closePath();
  g.fillStyle = metalGradient(g, -r, -r, r, r, metal);
  g.fill();
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.beginPath(); g.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  g.fillStyle = playoff ? "#2a0507" : "#1a1305";
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = alpha(playoff ? "#ff8a8a" : "#ffd766", 0.8);
  g.beginPath(); g.arc(0, 0, r * 0.66, 0, Math.PI * 2); g.stroke();
  const words = STAMPS[key].toUpperCase().split(" ");
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [words[0]!];
  g.fillStyle = playoff ? "#ffd0d0" : "#ffe9a8";
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((line, i) => {
    fit(g, line, (sz) => `${sz}px ${DISPLAY_FONT}`, Math.round(r * 0.42), r * 1.2, 12);
    g.fillText(line, 0, (i - (lines.length - 1) / 2) * r * 0.4);
  });
  g.restore();
}

const SET_STATS: Record<CardSport, Array<[string, string]>> = {
  nfl: [["pass_yd", "PASS YDS"], ["pass_td", "PASS TD"], ["rush_yd", "RUSH YDS"], ["rush_td", "RUSH TD"], ["rec", "REC"], ["rec_yd", "REC YDS"], ["rec_td", "REC TD"], ["sacks", "SACKS"], ["def_int", "INT"], ["tackles", "TKL"], ["fgm", "FG"]],
  nba: [["pts", "PTS"], ["reb", "REB"], ["ast", "AST"], ["stl", "STL"], ["blk", "BLK"], ["fg3m", "3PM"]],
};

function setCardStats(sport: CardSport, stats: Record<string, number>, max: number) {
  const out: Array<{ label: string; value: string }> = [];
  for (const [key, label] of SET_STATS[sport]) {
    const v = stats[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v === 0) continue;
    out.push({ label, value: Number.isInteger(v) ? String(v) : v.toFixed(1) });
    if (out.length >= max) break;
  }
  return out;
}

function shortDate(date: string) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toUpperCase();
}

/**
 * Draw a Set Card filling (0,0)–(CARD_W,CARD_H) without the GPU: the printed
 * scene plus a still impression of the foil. On screen the live renderer
 * (card-gl.ts) draws the real foil; this is the fallback and the export path.
 */
export function drawSetCard(g: Ctx, spec: SetCardArtSpec) {
  drawSetPrint(g, spec);
  const W = CARD_W, H = CARD_H;
  const f = spec.finish;
  if (f === "base") return;
  g.save();
  rr(g, 0, 0, W, H, 56);
  g.clip();
  g.globalCompositeOperation = "screen";
  if (f === "black" || f === "molten" || f === "nebula" || f === "glass") {
    // Still impressions of the expansion finishes (the GPU draws the real thing).
    g.globalCompositeOperation = "multiply";
    g.fillStyle = f === "black" ? "rgba(60,60,66,0.85)" : f === "molten" ? "rgba(70,24,10,0.7)" : f === "nebula" ? "rgba(40,20,80,0.6)" : "rgba(120,80,40,0.35)";
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "screen";
    const tint = f === "black" ? ["rgba(231,199,120,0.0)", "rgba(231,199,120,0.25)"] : f === "molten" ? ["rgba(255,90,20,0.0)", "rgba(255,120,30,0.35)"] : f === "nebula" ? ["rgba(177,140,255,0.0)", "rgba(255,80,200,0.3)"] : ["rgba(255,180,70,0.0)", "rgba(80,140,255,0.3)"];
    const gr = g.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H * 0.4, W);
    gr.addColorStop(0, tint[1]!); gr.addColorStop(1, tint[0]!);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.lineWidth = f === "black" ? 22 : 10;
    g.strokeStyle = f === "black" ? "rgba(235,240,255,0.85)" : tint[1]!;
    rr(g, 14, 14, W - 28, H - 28, 34);
    g.stroke();
    g.restore();
    return;
  }
  if (f === "goldfoil") {
    const gr = metalGradient(g, 0, 0, W, H, ["rgba(255,215,120,0.0)", "rgba(255,230,160,0.35)", "rgba(255,215,120,0.0)", "rgba(255,230,160,0.25)", "rgba(255,215,120,0.0)"]);
    g.fillStyle = gr;
    g.lineWidth = 10;
    g.strokeStyle = gr;
    rr(g, 14, 14, W - 28, H - 28, 34);
    g.stroke();
  } else {
    const alphaBy: Record<string, number> = { holo: 0.22, refractor: 0.2, ice: 0.24, super: 0.34, moment: 0.3 };
    const gr = g.createLinearGradient(0, H, W, 0);
    PRISM.forEach((c, i) => gr.addColorStop(i / (PRISM.length - 1), alpha(c, alphaBy[f] ?? 0.2)));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    if (f === "ice") {
      g.globalAlpha = 0.35;
      g.strokeStyle = "rgba(255,255,255,0.6)";
      g.lineWidth = 1;
      let sd = 7;
      const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
      for (let i = 0; i < 70; i += 1) { const x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 220, y + (rnd() - 0.5) * 220); g.stroke(); }
    }
  }
  g.restore();
}

export interface MultiplierArtSpec {
  sport: CardSport;
  stat: string;
  finish: MultiplierFinish;
  strength: number;
  setColor: string;
  design?: SetDesign | undefined;
}

export function multiplierText(strength: number) {
  return `×${Number.isInteger(strength) ? strength : strength.toFixed(2).replace(/0$/, "")}`;
}

/** Draw a Multiplier Card filling (0,0)–(CARD_W,CARD_H). */
export function drawMultiplierCard(g: Ctx, spec: MultiplierArtSpec) {
  const pal = setPalette(spec.finish, spec.setColor);
  const W = CARD_W, H = CARD_H, R = 56, F = 26;
  const stat = MULTIPLIER_STATS[spec.sport].find((s) => s.key === spec.stat) ?? MULTIPLIER_STATS[spec.sport][0]!;
  const accent = pal.accent;
  g.save();
  if (pal.glow) { g.shadowColor = pal.glow; g.shadowBlur = 50; }
  framePath(g, "chamfer", 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, pal.metal);
  g.fill();
  g.shadowBlur = 0;
  brushFrame(g, "chamfer", W, H, R);
  framePath(g, "chamfer", F, F, W - F * 2, H - F * 2, R - 16);
  g.save();
  g.clip();
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#07080d");
  bg.addColorStop(1, deepColor(accent, 0.1));
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 600;
  // Energy rings and charge lines.
  glowAt(g, cx, cy, 520, accent, 0.55);
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i += 1) {
    g.lineWidth = 2 + (i % 3);
    g.strokeStyle = alpha(i % 2 ? accent : "#ffffff", 0.12 + (i % 3) * 0.06);
    g.beginPath(); g.arc(cx, cy, 120 + i * 48, -0.3 + i * 0.4, Math.PI * 1.4 + i * 0.4); g.stroke();
  }
  const rnd = seeded(`${spec.sport}-${spec.stat}`);
  for (let i = 0; i < 48; i += 1) {
    const a = rnd() * Math.PI * 2, r0 = 200 + rnd() * 120, r1 = r0 + 80 + rnd() * 240;
    g.strokeStyle = alpha(accent, 0.15 + rnd() * 0.35);
    g.lineWidth = 1 + rnd() * 2.5;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  g.restore();
  if (spec.finish === "holo") drawTierLight(g, "platinum", W, H, "mult", accent);
  if (spec.finish === "goldfoil") drawTierLight(g, "goat", W, H, "mult", accent);
  drawGuilloche(g, cx, cy, 300, alpha(accent, 0.16), { loops: 32, ratio: 0.4, width: 1.2 });
  const scene: Scene = { g, spec: { name: stat.label }, pal, accent, team: accent, teamDeep: deepColor(accent, 0.1), seed: spec.stat, level: 3, W, H };
  drawNumeral(g, multiplierText(spec.strength), cx, cy + 150, numeralFor(scene, { size: 400, maxW: 700, skew: -0.1 }));
  g.restore();

  drawHairlines(g, "chamfer", null, accent, W, H, F, R, spec.finish === "holo");

  g.save();
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = pal.ink;
  g.font = `64px ${DISPLAY_FONT}`;
  g.fillText("MULTIPLIER", 90, 150);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText(`${spec.sport.toUpperCase()}  ·  NEXT GAME ONLY`, 92, 188);
  const label = FINISH_LABEL[spec.finish].toUpperCase();
  g.font = `38px ${DISPLAY_FONT}`;
  const tw = g.measureText(label).width + 44;
  rr(g, W - 90 - tw, 104, tw, 54, 27);
  g.fillStyle = metalGradient(g, W - 90 - tw, 104, W - 90, 158, pal.metal);
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.78)";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, W - 90 - tw / 2, 133);
  g.restore();

  g.save();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = accent;
  fit(g, stat.short, (sz) => `${sz}px ${DISPLAY_FONT}`, 200, W - 200, 60);
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 18;
  g.fillText(stat.short, W / 2, 1080);
  g.shadowBlur = 0;
  g.fillStyle = pal.ink;
  g.font = `600 38px ${BODY_FONT}`;
  g.fillText(`${stat.label.toUpperCase()} MULTIPLIER`, W / 2, 1140);
  g.fillStyle = pal.muted;
  g.font = `500 28px ${BODY_FONT}`;
  g.fillText(`Put it on a Player Card. His ${stat.label.toLowerCase()} next game`, W / 2, 1210);
  g.fillText(`earn ${multiplierText(spec.strength)} bonus XP.`, W / 2, 1250);
  g.fillStyle = alpha(pal.ink, 0.55);
  g.font = `28px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS", W / 2, H - 46);
  g.restore();
  g.restore();
}

/* -------------------------------------------------------- packs and backs */

export const PACK_W = 1000;
export const PACK_H = 1600;

export interface PackArtSpec {
  design: SetDesign;
  setName: string;
  setNumber: number;
  setColor: string;
  tagline: string;
  sport: CardSport;
  /** NFL packs come as Offense or Defense. */
  kind?: PackKind | undefined;
}

/** The sealed pack's wrapper: the set's art, foil crimps, and the set name. */
export function drawPackWrapper(g: Ctx, spec: PackArtSpec) {
  const W = PACK_W, H = PACK_H;
  const art = EDITION_ART[spec.design];
  const pal = setPalette("holo", spec.setColor);
  const color = vividColor(spec.setColor);
  const scene: Scene = { g, spec: { name: spec.setName }, pal: { ...pal, accent: color }, accent: color, team: color, teamDeep: deepColor(color, 0.1), seed: `pack-${spec.setName}`, level: 4, W, H: 1400 };
  g.save();
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, deepColor(color, 0.16));
  bg.addColorStop(1, "#04050a");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Set art fills the middle of the wrapper.
  g.save();
  g.translate(0, 110);
  art.background(scene);
  g.restore();
  drawGuilloche(g, W / 2, 700, 420, alpha(color, 0.14), { loops: 44, ratio: 0.34, width: 1.4 });
  drawNumeral(g, String(spec.setNumber).padStart(2, "0"), W / 2, 930, numeralFor(scene, { size: 640, maxW: 640, face: ["#ffffff", "#c7d3df", color, "#eef4fb", "#9fb0c2"], glow: alpha(color, 0.6), glowBlur: 90 }));

  // Foil sheen across the whole wrapper.
  g.save();
  g.globalCompositeOperation = "screen";
  const sheen = g.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0.2, "rgba(255,255,255,0)");
  sheen.addColorStop(0.38, "rgba(255,255,255,0.18)");
  sheen.addColorStop(0.46, "rgba(255,255,255,0)");
  sheen.addColorStop(0.62, alpha(PRISM[1]!, 0.12));
  sheen.addColorStop(0.7, "rgba(255,255,255,0)");
  g.fillStyle = sheen;
  g.fillRect(0, 0, W, H);
  g.restore();

  // Name block.
  const plate = g.createLinearGradient(0, 1010, 0, 1420);
  plate.addColorStop(0, "rgba(0,0,0,0)");
  plate.addColorStop(0.3, "rgba(0,0,0,0.6)");
  plate.addColorStop(1, "rgba(0,0,0,0.75)");
  g.fillStyle = plate;
  g.fillRect(0, 1010, W, 420);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = metalGradient(g, 0, 1060, 0, 1230, ["#ffffff", "#ffffff", vividColor(spec.setColor)]);
  fit(g, spec.setName.toUpperCase(), (sz) => `${sz}px ${DISPLAY_FONT}`, 230, W - 160, 80);
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 24;
  g.fillText(spec.setName.toUpperCase(), W / 2, 1220);
  g.shadowBlur = 0;
  g.fillStyle = "#ffffff";
  g.font = `52px ${DISPLAY_FONT}`;
  const packLabel = `${(spec.kind ? PACK_KIND_LABEL[spec.kind] : spec.sport).toUpperCase()} PACK  ·  SET ${String(spec.setNumber).padStart(2, "0")}`;
  fit(g, packLabel, (sz) => `${sz}px ${DISPLAY_FONT}`, 52, W - 160, 30);
  g.fillText(packLabel, W / 2, 1290);
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.font = `600 30px ${BODY_FONT}`;
  g.fillText("3 SET CARDS  +  1 MULTIPLIER CARD", W / 2, 1345);
  if (spec.tagline) {
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.font = `500 26px ${BODY_FONT}`;
    g.fillText(clip(g, spec.tagline, W - 180), W / 2, 1392);
  }

  // Foil crimps, top and bottom.
  for (const [y0, h] of [[0, 120], [H - 120, 120]] as const) {
    const foil = g.createLinearGradient(0, y0, W, y0 + h);
    ["#f4f7fa", "#9aa3ae", "#ffffff", color, "#7d8691", "#eef1f5"].forEach((c, i, arr) => foil.addColorStop(i / (arr.length - 1), c));
    g.fillStyle = foil;
    g.fillRect(0, y0, W, h);
    g.strokeStyle = "rgba(0,0,0,0.22)";
    g.lineWidth = 2;
    for (let x = 6; x < W; x += 12) { g.beginPath(); g.moveTo(x, y0 + 8); g.lineTo(x, y0 + h - 8); g.stroke(); }
    // Saw-tooth seal edge.
    g.fillStyle = "rgba(0,0,0,0.35)";
    const edge = y0 === 0 ? h : y0;
    g.beginPath();
    for (let x = 0; x <= W; x += 24) { g.lineTo(x, edge); g.lineTo(x + 12, edge + (y0 === 0 ? 10 : -10)); }
    g.lineTo(W, edge);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "rgba(0,0,0,0.75)";
  g.font = `56px ${DISPLAY_FONT}`;
  g.textAlign = "center";
  g.fillText("BB SPORTS", W / 2, 80);
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText("TEAR HERE", W / 2, H - 48);
  g.restore();
}

/** The back of every Set Card in a set (face-down in the reveal). */
export function drawCardBack(g: Ctx, spec: { setName: string; setNumber: number; setColor: string }) {
  const W = CARD_W, H = CARD_H, R = 56, F = 26;
  const color = vividColor(spec.setColor);
  g.save();
  framePath(g, "round", 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, ["#e9eef4", "#7c8692", color, "#4e5762", "#d7dde4"]);
  g.fill();
  framePath(g, "round", F, F, W - F * 2, H - F * 2, R - 16);
  g.save();
  g.clip();
  const bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, H * 0.7);
  bg.addColorStop(0, deepColor(color, 0.24));
  bg.addColorStop(1, "#04050a");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  for (let y = 40; y < H; y += 10) {
    g.strokeStyle = alpha(color, 0.06);
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= W; x += 14) { const yy = y + Math.sin(x / 40 + y / 70) * 4; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
    g.stroke();
  }
  drawGuilloche(g, W / 2, H / 2, 380, alpha(color, 0.35), { loops: 48, ratio: 0.34, width: 1.4 });
  drawGuilloche(g, W / 2, H / 2, 260, alpha("#ffffff", 0.18), { loops: 32, ratio: 0.62, width: 1 });
  g.restore();
  g.lineWidth = 3;
  g.strokeStyle = alpha(color, 0.8);
  framePath(g, "round", F + 14, F + 14, W - (F + 14) * 2, H - (F + 14) * 2, R - 26);
  g.stroke();
  ringText(g, `${spec.setName.toUpperCase()} · SET ${String(spec.setNumber).padStart(2, "0")} · BB SPORTS · `, W / 2, H / 2, 300, 30, alpha("#ffffff", 0.7));
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = metalGradient(g, W / 2 - 160, H / 2 - 160, W / 2 + 160, H / 2 + 160, ["#ffffff", "#c7d3df", color, "#eef4fb"]);
  g.shadowColor = alpha(color, 0.8);
  g.shadowBlur = 40;
  g.font = `300px ${DISPLAY_FONT}`;
  g.fillText("BB", W / 2, H / 2 + 20);
  g.restore();
}

/* ------------------------------------------------------------------ Moment */

export const MOMENT_W = 1400;
export const MOMENT_H = 1000;

const STAT_LABELS: Record<CardSport, Array<[string, string]>> = {
  nfl: [["pass_yd", "PASS YDS"], ["pass_td", "PASS TD"], ["rush_yd", "RUSH YDS"], ["rush_td", "RUSH TD"], ["rec", "REC"], ["rec_yd", "REC YDS"], ["rec_td", "REC TD"], ["sacks", "SACKS"], ["def_int", "INT"], ["tackles", "TKL"], ["pass_def", "PD"], ["def_td", "DEF TD"]],
  nba: [["pts", "PTS"], ["reb", "REB"], ["ast", "AST"], ["stl", "STL"], ["blk", "BLK"], ["fg3m", "3PM"]],
};

/** The stat boxes a Moment shows, most important first, zeros skipped. */
export function momentStats(sport: CardSport, stats: Record<string, number>, max = 5): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  for (const [key, label] of STAT_LABELS[sport]) {
    const v = stats[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v === 0) continue;
    out.push({ label, value: Number.isInteger(v) ? String(v) : v.toFixed(1) });
    if (out.length >= max) break;
  }
  return out;
}

function formatDate(date: string) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

/** Draw a Moment plaque filling (0,0)–(MOMENT_W,MOMENT_H). */
export function drawMoment(g: Ctx, spec: MomentArtSpec) {
  const pal = MOMENT_PALETTE[spec.rarity];
  const W = MOMENT_W, H = MOMENT_H, R = 40, F = 24;
  g.save();
  g.shadowColor = alpha(pal.accent, 0.35);
  g.shadowBlur = 40;
  rr(g, 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, pal.metal);
  g.fill();
  g.shadowBlur = 0;

  rr(g, F, F, W - F * 2, H - F * 2, R - 12);
  g.save();
  g.clip();
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg[0]);
  bg.addColorStop(1, pal.bg[1]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const rnd = seeded(`${spec.name}-${spec.gameDate}`);
  if (spec.rarity === "highlight") {
    // Etched glass: fine crossing lines.
    g.strokeStyle = alpha(pal.accent, 0.08);
    g.lineWidth = 1.5;
    for (let x = -H; x < W; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); }
    const frost = g.createRadialGradient(W * 0.3, H * 0.2, 40, W * 0.3, H * 0.2, W * 0.8);
    frost.addColorStop(0, "rgba(255,255,255,0.12)");
    frost.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = frost;
    g.fillRect(0, 0, W, H);
  } else if (spec.rarity === "signature") {
    // Gold inlay rails.
    g.strokeStyle = alpha(pal.accent, 0.22);
    g.lineWidth = 2;
    for (let y = 120; y < H; y += 140) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 60); g.stroke(); }
  } else {
    // Black marble with gold leaf veins.
    for (let i = 0; i < 9; i += 1) {
      g.beginPath();
      let x = rnd() * W, y = 0;
      g.moveTo(x, y);
      while (y < H) { x += (rnd() - 0.5) * 120; y += 40 + rnd() * 60; g.lineTo(x, y); }
      g.strokeStyle = i % 3 === 0 ? alpha(pal.accent, 0.35) : "rgba(255,255,255,0.05)";
      g.lineWidth = i % 3 === 0 ? 2.5 : 6;
      g.stroke();
    }
  }
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.5)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  g.restore();

  g.lineWidth = 3;
  g.strokeStyle = alpha(pal.accent, 0.6);
  rr(g, F + 14, F + 14, W - (F + 14) * 2, H - (F + 14) * 2, R - 20);
  g.stroke();

  // Header.
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.fillStyle = pal.accent;
  g.font = `52px ${DISPLAY_FONT}`;
  g.fillText(`${MOMENT_LABEL[spec.rarity].toUpperCase()} MOMENT CARD`, 90, 130);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText(`${formatDate(spec.gameDate)}  ·  ${spec.finalScore}`, 92, 172);

  g.textAlign = "right";
  g.fillStyle = pal.ink;
  g.font = `56px ${DISPLAY_FONT}`;
  g.fillText(spec.copyNo ? `#${spec.copyNo} OF ${spec.copies}` : `${spec.copies} COPIES`, W - 90, 130);
  g.fillStyle = pal.muted;
  g.font = `600 24px ${BODY_FONT}`;
  g.fillText(`${spec.sport.toUpperCase()}  ·  LIMITED`, W - 92, 170);

  // Name + team.
  g.textAlign = "left";
  g.fillStyle = pal.ink;
  fit(g, spec.name.toUpperCase(), (s) => `${s}px ${DISPLAY_FONT}`, 170, W - 520, 70);
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = 16;
  g.fillText(spec.name.toUpperCase(), 86, 400);
  g.shadowBlur = 0;
  g.fillStyle = pal.muted;
  g.font = `600 34px ${BODY_FONT}`;
  g.fillText([spec.position, spec.team, spec.opponent ? `vs ${spec.opponent}` : ""].filter(Boolean).join("  ·  "), 90, 455);
  if (spec.milestone) {
    g.fillStyle = pal.accent;
    g.font = `48px ${DISPLAY_FONT}`;
    g.fillText(clip(g, spec.milestone.toUpperCase(), W - 520), 90, 530);
  }

  // BB Score medallion.
  const cx = W - 250, cy = 400;
  g.beginPath();
  g.arc(cx, cy, 150, 0, Math.PI * 2);
  g.fillStyle = metalGradient(g, cx - 150, cy - 150, cx + 150, cy + 150, pal.metal);
  g.fill();
  g.beginPath();
  g.arc(cx, cy, 132, 0, Math.PI * 2);
  g.fillStyle = pal.bg[1];
  g.fill();
  g.textAlign = "center";
  g.fillStyle = pal.ink;
  g.font = `120px ${DISPLAY_FONT}`;
  g.fillText(spec.bbScore.toFixed(1), cx, cy + 36);
  g.fillStyle = pal.muted;
  g.font = `600 22px ${BODY_FONT}`;
  g.fillText("BB SCORE", cx, cy + 78);

  // Frozen box score.
  const stats = momentStats(spec.sport, spec.statLine, 5);
  const top = 640, boxW = (W - 180 - (stats.length - 1) * 18) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const x = 90 + i * (boxW + 18);
    rr(g, x, top, boxW, 190, 22);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fill();
    g.strokeStyle = alpha(pal.accent, 0.3);
    g.lineWidth = 2;
    g.stroke();
    g.textAlign = "center";
    g.fillStyle = pal.ink;
    g.font = `96px ${DISPLAY_FONT}`;
    g.fillText(st.value, x + boxW / 2, top + 115);
    g.fillStyle = pal.muted;
    g.font = `600 24px ${BODY_FONT}`;
    g.fillText(st.label, x + boxW / 2, top + 160);
  });

  g.textAlign = "center";
  g.fillStyle = alpha(pal.ink, 0.5);
  g.font = `28px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS  ·  MOMENT CARD", W / 2, H - 50);
  g.restore();
}

/* ----------------------------------------------------------------- exports */

async function fontsReady() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([
    document.fonts.load(`100px 'Bebas Neue'`).catch(() => null),
    document.fonts.load(`600 30px 'Barlow'`).catch(() => null),
    document.fonts.load(`500 30px 'Barlow'`).catch(() => null),
  ]);
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas not available");
  return { c, g };
}

function toBlob(c: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => c.toBlob((b) => resolve(b), "image/png"));
}

function backdrop(g: Ctx, w: number, h: number, glow: string) {
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#0b0f17");
  bg.addColorStop(1, "#030508");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const spot = g.createRadialGradient(w / 2, h * 0.45, 40, w / 2, h * 0.45, w * 0.8);
  spot.addColorStop(0, glow);
  spot.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = spot;
  g.fillRect(0, 0, w, h);
}

/** Paint a card onto an on-screen canvas at its CSS size × device pixels. */
export async function paintCard(target: HTMLCanvasElement, spec: CardArtSpec, cssWidth: number) {
  await fontsReady();
  const ratio = Math.min(3, typeof window === "undefined" ? 2 : window.devicePixelRatio || 2);
  const w = Math.round(cssWidth * ratio);
  target.width = w;
  target.height = Math.round((w * CARD_H) / CARD_W);
  const g = target.getContext("2d");
  if (!g) return;
  g.setTransform(w / CARD_W, 0, 0, w / CARD_W, 0, 0);
  g.clearRect(0, 0, CARD_W, CARD_H);
  drawPlayerCard(g, spec);
}

export async function paintMoment(target: HTMLCanvasElement, spec: MomentArtSpec, cssWidth: number) {
  await fontsReady();
  const ratio = Math.min(3, typeof window === "undefined" ? 2 : window.devicePixelRatio || 2);
  const w = Math.round(cssWidth * ratio);
  target.width = w;
  target.height = Math.round((w * MOMENT_H) / MOMENT_W);
  const g = target.getContext("2d");
  if (!g) return;
  g.setTransform(w / MOMENT_W, 0, 0, w / MOMENT_W, 0, 0);
  g.clearRect(0, 0, MOMENT_W, MOMENT_H);
  drawMoment(g, spec);
}

/** Paint any 1000-wide card art onto an on-screen canvas at its CSS size × device pixels. */
async function paintScaled(target: HTMLCanvasElement, cssWidth: number, w0: number, h0: number, draw: (g: Ctx) => void) {
  await fontsReady();
  const ratio = Math.min(3, typeof window === "undefined" ? 2 : window.devicePixelRatio || 2);
  const w = Math.round(cssWidth * ratio);
  target.width = w;
  target.height = Math.round((w * h0) / w0);
  const g = target.getContext("2d");
  if (!g) return;
  g.setTransform(w / w0, 0, 0, w / w0, 0, 0);
  g.clearRect(0, 0, w0, h0);
  draw(g);
}

export function paintSetCard(target: HTMLCanvasElement, spec: SetCardArtSpec, cssWidth: number) {
  return paintScaled(target, cssWidth, CARD_W, CARD_H, (g) => drawSetCard(g, spec));
}

export function paintMultiplierCard(target: HTMLCanvasElement, spec: MultiplierArtSpec, cssWidth: number) {
  return paintScaled(target, cssWidth, CARD_W, CARD_H, (g) => drawMultiplierCard(g, spec));
}

export function paintPack(target: HTMLCanvasElement, spec: PackArtSpec, cssWidth: number) {
  return paintScaled(target, cssWidth, PACK_W, PACK_H, (g) => drawPackWrapper(g, spec));
}

export function paintCardBack(target: HTMLCanvasElement, spec: { setName: string; setNumber: number; setColor: string }, cssWidth: number) {
  return paintScaled(target, cssWidth, CARD_W, CARD_H, (g) => drawCardBack(g, spec));
}

/** The card as it looks in the app (Cards 4), or null when this device can't draw it. Loaded only when an image is made. */
async function face4(kind: "set" | "player" | "moment", spec: SetCardArtSpec | CardArtSpec | MomentArtSpec, w: number): Promise<HTMLCanvasElement | null> {
  try {
    const m = await import("./card4");
    const f = kind === "set" ? m.setCardFace(spec as SetCardArtSpec) : kind === "player" ? m.playerCardFace(spec as CardArtSpec) : m.momentCardFace(spec as MomentArtSpec, MOMENT_LABEL[(spec as MomentArtSpec).rarity]);
    return await m.still(f, w);
  } catch { return null; }
}

/** 1080×1350 image of one Set Card. */
export async function setCardImage(spec: SetCardArtSpec): Promise<Blob | null> {
  await fontsReady();
  const { c, g } = canvas(1080, 1350);
  backdrop(g, 1080, 1350, alpha(vividColor(spec.setColor), 0.3));
  const scale = 0.86;
  g.setTransform(scale, 0, 0, scale, (1080 - CARD_W * scale) / 2, (1350 - CARD_H * scale) / 2);
  const f4 = await face4("set", spec, CARD_W);
  if (f4) g.drawImage(f4, 0, 0, CARD_W, CARD_H); else drawSetCard(g, spec);
  return toBlob(c);
}

/** 1080×1350 (Instagram portrait) image of one card. */
export async function cardImage(spec: CardArtSpec): Promise<Blob | null> {
  await fontsReady();
  const { c, g } = canvas(1080, 1350);
  backdrop(g, 1080, 1350, alpha(MATERIALS[spec.tier].glow, 0.35));
  const scale = 0.86;
  g.setTransform(scale, 0, 0, scale, (1080 - CARD_W * scale) / 2, (1350 - CARD_H * scale) / 2);
  const f4 = await face4("player", spec, CARD_W);
  if (f4) g.drawImage(f4, 0, 0, CARD_W, CARD_H); else drawPlayerCardFace(g, spec);
  return toBlob(c);
}

/** 1080×1350 image of one Moment, with its title above. */
export async function momentImage(spec: MomentArtSpec): Promise<Blob | null> {
  await fontsReady();
  const pal = MOMENT_PALETTE[spec.rarity];
  const { c, g } = canvas(1080, 1350);
  backdrop(g, 1080, 1350, alpha(pal.accent, 0.3));
  g.textAlign = "center";
  g.fillStyle = pal.accent;
  g.font = `72px ${DISPLAY_FONT}`;
  g.fillText(`${MOMENT_LABEL[spec.rarity].toUpperCase()} MOMENT CARD`, 540, 250);
  g.fillStyle = "#c9d2e0";
  g.font = `600 30px ${BODY_FONT}`;
  g.fillText(spec.copyNo ? `Copy #${spec.copyNo} of ${spec.copies}  ·  only ${spec.copies} exist` : `Only ${spec.copies} copies exist`, 540, 300);
  const scale = 0.7;
  g.setTransform(scale, 0, 0, scale, (1080 - MOMENT_W * scale) / 2, 380);
  const f4 = await face4("moment", spec, MOMENT_W);
  if (f4) g.drawImage(f4, 0, 0, MOMENT_W, MOMENT_H); else drawMoment(g, spec);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.font = `34px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS", 540, 1270);
  return toBlob(c);
}

/** 1080×1350 image of your Locker: best cards, totals and your name. */
export async function lockerImage(owner: string, cards: CardArtSpec[], totals: { cards: number; moments: number; top: CardTier | null }): Promise<Blob | null> {
  await fontsReady();
  const { c, g } = canvas(1080, 1350);
  backdrop(g, 1080, 1350, totals.top ? (TIER_PALETTE[totals.top].glow ?? "rgba(120,140,170,0.25)") : "rgba(120,140,170,0.25)");
  g.textAlign = "left";
  g.fillStyle = "#ffffff";
  g.font = `96px ${DISPLAY_FONT}`;
  g.fillText(clip(g, `${owner.toUpperCase()}'S LOCKER`, 960), 60, 140);
  g.fillStyle = "#9fb0c8";
  g.font = `600 32px ${BODY_FONT}`;
  g.fillText(`${totals.cards} card${totals.cards === 1 ? "" : "s"}  ·  ${totals.moments} Moment Card${totals.moments === 1 ? "" : "s"}${totals.top ? `  ·  best tier ${TIER_LABEL[totals.top]}` : ""}`, 62, 190);

  const shown = cards.slice(0, 6);
  const cols = shown.length <= 2 ? shown.length || 1 : 3;
  const rows = Math.ceil(shown.length / cols) || 1;
  const gap = 28;
  const areaW = 960, areaH = 1350 - 260 - 110;
  const cw = Math.min((areaW - gap * (cols - 1)) / cols, ((areaH - gap * (rows - 1)) / rows) * (CARD_W / CARD_H));
  const ch = (cw * CARD_H) / CARD_W;
  const startX = (1080 - (cw * cols + gap * (cols - 1))) / 2;
  const shown4: Array<HTMLCanvasElement | null> = [];
  for (const spec of shown) shown4.push(await face4("player", spec, Math.round(cw)));
  shown.forEach((spec, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const s = cw / CARD_W;
    g.setTransform(s, 0, 0, s, startX + col * (cw + gap), 250 + row * (ch + gap));
    const f4 = shown4[i];
    if (f4) g.drawImage(f4, 0, 0, CARD_W, CARD_H); else drawPlayerCardFace(g, spec);
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!shown.length) {
    g.textAlign = "center";
    g.fillStyle = "#9fb0c8";
    g.font = `600 36px ${BODY_FONT}`;
    g.fillText("No cards yet.", 540, 700);
  }
  g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.font = `40px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS  ·  PLAYER CARDS", 540, 1300);
  return toBlob(c);
}

/* -------------------------------------------------------------- explainer */

const SAMPLE_TIERS: CardTier[] = ["base", "bronze", "silver", "gold", "platinum", "diamond", "legend", "goat"];

const EXPLAINER_SETS: Array<{ design: SetDesign; setName: string; setNumber: number; setColor: string }> = [
  { design: "pinstripe", setName: "Genesis", setNumber: 1, setColor: "#ff7a1a" },
  { design: "rings", setName: "Meridian", setNumber: 2, setColor: "#8a6bff" },
  { design: "circuit", setName: "Circuit", setNumber: 3, setColor: "#22d3ee" },
  { design: "monolith", setName: "Monolith", setNumber: 4, setColor: "#c9a26b" },
  { design: "halo", setName: "Halo", setNumber: 5, setColor: "#7dd3fc" },
  { design: "wave", setName: "Tide", setNumber: 6, setColor: "#2dd4bf" },
];

function explainerSetCard(i: number, finish: Finish, set = EXPLAINER_SETS[0]!): SetCardArtSpec {
  const people = [
    { name: "Big Night", position: "PG", jersey: "7", teamColor: "#1d428a", statLine: { pts: 44, reb: 7, ast: 11, fg3m: 8 } },
    { name: "Your Guy", position: "WR", jersey: "18", teamColor: "#fb4f14", statLine: { rec: 11, rec_yd: 187, rec_td: 2 }, sport: "nfl" as const },
    { name: "Glass Cleaner", position: "C", jersey: "21", teamColor: "#007a33", statLine: { pts: 24, reb: 21, blk: 6 } },
    { name: "Career High", position: "SG", jersey: "3", teamColor: "#ce1141", statLine: { pts: 52, reb: 6, ast: 5, fg3m: 10 } },
  ];
  const p = people[i % people.length]!;
  return {
    ...set, sport: p.sport ?? "nba", name: p.name, position: p.position, team: "BB", opponent: "OPP", jersey: p.jersey, teamColor: p.teamColor,
    gameDate: "2026-11-05", finalScore: "W 118-110 vs OPP", statLine: p.statLine, bbScore: [71.4, 86.9, 90.3, 98.6][i % 4]!, finish,
    serial: finish === "goldfoil" ? 12 : finish === "moment" ? 7 : null, printRun: finish === "goldfoil" ? 50 : finish === "moment" ? 10 : null,
    stamps: finish === "moment" ? ["pts50", "threes9"] : finish === "goldfoil" ? ["reb20"] : finish === "holo" ? ["rec150"] : [],
  };
}

/**
 * A tall, shareable guide to the whole card system (1080 wide), drawn with real
 * card art. Saved from Site Admin to send to people.
 */
export async function explainerImage(): Promise<Blob | null> {
  await fontsReady();
  const W = 1080, H = 7400;
  const { c, g } = canvas(W, H);
  backdrop(g, W, H, "rgba(245,205,87,0.16)");
  const ink = "#ffffff", muted = "#a9b6ca", gold = "#f5cd57";
  let y = 0;
  const reset = () => g.setTransform(1, 0, 0, 1, 0, 0);
  const place = (draw: (g: Ctx) => void, x: number, top: number, scale: number, rot = 0) => {
    g.setTransform(scale * Math.cos(rot), scale * Math.sin(rot), -scale * Math.sin(rot), scale * Math.cos(rot), x, top);
    draw(g);
    reset();
  };
  const glow = (cx: number, cy: number, r: number, color: string) => {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, alpha(color, 0.35));
    grad.addColorStop(1, alpha(color, 0));
    g.fillStyle = grad;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  const body = (text: string, color = muted, size = 32, center = false) => {
    reset();
    g.textAlign = center ? "center" : "left";
    g.fillStyle = color;
    g.font = `500 ${size}px ${BODY_FONT}`;
    const words = text.split(/\s+/);
    let line = "";
    const x = center ? W / 2 : 70;
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (g.measureText(t).width > W - 140 && line) { g.fillText(line, x, y); y += size * 1.38; line = w; } else line = t;
    }
    if (line) { g.fillText(line, x, y); y += size * 1.38; }
  };
  const heading = (kicker: string, text: string) => {
    y += 70;
    reset();
    g.textAlign = "left";
    g.fillStyle = gold;
    g.font = `600 24px ${BODY_FONT}`;
    g.fillText(kicker.toUpperCase(), 72, y);
    y += 70;
    g.fillStyle = ink;
    fit(g, text, (s) => `${s}px ${DISPLAY_FONT}`, 84, W - 140, 40);
    g.fillText(text, 68, y);
    y += 18;
    g.fillStyle = metalGradient(g, 72, 0, 200, 0, TIER_PALETTE.gold.metal);
    g.fillRect(72, y, 110, 6);
    y += 56;
  };
  const label = (text: string, x: number, top: number, color = ink, size = 22) => {
    g.textAlign = "center";
    g.fillStyle = color;
    g.font = `700 ${size}px ${BODY_FONT}`;
    g.fillText(text, x, top);
  };

  // Title.
  y = 150;
  g.textAlign = "center";
  g.fillStyle = gold;
  g.font = `600 28px ${BODY_FONT}`;
  g.fillText("NEW IN BB SPORTS  ·  NFL + NBA", W / 2, y);
  y += 150;
  g.fillStyle = metalGradient(g, 0, y - 140, 0, y, ["#ffffff", "#ffffff", "#e9cf86"]);
  fit(g, "CARDS ARE HERE", (s) => `${s}px ${DISPLAY_FONT}`, 170, W - 120, 60);
  g.fillText("CARDS ARE HERE", W / 2, y);
  y += 64;
  g.fillStyle = muted;
  g.font = `500 32px ${BODY_FONT}`;
  g.fillText("Open packs. Collect real games. Level up your players.", W / 2, y);
  y += 60;

  // Hero: Player Card, the pack, a Moment.
  const heroTop = y;
  glow(W / 2, heroTop + 330, 520, EXPLAINER_SETS[0]!.setColor);
  place((gg) => drawPlayerCardFace(gg, { sport: "nba", name: "Your Player", position: "SF", team: "BB", jersey: "23", tier: "legend", progress: 0.7, xp: 4810, mint: 4, minted: 980, season: "2026", games: 60, bestScore: 97.2, moments: [], teamColor: "#552583" }), 40, heroTop + 120, 0.36, -0.12);
  place((gg) => drawSetCard(gg, explainerSetCard(3, "moment", EXPLAINER_SETS[0])), 690, heroTop + 80, 0.36, 0.12);
  place((gg) => drawPackWrapper(gg, { ...EXPLAINER_SETS[0]!, tagline: "Where it starts.", sport: "nba" }), W / 2 - 190, heroTop, 0.38);
  y = heroTop + PACK_H * 0.38 + 40;

  // Free pack.
  heading("Every day", "A FREE PACK, EVERY DAY");
  body("Open 1 free pack every day, plus up to 3 more with BB Points. Pick an NBA pack, an NFL Offense pack (QBs, backs, receivers, kickers) or an NFL Defense pack (75 BB Points cheaper). Every pack has 3 Set Cards from real games and 1 Multiplier Card. Swipe to rip it open — the rarer the card, the bigger the reveal.");

  // Inside a pack.
  heading("Inside a pack", "3 SET CARDS + 1 MULTIPLIER");
  const row = y, cw = 230, gap = (W - 140 - cw * 4) / 3, s = cw / CARD_W;
  (["base", "holo", "goldfoil"] as const).forEach((f, i) => place((gg) => drawSetCard(gg, explainerSetCard(i, f, EXPLAINER_SETS[i]!)), 70 + i * (cw + gap), row, s));
  place((gg) => drawMultiplierCard(gg, { sport: "nba", stat: "blk", finish: "holo", strength: 1.5, setColor: EXPLAINER_SETS[2]!.setColor }), 70 + 3 * (cw + gap), row, s);
  y = row + CARD_H * s + 46;
  (["base", "holo", "goldfoil"] as const).forEach((f, i) => {
    label(FINISH_LABEL[f].toUpperCase(), 70 + i * (cw + gap) + cw / 2, y);
    label(`${(FINISH_ODDS[f] * 100).toFixed(f === "goldfoil" ? 1 : 0)}% per card`, 70 + i * (cw + gap) + cw / 2, y + 32, muted, 20);
  });
  label("MULTIPLIER", 70 + 3 * (cw + gap) + cw / 2, y);
  label("1 in every pack", 70 + 3 * (cw + gap) + cw / 2, y + 32, muted, 20);
  y += 90;
  body("Set Cards are real games — date, final score, box score and BB Score, printed over the player's city. Eleven finishes, rarest last: Base, Chrome, Prism, Etch (250 printed), Stained Glass (150), Nebula (99), Gold (50), Molten (25), Apex (10) and the Black 1/1. Big games get foil seals like 50-Point Game or Playoff Game. Moments (0.2%) are the biggest games of the night. Odds are printed on every pack and the same for everyone.");

  // Player Card.
  heading("Your Player Card", "FROM BRONZE TO ECLIPSE");
  const ts = 0.112, tw = CARD_W * ts, tgap = (W - 140 - tw * 4) / 3;
  SAMPLE_TIERS.forEach((tier, i) => {
    const col = i % 4, rowN = Math.floor(i / 4);
    place((gg) => drawPlayerCardFace(gg, { sport: i % 2 ? "nba" : "nfl", name: "Your Player", position: "", team: "", jersey: String([1, 23, 9, 11, 30, 99, 0, 17][i]), tier, progress: 0.5, xp: 0, mint: 1, minted: 1, season: "2026", games: 0, bestScore: 0, moments: [], teamColor: ["#fb4f14", "#552583", "#006778", "#003594", "#1d428a", "#d3bc8d", "#c4ced4", "#ce1141"][i] }), 70 + col * (tw * 2.05 + 0), y + rowN * (CARD_H * ts * 2 + 70), ts * 2);
    void tgap;
  });
  for (let i = 0; i < 8; i += 1) {
    const col = i % 4, rowN = Math.floor(i / 4);
    label(TIER_LABEL[SAMPLE_TIERS[i]!].toUpperCase(), 70 + col * tw * 2.05 + tw, y + rowN * (CARD_H * ts * 2 + 70) + CARD_H * ts * 2 + 40, MATERIALS[SAMPLE_TIERS[i]!].glow);
  }
  y += 2 * (CARD_H * ts * 2 + 70) + 30;
  body("Collect any NFL or NBA player — your first two Player Cards are free, and the mint number is yours forever. Every card earns BB Points from his real games (Bronze 1x up to Eclipse 5x). It levels up three ways: his real games, every Set Card of him you own (more cards and more sets multiply it), and Multiplier Cards. Each tier is cut from a rarer material: Bronze, Silver and Gold metal, then Emerald, Sapphire and Amethyst, then Diamond, and Eclipse at the top.");

  // Multipliers.
  heading("Multipliers", "BOOST HIS NEXT GAME");
  const mr = y, ms = 0.3;
  place((gg) => drawMultiplierCard(gg, { sport: "nba", stat: "blk", finish: "goldfoil", strength: 2, setColor: EXPLAINER_SETS[3]!.setColor }), 70, mr, ms);
  place((gg) => drawMultiplierCard(gg, { sport: "nfl", stat: "rush_yd", finish: "base", strength: 1.25, setColor: EXPLAINER_SETS[2]!.setColor }), 70 + CARD_W * ms + 30, mr, ms);
  const textX = 70 + CARD_W * ms * 2 + 70;
  reset();
  g.textAlign = "left";
  let ty = mr + 60;
  for (const [t, d] of [["Pick a stat", "Points, rebounds, blocks, rushing yards, sacks and more."], ["Place it", "Put it on one of your Player Cards."], ["Next game", "That stat earns ×1.25, ×1.5 or ×2 bonus XP."]] as const) {
    g.fillStyle = ink; g.font = `700 32px ${BODY_FONT}`; g.fillText(t, textX, ty);
    g.fillStyle = muted; g.font = `500 26px ${BODY_FONT}`;
    const words = d.split(" "); let line = ""; ty += 38;
    for (const w of words) { const tt = line ? `${line} ${w}` : w; if (g.measureText(tt).width > W - textX - 50 && line) { g.fillText(line, textX, ty); ty += 34; line = w; } else line = tt; }
    g.fillText(line, textX, ty); ty += 64;
  }
  y = mr + CARD_H * ms + 30;

  // Moments.
  heading("Moments", "THE BIGGEST GAMES. 10 COPIES.");
  const mms = 0.68;
  place((gg) => drawMoment(gg, { sport: "nba", name: "Big Night", position: "PG", team: "BB", opponent: "OPP", gameDate: "2026-11-05", finalScore: "W 121-114", rarity: "historic", bbScore: 98.1, milestone: "Triple-double", headline: "", statLine: { pts: 44, reb: 12, ast: 11, stl: 3, fg3m: 7 }, copyNo: 7, copies: 10 }), (W - MOMENT_W * mms) / 2, y, mms);
  y += MOMENT_H * mms + 60;
  body("When a player has one of the biggest games of the night, a Moment drops: 5 copies to claim for 24 hours and 5 hidden in packs. Own his Player Card and you hear about it an hour before claiming opens.");

  // Sets.
  heading("Sets", "A NEW SET EVERY TWO WEEKS");
  const ps = 0.15, pw = PACK_W * ps, pgap = (W - 140 - pw * 6) / 5;
  EXPLAINER_SETS.forEach((st, i) => place((gg) => drawPackWrapper(gg, { ...st, tagline: "", sport: i % 3 ? "nfl" : "nba", kind: (["nba", "nfl_off", "nfl_def"] as const)[i % 3] }), 70 + i * (pw + pgap), y, ps));
  y += PACK_H * ps + 40;
  EXPLAINER_SETS.forEach((st, i) => label(st.setName.toUpperCase(), 70 + i * (pw + pgap) + pw / 2, y, vividColor(st.setColor), 20));
  y += 60;
  body("Every set has its own card design and retires for good when it ends — collect it while it's live.");

  // Footer.
  y += 50;
  reset();
  rr(g, 70, y, W - 140, 300, 36);
  g.fillStyle = "rgba(245,205,87,0.1)";
  g.fill();
  g.strokeStyle = alpha(gold, 0.6);
  g.lineWidth = 3;
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = gold;
  fit(g, "YOUR FREE PACK IS WAITING", (s2) => `${s2}px ${DISPLAY_FONT}`, 72, W - 220, 40);
  g.fillText("YOUR FREE PACK IS WAITING", W / 2, y + 100);
  g.fillStyle = ink;
  g.font = `600 32px ${BODY_FONT}`;
  g.fillText("Plus your first Player Card — free.", W / 2, y + 160);
  g.fillStyle = muted;
  g.font = `500 24px ${BODY_FONT}`;
  g.fillText("BB Points are earned in the app, can't be bought and have no cash value.", W / 2, y + 215);
  g.fillText("No cash value. Odds are published.", W / 2, y + 250);
  y += 380;
  g.fillStyle = gold;
  g.font = `80px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS", W / 2, y);
  g.fillStyle = muted;
  g.font = `600 30px ${BODY_FONT}`;
  g.fillText("bbsports.app  ·  Cards", W / 2, y + 50);

  const used = Math.min(H, Math.ceil(y + 110));
  const out = canvas(W, used);
  out.g.drawImage(c, 0, 0);
  return toBlob(out.c);
}
