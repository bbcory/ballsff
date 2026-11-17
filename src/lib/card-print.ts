/**
 * Cards 2.1 — the printed layers the GPU renderer composes.
 *
 * Player Card: `playerMask` (the engraved numeral the stone is cut around) and
 * `drawPlayerOverlay` (hallmarks, name, stats, cut edge) drawn over the gem.
 * Set Card: `drawSetPrint` (the set's scene over the team's city: sky, arch,
 * skyline, sculpted number, plates, seals, serial, frame), `setMasks` (what the
 * foil and the emboss key off) and `drawSetBack` (the game line on the back).
 *
 * Everything here is 2D canvas at CARD_W×CARD_H with fixed colors, so the same
 * code feeds live cards, stills and exported images.
 */
import { heroText, type CardArtSpec, type PackArtSpec, type SetCardArtSpec } from "./card-art";
import { FOILS, MATERIALS, SKY, type SkyPreset } from "./card-materials";
import { TIER_LABEL, type CardSport } from "./cards";
import { CARD_PAY_MULT } from "./card-pay";
import { FINISH_ODDS, PACK_KIND_LABEL, STAMPS, boostedOdds, type StampKey } from "./packs";
import { CITIES, drawSkyline, skylineFor } from "./skylines";
import { typeArt } from "./card-print-types";

type Ctx = CanvasRenderingContext2D;

// Card size and fonts, same as card-art.ts (kept local so the two modules can import each other).
const W = 1000, H = 1400;
const DISPLAY_FONT = "'Bebas Neue', 'Archivo', 'Impact', sans-serif";
const BODY_FONT = "'Barlow', 'Inter', system-ui, -apple-system, sans-serif";
/** Chamfer on the Player Card's cut corners. */
export const PLAYER_CUT = 58;
export const IVORY = "#f6efe0";
const GOLD = "#e7c778", GOLD_DEEP = "#8a6a2a";

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function octo(g: Ctx, x: number, y: number, w: number, h: number, k: number) {
  g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w - k, y); g.lineTo(x + w, y + k); g.lineTo(x + w, y + h - k); g.lineTo(x + w - k, y + h); g.lineTo(x + k, y + h); g.lineTo(x, y + h - k); g.lineTo(x, y + k); g.closePath();
}
function fit(g: Ctx, text: string, font: (s: number) => string, start: number, max: number, min = 20) {
  let s = start; g.font = font(s);
  while (s > min && g.measureText(text).width > max) { s -= 2; g.font = font(s); }
  return s;
}
function hex(c: string): [number, number, number] {
  const h = c.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function a(c: string, al: number) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${al})`; }
function mix(x: string, y: string, t: number) { const A = hex(x), B = hex(y); return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`; }
/** Engraved text: a dark offset under a light face. */
function eng(g: Ctx, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign, sp: string) {
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = "alphabetic"; (g as unknown as { letterSpacing: string }).letterSpacing = sp;
  g.fillStyle = "rgba(0,0,0,0.65)"; g.fillText(t, x, y + 2); g.fillStyle = color; g.fillText(t, x, y); g.restore();
}
function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: "", last: (parts[0] ?? "PLAYER").toUpperCase() };
  const suffix = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;
  let last = parts.pop()!;
  if (suffix.test(last) && parts.length > 1) last = `${parts.pop()!} ${last}`;
  return { first: parts.join(" ").toUpperCase(), last: last.toUpperCase() };
}
function validHex(c: string | undefined) { return c && /^#?[0-9a-f]{6}$/i.test(c) ? (c.startsWith("#") ? c : `#${c}`) : null; }
function layerData(w: number, h: number, draw: (g: Ctx) => void, blur = 0): Uint8ClampedArray {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!;
  if (blur) g.filter = `blur(${blur}px)`;
  draw(g);
  return g.getImageData(0, 0, w, h).data;
}

/* ================================================================ PLAYER */

export const MASK_W = 500, MASK_H = 700;
/** Where the numeral sits on the Player Card (card coordinates). */
const NUM_CX = W / 2, NUM_CY = 560, NUM_SIZE = 560, NUM_MAX_W = 760;

function numeralFont(g: Ctx, text: string, scale: number) {
  const size = fit(g, text, (s) => `${s}px ${DISPLAY_FONT}`, NUM_SIZE * scale, NUM_MAX_W * scale, 120 * scale);
  return size;
}

/**
 * The engraved numeral: R hard glyph, G soft glyph (the bevel comes from its
 * gradient), B wide glow (the back-light spilling into the stone), A the two
 * team stripes inlaid in the glyph (128 = first color, 255 = second).
 */
export function playerMask(spec: Pick<CardArtSpec, "jersey" | "name">): { width: number; height: number; data: Uint8Array } {
  const w = MASK_W, h = MASK_H, k = w / W;
  const text = heroText(spec);
  const glyph = (g: Ctx) => {
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    numeralFont(g, text, k);
    g.fillText(text, NUM_CX * k, NUM_CY * k);
  };
  const r = layerData(w, h, glyph), s = layerData(w, h, glyph, 3), b = layerData(w, h, glyph, 34);
  const st = layerData(w, h, (g) => {
    const size = numeralFont(g, text, k);
    g.fillStyle = "rgb(128,128,128)"; g.fillRect(0, NUM_CY * k + size * 0.05, w, size * 0.022);
    g.fillStyle = "#fff"; g.fillRect(0, NUM_CY * k + size * 0.085, w, size * 0.012);
  });
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s[i * 4 + 3]!; data[i * 4 + 2] = Math.min(255, b[i * 4 + 3]! * 2.2); data[i * 4 + 3] = st[i * 4]!; }
  return { width: w, height: h, data };
}

/** Second inlay color next to the team color: ivory, so any team's stripe reads. */
export function teamStripes(spec: Pick<CardArtSpec, "teamColor">): [string, string] {
  return [validHex(spec.teamColor) ?? "#8aa0b8", "#f4ecd8"];
}

/**
 * Everything on a Player Card that isn't the stone: hallmarks, name, stats and
 * the cut edge. Drawn over the GPU layer, cached per spec by the component.
 */
