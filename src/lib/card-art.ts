/**
 * Player Card and Moment artwork, drawn on a canvas by the app. One renderer
 * for the screen and for saved images, so exports always match what you see.
 *
 * No player photos, no team or league logos: premium comes from materials,
 * light and type. Fixed colors (not CSS theme vars) so exports never go black.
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
  /** Team's primary color ("#RRGGBB"); lights the stage behind the silhouette. */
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

/* ----------------------------------------------------------------- motifs */

function drawMotif(g: Ctx, motif: ReturnType<typeof editionStyle>["motif"], w: number, h: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2;
  if (motif === "pinstripe") {
    for (let x = -h; x < w + h; x += 34) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h * 0.55, h); g.stroke(); }
  } else if (motif === "rings") {
    for (let r = 60; r < h * 1.2; r += 44) { g.beginPath(); g.arc(w * 0.78, h * 0.32, r, 0, Math.PI * 2); g.stroke(); }
  } else if (motif === "circuit") {
    const rnd = seeded("circuit");
    for (let y = 40; y < h; y += 70) {
      for (let x = 40; x < w; x += 70) {
        if (rnd() < 0.45) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() < 0.5 ? 70 : 0), y + (rnd() < 0.5 ? 70 : 0)); g.stroke(); }
        if (rnd() < 0.25) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
      }
    }
  } else if (motif === "monolith") {
    for (let x = 0; x < w; x += 58) { g.globalAlpha = 0.2 + ((x / 58) % 3) * 0.15; g.fillRect(x, 0, 14, h); }
  } else if (motif === "halo") {
    const cx = w * 0.5, cy = h * 0.36;
    for (let i = 0; i < 72; i += 1) {
      const a = (i / 72) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120); g.lineTo(cx + Math.cos(a) * h, cy + Math.sin(a) * h); g.stroke();
    }
  } else {
    for (let y = 30; y < h; y += 46) {
      g.beginPath();
      for (let x = 0; x <= w; x += 10) { const yy = y + Math.sin(x / 70 + y / 90) * 16; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
      g.stroke();
    }
  }
  g.restore();
}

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

/* ---------------------------------------------------- stage + silhouette */

function validHex(c: string | undefined): string | null {
  return c && /^#[0-9a-f]{6}$/i.test(c) ? c : null;
}

function drawStage(g: Ctx, W: number, teamColor: string | undefined, accent: string) {
  const c = validHex(teamColor) ?? accent;
  const glow = g.createRadialGradient(W * 0.56, 470, 30, W * 0.56, 470, 470);
  glow.addColorStop(0, alpha(c, 0.62));
  glow.addColorStop(0.45, alpha(c, 0.22));
  glow.addColorStop(1, alpha(c, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, W, 900);
  // Spotlight beams from above.
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const [x, w, a] of [[0.42, 120, 0.05], [0.6, 170, 0.06], [0.76, 90, 0.04]] as const) {
    const beam = g.createLinearGradient(0, 0, 0, 820);
    beam.addColorStop(0, `rgba(255,255,255,${a})`);
    beam.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(W * x - 18, 0);
    g.lineTo(W * x + 18, 0);
    g.lineTo(W * x + w, 820);
    g.lineTo(W * x - w, 820);
    g.closePath();
    g.fill();
  }
  g.restore();
  // Floor light under the feet.
  const floor = g.createRadialGradient(W * 0.56, 800, 10, W * 0.56, 800, 300);
  floor.addColorStop(0, alpha(c, 0.45));
  floor.addColorStop(1, alpha(c, 0));
  g.fillStyle = floor;
  g.beginPath();
  g.ellipse(W * 0.56, 800, 300, 46, 0, 0, Math.PI * 2);
  g.fill();
}

type Pt = [number, number];
interface Pose {
  head: [number, number, number];
  /** Polylines drawn as thick rounded limbs: [points, width]. */
  limbs: Array<[Pt[], number]>;
  ball?: { at: Pt; kind: "football" | "basketball" };
}

