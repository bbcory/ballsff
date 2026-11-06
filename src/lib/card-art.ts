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
  editionStyle,
  seasonLabel,
  tierIndex,
  type CardSport,
  type CardTier,
  type MomentRarity,
} from "./cards";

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
  /** Team's primary color ("#RRGGBB"); colors the edition artwork. */
  teamColor?: string | undefined;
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

/* ------------------------------------------------------- season editions */

/**
 * Every season edition is a full card design of its own — different frame cut,
 * background artwork, hero number treatment and name plate — not just a tint.
 * The six designs cycle; each pass around the cycle shifts the colors so a
 * repeat season still looks new.
 */
type EditionKey = ReturnType<typeof editionStyle>["motif"];
type FrameKind = "round" | "chamfer" | "square";

interface Scene {
  g: Ctx;
  spec: CardArtSpec;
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

/** What the hero shows: jersey number, else initials. */
export function heroText(spec: Pick<CardArtSpec, "jersey" | "name">): string {
  const j = (spec.jersey ?? "").replace(/[^0-9]/g, "").slice(0, 2);
  if (j) return j;
  const parts = spec.name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts[parts.length - 1]![0]}` : (parts[0] ?? "BB").slice(0, 2);
  return letters.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "BB";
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

/** Six designs cycle; each full cycle rotates the colors so repeats still look new. */
function editionCycle(season: string): number {
  const y = Number(season);
  return Number.isFinite(y) ? Math.floor((y - 2026) / 6) : 0;
}

/* ------------------------------------------------------------- Player Card */

export const CARD_W = 1000;
export const CARD_H = 1400;

/** Draw a Player Card filling (0,0)–(CARD_W,CARD_H) of the current transform. */
export function drawPlayerCard(g: Ctx, spec: CardArtSpec) {
  const pal = TIER_PALETTE[spec.tier];
  const edition = editionStyle(spec.season);
  const art = EDITION_ART[edition.motif];
  const cycle = editionCycle(spec.season);
  const accent = shiftHue(pal.accent, edition.hue + cycle * 47);
  const W = CARD_W, H = CARD_H, R = 56, F = 26;
  const seed = `${spec.sport}:${spec.name}:${spec.season}`;
  const level = tierIndex(spec.tier);
  const teamBase = validHex(spec.teamColor) ?? accent;
  const team = vividColor(cycle ? shiftHue(teamBase, cycle * 23) : teamBase);
  const scene: Scene = { g, spec, pal, accent, team, teamDeep: deepColor(team, 0.1), seed, level, W, H };

  g.save();
  // Outer glow (bronze and up).
  if (pal.glow) {
    g.shadowColor = pal.glow;
    g.shadowBlur = 50;
  }
  framePath(g, art.frame, 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, pal.metal);
  g.fill();
  g.shadowBlur = 0;
  // Brushed texture on the frame.
  g.save();
  framePath(g, art.frame, 0, 0, W, H, R);
  g.clip();
  g.globalAlpha = 0.08;
  g.strokeStyle = "#000000";
  g.lineWidth = 1;
  for (let y = 0; y < H; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 30); g.stroke(); }
  g.restore();

  // Face.
  framePath(g, art.frame, F, F, W - F * 2, H - F * 2, R - 16);
  g.save();
  g.clip();
  const bg = g.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, pal.bg[0]);
  bg.addColorStop(0.55, pal.bg[1]);
  bg.addColorStop(1, pal.bg[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Team color washes the upper face so every team's card feels like theirs.
  const wash = g.createLinearGradient(0, 0, 0, H * 0.75);
  wash.addColorStop(0, alpha(scene.teamDeep, 0.85));
  wash.addColorStop(1, alpha(scene.teamDeep, 0));
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  art.background(scene);
  drawTierLight(g, spec.tier, W, H, seed, accent);
  art.hero(scene, heroText(spec));

  // Fade the lower face so the name and stats read cleanly.
  const fade = g.createLinearGradient(0, 820, 0, H);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.35, "rgba(0,0,0,0.55)");
  fade.addColorStop(1, "rgba(0,0,0,0.85)");
  g.fillStyle = fade;
  g.fillRect(0, 820, W, H - 820);
  art.plate?.(scene);
  // Darken behind the header so tier and edition always read.
  const head = g.createLinearGradient(0, 0, 0, 260);
  head.addColorStop(0, "rgba(0,0,0,0.6)");
  head.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = head;
  g.fillRect(0, 0, W, 260);

  // Vignette for depth.
  const vig = g.createRadialGradient(W / 2, H * 0.42, H * 0.25, W / 2, H * 0.5, H * 0.78);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.5)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  g.restore();

  // Inner hairline (Gold and up get a double line).
  g.lineWidth = 3;
  g.strokeStyle = alpha(accent, 0.7);
  framePath(g, art.frame, F + 14, F + 14, W - (F + 14) * 2, H - (F + 14) * 2, R - 26);
  g.stroke();
  if (level >= 3) {
    g.lineWidth = 1.5;
    g.strokeStyle = alpha(accent, 0.45);
    framePath(g, art.frame, F + 26, F + 26, W - (F + 26) * 2, H - (F + 26) * 2, R - 34);
    g.stroke();
  }
  if (spec.tier === "platinum" || spec.tier === "diamond") {
    g.lineWidth = 4;
    g.strokeStyle = metalGradient(g, 0, 0, W, H, ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff"]);
    g.globalAlpha = 0.55;
    framePath(g, art.frame, F + 6, F + 6, W - (F + 6) * 2, H - (F + 6) * 2, R - 20);
    g.stroke();
    g.globalAlpha = 1;
  }

  // Header: crest + tier, edition + sport.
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

  const editionText = `${seasonLabel(spec.sport, spec.season)} ${edition.name.toUpperCase()}`;
  g.textAlign = "right";
  g.fillStyle = accent;
  fit(g, editionText, (sz) => `${sz}px ${DISPLAY_FONT}`, 44, 330, 24);
  g.fillText(editionText, W - 90, 140);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText(`${spec.sport.toUpperCase()} EDITION`, W - 90, 180);
  g.restore();

  // Name block.
  const parts = spec.name.trim().split(/\s+/);
  const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
  const last = parts.length > 1 ? parts[parts.length - 1]! : parts[0] ?? "";
  const centered = art.align === "center";
  const nx = centered ? W / 2 : 90;
  g.textAlign = centered ? "center" : "left";
  g.fillStyle = accent;
  g.font = `600 44px ${BODY_FONT}`;
  g.save();
  g.shadowColor = "rgba(0,0,0,0.7)";
  g.shadowBlur = 10;
  if (first) g.fillText(clip(g, first.toUpperCase(), W - 180), nx, 932);
  g.restore();
  fit(g, last.toUpperCase(), (sz) => `${sz}px ${DISPLAY_FONT}`, 170, W - 180, 40);
  g.save();
  g.shadowColor = "rgba(0,0,0,0.75)";
  g.shadowBlur = 20;
  g.shadowOffsetY = 6;
  g.fillStyle = metalGradient(g, 0, 940, 0, 1060, [pal.ink, pal.ink, pal.muted]);
  g.fillText(last.toUpperCase(), centered ? nx : 86, 1088);
  g.restore();

  g.fillStyle = metalGradient(g, 0, 0, 200, 0, pal.metal);
  g.fillRect(centered ? W / 2 - 60 : 90, 1104, 120, 6);
  g.fillStyle = pal.ink;
  g.font = `600 34px ${BODY_FONT}`;
  g.fillText([spec.position, spec.team, spec.jersey ? `#${spec.jersey}` : ""].filter(Boolean).join("  ·  "), nx, 1146);