export function drawPlayerOverlay(g: Ctx, spec: CardArtSpec) {
  const m = MATERIALS[spec.tier];
  const mint1 = spec.mint === 1;
  const team = /^#?[0-9a-f]{6}$/i.test(spec.teamColor ?? "") ? (spec.teamColor!.startsWith("#") ? spec.teamColor! : `#${spec.teamColor}`) : m.glow;
  g.save();
  octo(g, 0, 0, W, H, PLAYER_CUT); g.clip();
  // Shade top and bottom so the type always reads over the stone.
  let gr = g.createLinearGradient(0, 860, 0, H); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.45, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0.82)"); g.fillStyle = gr; g.fillRect(0, 860, W, 540);
  gr = g.createLinearGradient(0, 0, 0, 280); gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, 280);

  // Top left: the tier plate, with what the card earns per game.
  const tierText = `${TIER_LABEL[spec.tier].toUpperCase()}  ·  ${CARD_PAY_MULT[spec.tier]}X`;
  g.font = `700 32px ${BODY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.16em";
  const tw = g.measureText(tierText).width + 44;
  rr(g, 92, 118, tw, 60, 30); g.fillStyle = "rgba(6,7,10,0.62)"; g.fill();
  g.lineWidth = 2; g.strokeStyle = m.kind === "opal" ? "rgba(180,140,255,0.8)" : mix(m.glow, "#ffffff", 0.35); g.stroke();
  eng(g, tierText, 92 + 22, 159, `700 32px ${BODY_FONT}`, m.kind === "opal" ? "#d9c6ff" : mix(m.light, m.glow, 0.25), "left", "0.16em");
  eng(g, m.hallmark, 96, 212, `600 17px ${BODY_FONT}`, "rgba(255,255,255,0.7)", "left", "0.22em");

  // Top right: the serial, engraved.
  eng(g, `Nº ${spec.mint.toLocaleString("en-US")}${spec.minted > 1 ? ` / ${spec.minted.toLocaleString("en-US")}` : ""}`, W - 100, 158, `700 28px ${BODY_FONT}`, mint1 ? "#ffe9b0" : "rgba(255,255,255,0.92)", "right", "0.12em");
  const ownerLine = spec.owner ? spec.owner.toUpperCase() : "BB SPORTS";
  eng(g, mint1 ? `${ownerLine} · MINT 1` : ownerLine, W - 100, 198, `600 16px ${BODY_FONT}`, mint1 ? "rgba(255,233,176,0.8)" : "rgba(255,255,255,0.62)", "right", "0.22em");

  // The name: first name spaced out, last name big and struck in the material.
  const { first, last } = splitName(spec.name);
  if (first) eng(g, first, W / 2, 990, `600 34px ${BODY_FONT}`, "rgba(255,255,255,0.92)", "center", "0.36em");
  g.save();
  const sz = fit(g, last, (sz2) => `${sz2}px ${DISPLAY_FONT}`, 118, W - 200, 48);
  g.textAlign = "center"; g.font = `${sz}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.05em";
  g.fillStyle = "rgba(0,0,0,0.85)"; g.fillText(last, W / 2 + 5, 1092);
  gr = g.createLinearGradient(0, 1000, 0, 1090);
  if (m.kind === "metal") { gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, m.light); gr.addColorStop(1, mix(m.mid, "#ffffff", 0.2)); }
  else if (m.kind === "opal") { gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#e6d8ff"); gr.addColorStop(1, "#b48cff"); }
  else { gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.55, "#ffffff"); gr.addColorStop(1, mix(m.light, m.glow, 0.4)); }
  g.fillStyle = gr; g.fillText(last, W / 2, 1087);
  g.restore();
  // A line of team colour under the name.
  gr = g.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, team); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(W / 2 - 220, 1112, 440, 5);
  const num = (spec.jersey ?? "").replace(/[^0-9]/g, "");
  eng(g, [spec.position.toUpperCase(), spec.team.toUpperCase(), num ? `#${num}` : spec.season].filter(Boolean).join("  ·  "), W / 2, 1158, `600 26px ${BODY_FONT}`, "rgba(255,255,255,0.86)", "center", "0.18em");

  // The stat plate: dark glass with three big numbers.
  const stats: Array<[string, string]> = [["BEST GAME", spec.bestScore ? spec.bestScore.toFixed(1) : "—"], ["CARD XP", Math.floor(spec.xp).toLocaleString()], [spec.setCards != null ? "SET CARDS" : "GAMES", spec.setCards != null ? String(spec.setCards) : String(spec.games)]];
  rr(g, 120, 1188, W - 240, 112, 22); g.fillStyle = "rgba(4,5,8,0.58)"; g.fill();
  g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,255,0.16)"; g.stroke();
  stats.forEach(([k2, v], i) => {
    const x = W / 2 + (i - 1) * 255;
    eng(g, v, x, 1252, `700 46px ${BODY_FONT}`, "#ffffff", "center", "0.01em");
    eng(g, k2, x, 1284, `600 15px ${BODY_FONT}`, "rgba(255,255,255,0.6)", "center", "0.22em");
    if (i > 0) { g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(x - 128, 1210, 1.5, 68); }
  });
  eng(g, `BB SPORTS  ·  ${spec.season || "2026"}`, W / 2, 1338, `600 15px ${BODY_FONT}`, "rgba(255,255,255,0.5)", "center", "0.4em");
  g.restore();
  // Bevelled edge: bright outer lip, dark groove, fine inner line.
  octo(g, 0, 0, W, H, PLAYER_CUT); g.lineWidth = 12; g.strokeStyle = `rgba(255,255,255,${m.kind === "opal" ? 0.4 : 0.7})`; g.stroke();
  octo(g, 7, 7, W - 14, H - 14, PLAYER_CUT - 4); g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,0.65)"; g.stroke();
  octo(g, 15, 15, W - 30, H - 30, PLAYER_CUT - 8); g.lineWidth = 2; g.strokeStyle = m.kind === "metal" ? mix(m.light, "#ffffff", 0.5) : "rgba(255,255,255,0.5)"; g.stroke();
}

/* =================================================================== SET */

const SET_STATS: Record<CardSport, Array<[string, string]>> = {
  nfl: [["pass_yd", "PASS YDS"], ["pass_td", "PASS TD"], ["rush_yd", "RUSH YDS"], ["rush_td", "RUSH TD"], ["rec", "REC"], ["rec_yd", "REC YDS"], ["rec_td", "REC TD"], ["sacks", "SACKS"], ["def_int", "INT"], ["tackles", "TKL"], ["fgm", "FG"]],
  nba: [["pts", "PTS"], ["reb", "REB"], ["ast", "AST"], ["stl", "STL"], ["blk", "BLK"], ["fg3m", "3PM"]],
};

function statLine(sport: CardSport, stats: Record<string, number>, max: number) {
  const out: string[] = [];
  for (const [key, label] of SET_STATS[sport]) {
    const v = stats[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v === 0) continue;
    out.push(`${Number.isInteger(v) ? v : v.toFixed(1)} ${label}`);
    if (out.length >= max) break;
  }
  return out;
}

function longDate(date: string) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")} · ${String(d.getUTCDate()).padStart(2, "0")} · ${String(d.getUTCFullYear()).slice(2)}`;
}

/** Baseline of the big last name on a Set Card (the print and its foil mask share it). */
const NAME_Y = 1176;

/** The stat line as value/label pairs ("45" / "PTS"), the sport's own order, zeros skipped. */
export function statPairs(sport: CardSport, stats: Record<string, number>, max: number): Array<{ value: string; label: string }> {
  const out: Array<{ value: string; label: string }> = [];
  for (const [key, label] of SET_STATS[sport]) {
    const v = stats[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v === 0) continue;
    out.push({ value: Number.isInteger(v) ? String(v) : v.toFixed(1), label });
    if (out.length >= max) break;
  }
  return out;
}

/** "W 118-116 vs LAL" → parts for the plaque; tolerant of a bare "118-116". */
export function gameParts(finalScore: string, opponent: string): { result: "W" | "L" | "T" | ""; score: string; where: string } {
  const m = finalScore.trim().match(/^([WLT])?\s*(\d+)\s*[-–]\s*(\d+)\s*(vs|@)?\s*([A-Za-z.]+)?/i);
  if (!m) return { result: "", score: finalScore.trim(), where: opponent ? `VS ${opponent.toUpperCase()}` : "" };
  const result = (m[1]?.toUpperCase() ?? "") as "W" | "L" | "T" | "";
  const opp = (m[5] ?? opponent ?? "").toUpperCase();
  const where = opp ? `${m[4] === "@" ? "AT" : "VS"} ${opp}` : "";
  return { result, score: `${m[2]}–${m[3]}`, where };
}

/** A plaque under the top plate saying which game this card is from. */
function gamePlaque(g: Ctx, spec: SetCardArtSpec, accent: string) {
  const { result, score, where } = gameParts(spec.finalScore, spec.opponent);
  const date = shortDateUpper(spec.gameDate);
  const parts: Array<{ t: string; font: string; color: string }> = [];
  if (result) parts.push({ t: result === "W" ? "WIN" : result === "L" ? "LOSS" : "TIE", font: `800 25px ${BODY_FONT}`, color: result === "W" ? accent : "rgba(246,239,224,0.75)" });
  if (score) parts.push({ t: score, font: `32px ${DISPLAY_FONT}`, color: IVORY });
  if (where) parts.push({ t: where, font: `700 25px ${BODY_FONT}`, color: IVORY });
  if (date) parts.push({ t: date, font: `600 21px ${BODY_FONT}`, color: "rgba(246,239,224,0.65)" });
  if (!parts.length) return;
  const gap = 22, sep = 18;
  g.save();
  (g as unknown as { letterSpacing: string }).letterSpacing = "0.14em";
  const widths = parts.map((p) => { g.font = p.font; return g.measureText(p.t).width; });
  const inner = widths.reduce((x, y) => x + y, 0) + (parts.length - 1) * (gap + sep);
  const w = Math.min(W - 100, inner + 64), h = 58, x = (W - w) / 2, y = 190;
  rr(g, x, y, w, h, h / 2);
  g.fillStyle = "rgba(8,9,16,0.78)"; g.fill();
  g.lineWidth = 1.5; g.strokeStyle = a(accent, 0.85); g.stroke();
  let cx = x + (w - inner) / 2;
  g.textBaseline = "middle"; g.textAlign = "left";
  parts.forEach((p, i) => {
    g.font = p.font; g.fillStyle = p.color; g.fillText(p.t, cx, y + h / 2 + 1);
    cx += widths[i]!;
    if (i < parts.length - 1) { cx += gap / 2; g.fillStyle = a(accent, 0.7); g.beginPath(); g.arc(cx + sep / 2, y + h / 2, 2.5, 0, Math.PI * 2); g.fill(); cx += sep + gap / 2; }
  });
  g.restore();
}

function shortDateUpper(date: string) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}

/** Placement of the two seals and the set pin (shared by the print and its mask). */
const SEAL_L: [number, number, number] = [118, 1035, 54], SEAL_R: [number, number, number] = [W - 118, 1035, 54];
const PIN: [number, number] = [W / 2, 150];
const SET_NUM_CY = 560, SET_NUM_SIZE = 520, HORIZON = 905;