/** Generic pictogram poses in a 400 × 600 box, facing right. */
export const POSES: Record<string, Pose> = {
  qb: { head: [210, 70, 34], limbs: [[[[205, 112], [192, 288]], 74], [[[215, 132], [290, 96], [300, 28]], 30], [[[200, 136], [132, 162], [96, 132]], 28], [[[196, 290], [250, 400], [272, 520], [300, 528]], 44], [[[186, 290], [140, 400], [92, 500], [70, 512]], 44]], ball: { at: [306, 10], kind: "football" } },
  rb: { head: [236, 82, 34], limbs: [[[[226, 122], [182, 286]], 74], [[[228, 142], [262, 206], [232, 232]], 30], [[[212, 142], [152, 122], [122, 72]], 28], [[[188, 288], [270, 352], [252, 462], [280, 470]], 44], [[[178, 288], [130, 392], [62, 430]], 44]], ball: { at: [244, 214], kind: "football" } },
  wr: { head: [200, 92, 34], limbs: [[[[200, 132], [205, 302]], 72], [[[212, 142], [252, 72], [272, 14]], 28], [[[192, 142], [164, 72], [184, 8]], 28], [[[212, 302], [270, 382], [240, 482], [266, 494]], 44], [[[200, 302], [160, 412], [172, 532]], 44]], ball: { at: [230, -6], kind: "football" } },
  line: { head: [300, 250, 34], limbs: [[[[268, 268], [140, 282]], 78], [[[252, 282], [282, 422]], 32], [[[240, 284], [252, 336], [226, 362]], 30], [[[142, 286], [194, 382], [152, 472], [176, 480]], 48], [[[130, 286], [72, 392], [62, 482]], 48]] },
  defense: { head: [200, 92, 34], limbs: [[[[198, 132], [188, 292]], 74], [[[206, 148], [252, 212], [292, 202]], 28], [[[190, 148], [226, 228], [266, 242]], 28], [[[196, 292], [252, 382], [226, 492], [254, 500]], 44], [[[184, 292], [130, 382], [150, 496], [124, 504]], 44]] },
  k: { head: [190, 82, 34], limbs: [[[[190, 120], [200, 292]], 72], [[[196, 142], [92, 202]], 26], [[[196, 142], [300, 162]], 26], [[[196, 292], [170, 402], [182, 520], [210, 528]], 44], [[[206, 292], [290, 332], [372, 282]], 44]], ball: { at: [390, 268], kind: "football" } },
  guard: { head: [210, 72, 34], limbs: [[[[205, 110], [190, 282]], 72], [[[202, 132], [252, 212], [272, 292]], 28], [[[200, 132], [140, 182], [110, 152]], 28], [[[196, 282], [252, 382], [240, 502], [268, 510]], 44], [[[184, 282], [130, 382], [110, 492], [86, 500]], 44]], ball: { at: [276, 386], kind: "basketball" } },
  forward: { head: [232, 62, 34], limbs: [[[[230, 100], [202, 262]], 72], [[[238, 122], [292, 62], [322, 2]], 28], [[[222, 122], [182, 172], [152, 142]], 28], [[[208, 262], [272, 322], [222, 402]], 44], [[[196, 262], [152, 342], [182, 442]], 44]], ball: { at: [334, -18], kind: "basketball" } },
  center: { head: [200, 82, 34], limbs: [[[[200, 120], [200, 292]], 76], [[[212, 132], [262, 62], [276, 2]], 28], [[[188, 132], [140, 62], [126, 2]], 28], [[[210, 292], [230, 402], [236, 522], [262, 530]], 46], [[[190, 292], [170, 402], [164, 522], [138, 530]], 46]] },
};

export function poseFor(sport: CardSport, position: string): Pose {
  const p = position.toUpperCase();
  if (sport === "nba") {
    if (/^C|-C$/.test(p)) return POSES["center"]!;
    if (/G$|^G/.test(p) && !/F/.test(p)) return POSES["guard"]!;
    return POSES["forward"]!;
  }
  if (p === "QB") return POSES["qb"]!;
  if (p === "RB" || p === "FB") return POSES["rb"]!;
  if (p === "K" || p === "P" || p === "PK") return POSES["k"]!;
  if (/^(OT|OG|C|OL|G|T|DT|DE|NT|DL|EDGE)$/.test(p)) return POSES["line"]!;
  if (/^(LB|OLB|ILB|MLB|CB|S|FS|SS|DB|SAF)$/.test(p)) return POSES["defense"]!;
  return POSES["wr"]!;
}