  // Footer panel: XP bar, mint, stats, Moment pips.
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

  // XP bar.
  const bx = 100, bw = W - 200, by = py + 124;
  rr(g, bx, by, bw, 8, 4);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fill();
  rr(g, bx, by, Math.max(8, bw * Math.max(0, Math.min(1, spec.progress))), 8, 4);
  g.fillStyle = metalGradient(g, bx, 0, bx + bw, 0, pal.metal);
  g.fill();

  // Moment pips (top right of the panel).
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
    if (spec.moments.length > pips.length) {
      g.textAlign = "right";
      g.fillStyle = pal.muted;
      g.font = `600 20px ${BODY_FONT}`;
      g.fillText(`+${spec.moments.length - pips.length}`, x + 6, py + 52);
    }
  }

  // Brand mark.
  g.textAlign = "center";
  g.fillStyle = alpha(pal.ink, 0.55);
  g.font = `28px ${DISPLAY_FONT}`;
  g.fillText(spec.owner ? `BB SPORTS  ·  ${spec.owner.toUpperCase()}` : "BB SPORTS", W / 2, H - 46);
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

/** 1080×1350 (Instagram portrait) image of one card. */
export async function cardImage(spec: CardArtSpec): Promise<Blob | null> {
  await fontsReady();
  const { c, g } = canvas(1080, 1350);
  backdrop(g, 1080, 1350, TIER_PALETTE[spec.tier].glow ?? "rgba(120,140,170,0.25)");
  const scale = 0.86;
  g.setTransform(scale, 0, 0, scale, (1080 - CARD_W * scale) / 2, (1350 - CARD_H * scale) / 2);
  drawPlayerCard(g, spec);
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
  drawMoment(g, spec);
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
  shown.forEach((spec, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const s = cw / CARD_W;
    g.setTransform(s, 0, 0, s, startX + col * (cw + gap), 250 + row * (ch + gap));
    drawPlayerCard(g, spec);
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

/**
 * A tall, shareable guide to the whole system (1080 wide), drawn with real
 * card art. Saved from Site Admin to send to people.
 */
export async function explainerImage(): Promise<Blob | null> {
  await fontsReady();
  const W = 1080, H = 3800;
  const { c, g } = canvas(W, H);
  backdrop(g, W, H, "rgba(245,205,87,0.18)");
  const ink = "#ffffff", muted = "#a9b6ca", gold = "#f5cd57";
  let y = 0;

  const heading = (text: string, sub?: string) => {
    y += 40;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = "left";
    g.fillStyle = gold;
    g.font = `64px ${DISPLAY_FONT}`;
    g.fillText(text, 70, y);
    y += 14;
    g.fillStyle = gold;
    g.fillRect(72, y, 90, 5);
    y += 44;
    if (sub) { body(sub); }
  };
  const body = (text: string, color = muted, size = 32) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = "left";
    g.fillStyle = color;
    g.font = `500 ${size}px ${BODY_FONT}`;
    const words = text.split(/\s+/);
    let line = "";
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (g.measureText(t).width > W - 140 && line) { g.fillText(line, 70, y); y += size * 1.35; line = w; } else line = t;
    }
    if (line) { g.fillText(line, 70, y); y += size * 1.35; }
  };
  const bullet = (title: string, text: string) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = "left";
    g.fillStyle = ink;
    g.font = `600 32px ${BODY_FONT}`;
    g.fillText(title, 70, y);
    y += 42;
    body(text, muted, 29);
    y += 10;
  };

  // Title.
  y = 150;
  g.textAlign = "left";
  g.fillStyle = ink;
  fit(g, "PLAYER CARDS", (s) => `${s}px ${DISPLAY_FONT}`, 160, W - 140, 60);
  g.fillText("PLAYER CARDS", 66, y);
  y += 70;
  g.fillStyle = muted;
  g.font = `600 36px ${BODY_FONT}`;
  g.fillText("New in BB Sports  ·  NFL + NBA", 70, y);
  y += 70;

  // Hero: three sample cards fanned.
  const heroSpecs: CardArtSpec[] = (["gold", "goat", "diamond"] as CardTier[]).map((tier, i) => ({
    sport: i === 1 ? "nba" : "nfl", name: ["Your Player", "Any Player", "Your Pick"][i]!, position: ["WR", "SF", "QB"][i]!, team: "BB",
    jersey: ["11", "23", "9"][i]!, tier, progress: [0.6, 1, 0.35][i]!, xp: [1460, 6400, 3380][i]!, mint: [27, 4, 112][i]!, minted: [340, 980, 512][i]!,
    season: "2026", games: [14, 70, 31][i]!, bestScore: [91.4, 98.2, 94.6][i]!, moments: i === 1 ? ["historic", "signature", "highlight"] : i === 0 ? ["highlight"] : [],
  }));
  const hs = 0.3;
  const heroY = y;
  const place = (spec: CardArtSpec, x: number, dy: number, rot: number) => {
    g.setTransform(hs * Math.cos(rot), hs * Math.sin(rot), -hs * Math.sin(rot), hs * Math.cos(rot), x, heroY + dy);
    drawPlayerCard(g, spec);
  };
  place(heroSpecs[0]!, 120, 60, -0.12);
  place(heroSpecs[2]!, 640, 24, 0.12);
  place(heroSpecs[1]!, 390, 0, 0);
  y = heroY + CARD_H * hs + 130;

  heading("HOW IT WORKS");
  bullet("1. Collect any player", "Every NFL and NBA player has a card. Same price for everyone in a sport — 500 BB Points for NFL, 400 for NBA. Your first card is free.");
  bullet("2. It levels up from real games", "Every game he plays after you get the card adds XP equal to his BB Score. Great games add more; games he misses add nothing.");
  bullet("3. Boosts", "Playoff game ×2 · Primetime ×1.25 · In your fantasy lineup ×1.25 · Milestone game +100 XP.");
  bullet("4. All-time, every season", "Cards never reset. XP keeps stacking year after year, and each season you hold the card unlocks that season's new design. Swipe through them and show off your favorite.");
  bullet("5. Your mint number", "Each copy shows the order it was collected — #1 is the first person ever to own that player. It never changes.");
  y += 10;

  // Tier ladder.
  heading("8 TIERS");
  const ts = 0.105, tw = CARD_W * ts, tgap = (W - 140 - tw * 8) / 7;
  SAMPLE_TIERS.forEach((tier, i) => {
    g.setTransform(ts, 0, 0, ts, 70 + i * (tw + tgap), y);
    drawPlayerCard(g, { sport: "nfl", name: "Player", position: "", team: "", jersey: "", tier, progress: 0.5, xp: 0, mint: 1, minted: 1, season: "2026", games: 0, bestScore: 0, moments: [] });
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  y += CARD_H * ts + 40;
  g.textAlign = "left";
  g.font = `600 18px ${BODY_FONT}`;
  SAMPLE_TIERS.forEach((tier, i) => {
    g.fillStyle = TIER_PALETTE[tier].accent;
    g.textAlign = "center";
    g.fillText(TIER_LABEL[tier].toUpperCase(), 70 + i * (tw + tgap) + tw / 2, y);
  });
  y += 56;
  body("Base → Bronze → Silver → Gold → Platinum → Diamond → Legend → GOAT. Each tier has its own finish, and the top tiers move. A star reaches Gold in about a season; GOAT takes years.");
  y += 30;

  // Moment.
  heading("MOMENT CARDS");
  const ms = 0.6;
  g.setTransform(ms, 0, 0, ms, (W - MOMENT_W * ms) / 2, y);
  drawMoment(g, { sport: "nba", name: "Big Night", position: "PG", team: "BB", opponent: "OPP", gameDate: "2026-11-05", finalScore: "W 121-114", rarity: "historic", bbScore: 98.1, milestone: "Triple-double", headline: "", statLine: { pts: 44, reb: 12, ast: 11, stl: 3, fg3m: 7 }, copyNo: 1, copies: 5 });
  y += MOMENT_H * ms + 70;
  bullet("Only 5 copies. 24 hours.", "When a player has one of the biggest games of the night, a Moment Card drops. One copy per person, first come first served — when the 24 hours are up, it's gone for good.");
  bullet("Owners go first", "If you own that player's card, you get the first hour to claim before everyone else.");
  bullet("Rarity comes from the game", "Highlight, Signature or Historic — set by how big the game was, never by chance. Moment Cards show on the back of your Player Card and add XP to it.");
  y += 10;

  // Footer.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "rgba(255,255,255,0.08)";
  g.fillRect(70, y, W - 140, 2);
  y += 60;
  body("No packs, no random pulls, no trading. BB Points are free, earned in the app, and have no cash value.", "#d6deea", 30);
  y += 60;
  g.textAlign = "center";
  g.fillStyle = gold;
  g.font = `72px ${DISPLAY_FONT}`;
  g.fillText("BB SPORTS", W / 2, y);
  g.fillStyle = muted;
  g.font = `600 28px ${BODY_FONT}`;
  g.fillText("bbsports.app", W / 2, y + 46);

  // Trim the canvas to what was drawn.
  const used = Math.min(H, Math.ceil(y + 110));
  const out = canvas(W, used);
  out.g.drawImage(c, 0, 0);
  return toBlob(out.c);
}