function setNumeralFont(g: Ctx, text: string) {
  return fit(g, text, (s) => `${s}px ${DISPLAY_FONT}`, SET_NUM_SIZE, 700, 120);
}

/** Short word pairs for the seals. */
function sealWords(key: StampKey): [string, string] {
  const map: Partial<Record<StampKey, [string, string]>> = {
    playoffs: ["PO", "PLAYOFFS"], primetime: ["PT", "PRIMETIME"], pts50: ["50", "POINTS"], pts40: ["40", "POINTS"], tripledouble: ["TD", "TRIPLE-DBL"],
    reb20: ["20", "REBOUNDS"], ast15: ["15", "ASSISTS"], blk7: ["7", "BLOCKS"], stl6: ["6", "STEALS"], threes9: ["9", "THREES"], pass400: ["400", "YARDS"], passtd5: ["5", "TD PASSES"],
  };
  const hit = map[key];
  if (hit) return hit;
  const words = STAMPS[key].toUpperCase().split(" ");
  return [words[0]!.slice(0, 3), words.slice(1).join(" ") || words[0]!];
}

function seal(g: Ctx, [cx, cy, r]: [number, number, number], key: StampKey, col: string) {
  const [label, sub] = sealWords(key);
  g.save(); g.translate(cx, cy); g.rotate(-0.12);
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); gr.addColorStop(0, "#fff6dc"); gr.addColorStop(0.5, col); gr.addColorStop(1, "#6b4e1c"); g.fillStyle = gr;
  g.beginPath(); for (let i = 0; i < 40; i += 1) { const an = (i / 40) * Math.PI * 2, rad = i % 2 ? r : r * 0.9; g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); } g.closePath(); g.fill();
  g.strokeStyle = "rgba(60,40,10,0.5)"; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * 0.72, 0, 7); g.stroke();
  g.fillStyle = "#2a1c08"; g.textAlign = "center"; g.textBaseline = "middle";
  fit(g, label, (s) => `700 ${s}px ${DISPLAY_FONT}`, r * 0.62, r * 1.1, 14); g.fillText(label, 0, -r * 0.06);
  fit(g, sub, (s) => `700 ${s}px ${BODY_FONT}`, r * 0.2, r * 1.2, 8); g.fillText(sub, 0, r * 0.42);
  g.restore();
}

function weather(g: Ctx, sky: SkyPreset, seed: number) {
  let s = seed; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  g.save();
  if (sky.weather === "rain") {
    g.strokeStyle = "rgba(200,220,255,0.18)"; g.lineWidth = 1.2;
    for (let i = 0; i < 260; i += 1) { const x = rnd() * W, y = rnd() * HORIZON, l = 20 + rnd() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + l); g.stroke(); }
    const gr = g.createLinearGradient(0, HORIZON, 0, HORIZON + 260); gr.addColorStop(0, "rgba(120,170,255,0.25)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, HORIZON, W, 260);
  } else if (sky.weather === "fog") {
    for (let i = 0; i < 5; i += 1) { const gr = g.createLinearGradient(0, HORIZON - 200 + i * 60, 0, HORIZON + 60); gr.addColorStop(0, "rgba(220,228,236,0)"); gr.addColorStop(0.6, `rgba(220,228,236,${0.12 + i * 0.05})`); gr.addColorStop(1, "rgba(220,228,236,0)"); g.fillStyle = gr; g.fillRect(0, HORIZON - 260, W, 360); }
  } else if (sky.weather === "snow") {
    g.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 220; i += 1) { g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 2.2, 0, 7); g.fill(); }
  } else if (sky.weather === "heat") {
    g.globalAlpha = 0.5; for (let i = 0; i < 14; i += 1) { const y = HORIZON - 120 + i * 9; const gr = g.createLinearGradient(0, y, 0, y + 5); gr.addColorStop(0, "rgba(255,180,100,0)"); gr.addColorStop(0.5, `rgba(255,190,110,${0.05 + (i % 3) * 0.03})`); gr.addColorStop(1, "rgba(255,180,100,0)"); g.fillStyle = gr; g.fillRect(0, y, W, 5); }
  }
  g.restore();
}

/**
 * The printed Set Card. The set decides the hour and weather; the player's team
 * decides the city; the finish is applied on top by the GPU (or faked by the 2D
 * fallback in card-art.ts).
 */