function drawSilhouette(g: Ctx, pose: Pose, metal: string[], x: number, y: number, scale: number) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.lineCap = "round";
  g.lineJoin = "round";
  const paint = (offset: number, style: string | CanvasGradient, grow: number) => {
    for (const [pts, w] of pose.limbs) {
      g.beginPath();
      g.moveTo(pts[0]![0] + offset, pts[0]![1] + offset);
      for (const pt of pts.slice(1)) g.lineTo(pt[0] + offset, pt[1] + offset);
      g.strokeStyle = style;
      g.lineWidth = w * 1.3 + grow;
      g.stroke();
    }
    const [hx, hy, hr] = pose.head;
    g.beginPath();
    g.arc(hx + offset, hy + offset, hr * 1.15 + grow / 2, 0, Math.PI * 2);
    g.fillStyle = style;
    g.fill();
  };
  // Drop shadow, dark rim, then the metal body with a light edge.
  paint(14, "rgba(0,0,0,0.45)", 0);
  paint(0, "rgba(0,0,0,0.65)", 10);
  paint(0, metalGradient(g, 60, -20, 340, 560, metal), 0);
  g.globalAlpha = 0.35;
  paint(-3, "rgba(255,255,255,0.35)", -18);
  g.globalAlpha = 1;
  if (pose.ball) {
    const [bx, by] = pose.ball.at;
    g.beginPath();
    if (pose.ball.kind === "football") g.ellipse(bx, by, 30, 18, -0.6, 0, Math.PI * 2);
    else g.arc(bx, by, 30, 0, Math.PI * 2);
    g.fillStyle = "rgba(0,0,0,0.65)";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = metal[0] ?? "#ffffff";
    g.stroke();
  }
  g.restore();
}

/* ------------------------------------------------------------- Player Card */

export const CARD_W = 1000;
export const CARD_H = 1400;