export function drawSetPrint(g: Ctx, spec: SetCardArtSpec) {
  const insert = typeArt(spec);
  if (insert) { g.drawImage(insert.print, 0, 0, W, H); return; }
  const sky = SKY[spec.design];
  const accent = spec.finish === "goldfoil" || spec.finish === "moment" ? GOLD : sky.accent;
  const text = heroText(spec);
  const teamA = validHex(spec.teamColor) ?? sky.accent, teamB = "#f4ecd8";
  const seed = spec.name.length * 31 + spec.gameDate.length;
  g.save();
  rr(g, 0, 0, W, H, 56); g.clip();
  // sky
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, sky.sky[0]); gr.addColorStop(0.35, sky.sky[1]); gr.addColorStop(0.58, sky.sky[2]); gr.addColorStop(0.66, sky.sky[2]); gr.addColorStop(0.7, sky.sky[3]); gr.addColorStop(1, "#0a0b12"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (sky.disc) {
    const dx = W * sky.discX;
    gr = g.createRadialGradient(dx, HORIZON - 5, 0, dx, HORIZON - 5, 520); gr.addColorStop(0, a(sky.disc, 0.9)); gr.addColorStop(0.25, a(sky.disc, 0.3)); gr.addColorStop(1, a(sky.disc, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (sky.rays) { g.save(); g.translate(dx, HORIZON); g.globalAlpha = 0.14; for (let i = 0; i < 18; i += 1) { g.rotate(Math.PI / 18); g.fillStyle = sky.disc; g.beginPath(); g.moveTo(0, 0); g.lineTo(-18, -900); g.lineTo(18, -900); g.closePath(); g.fill(); } g.restore(); }
  } else if (sky.rays) {
    g.save(); g.translate(W / 2, HORIZON); g.globalAlpha = 0.1; for (let i = 0; i < 18; i += 1) { g.rotate(Math.PI / 18); g.fillStyle = sky.accent; g.beginPath(); g.moveTo(0, 0); g.lineTo(-16, -900); g.lineTo(16, -900); g.closePath(); g.fill(); } g.restore();
  }
  // arch
  g.save(); g.strokeStyle = a(accent, 0.55); g.lineWidth = 3; g.beginPath(); g.arc(W / 2, 640, 380, Math.PI, 0); g.lineTo(W / 2 + 380, 980); g.moveTo(W / 2 - 380, 640); g.lineTo(W / 2 - 380, 980); g.stroke();
  g.strokeStyle = a(accent, 0.25); g.lineWidth = 16; g.beginPath(); g.arc(W / 2, 640, 400, Math.PI, 0); g.stroke(); g.restore();
  // the city, quiet on the horizon, and its reflection
  const sk = skylineFor(spec.sport, spec.team);
  drawSkyline(g, sk, 0, HORIZON, W, 0.52, sky.silhouette, { color: sky.windows, density: sky.windowDensity });
  gr = g.createLinearGradient(0, HORIZON, 0, HORIZON + 255); gr.addColorStop(0, sky.floor); gr.addColorStop(0.4, "rgba(30,20,30,0.4)"); gr.addColorStop(1, "rgba(10,11,18,0)"); g.fillStyle = gr; g.fillRect(0, HORIZON, W, 260);
  g.save(); g.globalAlpha = 0.22; g.translate(0, HORIZON * 2); g.scale(1, -1); drawSkyline(g, sk, 0, HORIZON, W, 0.52, sky.silhouette); g.restore();
  gr = g.createLinearGradient(W / 2 - 200, 0, W / 2 + 200, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, a(sky.sky[2], 0.28)); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, HORIZON, W, 300);
  weather(g, sky, seed);
  // sculpted number, team stripes inlaid
  g.save(); g.translate(W / 2, SET_NUM_CY); const size = setNumeralFont(g, text); g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.7)"; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillStyle = "#3a2a14"; g.fillText(text, 0, 8); g.shadowBlur = 0; g.shadowOffsetY = 0;
  for (let k = 8; k >= 1; k -= 1) { g.fillStyle = `rgb(${90 - k * 6},${68 - k * 5},${30 - k * 2})`; g.fillText(text, k * 0.6, k * 1.4); }
  gr = g.createLinearGradient(-200, -260, 200, 260); gr.addColorStop(0, "#fff5d6"); gr.addColorStop(0.35, GOLD); gr.addColorStop(0.5, "#fff8e4"); gr.addColorStop(0.7, "#c9a558"); gr.addColorStop(1, GOLD_DEEP); g.fillStyle = gr; g.fillText(text, 0, 0);
  { const off = document.createElement("canvas"); off.width = 800; off.height = 700; const o = off.getContext("2d")!; o.translate(400, 350); o.font = `${size}px ${DISPLAY_FONT}`; o.textAlign = "center"; o.textBaseline = "middle"; o.fillStyle = "#000"; o.fillText(text, 0, 0); o.globalCompositeOperation = "source-in"; o.fillStyle = teamA; o.fillRect(-400, size * 0.05, 800, size * 0.023); o.fillStyle = teamB; o.fillRect(-400, size * 0.085, 800, size * 0.013); g.drawImage(off, -400, -350); }
  g.lineWidth = 2; g.strokeStyle = "rgba(255,250,230,0.85)"; g.strokeText(text, -1, -1); g.restore();
  // top plate
  g.fillStyle = "rgba(10,12,22,0.55)"; g.fillRect(0, 0, W, 150);
  eng(g, "BB SPORTS", 70, 70, `700 22px ${BODY_FONT}`, IVORY, "left", "0.32em");
  eng(g, `${spec.setName.toUpperCase()} · SET ${String(spec.setNumber).padStart(2, "0")}`, 70, 100, `500 14px ${BODY_FONT}`, "rgba(246,239,224,0.7)", "left", "0.3em");
  eng(g, FOILS[spec.finish].name.toUpperCase(), W - 70, 70, `700 22px ${BODY_FONT}`, accent, "right", "0.32em");
  const serial = spec.serial != null && spec.printRun != null ? `${String(spec.serial).padStart(3, "0")} / ${spec.printRun}` : spec.printRun != null ? `1 OF ${spec.printRun}` : "OPEN PRINT";
  eng(g, serial, W - 70, 100, `500 14px ${BODY_FONT}`, spec.serial === 1 ? "rgba(255,233,176,0.85)" : "rgba(246,239,224,0.65)", "right", "0.24em");
  // the game it's from: a plaque under the top plate
  gamePlaque(g, spec, accent);
  // bottom plate
  gr = g.createLinearGradient(0, 1020, 0, H); gr.addColorStop(0, "rgba(8,9,16,0)"); gr.addColorStop(0.28, "rgba(8,9,16,0.86)"); gr.addColorStop(1, "rgba(8,9,16,0.98)"); g.fillStyle = gr; g.fillRect(0, 1020, W, 380);
  const { first, last } = splitName(spec.name);
  if (first) eng(g, first, W / 2, NAME_Y - 84, `500 26px ${BODY_FONT}`, "rgba(246,239,224,0.8)", "center", "0.45em");
  g.save(); const nsz = fit(g, last, (s) => `${s}px ${DISPLAY_FONT}`, 96, W - 170, 44); g.font = `${nsz}px ${DISPLAY_FONT}`; g.textAlign = "center"; (g as unknown as { letterSpacing: string }).letterSpacing = "0.05em";
  g.shadowColor = "rgba(0,0,0,0.9)"; g.shadowBlur = 14; g.shadowOffsetY = 3; gr = g.createLinearGradient(0, NAME_Y - 62, 0, NAME_Y + 3); gr.addColorStop(0, "#fff"); gr.addColorStop(1, IVORY); g.fillStyle = gr; g.fillText(last, W / 2 + 3, NAME_Y); g.restore();
  // the stat line, big: up to four numbers with labels under them
  const pairs = statPairs(spec.sport, spec.statLine, 4);
  const shown = pairs.length ? pairs : [{ value: spec.bbScore.toFixed(1), label: "BB SCORE" }];
  const colW = Math.min(200, (W - 180) / shown.length);
  g.fillStyle = a(accent, 0.55); g.fillRect(W / 2 - (colW * shown.length) / 2, NAME_Y + 22, colW * shown.length, 1.5);
  shown.forEach((p, i) => {
    const cx = W / 2 + (i - (shown.length - 1) / 2) * colW;
    if (i > 0) { g.fillStyle = "rgba(246,239,224,0.14)"; g.fillRect(cx - colW / 2, NAME_Y + 44, 1.5, 70); }
    g.save(); g.textAlign = "center"; g.textBaseline = "alphabetic";
    const vsz = fit(g, p.value, (sz) => `${sz}px ${DISPLAY_FONT}`, 70, colW - 18, 36); g.font = `${vsz}px ${DISPLAY_FONT}`;
    g.shadowColor = "rgba(0,0,0,0.85)"; g.shadowBlur = 10; g.shadowOffsetY = 3;
    gr = g.createLinearGradient(0, NAME_Y + 44, 0, NAME_Y + 104); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, i === 0 ? accent : IVORY); g.fillStyle = gr;
    g.fillText(p.value, cx, NAME_Y + 104); g.restore();
    eng(g, p.label, cx, NAME_Y + 130, `700 14px ${BODY_FONT}`, i === 0 ? accent : "rgba(246,239,224,0.7)", "center", "0.24em");
  });
  const num = (spec.jersey ?? "").replace(/[^0-9]/g, "");
  eng(g, [spec.position.toUpperCase(), spec.team.toUpperCase(), num ? `Nº ${num}` : `BB ${spec.bbScore.toFixed(1)}`].join("   ·   "), W / 2, NAME_Y + 168, `500 13px ${BODY_FONT}`, "rgba(246,239,224,0.5)", "center", "0.3em");
  // frame
  g.strokeStyle = a(accent, 0.9); g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.strokeStyle = "rgba(255,250,230,0.5)"; g.lineWidth = 1.5; rr(g, 28, 28, W - 56, H - 56, 24); g.stroke();
  // set pin
  g.save(); g.translate(PIN[0], PIN[1]); g.fillStyle = "#0f1220"; g.strokeStyle = accent; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -22); g.lineTo(26, 0); g.lineTo(0, 22); g.lineTo(-26, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = accent; g.font = `700 14px ${BODY_FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(spec.setName.trim().charAt(0).toUpperCase() || "S", 0, 1); g.restore();
  // seals: the two biggest game-day stamps
  const seals = sealsFor(spec.stamps);
  if (seals[0]) seal(g, SEAL_L, seals[0], GOLD);
  if (seals[1]) seal(g, SEAL_R, seals[1], "#e3b35a");
  g.restore();
}

/** Which two stamps become foil seals: milestones first, then playoffs, then primetime. */
export function sealsFor(stamps: StampKey[]): StampKey[] {
  const order = (s: StampKey) => (s === "primetime" ? 2 : s === "playoffs" ? 1 : 0);
  return [...stamps].sort((x, y) => order(x) - order(y)).slice(0, 2);
}

/** Masks for the foil program: R number, G number soft, B seals + pin, A frame + name + hallmarks. */
export function setMasks(spec: SetCardArtSpec): { width: number; height: number; data: Uint8Array } {
  const insert = typeArt(spec);
  if (insert) return insert.masks;
  const w = W, h = H;
  const text = heroText(spec);
  const num = (g: Ctx) => { g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; setNumeralFont(g, text); g.fillText(text, W / 2, SET_NUM_CY); };
  const r = layerData(w, h, num), s = layerData(w, h, num, 3);
  const seals = sealsFor(spec.stamps);
  const b = layerData(w, h, (g) => { g.fillStyle = "#fff"; if (seals[0]) { g.beginPath(); g.arc(SEAL_L[0], SEAL_L[1], SEAL_L[2], 0, 7); g.fill(); } if (seals[1]) { g.beginPath(); g.arc(SEAL_R[0], SEAL_R[1], SEAL_R[2], 0, 7); g.fill(); } g.beginPath(); g.moveTo(PIN[0], PIN[1] - 22); g.lineTo(PIN[0] + 26, PIN[1]); g.lineTo(PIN[0], PIN[1] + 22); g.lineTo(PIN[0] - 26, PIN[1]); g.closePath(); g.fill(); });
  const al = layerData(w, h, (g) => {
    g.strokeStyle = "#fff"; g.lineWidth = 8; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke(); g.lineWidth = 2; rr(g, 28, 28, W - 56, H - 56, 24); g.stroke();
    const { last } = splitName(spec.name); const nsz = fit(g, last, (sz) => `${sz}px ${DISPLAY_FONT}`, 96, W - 170, 44); g.font = `${nsz}px ${DISPLAY_FONT}`; g.textAlign = "center"; (g as unknown as { letterSpacing: string }).letterSpacing = "0.05em"; g.fillStyle = "#fff"; g.fillText(last, W / 2 + 3, NAME_Y);
    g.font = `700 22px ${BODY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.32em"; g.textAlign = "left"; g.fillText("BB SPORTS", 70, 70); g.textAlign = "right"; g.fillText(FOILS[spec.finish].name.toUpperCase(), W - 70, 70);
  });
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s[i * 4 + 3]!; data[i * 4 + 2] = b[i * 4 + 3]!; data[i * 4 + 3] = al[i * 4 + 3]!; }
  return { width: w, height: h, data };
}

/** The back: set name and print run, the box score, the stat line, who pulled it. */
export function drawSetBack(g: Ctx, spec: SetCardArtSpec, owner?: string) {
  const sky = SKY[spec.design];
  const accent = sky.accent;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#0e1222"); gr.addColorStop(1, "#070910"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = 0.35; drawSkyline(g, skylineFor(spec.sport, spec.team), 0, 1000, W, 0.52, "#141a2c"); g.restore();
  gr = g.createLinearGradient(0, 700, 0, 1000); gr.addColorStop(0, a(sky.sky[2], 0)); gr.addColorStop(1, a(sky.sky[2], 0.25)); g.fillStyle = gr; g.fillRect(0, 700, W, 300);
  g.strokeStyle = a(accent, 0.9); g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.save(); g.textAlign = "center"; const tsz = fit(g, spec.setName.toUpperCase(), (s) => `${s}px ${DISPLAY_FONT}`, 150, W - 200, 60); g.font = `${tsz}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.3em"; g.fillStyle = accent; g.fillText(spec.setName.toUpperCase(), W / 2 + 20, 260); g.restore();
  eng(g, [`SET ${String(spec.setNumber).padStart(2, "0")}`, FOILS[spec.finish].name.toUpperCase(), spec.printRun != null ? `${spec.printRun} PRINTED` : "OPEN PRINT"].join("   ·   "), W / 2, 300, `500 16px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.3em");
  eng(g, "THE GAME", W / 2, 420, `700 16px ${BODY_FONT}`, accent, "center", "0.5em");
  g.fillStyle = a(accent, 0.4); g.fillRect(W / 2 - 120, 436, 240, 1);
  const score = spec.finalScore.match(/(\d+)\D+(\d+)/);
  g.save(); g.font = `82px ${DISPLAY_FONT}`; g.fillStyle = IVORY;
  g.textAlign = "left"; g.fillText(spec.team.toUpperCase(), 300, 540); g.fillText(spec.opponent.toUpperCase() || "OPP", 300, 630);
  g.textAlign = "right"; g.fillText(score?.[1] ?? "", 700, 540); g.fillText(score?.[2] ?? "", 700, 630); g.restore();
  eng(g, ["FINAL", longDate(spec.gameDate)].join("   ·   "), W / 2, 690, `500 15px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.3em");
  eng(g, spec.name.toUpperCase(), W / 2, 790, `700 18px ${BODY_FONT}`, accent, "center", "0.4em");
  const stats = statLine(spec.sport, spec.statLine, 5).map((s) => s.split(" "));
  const colW = Math.min(180, (W - 200) / Math.max(1, stats.length));
  stats.forEach(([v, ...k], i) => { const px = W / 2 + (i - (stats.length - 1) / 2) * colW; g.save(); g.font = `64px ${DISPLAY_FONT}`; g.textAlign = "center"; g.fillStyle = IVORY; g.fillText(v!, px, 880); g.restore(); eng(g, k.join(" "), px, 912, `600 13px ${BODY_FONT}`, "rgba(246,239,224,0.55)", "center", "0.3em"); });
  const words = spec.stamps.map((s) => STAMPS[s].toUpperCase());
  if (words.length) eng(g, words.join("   ·   "), W / 2, 980, `600 15px ${BODY_FONT}`, accent, "center", "0.2em");
  eng(g, `BB SCORE ${spec.bbScore.toFixed(1)}`, W / 2, 1020, `600 15px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.3em");
  g.save(); g.translate(W / 2, 1110); g.strokeStyle = accent; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -28); g.lineTo(32, 0); g.lineTo(0, 28); g.lineTo(-32, 0); g.closePath(); g.stroke(); g.fillStyle = accent; g.font = `700 18px ${BODY_FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(spec.setName.trim().charAt(0).toUpperCase() || "S", 0, 1); g.restore();
  eng(g, owner ? `PULLED FROM A ${spec.setName.toUpperCase()} PACK   ·   ${owner.toUpperCase()}` : `PULLED FROM A ${spec.setName.toUpperCase()} PACK`, W / 2, 1200, `500 13px ${BODY_FONT}`, "rgba(246,239,224,0.45)", "center", "0.3em");
  eng(g, "BB SPORTS   ·   NO CASH VALUE   ·   FIXED ODDS PRINTED ON EVERY PACK", W / 2, 1330, `500 11px ${BODY_FONT}`, "rgba(246,239,224,0.35)", "center", "0.3em");
  g.restore();
}

/* ================================================================== PACK */

export const PACK_PW = 1000, PACK_PH = 1600;
const CRIMP_TOP = 0.06, CRIMP_BOTTOM = 0.05;

/**
 * The sealed pack's printed wrapper: the set's sky over a skyline montage, the
 * arch, the set name stamped big, what's inside, and printed crimp bands top
 * and bottom. The GPU lays foil, creases and plastic gloss over this.
 */
export function drawPackPrint(g: Ctx, spec: PackArtSpec) {
  const Wp = PACK_PW, Hp = PACK_PH;
  const sky = SKY[spec.design];
  const accent = sky.accent;
  const horizon = Hp * 0.66;
  g.save();
  // sky
  let gr = g.createLinearGradient(0, 0, 0, Hp); gr.addColorStop(0, sky.sky[0]); gr.addColorStop(0.36, sky.sky[1]); gr.addColorStop(0.62, sky.sky[2]); gr.addColorStop(0.68, sky.sky[2]); gr.addColorStop(0.72, sky.sky[3]); gr.addColorStop(1, "#07080d"); g.fillStyle = gr; g.fillRect(0, 0, Wp, Hp);
  const dx = Wp * (sky.disc ? sky.discX : 0.5);
  gr = g.createRadialGradient(dx, horizon, 0, dx, horizon, 640); gr.addColorStop(0, a(sky.disc ?? accent, 0.85)); gr.addColorStop(0.3, a(sky.disc ?? accent, 0.25)); gr.addColorStop(1, a(sky.disc ?? accent, 0)); g.fillStyle = gr; g.fillRect(0, 0, Wp, Hp);
  if (sky.rays) { g.save(); g.translate(dx, horizon); g.globalAlpha = 0.13; for (let i = 0; i < 22; i += 1) { g.rotate(Math.PI / 22); g.fillStyle = sky.disc ?? accent; g.beginPath(); g.moveTo(0, 0); g.lineTo(-20, -1100); g.lineTo(20, -1100); g.closePath(); g.fill(); } g.restore(); }
  // arch
  g.strokeStyle = a(accent, 0.55); g.lineWidth = 4; g.beginPath(); g.arc(Wp / 2, 760, 420, Math.PI, 0); g.lineTo(Wp / 2 + 420, horizon + 40); g.moveTo(Wp / 2 - 420, 760); g.lineTo(Wp / 2 - 420, horizon + 40); g.stroke();
  g.strokeStyle = a(accent, 0.22); g.lineWidth = 20; g.beginPath(); g.arc(Wp / 2, 760, 444, Math.PI, 0); g.stroke();
  // a skyline montage: three cities shoulder to shoulder, quiet
  const pick = spec.sport === "nfl" ? ["kansas_city", "seattle", "philadelphia"] : ["oklahoma_city", "new_york", "chicago"];
  pick.forEach((k, i) => drawSkyline(g, CITIES[k]!, (i - 1) * Wp * 0.62 - Wp * 0.06, horizon, Wp * 1.12, 0.6, sky.silhouette, { color: sky.windows, density: sky.windowDensity }));
  gr = g.createLinearGradient(0, horizon, 0, horizon + 300); gr.addColorStop(0, sky.floor); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, horizon, Wp, 300);
  weather(g, sky, spec.setNumber * 17);
  // set name, stamped
  const name = spec.setName.toUpperCase();
  g.save(); g.textAlign = "center"; g.textBaseline = "middle";
  const nsz = fit(g, name, (sz) => `${sz}px ${DISPLAY_FONT}`, 250, Wp - 160, 90); g.font = `${nsz}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.08em";
  g.shadowColor = "rgba(0,0,0,0.75)"; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = "#2b1d08"; g.fillText(name, Wp / 2, 520); g.shadowBlur = 0; g.shadowOffsetY = 0;
  gr = g.createLinearGradient(0, 520 - nsz / 2, 0, 520 + nsz / 2); gr.addColorStop(0, "#fff7dc"); gr.addColorStop(0.45, GOLD); gr.addColorStop(0.55, "#fff3cf"); gr.addColorStop(1, GOLD_DEEP); g.fillStyle = gr; g.fillText(name, Wp / 2, 516);
  g.lineWidth = 2; g.strokeStyle = "rgba(255,250,230,0.8)"; g.strokeText(name, Wp / 2, 515);
  g.restore();
  eng(g, `SET ${String(spec.setNumber).padStart(2, "0")}   ·   BB SPORTS`, Wp / 2, 680, `600 30px ${BODY_FONT}`, IVORY, "center", "0.4em");
  if (spec.tagline) { const t = spec.tagline.toUpperCase(); const tsz = fit(g, t, (sz) => `500 ${sz}px ${BODY_FONT}`, 22, Wp - 220, 12); eng(g, t, Wp / 2, 725, `500 ${tsz}px ${BODY_FONT}`, "rgba(246,239,224,0.65)", "center", "0.25em"); }
  // what's inside: a plate low on the pack
  gr = g.createLinearGradient(0, Hp * 0.74, 0, Hp * (1 - CRIMP_BOTTOM)); gr.addColorStop(0, "rgba(6,7,12,0)"); gr.addColorStop(0.25, "rgba(6,7,12,0.82)"); gr.addColorStop(1, "rgba(6,7,12,0.95)"); g.fillStyle = gr; g.fillRect(0, Hp * 0.74, Wp, Hp * (0.26 - CRIMP_BOTTOM));
  const kind = (spec.kind ? PACK_KIND_LABEL[spec.kind] : spec.sport.toUpperCase()).toUpperCase();
  g.save(); g.textAlign = "center"; g.font = `120px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.12em"; g.fillStyle = IVORY; g.shadowColor = "rgba(0,0,0,0.8)"; g.shadowBlur = 16; g.fillText(kind, Wp / 2 + 8, 1290); g.restore();
  g.fillStyle = a(accent, 0.7); g.fillRect(Wp / 2 - 190, 1318, 380, 2);
  eng(g, "3 SET CARDS  +  1 MULTIPLIER", Wp / 2, 1372, `700 30px ${BODY_FONT}`, accent, "center", "0.22em");
  const sup = `SUPERFRACTOR ${(FINISH_ODDS.super * 100).toFixed(1)}%   ·   GOLD FOIL ${(FINISH_ODDS.goldfoil * 100).toFixed(1)}%   ·   ODDS ON EVERY PACK`;
  const ssz = fit(g, sup, (sz) => `500 ${sz}px ${BODY_FONT}`, 18, Wp - 160, 10);
  eng(g, sup, Wp / 2, 1418, `500 ${ssz}px ${BODY_FONT}`, "rgba(246,239,224,0.55)", "center", "0.2em");
  // printed crimp bands: metallic strips with ridges and a tear notch
  const crimpBand = (y0: number, h: number) => {
    gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, "#9aa4b2"); gr.addColorStop(0.5, "#eef2f7"); gr.addColorStop(1, "#7d8796"); g.fillStyle = gr; g.fillRect(0, y0, Wp, h);
    g.fillStyle = "rgba(0,0,0,0.18)"; for (let y = y0 + 3; y < y0 + h; y += 7) g.fillRect(0, y, Wp, 2);
    g.fillStyle = a(accent, 0.9); g.fillRect(0, y0 + (y0 === 0 ? h - 6 : 0), Wp, 6);
  };
  crimpBand(0, Hp * CRIMP_TOP);
  crimpBand(Hp * (1 - CRIMP_BOTTOM), Hp * CRIMP_BOTTOM);
  g.save(); g.fillStyle = "#1a1d26"; g.beginPath(); g.moveTo(Wp / 2 - 18, Hp * CRIMP_TOP); g.lineTo(Wp / 2, Hp * CRIMP_TOP + 22); g.lineTo(Wp / 2 + 18, Hp * CRIMP_TOP); g.closePath(); g.fill(); g.restore();
  eng(g, "TEAR HERE", Wp / 2, Hp * CRIMP_TOP + 52, `700 16px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.4em");
  g.restore();
}