/** Draw a Player Card filling (0,0)–(CARD_W,CARD_H) of the current transform. */
export function drawPlayerCard(g: Ctx, spec: CardArtSpec) {
  const pal = TIER_PALETTE[spec.tier];
  const edition = editionStyle(spec.season);
  const accent = shiftHue(pal.accent, edition.hue);
  const W = CARD_W, H = CARD_H, R = 56, F = 26;
  const seed = `${spec.sport}:${spec.name}:${spec.season}`;

  g.save();
  // Outer glow (bronze and up).
  if (pal.glow) {
    g.shadowColor = pal.glow;
    g.shadowBlur = 50;
  }
  rr(g, 0, 0, W, H, R);
  g.fillStyle = metalGradient(g, 0, 0, W, H, pal.metal);
  g.fill();
  g.shadowBlur = 0;

  // Face.
  rr(g, F, F, W - F * 2, H - F * 2, R - 16);
  g.save();
  g.clip();
  const bg = g.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, pal.bg[0]);
  bg.addColorStop(0.55, pal.bg[1]);
  bg.addColorStop(1, pal.bg[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  drawMotif(g, edition.motif, W, H, alpha(accent, tierIndex(spec.tier) >= 3 ? 0.11 : 0.08));
  drawTierLight(g, spec.tier, W, H, seed, accent);

  // Team-color stage: the team's color lights the space behind the player.
  drawStage(g, W, spec.teamColor, accent);

  // Jersey number carved in metal behind the silhouette.
  if (spec.jersey) {
    g.font = `560px ${DISPLAY_FONT}`;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.lineWidth = 4;
    g.strokeStyle = alpha(accent, 0.3);
    g.fillStyle = alpha(accent, 0.07);
    g.fillText(spec.jersey, 70, 760);
    g.strokeText(spec.jersey, 70, 760);
  }

  // App-drawn action silhouette for the position (a generic figure, never a likeness).
  drawSilhouette(g, poseFor(spec.sport, spec.position), pal.metal, 280, 215, 1.12);

  // Vignette for depth.
  const vig = g.createRadialGradient(W / 2, H * 0.42, H * 0.2, W / 2, H * 0.5, H * 0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  g.restore();

  // Inner hairline (Gold and up get a double line).
  g.lineWidth = 3;
  g.strokeStyle = alpha(accent, 0.7);
  rr(g, F + 14, F + 14, W - (F + 14) * 2, H - (F + 14) * 2, R - 26);
  g.stroke();
  if (tierIndex(spec.tier) >= 3) {
    g.lineWidth = 1.5;
    g.strokeStyle = alpha(accent, 0.45);
    rr(g, F + 26, F + 26, W - (F + 26) * 2, H - (F + 26) * 2, R - 34);
    g.stroke();
  }
  if (spec.tier === "platinum" || spec.tier === "diamond") {
    g.lineWidth = 4;
    g.strokeStyle = metalGradient(g, 0, 0, W, H, ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff"]);
    g.globalAlpha = 0.55;
    rr(g, F + 6, F + 6, W - (F + 6) * 2, H - (F + 6) * 2, R - 20);
    g.stroke();
    g.globalAlpha = 1;
  }

  // Header: crest + tier, edition + sport.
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
  fit(g, `${seasonLabel(spec.sport, spec.season)} ${edition.name.toUpperCase()}`, (s) => `${s}px ${DISPLAY_FONT}`, 44, 330, 24);
  g.fillText(`${seasonLabel(spec.sport, spec.season)} ${edition.name.toUpperCase()}`, W - 90, 140);
  g.fillStyle = pal.muted;
  g.font = `600 26px ${BODY_FONT}`;
  g.fillText(`${spec.sport.toUpperCase()} EDITION`, W - 90, 180);

  // Name block.
  const parts = spec.name.trim().split(/\s+/);
  const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
  const last = parts.length > 1 ? parts[parts.length - 1]! : parts[0] ?? "";
  g.textAlign = "left";
  g.fillStyle = pal.muted;
  g.font = `600 44px ${BODY_FONT}`;
  if (first) g.fillText(clip(g, first.toUpperCase(), W - 180), 90, 880);
  g.fillStyle = pal.ink;
  fit(g, last.toUpperCase(), (s) => `${s}px ${DISPLAY_FONT}`, 190, W - 180, 40);
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = 18;
  g.fillText(last.toUpperCase(), 86, 1040);
  g.shadowBlur = 0;

  g.fillStyle = accent;
  g.fillRect(90, 1070, 120, 6);
  g.fillStyle = pal.ink;
  g.font = `600 36px ${BODY_FONT}`;
  g.fillText([spec.position, spec.team, spec.jersey ? `#${spec.jersey}` : ""].filter(Boolean).join("  ·  "), 90, 1122);

  // Footer panel: XP bar, mint, stats, Moment pips.
  const py = 1160;
  rr(g, 70, py, W - 140, 150, 26);
  g.fillStyle = "rgba(0,0,0,0.38)";
  g.fill();
  g.strokeStyle = alpha(accent, 0.25);
  g.lineWidth = 2;
  g.stroke();

  g.fillStyle = pal.muted;
  g.font = `600 22px ${BODY_FONT}`;
  g.textAlign = "left";
  g.fillText("MINT", 100, py + 42);
  g.fillText("BEST GAME", 380, py + 42);
  g.fillText("XP", 640, py + 42);
  g.fillStyle = pal.ink;
  g.font = `50px ${DISPLAY_FONT}`;
  g.fillText(`#${spec.mint.toLocaleString("en-US")}`, 100, py + 92);
  g.fillText(spec.bestScore > 0 ? spec.bestScore.toFixed(1) : "—", 380, py + 92);
  g.fillText(Math.floor(spec.xp).toLocaleString("en-US"), 640, py + 92);
  g.fillStyle = pal.muted;
  g.font = `500 20px ${BODY_FONT}`;
  g.fillText(`of ${Math.max(spec.mint, spec.minted).toLocaleString("en-US")}`, 100, py + 120);
  g.fillText(`${spec.games} game${spec.games === 1 ? "" : "s"} owned`, 380, py + 120);

  // XP bar.
  const bx = 100, bw = W - 200, by = py + 134;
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
      g.translate(x, py + 46);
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
      g.fillText(`+${spec.moments.length - pips.length}`, x + 6, py + 54);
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