/** Masks for the pack: R/G the stamped set name (embossed), A the crimp bands. */
export function packMasks(spec: PackArtSpec): { width: number; height: number; data: Uint8Array } {
  const w = 500, h = 800, k = w / PACK_PW;
  const name = spec.setName.toUpperCase();
  const text = (g: Ctx) => { g.save(); g.scale(k, k); g.textAlign = "center"; g.textBaseline = "middle"; const nsz = fit(g, name, (sz) => `${sz}px ${DISPLAY_FONT}`, 250, PACK_PW - 160, 90); g.font = `${nsz}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.08em"; g.fillStyle = "#fff"; g.fillText(name, PACK_PW / 2, 516); g.restore(); };
  const r = layerData(w, h, text), s2 = layerData(w, h, text, 2);
  const al = layerData(w, h, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h * CRIMP_TOP); g.fillRect(0, h * (1 - CRIMP_BOTTOM), w, h * CRIMP_BOTTOM); });
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s2[i * 4 + 3]!; data[i * 4 + 2] = 0; data[i * 4 + 3] = al[i * 4 + 3]!; }
  return { width: w, height: h, data };
}

/** CSS clip-path for the pack's serrated crimp edges (top and bottom), in % of the box. */
export function packClipPath(teeth = 22, depth = 1.1): string {
  const pts: string[] = [];
  for (let i = 0; i <= teeth; i += 1) pts.push(`${((i / teeth) * 100).toFixed(2)}% ${i % 2 ? depth : 0}%`);
  for (let i = teeth; i >= 0; i -= 1) pts.push(`${((i / teeth) * 100).toFixed(2)}% ${i % 2 ? 100 - depth : 100}%`);
  return `polygon(${pts.join(",")})`;
}

/* ------------------------------------------------------------------- pack box */

/** Box faces, in print pixels: front/back are W×H, sides D×H, lid and inside W×D. */
export const BOX_W = 1000, BOX_H = 640, BOX_D = 700;
export type BoxFace = "front" | "back" | "side" | "lid" | "inside";

export interface BoxArtSpec extends PackArtSpec {
  /** Packs in the box. */
  size: number;
  /** "Glass or better" — the guaranteed hit, printed on the seal. */
  hitLabel: string;
  /** Replaces the sport line, e.g. "GIFT BOX" for a gift whose sport is picked when opened. */
  kindLabel?: string | undefined;
  /** Juiced gift box: a neon JUICED sticker, and the back's odds table shows the boosted odds. */
  juiced?: boolean | undefined;
  /** Odds boost (1 = normal), shown on the sticker and used for the back's odds when juiced. */
  luck?: number | undefined;
}

/** The JUICED sticker: a tilted neon starburst with the boost under the word. */
function juicedSticker(g: Ctx, cx: number, cy: number, r: number, luck: number | undefined, tilt = -0.24) {
  g.save();
  g.translate(cx, cy); g.rotate(tilt);
  // starburst
  const spikes = 18;
  g.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.8;
    g.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.72);
  }
  g.closePath();
  g.shadowColor = "rgba(255,60,170,0.9)"; g.shadowBlur = 40;
  const gr = g.createLinearGradient(-r, -r, r, r);
  gr.addColorStop(0, "#ff3ea5"); gr.addColorStop(0.5, "#ff7a1a"); gr.addColorStop(1, "#ffd23f");
  g.fillStyle = gr; g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 6; g.strokeStyle = "#fff6e8"; g.stroke();
  g.lineWidth = 2; g.strokeStyle = "rgba(60,0,30,0.6)"; g.stroke();
  // gloss
  g.save(); g.clip();
  const gl = g.createLinearGradient(0, -r, 0, 0); gl.addColorStop(0, "rgba(255,255,255,0.55)"); gl.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gl; g.fillRect(-r, -r, r * 2, r * 0.9);
  g.restore();
  // words
  g.textAlign = "center"; g.textBaseline = "middle";
  const size = Math.round(r * 0.5);
  g.font = `${size}px ${DISPLAY_FONT}`;
  (g as unknown as { letterSpacing: string }).letterSpacing = "0.06em";
  g.lineWidth = Math.max(4, size * 0.14); g.strokeStyle = "#3a0420"; g.strokeText("JUICED", 0, luck && luck > 1 ? -size * 0.22 : 0);
  g.fillStyle = "#fffdf6"; g.fillText("JUICED", 0, luck && luck > 1 ? -size * 0.22 : 0);
  if (luck && luck > 1) {
    const s2 = Math.round(r * 0.22);
    g.font = `700 ${s2}px ${BODY_FONT}`;
    (g as unknown as { letterSpacing: string }).letterSpacing = "0.18em";
    g.fillStyle = "#3a0420"; g.fillText(`${luck}× ODDS`, 0, size * 0.46);
  }
  g.restore();
}

/** A barcode-looking block from a seed (decoration only). */
function barcode(g: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  let s = seed || 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.save(); g.fillStyle = "#f4f1e8"; rr(g, x - 14, y - 12, w + 28, h + 46, 8); g.fill();
  g.fillStyle = "#111";
  let cx = x;
  while (cx < x + w) { const bw = 2 + Math.floor(rnd() * 4) * 2; if (rnd() > 0.35) g.fillRect(cx, y, bw, h); cx += bw + 2; }
  g.font = `600 18px ${BODY_FONT}`; g.textAlign = "center"; (g as unknown as { letterSpacing: string }).letterSpacing = "0.3em";
  g.fillText(String(Math.floor(seed * 7919) % 1000000000).padStart(9, "0"), x + w / 2, y + h + 26);
  g.restore();
}

/** The set's sky and skyline, cropped to any face (the same scene as the pack). */
function boxScene(g: Ctx, spec: PackArtSpec, w: number, h: number, horizonAt: number, dim = 0) {
  const sky = SKY[spec.design];
  const accent = sky.accent;
  const horizon = h * horizonAt;
  let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, sky.sky[0]); gr.addColorStop(horizonAt * 0.55, sky.sky[1]); gr.addColorStop(horizonAt * 0.95, sky.sky[2]); gr.addColorStop(Math.min(0.99, horizonAt + 0.04), sky.sky[3]); gr.addColorStop(1, "#07080d"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const dx = w * (sky.disc ? sky.discX : 0.5);
  gr = g.createRadialGradient(dx, horizon, 0, dx, horizon, w * 0.6); gr.addColorStop(0, a(sky.disc ?? accent, 0.85)); gr.addColorStop(0.3, a(sky.disc ?? accent, 0.25)); gr.addColorStop(1, a(sky.disc ?? accent, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (sky.rays) { g.save(); g.translate(dx, horizon); g.globalAlpha = 0.12; for (let i = 0; i < 22; i += 1) { g.rotate(Math.PI / 22); g.fillStyle = sky.disc ?? accent; g.beginPath(); g.moveTo(0, 0); g.lineTo(-18, -h * 1.6); g.lineTo(18, -h * 1.6); g.closePath(); g.fill(); } g.restore(); }
  const pick = spec.sport === "nfl" ? ["kansas_city", "seattle", "philadelphia"] : ["oklahoma_city", "new_york", "chicago"];
  pick.forEach((k, i) => drawSkyline(g, CITIES[k]!, (i - 1) * w * 0.62 - w * 0.06, horizon, w * 1.12, 0.6 * (w / 1000), sky.silhouette, { color: sky.windows, density: sky.windowDensity }));
  gr = g.createLinearGradient(0, horizon, 0, h); gr.addColorStop(0, sky.floor); gr.addColorStop(1, "rgba(0,0,0,0.6)"); g.fillStyle = gr; g.fillRect(0, horizon, w, h - horizon);
  if (dim) { g.fillStyle = `rgba(4,5,9,${dim})`; g.fillRect(0, 0, w, h); }
  return accent;
}

/** Gold foil lettering with a dark drop and a bright rim. */
function foilText(g: Ctx, text: string, x: number, y: number, size: number, align: CanvasTextAlign = "center", spacing = "0.08em") {
  g.save(); g.textAlign = align; g.textBaseline = "middle"; g.font = `${size}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = spacing;
  g.shadowColor = "rgba(0,0,0,0.75)"; g.shadowBlur = size * 0.12; g.shadowOffsetY = size * 0.05; g.fillStyle = "#2b1d08"; g.fillText(text, x, y + 2); g.shadowBlur = 0; g.shadowOffsetY = 0;
  const gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); gr.addColorStop(0, "#fff7dc"); gr.addColorStop(0.45, GOLD); gr.addColorStop(0.55, "#fff3cf"); gr.addColorStop(1, GOLD_DEEP); g.fillStyle = gr; g.fillText(text, x, y);
  g.lineWidth = Math.max(1, size / 110); g.strokeStyle = "rgba(255,250,230,0.8)"; g.strokeText(text, x, y - 1);
  g.restore();
}

/** Metallic trim bars with fine ridges (the pack's crimp, as box edging). */
function trim(g: Ctx, x: number, y: number, w: number, h: number, accent: string, vertical = false) {
  const gr = vertical ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, "#8f99a8"); gr.addColorStop(0.5, "#f1f4f8"); gr.addColorStop(1, "#727c8c"); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = "rgba(0,0,0,0.16)";
  if (vertical) for (let xx = x + 3; xx < x + w; xx += 7) g.fillRect(xx, y, 2, h);
  else for (let yy = y + 3; yy < y + h; yy += 7) g.fillRect(x, yy, w, 2);
  g.fillStyle = a(accent, 0.9);
  if (vertical) g.fillRect(x + w - 5, y, 5, h); else g.fillRect(x, y + h - 5, w, 5);
}

/** Corner ornaments: thin gold angles with a dot, like a frame on a premium box. */
function corners(g: Ctx, x: number, y: number, w: number, h: number, len: number) {
  g.save(); g.strokeStyle = GOLD; g.lineWidth = 4; g.fillStyle = GOLD;
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) {
    g.beginPath(); g.moveTo(cx, cy + sy * len); g.lineTo(cx, cy); g.lineTo(cx + sx * len, cy); g.stroke();
    g.beginPath(); g.arc(cx + sx * 16, cy + sy * 16, 5, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/** The round "box hit" seal: holographic disc with the guarantee. */
function hitSeal(g: Ctx, cx: number, cy: number, r: number, label: string, accent: string) {
  g.save();
  const ring = g.createConicGradient ? g.createConicGradient(0, cx, cy) : null;
  if (ring) { ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff", "#ff9ad5"].forEach((c, i) => ring.addColorStop(i / 5, c)); g.fillStyle = ring; } else g.fillStyle = GOLD;
  g.beginPath();
  for (let i = 0; i < 48; i += 1) { const ang = (i / 48) * Math.PI * 2; const rr2 = i % 2 ? r : r * 0.93; g.lineTo(cx + Math.cos(ang) * rr2, cy + Math.sin(ang) * rr2); }
  g.closePath(); g.fill();
  g.fillStyle = "#0b0c12"; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, Math.PI * 2); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r * 0.74, 0, Math.PI * 2); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `700 ${Math.round(r * 0.17)}px ${BODY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.2em"; g.fillStyle = a(accent, 1); g.fillText("BOX HIT", cx, cy - r * 0.36);
  foilText(g, "1", cx, cy - r * 0.02, Math.round(r * 0.62), "center", "0");
  const words = label.toUpperCase().replace(" OR BETTER", "+");
  const s = fit(g, words, (z) => `700 ${z}px ${BODY_FONT}`, Math.round(r * 0.2), r * 1.25, 10);
  g.font = `700 ${s}px ${BODY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.12em"; g.fillStyle = IVORY; g.fillText(words, cx, cy + r * 0.42);
  g.restore();
}

export function drawBoxFace(g: Ctx, spec: BoxArtSpec, face: BoxFace) {
  const kind = (spec.kindLabel ?? (spec.kind ? PACK_KIND_LABEL[spec.kind] : spec.sport.toUpperCase())).toUpperCase();
  const name = spec.setName.toUpperCase();
  const setNo = `SET ${String(spec.setNumber).padStart(2, "0")}`;
  g.save();
  if (face === "front" || face === "back") {
    const w = BOX_W, h = BOX_H;
    const accent = boxScene(g, spec, w, h, face === "front" ? 0.7 : 0.82, face === "back" ? 0.45 : 0);
    trim(g, 0, 0, w, 34, accent); trim(g, 0, h - 30, w, 30, accent);
    g.strokeStyle = a(accent, 0.5); g.lineWidth = 3; rr(g, 26, 56, w - 52, h - 112, 18); g.stroke();
    corners(g, 26, 56, w - 52, h - 112, 60);
    if (face === "front") {
      eng(g, "BB SPORTS  ·  HOBBY BOX", w / 2, 108, `700 26px ${BODY_FONT}`, IVORY, "center", "0.45em");
      const nsz = fit(g, name, (z) => `${z}px ${DISPLAY_FONT}`, 190, w - 340, 70);
      foilText(g, name, w / 2 - 70, 250, nsz);
      eng(g, `${setNo}   ·   ${kind}`, w / 2 - 70, 345, `600 26px ${BODY_FONT}`, IVORY, "center", "0.35em");
      // the count plate
      g.fillStyle = "rgba(6,7,12,0.78)"; rr(g, 70, h - 210, 470, 120, 16); g.fill(); g.strokeStyle = a(accent, 0.8); g.lineWidth = 2; rr(g, 70, h - 210, 470, 120, 16); g.stroke();
      foilText(g, String(spec.size), 140, h - 150, 96, "center", "0");
      eng(g, "PACKS", 222, h - 150, `${44}px ${DISPLAY_FONT}`, IVORY, "left", "0.2em");
      eng(g, "3 SET CARDS + 1 MULTIPLIER EACH", 222, h - 112, `600 15px ${BODY_FONT}`, a(accent, 1), "left", "0.14em");
      hitSeal(g, w - 170, h - 210, 120, spec.hitLabel, accent);
      if (spec.juiced) juicedSticker(g, w - 118, 262, 100, spec.luck);
      // a tagline ribbon
      if (spec.tagline) { const t = spec.tagline.toUpperCase(); const ts = fit(g, t, (z) => `500 ${z}px ${BODY_FONT}`, 20, w - 520, 12); eng(g, t, w / 2 - 70, 388, `500 ${ts}px ${BODY_FONT}`, "rgba(246,239,224,0.7)", "center", "0.25em"); }
    } else {
      eng(g, spec.juiced && (spec.luck ?? 1) > 1 ? `JUICED ODDS PER CARD (${spec.luck}×)` : "ODDS PER CARD", 70, 120, `700 26px ${BODY_FONT}`, a(accent, 1), "left", "0.4em");
      const O = spec.juiced && (spec.luck ?? 1) > 1 ? boostedOdds(spec.luck ?? 1) : FINISH_ODDS;
      const rows: Array<[string, number]> = [["Holo", O.holo], ["Refractor", O.refractor], ["Ice", O.ice], ["Glass", O.glass], ["Nebula", O.nebula], ["Gold Foil", O.goldfoil], ["Molten", O.molten], ["Superfractor", O.super]];
      rows.forEach(([label, p], i) => {
        const y = 175 + i * 44;
        eng(g, label.toUpperCase(), 70, y, `600 22px ${BODY_FONT}`, IVORY, "left", "0.16em");
        eng(g, `${(p * 100).toFixed(p < 0.01 ? 2 : 1)}%`, 470, y, `700 22px ${BODY_FONT}`, "rgba(246,239,224,0.85)", "right", "0.08em");
      });
      eng(g, `EVERY BOX: 1 PACK WITH ${spec.hitLabel.toUpperCase()}`, 70, h - 66, `700 22px ${BODY_FONT}`, GOLD, "left", "0.2em");
      barcode(g, w - 330, 160, 250, 110, spec.setNumber * 97 + spec.size);
      eng(g, "BOX PACKS DON'T USE YOUR DAILY PACKS", w - 205, 340, `600 15px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.18em");
    }
  } else if (face === "side") {
    const w = BOX_D, h = BOX_H;
    const accent = boxScene(g, spec, w, h, 0.78, 0.35);
    trim(g, 0, 0, w, 34, accent); trim(g, 0, h - 30, w, 30, accent);
    trim(g, 0, 34, 26, h - 64, accent, true);
    const ksz = fit(g, kind, (z) => `${z}px ${DISPLAY_FONT}`, 150, w - 120, 60);
    g.save(); g.textAlign = "center"; g.font = `${ksz}px ${DISPLAY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.1em"; g.shadowColor = "rgba(0,0,0,0.8)"; g.shadowBlur = 18; g.fillStyle = IVORY; g.fillText(kind, w / 2 + 12, 250); g.restore();
    g.fillStyle = a(accent, 0.8); g.fillRect(w / 2 - 150, 280, 300, 3);
    foilText(g, name, w / 2 + 12, 360, fit(g, name, (z) => `${z}px ${DISPLAY_FONT}`, 96, w - 140, 40));
    eng(g, `${spec.size} PACKS   ·   ${setNo}`, w / 2 + 12, 452, `700 24px ${BODY_FONT}`, a(accent, 1), "center", "0.3em");
    eng(g, `BOX No. ${String((spec.setNumber * 4099 + spec.size * 131) % 100000).padStart(5, "0")}`, w / 2 + 12, h - 70, `600 18px ${BODY_FONT}`, "rgba(246,239,224,0.6)", "center", "0.35em");
  } else if (face === "lid") {
    const w = BOX_W, h = BOX_D;
    const accent = boxScene(g, spec, w, h, 0.62, 0.55);
    // embossed crest
    g.save(); g.translate(w / 2, h * 0.42);
    g.fillStyle = "rgba(0,0,0,0.35)"; octo(g, -170, -170 + 6, 340, 340, 70); g.fill();
    const cg = g.createLinearGradient(0, -170, 0, 170); cg.addColorStop(0, "#2a2418"); cg.addColorStop(1, "#0d0c0a"); g.fillStyle = cg; octo(g, -170, -170, 340, 340, 70); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 6; octo(g, -170, -170, 340, 340, 70); g.stroke();
    g.strokeStyle = a(accent, 0.7); g.lineWidth = 2; octo(g, -148, -148, 296, 296, 60); g.stroke();
    foilText(g, "BB", 0, -10, 190, "center", "0.02em");
    eng(g, setNo, 0, 112, `700 26px ${BODY_FONT}`, IVORY, "center", "0.4em");
    g.restore();
    foilText(g, name, w / 2, h * 0.82, fit(g, name, (z) => `${z}px ${DISPLAY_FONT}`, 110, w - 200, 50));
    // tear strip with perforations and a pull tab
    const ty = h * 0.12;
    trim(g, 0, ty, w, 42, accent);
    g.fillStyle = "rgba(0,0,0,0.45)"; for (let x = 10; x < w; x += 22) { g.fillRect(x, ty - 4, 10, 3); g.fillRect(x, ty + 43, 10, 3); }
    eng(g, "PULL TO OPEN  ›  PULL TO OPEN  ›  PULL TO OPEN", w / 2, ty + 29, `700 18px ${BODY_FONT}`, "#1a1d26", "center", "0.35em");
    if (spec.juiced) juicedSticker(g, 165, h * 0.34, 105, spec.luck, -0.2);
    // factory seal sticker
    g.save(); g.translate(w - 150, h * 0.3); g.rotate(0.12);
    const sg = g.createLinearGradient(-90, 0, 90, 0); ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff"].forEach((c, i) => sg.addColorStop(i / 4, c)); g.fillStyle = sg; rr(g, -95, -38, 190, 76, 12); g.fill();
    g.fillStyle = "rgba(8,9,14,0.75)"; rr(g, -88, -31, 176, 62, 9); g.fill();
    g.textAlign = "center"; g.font = `700 16px ${BODY_FONT}`; (g as unknown as { letterSpacing: string }).letterSpacing = "0.25em"; g.fillStyle = IVORY; g.fillText("FACTORY", 0, -4); g.fillText("SEALED", 0, 18);
    g.restore();
    corners(g, 24, 24, w - 48, h - 48, 54);
  } else {
    // inside: rows of pack tops standing in the box
    const w = BOX_W, h = BOX_D;
    g.fillStyle = "#07080c"; g.fillRect(0, 0, w, h);
    const sky = SKY[spec.design];
    const cols = spec.size >= 20 ? 10 : 5, rowsN = spec.size >= 20 ? 2 : 2;
    const perRow = Math.ceil(spec.size / rowsN);
    for (let r = 0; r < rowsN; r += 1) {
      const y0 = 60 + r * (h - 120) / rowsN;
      const rowH = (h - 120) / rowsN - 30;
      for (let i = 0; i < perRow && r * perRow + i < spec.size; i += 1) {
        const pw = (w - 80) / Math.max(cols, perRow);
        const x0 = 40 + i * pw;
        const gr = g.createLinearGradient(x0, 0, x0 + pw, 0); gr.addColorStop(0, "#5c6574"); gr.addColorStop(0.5, "#e8edf3"); gr.addColorStop(1, "#5c6574"); g.fillStyle = gr; g.fillRect(x0 + 3, y0, pw - 6, rowH);
        g.fillStyle = "rgba(0,0,0,0.2)"; for (let yy = y0 + 4; yy < y0 + rowH; yy += 8) g.fillRect(x0 + 3, yy, pw - 6, 2);
        g.fillStyle = a(sky.accent, 0.95); g.fillRect(x0 + 3, y0 + rowH - 10, pw - 6, 10);
        g.fillStyle = a(spec.setColor, 0.9); g.fillRect(x0 + 3, y0 + rowH - 22, pw - 6, 12);
      }
    }
    const vg = g.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.7)"); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }
  g.restore();
}
