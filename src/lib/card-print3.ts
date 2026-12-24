/**
 * Cards 3.0 prints (Look Lab only until Cards 3.0 is released).
 *
 * Every set is its own product: its own card stock, frame, number, type, skyline
 * style, back, pack wrapper and box. The zones stay where the finishes expect
 * them (top plate 0–150, game plaque at 190, art window to ~1020, name plate
 * below) so Stained Glass, Nebula and Molten still fit any set; everything
 * inside those zones changes per set.
 *
 *   Genesis   white-bordered flagship, team-color panel, pinstripes, block number
 *   Meridian  art deco: cream stock, navy panel, gold sunburst, tall deco number
 *   Circuit   neon tech: traces, HUD brackets, a glowing outline number
 *   Monolith  carved stone: marble, chiseled number, relief skyline
 *   Halo      black and gold: one gold ring, thin gold number, tiny type
 *   Tide      hand-printed: cream paper, halftone, two inks off-register, waves
 *
 * Finish names are the 3.0 names (Chrome, Prism, Etch, Apex…). Fixed colors,
 * 2D canvas at CARD_W×CARD_H, so the same art feeds the GPU look, stills and
 * saved images. Masks follow the same geometry: R number, G number soft,
 * B seals + set mark, A frame + name + top labels (what gets stamped in foil).
 */
import { heroText, type PackArtSpec, type SetCardArtSpec } from "./card-art";
import { gameParts, statPairs } from "./card-print";
import { PACK_KIND_LABEL, STAMPS, FINISH_ODDS, type Finish, type SetDesign, type StampKey } from "./packs";
import { CITIES, drawSkyline, skylineFor, type Skyline } from "./skylines";

type Ctx = CanvasRenderingContext2D;

export const W = 1000, H = 1400;
const DISPLAY = "'Bebas Neue', 'Archivo', 'Impact', sans-serif";
const BODY = "'Barlow', 'Inter', system-ui, -apple-system, sans-serif";
const COND = "'Barlow Condensed', 'Barlow', 'Inter', sans-serif";
const MONO = "'JetBrains Mono', 'DejaVu Sans Mono', ui-monospace, monospace";
const SERIF = "Georgia, 'Times New Roman', 'DejaVu Serif', serif";

/** The 3.0 name of each finish, as printed on the card. */
export const LOOK_NAME: Record<Finish, string> = {
  base: "Base", holo: "Chrome", refractor: "Prism", ice: "Etch", glass: "Stained Glass", nebula: "Nebula",
  goldfoil: "Gold", molten: "Molten", super: "Apex", moment: "Moment", black: "Black 1/1",
};

/** Each set's Etch pattern, passed to the foil shader. */
export const SET_PATTERN: Record<SetDesign, number> = { pinstripe: 0, rings: 1, circuit: 2, monolith: 3, halo: 4, wave: 5 };

/** Set names for the six designs, as the products are called. */
export const SET_TITLE: Record<SetDesign, string> = { pinstripe: "Genesis", rings: "Meridian", circuit: "Circuit", monolith: "Monolith", halo: "Halo", wave: "Tide" };

/* ---------------------------------------------------------------- helpers */

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function chamfer(g: Ctx, x: number, y: number, w: number, h: number, k: number) {
  g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w - k, y); g.lineTo(x + w, y + k); g.lineTo(x + w, y + h - k); g.lineTo(x + w - k, y + h); g.lineTo(x + k, y + h); g.lineTo(x, y + h - k); g.lineTo(x, y + k); g.closePath();
}
function stepped(g: Ctx, x: number, y: number, w: number, h: number, s: number) {
  const pts: Array<[number, number]> = [
    [x + 2 * s, y], [x + w - 2 * s, y], [x + w - 2 * s, y + s], [x + w - s, y + s], [x + w - s, y + 2 * s], [x + w, y + 2 * s],
    [x + w, y + h - 2 * s], [x + w - s, y + h - 2 * s], [x + w - s, y + h - s], [x + w - 2 * s, y + h - s], [x + w - 2 * s, y + h],
    [x + 2 * s, y + h], [x + 2 * s, y + h - s], [x + s, y + h - s], [x + s, y + h - 2 * s], [x, y + h - 2 * s],
    [x, y + 2 * s], [x + s, y + 2 * s], [x + s, y + s], [x + 2 * s, y + s],
  ];
  g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
}
function hex(c: string): [number, number, number] {
  const h = c.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function a(c: string, al: number) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${al})`; }
function mix(x: string, y: string, t: number) { const A = hex(x), B = hex(y); const f = (i: 0 | 1 | 2) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, "0"); return `#${f(0)}${f(1)}${f(2)}`; }
function validHex(c: string | undefined) { return c && /^#?[0-9a-f]{6}$/i.test(c) ? (c.startsWith("#") ? c : `#${c}`) : null; }
function lum(c: string) { const [r, g, b] = hex(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
/** A team color that reads on dark stock: lifted if it's too dark. */
function bright(c: string) { const l = lum(c); return l < 0.32 ? mix(c, "#ffffff", Math.min(0.55, (0.32 - l) * 1.6)) : c; }
function spacing(g: Ctx, v: string) { (g as unknown as { letterSpacing: string }).letterSpacing = v; }
function fit(g: Ctx, text: string, font: (s: number) => string, start: number, max: number, min = 14) {
  let s = start; g.font = font(s);
  while (s > min && g.measureText(text).width > max) { s -= 2; g.font = font(s); }
  return s;
}
function txt(g: Ctx, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left", sp = "0em", base: CanvasTextBaseline = "alphabetic") {
  g.save(); g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = base; spacing(g, sp); g.fillText(t, x, y); g.restore();
}
function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: "", last: (parts[0] ?? "PLAYER").toUpperCase() };
  const suffix = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;
  let last = parts.pop()!;
  if (suffix.test(last) && parts.length > 1) last = `${parts.pop()!} ${last}`;
  return { first: parts.join(" ").toUpperCase(), last: last.toUpperCase() };
}
function rand(seed: number) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function canvas(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function layer(w: number, h: number, draw: (g: Ctx) => void, blur = 0): Uint8ClampedArray {
  const c = canvas(w, h); const g = c.getContext("2d")!;
  if (blur) g.filter = `blur(${blur}px)`;
  draw(g);
  return g.getImageData(0, 0, w, h).data;
}
function seedOf(spec: { name: string; jersey: string }) { let s = 7; for (const ch of spec.name + spec.jersey) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return s; }
function shortDate(date: string) {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
}
function serialText(spec: SetCardArtSpec) {
  if (spec.finish === "black") return "ONE OF ONE";
  if (spec.serial != null && spec.printRun != null) return `${String(spec.serial).padStart(spec.printRun >= 100 ? 3 : 2, "0")} / ${spec.printRun}`;
  return spec.printRun != null ? `1 OF ${spec.printRun}` : "OPEN PRINT";
}
function setCode(spec: SetCardArtSpec) {
  const n = (spec.jersey || "").replace(/\D/g, "") || String(seedOf(spec) % 99 + 1);
  return `${spec.setName.slice(0, 3).toUpperCase()}-${n.padStart(2, "0")}`;
}

/* --------------------------------------------------------------- textures */

/** Smooth value noise, sampled on a small canvas and scaled up (cached per key). */
const noiseCache = new Map<string, HTMLCanvasElement>();
function noiseCanvas(key: string, w: number, h: number, paint: (x: number, y: number, n: (x: number, y: number) => number) => [number, number, number, number]) {
  const hit = noiseCache.get(key);
  if (hit) return hit;
  const c = canvas(w, h); const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  const r = rand(key.length * 977 + key.charCodeAt(0));
  const P = Array.from({ length: 512 }, () => r());
  const vn = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const h2 = (i: number, j: number) => P[((i * 73 + j * 151) & 511 + 512) % 512]!;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (h2(xi, yi) * (1 - u) + h2(xi + 1, yi) * u) * (1 - v) + (h2(xi, yi + 1) * (1 - u) + h2(xi + 1, yi + 1) * u) * v;
  };
  const fbm = (x: number, y: number) => { let s = 0, amp = 0.5, f = 1; for (let k = 0; k < 5; k += 1) { s += amp * vn(x * f, y * f); f *= 2.03; amp *= 0.5; } return s; };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const [R, G, B, A] = paint(x, y, fbm);
    const i = (y * w + x) * 4; img.data[i] = R; img.data[i + 1] = G; img.data[i + 2] = B; img.data[i + 3] = A;
  }
  g.putImageData(img, 0, 0);
  noiseCache.set(key, c);
  return c;
}

/** Paper grain over the whole card: fibers and tooth. */
function grain(g: Ctx, alpha: number, seed: number, light = false) {
  const n = noiseCanvas(`grain${light ? "L" : "D"}`, 250, 350, (x, y, f) => {
    const v = f(x * 0.9, y * 0.9) * 0.7 + f(x * 4.1, y * 0.35) * 0.3;
    const c = light ? 255 : 0;
    return [c, c, c, Math.max(0, Math.min(255, (v - 0.35) * 600))];
  });
  g.save(); g.globalAlpha = alpha; g.imageSmoothingEnabled = true;
  const r = rand(seed);
  g.translate(-r() * 20, -r() * 20); g.drawImage(n, 0, 0, W + 40, H + 40);
  g.restore();
}

/** A skyline turned into an outline (engraved, neon or gold line) using its silhouette. */
function skylineOutline(sk: Skyline, y0: number, scale: number, line: number) {
  const sil = canvas(W, H); const sg = sil.getContext("2d")!;
  drawSkyline(sg, sk, 0, y0, W, scale, "#fff");
  const out = canvas(W, H); const og = out.getContext("2d")!;
  for (let k = 0; k < 12; k += 1) { const an = (k / 12) * Math.PI * 2; og.drawImage(sil, Math.cos(an) * line, Math.sin(an) * line); }
  og.globalCompositeOperation = "destination-out"; og.drawImage(sil, 0, 0);
  return { sil, out };
}

/** Top edge of a skyline as a polyline (for a single continuous line). */
function skylineTop(sk: Skyline, y0: number, scale: number): Array<[number, number]> {
  const sil = canvas(W, H); const sg = sil.getContext("2d")!;
  drawSkyline(sg, sk, 0, y0, W, scale, "#fff");
  const d = sg.getImageData(0, 0, W, H).data;
  const pts: Array<[number, number]> = [];
  for (let x = 0; x < W; x += 2) {
    let top = y0;
    for (let y = Math.max(0, y0 - 340); y <= y0; y += 1) if (d[(y * W + x) * 4 + 3]! > 128) { top = y; break; }
    pts.push([x, top]);
  }
  return pts;
}

function tinted(src: HTMLCanvasElement, color: string) {
  const c = canvas(src.width, src.height); const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/* ------------------------------------------------------------------ seals */

function sealWords(key: StampKey): [string, string] {
  const map: Partial<Record<StampKey, [string, string]>> = {
    playoffs: ["PO", "PLAYOFFS"], primetime: ["PT", "PRIMETIME"], pts50: ["50", "POINTS"], pts40: ["40", "POINTS"], tripledouble: ["TD", "TRIPLE-DBL"],
    reb20: ["20", "REBOUNDS"], ast15: ["15", "ASSISTS"], blk7: ["7", "BLOCKS"], stl6: ["6", "STEALS"], threes9: ["9", "THREES"], pass400: ["400", "YARDS"], passtd5: ["5", "TD PASSES"],
    rush150: ["150", "RUSHING"], rec150: ["150", "RECEIVING"], scrim200: ["200", "SCRIMMAGE"], td3: ["3", "TOUCHDOWNS"], sacks3: ["3", "SACKS"], deftd: ["DEF", "TOUCHDOWN"], int2: ["2", "PICKS"],
  };
  const hit = map[key];
  if (hit) return hit;
  const words = STAMPS[key].toUpperCase().split(" ");
  return [words[0]!.slice(0, 3), words.slice(1).join(" ") || words[0]!];
}
function seal(g: Ctx, cx: number, cy: number, r: number, key: StampKey, rim: string, ink: string, face: string) {
  const [label, sub] = sealWords(key);
  g.save(); g.translate(cx, cy); g.rotate(-0.1);
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, mix(face, "#ffffff", 0.6)); gr.addColorStop(0.55, face); gr.addColorStop(1, mix(face, "#000000", 0.45)); g.fillStyle = gr;
  g.beginPath(); for (let i = 0; i < 48; i += 1) { const an = (i / 48) * Math.PI * 2, rad = i % 2 ? r : r * 0.92; g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); } g.closePath(); g.fill();
  g.strokeStyle = rim; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.74, 0, 7); g.stroke();
  g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
  fit(g, label, (s) => `${s}px ${DISPLAY}`, r * 0.64, r * 1.1, 12); g.fillText(label, 0, -r * 0.06);
  fit(g, sub, (s) => `700 ${s}px ${BODY}`, r * 0.19, r * 1.2, 8); spacing(g, "0.06em"); g.fillText(sub, 0, r * 0.42);
  g.restore();
}
export function sealsFor3(stamps: StampKey[]): StampKey[] {
  const order = (s: StampKey) => (s === "primetime" ? 2 : s === "playoffs" ? 1 : 0);
  return [...stamps].sort((x, y) => order(x) - order(y)).slice(0, 2);
}

/* ---------------------------------------------------------------- layouts */

/** Where each set puts its foil-stamped parts; the print and the masks share it. */
interface Layout {
  numY: number;
  numSize: number;
  numMax: number;
  /** Horizontal squeeze of the number (deco numbers are tall and narrow). */
  numScaleX: number;
  numFont: (s: number) => string;
  /** Number drawn as an outline tube instead of solid (Circuit). */
  numStroke: number;
  nameX: number;
  nameY: number;
  nameAlign: CanvasTextAlign;
  nameSize: number;
  nameMax: number;
  nameFont: (s: number) => string;
  nameSpacing: string;
  frame: (g: Ctx) => void;
  /** Stroke width for the frame in the mask. */
  frameLine: number;
  labels: Array<{ t: (s: SetCardArtSpec) => string; x: number; y: number; font: string; align: CanvasTextAlign; sp: string }>;
  seals: Array<[number, number, number]>;
  mark: (g: Ctx) => void;
  /** Extra foil-stamped lines (rings, rules) for the A mask. */
  foil?: ((g: Ctx, spec: SetCardArtSpec) => void) | undefined;
}

const LAYOUTS: Record<SetDesign, Layout> = {
  pinstripe: {
    numY: 548, numSize: 600, numMax: 760, numScaleX: 1, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 0,
    nameX: 86, nameY: 1178, nameAlign: "left", nameSize: 110, nameMax: 828, nameFont: (s) => `${s}px ${DISPLAY}`, nameSpacing: "0.01em",
    frame: (g) => { rr(g, 34, 34, W - 68, H - 68, 22); },
    frameLine: 6,
    labels: [
      { t: (s) => s.setName.toUpperCase(), x: 76, y: 104, font: `700 26px ${BODY}`, align: "left", sp: "0.3em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W - 76, y: 104, font: `700 26px ${BODY}`, align: "right", sp: "0.3em" },
    ],
    seals: [[150, 960, 58], [W - 150, 960, 58]],
    mark: (g) => { g.beginPath(); g.arc(W / 2, 96, 26, 0, 7); g.fill(); },
  },
  rings: {
    numY: 560, numSize: 640, numMax: 600, numScaleX: 0.66, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 0,
    nameX: W / 2, nameY: 1176, nameAlign: "center", nameSize: 74, nameMax: 760, nameFont: (s) => `700 ${s}px ${SERIF}`, nameSpacing: "0.14em",
    frame: (g) => { stepped(g, 46, 46, W - 92, H - 92, 22); },
    frameLine: 5,
    labels: [
      { t: (s) => s.setName.toUpperCase(), x: W / 2, y: 112, font: `700 30px ${SERIF}`, align: "center", sp: "0.42em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W / 2, y: 1338, font: `700 20px ${SERIF}`, align: "center", sp: "0.5em" },
    ],
    seals: [[160, 960, 54], [W - 160, 960, 54]],
    mark: (g) => { g.beginPath(); g.moveTo(W / 2, 140); g.lineTo(W / 2 + 18, 158); g.lineTo(W / 2, 176); g.lineTo(W / 2 - 18, 158); g.closePath(); g.fill(); },
    foil: (g) => { g.lineWidth = 4; g.beginPath(); g.arc(W / 2, 560, 330, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(W / 2, 560, 346, 0, 7); g.stroke(); },
  },
  circuit: {
    numY: 548, numSize: 600, numMax: 720, numScaleX: 1, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 16,
    nameX: 92, nameY: 1166, nameAlign: "left", nameSize: 96, nameMax: 790, nameFont: (s) => `700 ${s}px ${COND}`, nameSpacing: "0.03em",
    frame: (g) => { chamfer(g, 30, 30, W - 60, H - 60, 64); },
    frameLine: 4,
    labels: [
      { t: (s) => `${s.setName.toUpperCase()}//${String(s.setNumber).padStart(2, "0")}`, x: 84, y: 100, font: `600 26px ${MONO}`, align: "left", sp: "0.08em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W - 84, y: 100, font: `600 26px ${MONO}`, align: "right", sp: "0.08em" },
    ],
    seals: [[150, 950, 54], [W - 150, 950, 54]],
    mark: (g) => { g.fillRect(W / 2 - 34, 82, 68, 10); g.fillRect(W / 2 - 6, 70, 12, 34); },
  },
  monolith: {
    numY: 560, numSize: 660, numMax: 780, numScaleX: 1, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 0,
    nameX: W / 2, nameY: 1188, nameAlign: "center", nameSize: 100, nameMax: 780, nameFont: (s) => `${s}px ${DISPLAY}`, nameSpacing: "0.12em",
    frame: (g) => { rr(g, 40, 40, W - 80, H - 80, 14); },
    frameLine: 5,
    labels: [
      { t: (s) => `${s.setName.toUpperCase()} · ${String(s.setNumber).padStart(2, "0")}`, x: 92, y: 108, font: `700 24px ${BODY}`, align: "left", sp: "0.4em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W - 92, y: 108, font: `700 24px ${BODY}`, align: "right", sp: "0.4em" },
    ],
    seals: [[160, 955, 56], [W - 160, 955, 56]],
    mark: (g) => { g.fillRect(W / 2 - 22, 76, 44, 44); },
  },
  halo: {
    numY: 548, numSize: 400, numMax: 460, numScaleX: 0.9, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 0,
    nameX: W / 2, nameY: 1184, nameAlign: "center", nameSize: 62, nameMax: 760, nameFont: (s) => `500 ${s}px ${BODY}`, nameSpacing: "0.32em",
    frame: (g) => { rr(g, 52, 52, W - 104, H - 104, 8); },
    frameLine: 3,
    labels: [
      { t: (s) => `${s.setName.toUpperCase()}   ·   ${String(s.setNumber).padStart(2, "0")}`, x: W / 2, y: 118, font: `600 20px ${BODY}`, align: "center", sp: "0.6em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W / 2, y: 1330, font: `600 18px ${BODY}`, align: "center", sp: "0.6em" },
    ],
    seals: [[170, 960, 50], [W - 170, 960, 50]],
    mark: (g) => { g.beginPath(); g.arc(W / 2, 1258, 9, 0, 7); g.fill(); },
    foil: (g) => { g.lineWidth = 7; g.beginPath(); g.arc(W / 2, 548, 300, 0, 7); g.stroke(); },
  },
  wave: {
    numY: 520, numSize: 680, numMax: 820, numScaleX: 1, numFont: (s) => `${s}px ${DISPLAY}`, numStroke: 0,
    nameX: 70, nameY: 1176, nameAlign: "left", nameSize: 150, nameMax: 860, nameFont: (s) => `${s}px ${DISPLAY}`, nameSpacing: "0em",
    frame: (g) => { g.beginPath(); g.rect(30, 30, W - 60, H - 60); },
    frameLine: 5,
    labels: [
      { t: (s) => `${s.setName.toUpperCase()} — ${String(s.setNumber).padStart(2, "0")}`, x: 70, y: 106, font: `800 30px ${BODY}`, align: "left", sp: "0.24em" },
      { t: (s) => LOOK_NAME[s.finish].toUpperCase(), x: W - 70, y: 106, font: `800 26px ${BODY}`, align: "right", sp: "0.2em" },
    ],
    seals: [[860, 820, 60], [860, 960, 50]],
    mark: (g) => { g.beginPath(); g.arc(W / 2, 92, 22, 0, 7); g.fill(); },
  },
};

function numberFont(g: Ctx, L: Layout, text: string) {
  return fit(g, text, L.numFont, L.numSize, L.numMax / L.numScaleX, 140);
}
function withNumber(g: Ctx, L: Layout, text: string, fn: (size: number) => void) {
  g.save(); g.translate(W / 2, L.numY); g.scale(L.numScaleX, 1);
  const size = numberFont(g, L, text); g.font = L.numFont(size); g.textAlign = "center"; g.textBaseline = "middle";
  fn(size); g.restore();
}
function nameFont(g: Ctx, L: Layout, last: string) {
  spacing(g, L.nameSpacing);
  return fit(g, last, L.nameFont, L.nameSize, L.nameMax, 36);
}

/** The game it came from: a pill under the top plate, styled per set. */
function plaque(g: Ctx, spec: SetCardArtSpec, o: { bg: string; line: string; ink: string; dim: string; accent: string; font?: string; radius?: number }) {
  const { result, score, where } = gameParts(spec.finalScore, spec.opponent);
  const date = shortDate(spec.gameDate);
  const bodyF = o.font ?? BODY;
  const parts: Array<{ t: string; font: string; color: string }> = [];
  if (result) parts.push({ t: result === "W" ? "WIN" : result === "L" ? "LOSS" : "TIE", font: `800 24px ${bodyF}`, color: result === "W" ? o.accent : o.dim });
  if (score) parts.push({ t: score, font: `32px ${DISPLAY}`, color: o.ink });
  if (where) parts.push({ t: where, font: `700 24px ${bodyF}`, color: o.ink });
  if (date) parts.push({ t: date, font: `600 20px ${bodyF}`, color: o.dim });
  if (!parts.length) return;
  g.save(); spacing(g, "0.12em");
  const widths = parts.map((p) => { g.font = p.font; return g.measureText(p.t).width; });
  const gap = 34; const inner = widths.reduce((x, y) => x + y, 0) + (parts.length - 1) * gap;
  const w = Math.min(W - 140, inner + 60), h = 56, x = (W - w) / 2, y = 192;
  rr(g, x, y, w, h, o.radius ?? h / 2); g.fillStyle = o.bg; g.fill(); g.lineWidth = 2; g.strokeStyle = o.line; g.stroke();
  let cx = x + (w - inner) / 2; g.textBaseline = "middle";
  parts.forEach((p, i) => {
    g.font = p.font; g.fillStyle = p.color; g.fillText(p.t, cx, y + h / 2 + 1); cx += widths[i]!;
    if (i < parts.length - 1) { g.fillStyle = o.line; g.beginPath(); g.arc(cx + gap / 2, y + h / 2, 2.6, 0, 7); g.fill(); cx += gap; }
  });
  g.restore();
}

function statsRow(spec: SetCardArtSpec) {
  const p = statPairs(spec.sport, spec.statLine, 4);
  return p.length ? p : [{ value: spec.bbScore.toFixed(1), label: "BB SCORE" }];
}

/* ============================================================== THE SETS */

function genesis(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const set = validHex(spec.setColor) ?? "#ff7a1a";
  const deep = mix(team, "#05060a", 0.55), mid = mix(team, "#000000", 0.18);
  const seed = seedOf(spec);
  // white card stock border
  let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#fbfaf6"); gr.addColorStop(1, "#e8e4da"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // the panel
  g.save(); L.frame(g); g.clip();
  gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mid); gr.addColorStop(0.42, deep); gr.addColorStop(0.75, "#08090e"); gr.addColorStop(1, "#050508"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // a big soft light behind the number, team colored
  gr = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620); gr.addColorStop(0, a(bright(team), 0.55)); gr.addColorStop(1, a(team, 0)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // pinstripes
  g.fillStyle = "rgba(255,255,255,0.055)"; for (let x = 40; x < W; x += 16) g.fillRect(x, 0, 2, H);
  // diagonal speed bands in the set color
  g.save(); g.globalAlpha = 0.22; g.translate(W / 2, 560); g.rotate(-0.42);
  for (const [o, w] of [[-430, 40], [-370, 12], [360, 22], [400, 8]] as const) { gr = g.createLinearGradient(o, 0, o + w, 0); gr.addColorStop(0, a(set, 0)); gr.addColorStop(0.5, set); gr.addColorStop(1, a(set, 0)); g.fillStyle = gr; g.fillRect(o, -1200, w, 2400); }
  g.restore();
  // engraved skyline: a fine white line, reflection below
  const sk = skylineFor(spec.sport, spec.team);
  const { out, sil } = skylineOutline(sk, 900, 0.56, 2.2);
  g.save(); g.globalAlpha = 0.55; g.drawImage(tinted(sil, "#000000"), 0, 0); g.restore();
  g.save(); g.globalAlpha = 0.85; g.drawImage(tinted(out, "#ffffff"), 0, 0); g.restore();
  g.save(); g.globalAlpha = 0.18; g.translate(0, 1800); g.scale(1, -1); g.drawImage(tinted(out, "#ffffff"), 0, 0); g.restore();
  g.fillStyle = a(set, 0.9); g.fillRect(34, 900, W - 68, 3);
  // the number: a white block with a team-color bevel and a hard shadow
  const text = heroText(spec);
  withNumber(g, L, text, () => {
    g.shadowColor = "rgba(0,0,0,0.65)"; g.shadowBlur = 50; g.shadowOffsetY = 26; g.fillStyle = "#000"; g.fillText(text, 0, 0); g.shadowColor = "transparent";
    for (let k = 10; k >= 1; k -= 1) { g.fillStyle = mix(team, "#000000", 0.25 + k * 0.04); g.fillText(text, k * 0.8, k * 1.6); }
    gr = g.createLinearGradient(0, -300, 0, 300); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.55, "#f2f3f5"); gr.addColorStop(1, "#c9ccd2"); g.fillStyle = gr; g.fillText(text, 0, 0);
    g.lineWidth = 6; g.strokeStyle = a(set, 0.95); g.strokeText(text, 0, 0);
  });
  // top band
  gr = g.createLinearGradient(0, 34, 0, 150); gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, 160);
  plaque(g, spec, { bg: "rgba(6,7,12,0.82)", line: a(set, 0.9), ink: "#ffffff", dim: "rgba(255,255,255,0.65)", accent: set });
  // name bar
  g.fillStyle = "#07080c"; g.fillRect(0, 1036, W, H - 1036);
  g.fillStyle = set; g.fillRect(0, 1030, W, 8);
  g.fillStyle = team; g.fillRect(0, 1038, 16, 270);
  const { first, last } = splitName(spec.name);
  if (first) txt(g, first, L.nameX + 4, 1066, `700 28px ${BODY}`, "rgba(255,255,255,0.75)", "left", "0.34em", "middle");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.fillStyle = "#ffffff"; g.textBaseline = "alphabetic"; g.fillText(last, L.nameX, L.nameY); g.restore();
  // stats grid
  const st = statsRow(spec); const colW = (W - 172) / 4;
  st.forEach((p, i) => {
    const x = 86 + i * colW;
    txt(g, p.value, x, 1258, `64px ${DISPLAY}`, i === 0 ? set : "#ffffff", "left");
    txt(g, p.label, x, 1290, `700 17px ${BODY}`, "rgba(255,255,255,0.6)", "left", "0.2em");
  });
  g.restore();
  // printed border details on the white stock
  txt(g, "BB SPORTS", 60, 1376, `800 18px ${BODY}`, "#1b1c22", "left", "0.42em", "middle");
  txt(g, `${setCode(spec)}   ·   ${spec.position.toUpperCase()} · ${spec.team.toUpperCase()}`, W - 60, 1376, `700 16px ${BODY}`, "#4a4c55", "right", "0.24em", "middle");
  txt(g, serialText(spec), W - 60, 22, `700 14px ${BODY}`, "#4a4c55", "right", "0.3em", "top");
  g.lineWidth = 5; g.strokeStyle = set; L.frame(g); g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,255,0.4)"; rr(g, 44, 44, W - 88, H - 88, 16); g.stroke();
  for (const l of L.labels) txt(g, l.t(spec), l.x, l.y, l.font, l === L.labels[1] ? set : "#ffffff", l.align, l.sp, "middle");
  g.fillStyle = set; L.mark(g); txt(g, "G", W / 2, 97, `700 26px ${BODY}`, "#07080c", "center", "0em", "middle");
  grain(g, 0.12, seed);
}

function meridian(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const navy = mix("#0d1630", team, 0.22);
  const gold = "#d9b45a", goldL = "#f7e3a3", cream = "#f1e7cf";
  // cream stock with gold line work
  g.fillStyle = cream; g.fillRect(0, 0, W, H);
  g.save(); L.frame(g); g.clip();
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mix(navy, "#000000", 0.1)); gr.addColorStop(0.6, navy); gr.addColorStop(1, mix(navy, "#000000", 0.45)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // sunburst
  g.save(); g.translate(W / 2, 560);
  for (let i = 0; i < 72; i += 1) {
    const an = (i / 72) * Math.PI * 2; g.save(); g.rotate(an);
    gr = g.createLinearGradient(0, 0, 0, -760); gr.addColorStop(0, a(gold, i % 2 ? 0.0 : 0.34)); gr.addColorStop(0.35, a(gold, i % 2 ? 0.05 : 0.16)); gr.addColorStop(1, a(gold, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -760); g.lineTo(22, -760); g.closePath(); g.fill(); g.restore();
  }
  g.restore();
  // deco medallion behind the number
  g.save(); g.strokeStyle = gold; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, 560, 330, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(W / 2, 560, 346, 0, 7); g.stroke();
  for (let i = 0; i < 24; i += 1) { const an = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(W / 2 + Math.cos(an) * 352, 560 + Math.sin(an) * 352); g.lineTo(W / 2 + Math.cos(an) * 372, 560 + Math.sin(an) * 372); g.stroke(); }
  g.restore();
  // fans in the top corners
  for (const side of [-1, 1]) {
    g.save(); g.translate(side < 0 ? 46 : W - 46, 46); g.strokeStyle = a(gold, 0.8); g.lineWidth = 2;
    for (let r = 40; r <= 160; r += 30) { g.beginPath(); g.arc(0, 0, r, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI); g.stroke(); }
    g.restore();
  }
  // deco skyline: navy towers with gold line edges
  const sk = skylineFor(spec.sport, spec.team);
  const { out, sil } = skylineOutline(sk, 900, 0.62, 2.5);
  g.drawImage(tinted(sil, mix(navy, "#000000", 0.35)), 0, 0);
  g.drawImage(tinted(out, gold), 0, 0);
  gr = g.createLinearGradient(0, 900, 0, 1040); gr.addColorStop(0, a(gold, 0.25)); gr.addColorStop(1, a(gold, 0)); g.fillStyle = gr; g.fillRect(0, 900, W, 140);
  for (let y = 920; y < 1030; y += 14) { g.fillStyle = a(gold, 0.22 - (y - 920) / 600); g.fillRect(140, y, W - 280, 2); }
  // the number: tall deco, gold with a navy outline and a cream inline
  const text = heroText(spec);
  withNumber(g, L, text, () => {
    g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 30; g.shadowOffsetY = 16; g.fillStyle = "#000"; g.fillText(text, 0, 0); g.shadowColor = "transparent";
    g.lineWidth = 22; g.strokeStyle = mix(navy, "#000000", 0.4); g.strokeText(text, 0, 0);
    gr = g.createLinearGradient(0, -320, 0, 320); gr.addColorStop(0, goldL); gr.addColorStop(0.45, gold); gr.addColorStop(0.5, "#fff3c8"); gr.addColorStop(0.56, "#b88a2e"); gr.addColorStop(1, "#7a5718"); g.fillStyle = gr; g.fillText(text, 0, 0);
    g.lineWidth = 3; g.strokeStyle = cream; g.strokeText(text, 0, 0);
  });
  plaque(g, spec, { bg: mix(navy, "#000000", 0.45), line: gold, ink: cream, dim: a(cream, 0.7), accent: goldL, font: SERIF, radius: 4 });
  // name plate
  g.fillStyle = mix(navy, "#000000", 0.35); g.fillRect(0, 1040, W, 330);
  g.fillStyle = gold; g.fillRect(90, 1046, W - 180, 3); g.fillRect(90, 1056, W - 180, 1.5);
  const { first, last } = splitName(spec.name);
  if (first) txt(g, `◆  ${first}  ◆`, W / 2, 1098, `700 26px ${SERIF}`, gold, "center", "0.4em", "middle");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.fillStyle = cream; g.textAlign = "center"; g.fillText(last, L.nameX, L.nameY); g.restore();
  const st = statsRow(spec);
  txt(g, st.map((p) => `${p.value} ${p.label}`).join("   ·   "), W / 2, 1238, `700 24px ${SERIF}`, gold, "center", "0.16em", "middle");
  txt(g, `${spec.position.toUpperCase()} · ${spec.team.toUpperCase()}   ·   ${serialText(spec)}`, W / 2, 1282, `600 18px ${SERIF}`, a(cream, 0.6), "center", "0.3em", "middle");
  g.restore();
  // cream border line work
  g.lineWidth = 5; g.strokeStyle = gold; L.frame(g); g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = a("#8a6a2a", 0.8); stepped(g, 24, 24, W - 48, H - 48, 26); g.stroke();
  for (const l of L.labels) txt(g, l.t(spec), l.x, l.y, l.font, l === L.labels[0] ? goldL : gold, l.align, l.sp, "middle");
  g.fillStyle = gold; L.mark(g);
  txt(g, "BB SPORTS", 80, 1373, `700 15px ${SERIF}`, "#6d5a33", "left", "0.4em", "middle");
  txt(g, setCode(spec), W - 80, 1373, `700 15px ${SERIF}`, "#6d5a33", "right", "0.3em", "middle");
  grain(g, 0.14, seedOf(spec));
}

function circuit(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const neon = bright(mix(team, "#5ee7ff", 0.15));
  const seed = seedOf(spec); const r = rand(seed);
  g.fillStyle = "#03050a"; g.fillRect(0, 0, W, H);
  g.save(); L.frame(g); g.clip();
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#071021"); gr.addColorStop(0.6, "#050913"); gr.addColorStop(1, "#020306"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // grid
  g.strokeStyle = a(neon, 0.07); g.lineWidth = 1;
  for (let x = 30; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 30; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // circuit traces
  g.save(); g.lineCap = "round"; g.lineJoin = "round";
  const traces: Array<Array<[number, number]>> = [];
  for (let i = 0; i < 26; i += 1) {
    let x = Math.round(r() * 24) * 40 + 30, y = Math.round(r() * 34) * 40 + 30; const pts: Array<[number, number]> = [[x, y]];
    for (let k = 0; k < 4; k += 1) { if (r() < 0.5) x += (r() < 0.5 ? -1 : 1) * 40 * (1 + Math.floor(r() * 4)); else y += (r() < 0.5 ? -1 : 1) * 40 * (1 + Math.floor(r() * 4)); pts.push([x, y]); }
    traces.push(pts);
  }
  for (const [lw, al, blur] of [[7, 0.18, 14], [2.5, 0.75, 6]] as const) {
    g.strokeStyle = a(neon, al); g.lineWidth = lw; g.shadowColor = neon; g.shadowBlur = blur;
    for (const t of traces) { g.beginPath(); t.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  }
  g.shadowBlur = 0; g.fillStyle = "#e8fbff";
  for (const t of traces) for (const [x, y] of [t[0]!, t[t.length - 1]!]) { g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); }
  g.restore();
  // wireframe skyline
  const sk = skylineFor(spec.sport, spec.team);
  const { out, sil } = skylineOutline(sk, 905, 0.56, 2.2);
  g.drawImage(tinted(sil, "#03060c"), 0, 0);
  g.save(); g.shadowColor = neon; g.shadowBlur = 16; g.drawImage(tinted(out, neon), 0, 0); g.restore();
  g.save(); g.globalAlpha = 0.25; g.translate(0, 1810); g.scale(1, -1); g.drawImage(tinted(out, neon), 0, 0); g.restore();
  // perspective floor grid
  g.save(); g.strokeStyle = a(neon, 0.28); g.lineWidth = 1.5;
  for (let k = -10; k <= 10; k += 1) { g.beginPath(); g.moveTo(W / 2 + k * 30, 905); g.lineTo(W / 2 + k * 160, 1040); g.stroke(); }
  for (let y = 0; y < 6; y += 1) { const yy = 905 + Math.pow(y / 6, 1.8) * 135; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
  g.restore();
  // scanlines
  g.fillStyle = "rgba(0,0,0,0.18)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
  // the number: a neon tube
  const text = heroText(spec);
  withNumber(g, L, text, () => {
    g.fillStyle = a(neon, 0.08); g.fillText(text, 0, 0);
    g.lineJoin = "round";
    g.lineWidth = L.numStroke + 18; g.strokeStyle = a(neon, 0.25); g.shadowColor = neon; g.shadowBlur = 50; g.strokeText(text, 0, 0);
    g.lineWidth = L.numStroke; g.strokeStyle = neon; g.shadowBlur = 24; g.strokeText(text, 0, 0);
    g.lineWidth = 5; g.strokeStyle = "#f2feff"; g.shadowBlur = 8; g.strokeText(text, 0, 0);
  });
  // HUD brackets
  g.strokeStyle = neon; g.lineWidth = 3;
  for (const [x, y, sx, sy] of [[150, 260, 1, 1], [W - 150, 260, -1, 1], [150, 840, 1, -1], [W - 150, 840, -1, -1]] as const) { g.beginPath(); g.moveTo(x, y + sy * 50); g.lineTo(x, y); g.lineTo(x + sx * 50, y); g.stroke(); }
  txt(g, `PLAYER.ID ${String(seed % 100000).padStart(5, "0")}`, 160, 830, `500 16px ${MONO}`, a(neon, 0.75), "left", "0.1em");
  txt(g, `BB ${spec.bbScore.toFixed(1)}`, W - 160, 830, `500 16px ${MONO}`, a(neon, 0.75), "right", "0.1em");
  plaque(g, spec, { bg: "rgba(3,8,16,0.9)", line: neon, ink: "#e8fbff", dim: a("#e8fbff", 0.6), accent: neon, font: MONO, radius: 6 });
  // name panel
  chamfer(g, 60, 1040, W - 120, 270, 24); g.fillStyle = "rgba(3,8,16,0.92)"; g.fill(); g.strokeStyle = neon; g.lineWidth = 2.5; g.stroke();
  const { first, last } = splitName(spec.name);
  if (first) txt(g, `> ${first}`, L.nameX, 1082, `600 22px ${MONO}`, neon, "left", "0.18em", "middle");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.fillStyle = "#ffffff"; g.shadowColor = neon; g.shadowBlur = 18; g.fillText(last, L.nameX, L.nameY); g.restore();
  const st = statsRow(spec);
  txt(g, st.map((p) => `${p.value} ${p.label}`).join("  |  "), L.nameX, 1240, `600 24px ${MONO}`, "#d8f7ff", "left", "0.02em", "middle");
  txt(g, `${spec.position.toUpperCase()}.${spec.team.toUpperCase()}   ${serialText(spec)}`, L.nameX, 1280, `500 17px ${MONO}`, a(neon, 0.7), "left", "0.12em", "middle");
  g.restore();
  g.save(); g.lineWidth = 4; g.strokeStyle = neon; g.shadowColor = neon; g.shadowBlur = 12; L.frame(g); g.stroke(); g.restore();
  g.lineWidth = 1.5; g.strokeStyle = a(neon, 0.45); chamfer(g, 44, 44, W - 88, H - 88, 54); g.stroke();
  for (const l of L.labels) txt(g, l.t(spec), l.x, l.y, l.font, l === L.labels[1] ? neon : "#e8fbff", l.align, l.sp, "middle");
  g.fillStyle = neon; L.mark(g);
  txt(g, "BB SPORTS", W / 2, 1352, `600 15px ${MONO}`, a(neon, 0.65), "center", "0.4em", "middle");
}

function monolith(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const seed = seedOf(spec);
  // marble
  const marble = noiseCanvas("marble", 250, 350, (x, y, f) => {
    const n = f(x * 0.018, y * 0.018);
    const v = Math.abs(Math.sin((x * 0.03 + y * 0.012 + n * 6.5) * 1.6));
    const vein = Math.pow(1 - v, 14);
    const base = 196 + (f(x * 0.07, y * 0.07) - 0.5) * 38;
    const c = base + 18 - vein * 62 - Math.pow(1 - Math.abs(Math.sin((x * 0.011 - y * 0.02 + n * 4) * 2.2)), 30) * 30;
    return [c + 4, c, c - 7, 255];
  });
  g.imageSmoothingEnabled = true; g.drawImage(marble, 0, 0, W, H);
  grain(g, 0.25, seed);
  // beveled slab edge
  const bevel = 40;
  let gr = g.createLinearGradient(0, 0, bevel, bevel); gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, W, bevel); g.fillRect(0, 0, bevel, H);
  gr = g.createLinearGradient(W, H, W - bevel, H - bevel); gr.addColorStop(0, "rgba(40,36,30,0.55)"); gr.addColorStop(1, "rgba(40,36,30,0)");
  g.fillStyle = gr; g.fillRect(0, H - bevel, W, bevel); g.fillRect(W - bevel, 0, bevel, H);
  // recessed panels: art and name
  const recess = (x: number, y: number, w: number, h: number) => {
    g.save(); rr(g, x, y, w, h, 10); g.clip();
    g.fillStyle = "rgba(60,54,46,0.12)"; g.fillRect(x, y, w, h);
    gr = g.createLinearGradient(x, y, x, y + 26); gr.addColorStop(0, "rgba(30,26,22,0.45)"); gr.addColorStop(1, "rgba(30,26,22,0)"); g.fillStyle = gr; g.fillRect(x, y, w, 26);
    gr = g.createLinearGradient(x, y, x + 22, y); gr.addColorStop(0, "rgba(30,26,22,0.35)"); gr.addColorStop(1, "rgba(30,26,22,0)"); g.fillStyle = gr; g.fillRect(x, y, 22, h);
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.65)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 6, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + 6); g.stroke();
  };
  recess(64, 150, W - 128, 880);
  recess(64, 1050, W - 128, 270);
  // relief skyline: lighter stone with a lit top edge and a shadowed base
  const sk = skylineFor(spec.sport, spec.team);
  const sil = canvas(W, H); drawSkyline(sil.getContext("2d")!, sk, 0, 1000, W, 0.62, "#fff");
  g.save(); g.globalAlpha = 0.75; g.drawImage(tinted(sil, "#2a2620"), 3, 5); g.restore();
  g.save(); g.globalAlpha = 0.9; g.drawImage(tinted(sil, "#f4f1ea"), -2, -3); g.restore();
  g.save(); g.globalAlpha = 0.65; g.drawImage(tinted(sil, "#bdb7ad"), 0, 0); g.restore();
  // inlay line in the team color
  g.fillStyle = team; g.fillRect(64, 1032, W - 128, 6);
  g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(64, 1038, W - 128, 1.5);
  // the number: cut into the stone
  const text = heroText(spec);
  withNumber(g, L, text, (size) => {
    const cw = 1500, ch = 1000, ox = cw / 2, oy = ch / 2;
    const mask = canvas(cw, ch); const mg = mask.getContext("2d")!;
    mg.font = L.numFont(size); mg.textAlign = "center"; mg.textBaseline = "middle"; mg.fillStyle = "#fff"; mg.fillText(text, ox, oy);
    const inv = canvas(cw, ch); const ig = inv.getContext("2d")!;
    ig.fillStyle = "#fff"; ig.fillRect(0, 0, cw, ch); ig.globalCompositeOperation = "destination-out"; ig.drawImage(mask, 0, 0);
    const inside = (src: HTMLCanvasElement, color: string, dx: number, dy: number, blur: number) => {
      const c = canvas(cw, ch); const cg = c.getContext("2d")!;
      if (blur) cg.filter = `blur(${blur}px)`;
      cg.drawImage(tinted(src, color), dx, dy); cg.filter = "none";
      cg.globalCompositeOperation = "destination-in"; cg.drawImage(mask, 0, 0);
      return c;
    };
    // floor of the cut, darker toward the top where the wall shades it
    const floor = canvas(cw, ch); const fg = floor.getContext("2d")!;
    const fgr = fg.createLinearGradient(0, oy - size / 2, 0, oy + size / 2); fgr.addColorStop(0, "#77716a"); fgr.addColorStop(1, "#a8a297"); fg.fillStyle = fgr; fg.fillRect(0, 0, cw, ch);
    fg.globalAlpha = 0.35; const m = noiseCache.get("marble"); if (m) fg.drawImage(m, 0, 0, cw, ch * 1.4); fg.globalAlpha = 1;
    fg.globalCompositeOperation = "destination-in"; fg.drawImage(mask, 0, 0);
    g.save(); g.scale(1 / L.numScaleX, 1); g.translate(-ox * L.numScaleX, -oy); g.scale(L.numScaleX, 1);
    g.drawImage(floor, 0, 0);
    g.drawImage(inside(inv, "#1e1b17", 14, 18, 7), 0, 0);
    g.globalAlpha = 0.85; g.drawImage(inside(inv, "#2a2620", 5, 6, 1.5), 0, 0);
    g.globalAlpha = 0.9; g.drawImage(inside(inv, "#fbf8f2", -4, -5, 1.2), 0, 0);
    g.globalAlpha = 1;
    // the lip: lit on the bottom-right outside edge
    const lip = canvas(cw, ch); const lg = lip.getContext("2d")!; lg.drawImage(tinted(mask, "#ffffff"), 3, 4); lg.globalCompositeOperation = "destination-out"; lg.drawImage(mask, 0, 0);
    g.globalAlpha = 0.8; g.drawImage(lip, 0, 0); g.globalAlpha = 1;
    g.restore();
  });
  // engraved type
  const carve = (t: string, x: number, y: number, font: string, align: CanvasTextAlign, sp: string) => {
    txt(g, t, x + 1.5, y + 2, font, "rgba(255,255,255,0.8)", align, sp, "middle");
    txt(g, t, x, y, font, "#4a453c", align, sp, "middle");
  };
  plaque(g, spec, { bg: "rgba(232,228,220,0.75)", line: "#6f685d", ink: "#2c2822", dim: "#5a544a", accent: team, radius: 6 });
  const { first, last } = splitName(spec.name);
  if (first) carve(first, W / 2, 1080, `700 28px ${BODY}`, "center", "0.5em");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.textAlign = "center";
  g.fillStyle = "rgba(255,255,255,0.85)"; g.fillText(last, L.nameX + 2, L.nameY + 3); g.fillStyle = "#3c3830"; g.fillText(last, L.nameX, L.nameY); g.restore();
  const st = statsRow(spec);
  carve(st.map((p) => `${p.value} ${p.label}`).join("    "), W / 2, 1238, `700 26px ${BODY}`, "center", "0.12em");
  carve(`${spec.position.toUpperCase()} · ${spec.team.toUpperCase()}   ·   ${serialText(spec)}`, W / 2, 1282, `700 17px ${BODY}`, "center", "0.32em");
  for (const l of L.labels) carve(l.t(spec), l.x, l.y, l.font, l.align, l.sp);
  g.fillStyle = "#4a453c"; L.mark(g); txt(g, "M", W / 2, 99, `800 26px ${BODY}`, "#e8e4dc", "center", "0em", "middle");
  carve("BB SPORTS", W / 2, 1364, `700 15px ${BODY}`, "center", "0.5em");
  g.lineWidth = 2; g.strokeStyle = "rgba(60,54,46,0.5)"; L.frame(g); g.stroke();
}

function halo(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const seed = seedOf(spec);
  const gold = "#d8b766", goldL = "#f6e2a6";
  // soft-touch charcoal
  let gr = g.createRadialGradient(W / 2, 560, 60, W / 2, 620, 900); gr.addColorStop(0, "#34343a"); gr.addColorStop(0.6, "#23232a"); gr.addColorStop(1, "#16161b"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  grain(g, 0.12, seed, true);
  grain(g, 0.10, seed + 9);
  // the ring
  g.save(); g.lineWidth = 7;
  gr = g.createLinearGradient(W / 2 - 300, 248, W / 2 + 300, 848); gr.addColorStop(0, goldL); gr.addColorStop(0.3, "#9a7a30"); gr.addColorStop(0.55, goldL); gr.addColorStop(0.8, "#8a6a26"); gr.addColorStop(1, gold); g.strokeStyle = gr;
  g.shadowColor = a(gold, 0.5); g.shadowBlur = 24; g.beginPath(); g.arc(W / 2, 548, 300, 0, 7); g.stroke(); g.restore();
  for (let i = 0; i < 4; i += 1) { const an = -Math.PI / 2 + (i / 4) * Math.PI * 2; g.fillStyle = goldL; g.beginPath(); g.arc(W / 2 + Math.cos(an) * 300, 548 + Math.sin(an) * 300, 7, 0, 7); g.fill(); }
  // one continuous gold skyline line
  const sk = skylineFor(spec.sport, spec.team);
  const pts = skylineTop(sk, 960, 0.4);
  g.save(); g.strokeStyle = gold; g.lineWidth = 2.6; g.shadowColor = a(gold, 0.6); g.shadowBlur = 8; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
  g.fillStyle = a(gold, 0.4); g.fillRect(90, 960, W - 180, 1);
  // the number: thin gold inside the ring
  const text = heroText(spec);
  withNumber(g, L, text, () => {
    g.shadowColor = "rgba(0,0,0,0.55)"; g.shadowBlur = 18; g.shadowOffsetY = 8;
    gr = g.createLinearGradient(-160, -220, 160, 220); gr.addColorStop(0, "#fff4cc"); gr.addColorStop(0.4, gold); gr.addColorStop(0.5, "#fff6d6"); gr.addColorStop(0.62, "#9c7a2c"); gr.addColorStop(1, "#c9a14a"); g.fillStyle = gr; g.fillText(text, 0, 0);
    g.shadowColor = "transparent"; g.lineWidth = 2; g.strokeStyle = "rgba(20,18,12,0.6)"; g.strokeText(text, 0, 0);
  });
  plaque(g, spec, { bg: "rgba(20,20,24,0.85)", line: a(gold, 0.8), ink: "#efe6cf", dim: a("#efe6cf", 0.6), accent: goldL, radius: 28 });
  const { first, last } = splitName(spec.name);
  if (first) txt(g, first, W / 2, 1090, `600 22px ${BODY}`, gold, "center", "0.6em", "middle");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.fillStyle = "#f2ead4"; g.textAlign = "center"; g.fillText(last, L.nameX, L.nameY); g.restore();
  g.fillStyle = team; g.beginPath(); g.arc(W / 2, 1222, 7, 0, 7); g.fill();
  const st = statsRow(spec);
  txt(g, st.map((p) => `${p.value} ${p.label}`).join("     "), W / 2, 1262, `600 18px ${BODY}`, a("#efe6cf", 0.75), "center", "0.3em", "middle");
  txt(g, `${spec.position.toUpperCase()} · ${spec.team.toUpperCase()}   ·   ${serialText(spec)}`, W / 2, 1296, `600 14px ${BODY}`, a(gold, 0.7), "center", "0.4em", "middle");
  g.lineWidth = 3; g.strokeStyle = gold; L.frame(g); g.stroke();
  for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]] as const) { g.fillStyle = gold; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  for (const l of L.labels) txt(g, l.t(spec), l.x, l.y, l.font, gold, l.align, l.sp, "middle");
  txt(g, "BB SPORTS", W / 2, 1372, `600 13px ${BODY}`, a(gold, 0.55), "center", "0.7em", "middle");
}

function tide(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const ink = "#1b1a1a";
  const seed = seedOf(spec);
  const paper = "#efe6d2";
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  // halftone sky in the team ink, heaviest at the top
  g.save(); g.globalCompositeOperation = "multiply";
  for (let y = 20; y < 880; y += 15) for (let x = (y / 15) % 2 ? 8 : 0; x < W; x += 15) {
    const rr2 = 6.4 * Math.pow(1 - y / 900, 1.4); if (rr2 < 0.6) continue;
    g.fillStyle = team; g.beginPath(); g.arc(x, y, rr2, 0, 7); g.fill();
  }
  g.restore();
  // the sun disc in black ink
  g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = mix(team, "#ffffff", 0.45); g.beginPath(); g.arc(730, 330, 170, 0, 7); g.fill(); g.restore();
  // woodblock skyline: black with carved highlight lines
  const sk = skylineFor(spec.sport, spec.team);
  const sil = canvas(W, H); drawSkyline(sil.getContext("2d")!, sk, 0, 880, W, 0.6, "#fff");
  const carved = canvas(W, H); const cg = carved.getContext("2d")!;
  cg.drawImage(tinted(sil, ink), 0, 0); cg.globalCompositeOperation = "destination-out";
  const rr3 = rand(seed); for (let y = 560; y < 880; y += 9) { cg.fillRect(0, y + rr3() * 2, W, 2.2); }
  g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(carved, 0, 0); g.restore();
  // waves
  g.save(); g.globalCompositeOperation = "multiply"; g.lineCap = "round";
  for (let i = 0; i < 12; i += 1) {
    const y = 892 + i * 13; g.strokeStyle = i % 3 === 0 ? ink : team; g.lineWidth = i % 3 === 0 ? 4 : 2.6;
    g.beginPath(); for (let x = -20; x <= W + 20; x += 6) { const yy = y + Math.sin((x + i * 37) / 34) * 5 + Math.sin((x - i * 19) / 13) * 1.6; if (x === -20) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke();
  }
  // curling crests
  for (let k = 0; k < 6; k += 1) { const cx = 90 + k * 170, cy = 890; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 26, Math.PI, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(cx + 10, cy, 12, Math.PI, Math.PI * 1.8); g.stroke(); }
  g.restore();
  // the number: team ink with a black ink copy off-register
  const text = heroText(spec);
  withNumber(g, L, text, () => {
    g.globalCompositeOperation = "multiply";
    g.fillStyle = paper; g.globalCompositeOperation = "source-over"; g.fillText(text, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = team; g.fillText(text, 0, 0);
    g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = ink; g.strokeText(text, 12, 10);
    g.globalCompositeOperation = "source-over";
  });
  // ink speckle and paper fibers
  grain(g, 0.45, seed);
  const sp = rand(seed + 3); g.fillStyle = a(ink, 0.5);
  for (let i = 0; i < 260; i += 1) { g.beginPath(); g.arc(sp() * W, sp() * H, sp() * 1.6, 0, 7); g.fill(); }
  // labels on a paper strip
  g.fillStyle = paper; g.fillRect(30, 70, W - 60, 74); g.fillStyle = ink; g.fillRect(30, 144, W - 60, 3);
  txt(g, L.labels[0]!.t(spec), L.labels[0]!.x, L.labels[0]!.y, L.labels[0]!.font, ink, "left", L.labels[0]!.sp, "middle");
  g.save(); g.translate(W - 70, 106); g.rotate(0.04); g.font = L.labels[1]!.font; spacing(g, L.labels[1]!.sp); const lw = g.measureText(L.labels[1]!.t(spec)).width + 30;
  g.fillStyle = team; g.fillRect(-lw, -24, lw, 48); g.fillStyle = paper; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(L.labels[1]!.t(spec), -15, 2); g.restore();
  plaque(g, spec, { bg: paper, line: ink, ink, dim: a(ink, 0.6), accent: team, radius: 0 });
  // name
  g.fillStyle = paper; g.fillRect(30, 1030, W - 60, 340);
  g.fillStyle = ink; g.fillRect(30, 1024, W - 60, 7);
  const { first, last } = splitName(spec.name);
  if (first) txt(g, first, L.nameX + 4, 1074, `800 30px ${BODY}`, team, "left", "0.3em", "middle");
  g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.globalCompositeOperation = "multiply"; g.fillStyle = team; g.fillText(last, L.nameX + 7, L.nameY + 6); g.fillStyle = ink; g.fillText(last, L.nameX, L.nameY); g.restore();
  const st = statsRow(spec);
  txt(g, st.map((p) => `${p.value} ${p.label}`).join("  ·  "), L.nameX + 4, 1240, `800 26px ${BODY}`, ink, "left", "0.08em", "middle");
  txt(g, `${spec.position.toUpperCase()} ${spec.team.toUpperCase()}   ${serialText(spec)}   ·   BB SPORTS`, L.nameX + 4, 1290, `700 17px ${BODY}`, a(ink, 0.65), "left", "0.22em", "middle");
  // rough ink rule
  g.save(); g.strokeStyle = ink; g.lineWidth = 5; const jr = rand(seed + 5); g.beginPath();
  const edge = (x0: number, y0: number, x1: number, y1: number) => { const n = 40; for (let i = 0; i <= n; i += 1) { const t = i / n; const x = x0 + (x1 - x0) * t + (jr() - 0.5) * 1.6, y = y0 + (y1 - y0) * t + (jr() - 0.5) * 1.6; if (i === 0 && x0 === 30 && y0 === 30) g.moveTo(x, y); else g.lineTo(x, y); } };
  edge(30, 30, W - 30, 30); edge(W - 30, 30, W - 30, H - 30); edge(W - 30, H - 30, 30, H - 30); edge(30, H - 30, 30, 30); g.closePath(); g.stroke(); g.restore();
  g.fillStyle = ink; L.mark(g);
}

const DRAW: Record<SetDesign, (g: Ctx, spec: SetCardArtSpec, L: Layout) => void> = { pinstripe: genesis, rings: meridian, circuit, monolith, halo, wave: tide };

/** Seals in the set's own metal. */
function seals(g: Ctx, spec: SetCardArtSpec, L: Layout) {
  const s = sealsFor3(spec.stamps);
  const metal: Record<SetDesign, [string, string, string]> = {
    pinstripe: ["#fff", "#1a1b20", "#e9e9ee"], rings: ["#5a4416", "#2a1c08", "#e2c072"], circuit: ["#bff4ff", "#02131c", "#6fe3ff"],
    monolith: ["#4a453c", "#2c2822", "#d9d4ca"], halo: ["#5a4416", "#1f1810", "#d8b766"], wave: ["#1b1a1a", "#1b1a1a", "#e9c46a"],
  };
  const [rim, ink, face] = metal[spec.design];
  s.forEach((k, i) => { const p = L.seals[i]; if (p) seal(g, p[0], p[1], p[2], k, rim, ink, face); });
}

/**
 * The printed front of a Set Card in its set's design. Black 1/1 keeps the
 * layout its shader is built around (drawn by the caller with the old print);
 * Moment keeps its own art.
 */
export function drawSetPrint3(g: Ctx, spec: SetCardArtSpec) {
  const L = LAYOUTS[spec.design] ?? LAYOUTS.pinstripe;
  g.save(); rr(g, 0, 0, W, H, 40); g.clip();
  (DRAW[spec.design] ?? genesis)(g, spec, L);
  seals(g, spec, L);
  g.restore();
}

/** Foil masks for drawSetPrint3: R number, G number soft, B seals + set mark, A frame + name + labels + set foil. */
export function setMasks3(spec: SetCardArtSpec): { width: number; height: number; data: Uint8Array } {
  const L = LAYOUTS[spec.design] ?? LAYOUTS.pinstripe;
  const text = heroText(spec);
  const num = (g: Ctx) => {
    g.fillStyle = "#fff"; g.strokeStyle = "#fff";
    withNumber(g, L, text, () => { if (L.numStroke) { g.lineJoin = "round"; g.lineWidth = L.numStroke + 4; g.strokeText(text, 0, 0); } else g.fillText(text, 0, 0); });
  };
  const r = layer(W, H, num), s = layer(W, H, num, 4);
  const sl = sealsFor3(spec.stamps);
  const b = layer(W, H, (g) => { g.fillStyle = "#fff"; sl.forEach((_, i) => { const p = L.seals[i]; if (p) { g.beginPath(); g.arc(p[0], p[1], p[2], 0, 7); g.fill(); } }); L.mark(g); });
  const al = layer(W, H, (g) => {
    g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.lineWidth = L.frameLine + 2; L.frame(g); g.stroke();
    L.foil?.(g, spec);
    const { last } = splitName(spec.name);
    g.save(); const ns = nameFont(g, L, last); g.font = L.nameFont(ns); g.textAlign = L.nameAlign; g.textBaseline = "alphabetic"; g.fillText(last, L.nameX, L.nameY); g.restore();
    for (const l of L.labels) txt(g, l.t(spec), l.x, l.y, l.font, "#fff", l.align, l.sp, "middle");
  });
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i += 1) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s[i * 4 + 3]!; data[i * 4 + 2] = b[i * 4 + 3]!; data[i * 4 + 3] = al[i * 4 + 3]!; }
  return { width: W, height: H, data };
}

/* ================================================================ BACKS */

interface BackStyle { stock: string; panel: string; ink: string; dim: string; accent: string; rule: string; font: string; head: string }
function backStyle(spec: SetCardArtSpec): BackStyle {
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  const set = validHex(spec.setColor) ?? "#ff7a1a";
  switch (spec.design) {
    case "rings": return { stock: "#f1e7cf", panel: "#f7f0de", ink: "#1a1e30", dim: "#5d5a4e", accent: "#9a7524", rule: "#c9a54e", font: SERIF, head: mix("#0d1630", team, 0.22) };
    case "circuit": return { stock: "#03050a", panel: "#07101d", ink: "#e8fbff", dim: "#7fa6b8", accent: bright(mix(team, "#5ee7ff", 0.15)), rule: a(bright(team), 0.5), font: MONO, head: "#061224" };
    case "monolith": return { stock: "#cfcac1", panel: "#dcd8d0", ink: "#2c2822", dim: "#5f594f", accent: team, rule: "#8d877c", font: BODY, head: "#a39d92" };
    case "halo": return { stock: "#1b1b20", panel: "#222228", ink: "#efe6cf", dim: "#8f8a7b", accent: "#d8b766", rule: "#7a6530", font: BODY, head: "#121216" };
    case "wave": return { stock: "#efe6d2", panel: "#efe6d2", ink: "#1b1a1a", dim: "#5a554c", accent: team, rule: "#1b1a1a", font: BODY, head: team };
    default: return { stock: "#f7f6f2", panel: "#ffffff", ink: "#16171c", dim: "#5a5c66", accent: set, rule: "#d9d9de", font: BODY, head: mix(team, "#000000", 0.25) };
  }
}

const BACK_STATS: Record<"nfl" | "nba", Array<[string, string]>> = {
  nfl: [["pass_yd", "PASS YDS"], ["pass_td", "PASS TD"], ["rush_yd", "RUSH YDS"], ["rush_td", "RUSH TD"], ["rec", "REC"], ["rec_yd", "REC YDS"], ["rec_td", "REC TD"], ["sacks", "SACKS"], ["def_int", "INT"], ["tackles", "TKL"]],
  nba: [["pts", "PTS"], ["reb", "REB"], ["ast", "AST"], ["stl", "STL"], ["blk", "BLK"], ["fg3m", "3PM"]],
};

/** A small BB Sports hologram sticker (printed rainbow foil look). */
function hologram(g: Ctx, x: number, y: number, r: number) {
  g.save(); g.translate(x, y);
  const gr = typeof g.createConicGradient === "function" ? g.createConicGradient(0.6, 0, 0) : null;
  if (gr) { ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff", "#ff9ad5"].forEach((c, i) => gr.addColorStop(i / 5, c)); g.fillStyle = gr; }
  else g.fillStyle = "#c9d6e6";
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 2; for (let k = 0.35; k < 1; k += 0.2) { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); }
  g.fillStyle = "rgba(20,24,40,0.75)"; g.font = `800 ${r * 0.5}px ${BODY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BB", 0, 1);
  g.restore();
}

/** The printed back of a Set Card: card number, the player, the game, the box score, the set. Doesn't give the finish away. */
export function drawSetBack3(g: Ctx, spec: SetCardArtSpec) {
  const S = backStyle(spec);
  const team = validHex(spec.teamColor) ?? "#2f6fd6";
  g.save(); rr(g, 0, 0, W, H, 40); g.clip();
  g.fillStyle = S.stock; g.fillRect(0, 0, W, H);
  // border matches the front's frame shape
  const L = LAYOUTS[spec.design];
  g.save(); L.frame(g); g.clip();
  g.fillStyle = S.panel; g.fillRect(0, 0, W, H);
  if (spec.design === "circuit") { g.strokeStyle = a(S.accent, 0.08); for (let x = 30; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
  if (spec.design === "monolith") { const m = noiseCache.get("marble"); if (m) { g.globalAlpha = 0.55; g.drawImage(m, 0, 0, W, H); g.globalAlpha = 1; } }
  // header band: big card number + the player
  g.fillStyle = S.head; g.fillRect(0, 0, W, 300);
  if (spec.design === "pinstripe") { g.fillStyle = "rgba(255,255,255,0.07)"; for (let x = 40; x < W; x += 16) g.fillRect(x, 0, 2, 300); }
  const onHead = spec.design === "monolith" || spec.design === "wave" ? (spec.design === "wave" ? "#efe6d2" : "#2c2822") : "#ffffff";
  const code = (spec.jersey || "").replace(/\D/g, "") || String(seedOf(spec) % 99 + 1);
  txt(g, code.padStart(2, "0"), 90, 200, `190px ${DISPLAY}`, onHead, "left");
  g.font = `190px ${DISPLAY}`; const hx = Math.min(420, 90 + g.measureText(code.padStart(2, "0")).width + 44);
  const { first, last } = splitName(spec.name);
  txt(g, `${spec.setName.toUpperCase()} · SET ${String(spec.setNumber).padStart(2, "0")}`, hx, 104, `700 22px ${S.font}`, a(onHead, 0.75), "left", "0.3em", "middle");
  g.save(); g.font = `${fit(g, `${first} ${last}`.trim(), (s) => `${s}px ${DISPLAY}`, 84, W - hx - 80, 36)}px ${DISPLAY}`; g.fillStyle = onHead; g.textBaseline = "middle"; g.fillText(`${first} ${last}`.trim(), hx, 170); g.restore();
  txt(g, `${spec.position.toUpperCase()}   ·   ${spec.team.toUpperCase()}   ·   #${code}`, hx, 236, `700 22px ${S.font}`, a(onHead, 0.8), "left", "0.22em", "middle");
  g.fillStyle = S.accent; g.fillRect(0, 300, W, 8);
  // the game
  txt(g, "THE GAME", 90, 370, `800 22px ${S.font}`, S.accent, "left", "0.32em", "middle");
  const { result, score, where } = gameParts(spec.finalScore, spec.opponent);
  txt(g, `${result === "W" ? "WIN" : result === "L" ? "LOSS" : result === "T" ? "TIE" : "FINAL"} ${score}`, 90, 456, `74px ${DISPLAY}`, S.ink, "left");
  txt(g, `${where}   ·   ${shortDate(spec.gameDate)}`, 92, 494, `700 22px ${S.font}`, S.dim, "left", "0.18em", "middle");
  g.fillStyle = S.rule; g.fillRect(90, 520, W - 180, 2);
  // box score table
  const sport = spec.sport === "nba" ? "nba" : "nfl";
  const cols = BACK_STATS[sport].filter(([k]) => typeof spec.statLine[k] === "number" && spec.statLine[k] !== 0).slice(0, 6);
  const shown = cols.length ? cols : BACK_STATS[sport].slice(0, 4);
  const cw = (W - 180) / shown.length;
  g.fillStyle = a(S.accent, 0.12); g.fillRect(90, 548, W - 180, 54);
  shown.forEach(([k, label], i) => {
    const cx = 90 + cw * (i + 0.5);
    txt(g, label, cx, 575, `800 18px ${S.font}`, S.dim, "center", "0.12em", "middle");
    const v = spec.statLine[k] ?? 0;
    txt(g, Number.isInteger(v) ? String(v) : v.toFixed(1), cx, 660, `86px ${DISPLAY}`, S.ink, "center", "0em", "middle");
  });
  g.fillStyle = S.rule; g.fillRect(90, 724, W - 180, 2);
  // a line about the game
  const SAY: Record<string, string> = { "REC YDS": "receiving yards", "REC": "catches", "REC TD": "touchdown catches", "PASS YDS": "passing yards", "PASS TD": "touchdown passes", "RUSH YDS": "rushing yards", "RUSH TD": "rushing touchdowns", PTS: "points", REB: "rebounds", AST: "assists", STL: "steals", BLK: "blocks", "3PM": "threes", SACKS: "sacks", INT: "interceptions", TKL: "tackles" };
  const lead = statPairs(spec.sport, spec.statLine, 2).map((p) => `${p.value} ${SAY[p.label.toUpperCase()] ?? p.label.toLowerCase()}`).join(" and ");
  const opp = where.replace(/^VS\s*/i, "against ").replace(/^AT\s*/i, "at ");
  const won = result === "W" ? " in a win" : result === "L" ? " in a loss" : "";
  const blurb = lead ? `${spec.name} put up ${lead}${opp ? ` ${opp}` : ""}${won}, a ${spec.bbScore.toFixed(1)} BB Score game.` : `${spec.name} turned in a ${spec.bbScore.toFixed(1)} BB Score game.`;
  g.save(); g.font = `500 26px ${S.font}`; g.fillStyle = S.ink; g.textBaseline = "top";
  const lines: string[] = []; let line = "";
  for (const w of blurb.split(" ")) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > W - 180) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, 90, 760 + i * 38));
  g.restore();
  // BB Score and stamps
  txt(g, "BB SCORE", 90, 916, `800 20px ${S.font}`, S.accent, "left", "0.3em", "middle");
  txt(g, spec.bbScore.toFixed(1), 90, 1036, `110px ${DISPLAY}`, S.ink, "left");
  const stamps = spec.stamps.map((s) => STAMPS[s].toUpperCase());
  stamps.slice(0, 3).forEach((s, i) => {
    g.save(); g.font = `800 18px ${S.font}`; spacing(g, "0.14em"); const w = g.measureText(s).width + 34; const x = W - 90 - w, y = 900 + i * 52;
    rr(g, x, y, w, 40, 20); g.strokeStyle = S.accent; g.lineWidth = 2; g.stroke(); g.fillStyle = S.ink; g.textBaseline = "middle"; g.fillText(s, x + 17, y + 21); g.restore();
  });
  g.fillStyle = S.rule; g.fillRect(90, 1060, W - 180, 2);
  // the set block and the sticker
  txt(g, spec.setName.toUpperCase(), 90, 1130, `64px ${DISPLAY}`, S.accent, "left", "0.1em");
  txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}   ·   ${setCode(spec)}`, 92, 1170, `700 20px ${S.font}`, S.dim, "left", "0.24em", "middle");
  hologram(g, W - 160, 1140, 56);
  txt(g, "BB SPORTS · DIGITAL TRADING CARD · NO CASH VALUE", 90, 1232, `600 15px ${S.font}`, S.dim, "left", "0.2em", "middle");
  txt(g, "STATS FROM THE OFFICIAL BOX SCORE · FIXED ODDS PRINTED ON EVERY PACK", 90, 1262, `600 15px ${S.font}`, S.dim, "left", "0.14em", "middle");
  g.fillStyle = team; g.fillRect(90, 1300, 120, 8); g.fillStyle = S.accent; g.fillRect(214, 1300, 60, 8);
  g.restore();
  g.lineWidth = 5; g.strokeStyle = S.accent; L.frame(g); g.stroke();
  grain(g, 0.16, seedOf(spec) + 1, spec.design === "halo" || spec.design === "circuit");
  g.restore();
}

/* ================================================================== PACK */

export const PACK3_W = 1000, PACK3_H = 1600;
const CRIMP_T = 0.065, CRIMP_B = 0.055;

interface PackTheme { base: string[]; ink: string; accent: string; title: (g: Ctx, name: string, y: number) => void; art: (g: Ctx, spec: PackArtSpec) => void }

function mini(g: Ctx, x: number, y: number, w: number, rot: number, face: { bg: string[]; num: string; numCol: string; frame: string }) {
  const h = w * 1.4;
  g.save(); g.translate(x, y); g.rotate(rot);
  g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowBlur = 24; g.shadowOffsetY = 12;
  rr(g, -w / 2, -h / 2, w, h, w * 0.05); g.fillStyle = face.frame; g.fill(); g.shadowColor = "transparent";
  rr(g, -w / 2 + w * 0.05, -h / 2 + w * 0.05, w * 0.9, h - w * 0.1, w * 0.03);
  const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); face.bg.forEach((c, i) => gr.addColorStop(i / Math.max(1, face.bg.length - 1), c)); g.fillStyle = gr; g.fill();
  g.font = `${w * 0.62}px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = face.numCol; g.fillText(face.num, 0, -h * 0.06);
  g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(-w * 0.45, h * 0.26, w * 0.9, h * 0.16);
  g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(-w * 0.32, h * 0.31, w * 0.64, h * 0.03); g.fillRect(-w * 0.22, h * 0.36, w * 0.44, h * 0.02);
  g.restore();
}

const PACK_THEMES: Record<SetDesign, PackTheme> = {
  pinstripe: {
    base: ["#f6f4ef", "#e5e1d8"], ink: "#101116", accent: "#ff7a1a",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `${z}px ${DISPLAY}`, 270, 820, 100); g.font = `${s}px ${DISPLAY}`; spacing(g, "0.02em"); g.fillStyle = "#101116"; g.fillText(name, PACK3_W / 2, y); g.restore(); },
    art: (g, spec) => {
      const set = validHex(spec.setColor) ?? "#ff7a1a";
      g.save(); g.translate(PACK3_W / 2, 700); g.rotate(-0.42);
      for (const [o, w, c] of [[-540, 120, set], [-390, 40, "#101116"], [-320, 14, set], [300, 200, "#101116"], [520, 60, set]] as const) { g.fillStyle = c; g.fillRect(o, -1400, w, 2800); }
      g.restore();
      g.fillStyle = "rgba(0,0,0,0.05)"; for (let x = 20; x < PACK3_W; x += 18) g.fillRect(x, 0, 2, PACK3_H);
      mini(g, 360, 760, 230, -0.2, { bg: ["#1d3d7a", "#0a0f1e"], num: "17", numCol: "#ffffff", frame: "#f6f4ef" });
      mini(g, 640, 760, 230, 0.18, { bg: ["#7a1d1d", "#140808"], num: "8", numCol: "#ffffff", frame: "#f6f4ef" });
      mini(g, 500, 720, 260, 0, { bg: [set, "#120a05"], num: "1", numCol: "#ffffff", frame: "#f6f4ef" });
    },
  },
  rings: {
    base: ["#0f1a33", "#0a1124"], ink: "#f1e7cf", accent: "#d9b45a",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `700 ${z}px ${SERIF}`, 150, 820, 60); g.font = `700 ${s}px ${SERIF}`; spacing(g, "0.18em"); const gr = g.createLinearGradient(0, y - s / 2, 0, y + s / 2); gr.addColorStop(0, "#f7e3a3"); gr.addColorStop(0.5, "#d9b45a"); gr.addColorStop(1, "#8a6a2a"); g.fillStyle = gr; g.fillText(name, PACK3_W / 2 + 10, y); g.restore(); },
    art: (g) => {
      g.save(); g.translate(PACK3_W / 2, 760);
      for (let i = 0; i < 64; i += 1) { g.save(); g.rotate((i / 64) * Math.PI * 2); g.fillStyle = a("#d9b45a", i % 2 ? 0.04 : 0.2); g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -900); g.lineTo(24, -900); g.closePath(); g.fill(); g.restore(); }
      g.strokeStyle = "#d9b45a"; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 268, 0, 7); g.stroke();
      g.restore();
      mini(g, 500, 760, 250, 0, { bg: ["#1a2a52", "#0a1124"], num: "15", numCol: "#e8c66e", frame: "#f1e7cf" });
      const sil = canvas(PACK3_W, PACK3_H); drawSkyline(sil.getContext("2d")!, CITIES["new_york"]!, 0, 1150, PACK3_W, 0.7, "#fff");
      g.drawImage(tinted(sil, "#070c1a"), 0, 0);
    },
  },
  circuit: {
    base: ["#060c18", "#02040a"], ink: "#e8fbff", accent: "#5ee7ff",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `${z}px ${DISPLAY}`, 250, 820, 90); g.font = `${s}px ${DISPLAY}`; spacing(g, "0.06em"); g.lineWidth = 8; g.strokeStyle = "#5ee7ff"; g.shadowColor = "#5ee7ff"; g.shadowBlur = 30; g.strokeText(name, PACK3_W / 2, y); g.lineWidth = 3; g.strokeStyle = "#f2feff"; g.shadowBlur = 6; g.strokeText(name, PACK3_W / 2, y); g.restore(); },
    art: (g) => {
      const r = rand(31); g.save(); g.lineCap = "round";
      for (let i = 0; i < 30; i += 1) { let x = Math.round(r() * 24) * 42, y = 300 + Math.round(r() * 26) * 42; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k += 1) { if (r() < 0.5) x += (r() < 0.5 ? -1 : 1) * 84; else y += (r() < 0.5 ? -1 : 1) * 84; g.lineTo(x, y); } g.strokeStyle = "rgba(94,231,255,0.65)"; g.lineWidth = 3; g.shadowColor = "#5ee7ff"; g.shadowBlur = 10; g.stroke(); }
      g.restore();
      g.save(); g.translate(PACK3_W / 2, 760); g.font = `520px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 14; g.strokeStyle = "#ff4fd8"; g.shadowColor = "#ff4fd8"; g.shadowBlur = 40; g.strokeText("03", 0, 0); g.lineWidth = 4; g.strokeStyle = "#fff"; g.shadowBlur = 6; g.strokeText("03", 0, 0); g.restore();
      g.fillStyle = "rgba(0,0,0,0.25)"; for (let y = 0; y < PACK3_H; y += 5) g.fillRect(0, y, PACK3_W, 2);
    },
  },
  monolith: {
    base: ["#cfcac1", "#a9a398"], ink: "#2c2822", accent: "#4a453c",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `${z}px ${DISPLAY}`, 230, 820, 90); g.font = `${s}px ${DISPLAY}`; spacing(g, "0.14em"); g.fillStyle = "rgba(255,255,255,0.8)"; g.fillText(name, PACK3_W / 2 + 14, y + 4); g.fillStyle = "#3c3830"; g.fillText(name, PACK3_W / 2 + 10, y); g.restore(); },
    art: (g) => {
      const m = noiseCache.get("marble"); if (m) { g.globalAlpha = 0.9; g.drawImage(m, 0, 0, PACK3_W, PACK3_H); g.globalAlpha = 1; }
      g.save(); g.translate(PACK3_W / 2, 780); g.font = `620px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "rgba(255,255,255,0.75)"; g.fillText("04", 6, 9); g.fillStyle = "#8d877c"; g.fillText("04", 0, 0); g.restore();
    },
  },
  halo: {
    base: ["#26262c", "#151519"], ink: "#efe6cf", accent: "#d8b766",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `500 ${z}px ${BODY}`, 110, 820, 50); g.font = `500 ${s}px ${BODY}`; spacing(g, "0.5em"); g.fillStyle = "#d8b766"; g.fillText(name, PACK3_W / 2 + 26, y); g.restore(); },
    art: (g) => {
      g.save(); const gr = g.createLinearGradient(250, 520, 750, 1020); gr.addColorStop(0, "#f6e2a6"); gr.addColorStop(0.5, "#8a6a26"); gr.addColorStop(1, "#f6e2a6"); g.strokeStyle = gr; g.lineWidth = 12; g.shadowColor = "rgba(216,183,102,0.6)"; g.shadowBlur = 30; g.beginPath(); g.arc(PACK3_W / 2, 770, 250, 0, 7); g.stroke(); g.restore();
      g.save(); g.font = `300px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; const gr2 = g.createLinearGradient(0, 640, 0, 900); gr2.addColorStop(0, "#fff4cc"); gr2.addColorStop(1, "#9c7a2c"); g.fillStyle = gr2; g.fillText("05", PACK3_W / 2, 780); g.restore();
    },
  },
  wave: {
    base: ["#efe6d2", "#e6dcc6"], ink: "#1b1a1a", accent: "#c8102e",
    title: (g, name, y) => { g.save(); g.textAlign = "center"; g.textBaseline = "middle"; const s = fit(g, name, (z) => `${z}px ${DISPLAY}`, 300, 840, 100); g.font = `${s}px ${DISPLAY}`; g.globalCompositeOperation = "multiply"; g.fillStyle = "#c8102e"; g.fillText(name, PACK3_W / 2 + 9, y + 7); g.fillStyle = "#1b1a1a"; g.fillText(name, PACK3_W / 2, y); g.restore(); },
    art: (g) => {
      g.save(); g.globalCompositeOperation = "multiply";
      for (let y = 300; y < 1200; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < PACK3_W; x += 16) { const rr2 = 6.5 * Math.pow(1 - (y - 300) / 950, 1.3); if (rr2 < 0.6) continue; g.fillStyle = "#2a4a8a"; g.beginPath(); g.arc(x, y, rr2, 0, 7); g.fill(); }
      g.fillStyle = "#c8102e"; g.beginPath(); g.arc(680, 640, 200, 0, 7); g.fill();
      g.lineCap = "round"; for (let i = 0; i < 14; i += 1) { const y = 1000 + i * 14; g.strokeStyle = i % 3 === 0 ? "#1b1a1a" : "#2a4a8a"; g.lineWidth = i % 3 === 0 ? 5 : 3; g.beginPath(); for (let x = -20; x <= PACK3_W + 20; x += 8) { const yy = y + Math.sin((x + i * 41) / 40) * 6; if (x === -20) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      g.restore();
    },
  },
};

/** A barcode block for the back panel look. */
function barcode(g: Ctx, x: number, y: number, w: number, h: number, ink: string) {
  const r = rand(77); let cx = x; g.fillStyle = ink;
  while (cx < x + w) { const bw = 2 + Math.floor(r() * 4); if (r() > 0.35) g.fillRect(cx, y, bw, h); cx += bw + 1 + Math.floor(r() * 3); }
}

/** The pack wrapper: the set's own design, a fan of sample cards, what's inside and the odds. */
/** `foil`: for the pack made of real foil, whose sides curve away: the name is kept clear of them, and small print clear of the stripes. */
export function drawPackPrint3(g: Ctx, spec: PackArtSpec, foil = false) {
  const T = PACK_THEMES[spec.design] ?? PACK_THEMES.pinstripe;
  const set = validHex(spec.setColor) ?? T.accent;
  if (spec.design === "monolith") noiseCanvas("marble", 250, 350, (x, y, f) => { const n = f(x * 0.018, y * 0.018); const v = Math.abs(Math.sin((x * 0.03 + y * 0.012 + n * 6.5) * 1.6)); const vein = Math.pow(1 - v, 14); const base = 196 + (f(x * 0.07, y * 0.07) - 0.5) * 38; const c = base - vein * 120; return [c, c - 2, c - 6, 255]; });
  g.save();
  let gr = g.createLinearGradient(0, 0, 0, PACK3_H); T.base.forEach((c, i) => gr.addColorStop(i / Math.max(1, T.base.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, PACK3_W, PACK3_H);
  T.art(g, spec);
  // BB Sports mark, top
  g.save(); g.translate(PACK3_W / 2, 220); g.fillStyle = T.ink; g.beginPath(); g.moveTo(0, -56); g.lineTo(62, 0); g.lineTo(0, 56); g.lineTo(-62, 0); g.closePath(); g.fill();
  g.fillStyle = T.base[0]!; g.font = `800 40px ${BODY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BB", 0, 2); g.restore();
  txt(g, "BB SPORTS", PACK3_W / 2, 310, `800 30px ${BODY}`, T.ink, "center", "0.5em", "middle");
  // title
  if (foil) {
    if (spec.design === "pinstripe") { g.save(); g.fillStyle = T.base[T.base.length - 1]!; g.beginPath(); g.moveTo(0, 1020); g.lineTo(PACK3_W, 1020); g.lineTo(PACK3_W, PACK3_H); g.lineTo(0, PACK3_H); g.closePath(); g.fill(); g.fillStyle = set; g.fillRect(0, 1008, PACK3_W, 12); g.fillStyle = T.ink; g.fillRect(0, 996, PACK3_W, 6); g.restore(); }
    const k = ({ rings: 0.76, halo: 0.70, monolith: 0.86, circuit: 0.92 } as Record<string, number>)[spec.design] ?? 0.94;
    g.save(); g.translate(PACK3_W / 2, 1170); g.scale(k, k); g.translate(-PACK3_W / 2, -1170); T.title(g, spec.setName.toUpperCase(), 1170); g.restore();
  } else T.title(g, spec.setName.toUpperCase(), 1170);
  txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}   ·   SERIES ONE`, PACK3_W / 2, 1262, `700 26px ${BODY}`, T.ink, "center", "0.4em", "middle");
  // kind ribbon
  const kind = (spec.kind ? PACK_KIND_LABEL[spec.kind] : spec.sport.toUpperCase()).toUpperCase();
  g.save(); g.fillStyle = set; g.beginPath(); g.moveTo(120, 1306); g.lineTo(PACK3_W - 120, 1306); g.lineTo(PACK3_W - 150, 1346); g.lineTo(PACK3_W - 120, 1386); g.lineTo(120, 1386); g.lineTo(150, 1346); g.closePath(); g.fill();
  g.font = `60px ${DISPLAY}`; spacing(g, "0.14em"); g.fillStyle = lum(set) > 0.6 ? "#101116" : "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(kind, PACK3_W / 2 + 4, 1348); g.restore();
  txt(g, "3 SET CARDS  +  1 MULTIPLIER", PACK3_W / 2, 1424, `800 24px ${BODY}`, T.ink, "center", "0.2em", "middle");
  const odds = `APEX 1:${Math.round(1 / FINISH_ODDS.super)} CARDS   ·   GOLD 1:${Math.round(1 / FINISH_ODDS.goldfoil)}   ·   ODDS ON BACK`;
  const os = fit(g, odds, (s) => `600 ${s}px ${BODY}`, 18, 780, 10);
  txt(g, odds, PACK3_W / 2, 1462, `600 ${os}px ${BODY}`, a(T.ink, 0.7), "center", "0.14em", "middle");
  barcode(g, 80, 1386, 110, 46, a(T.ink, 0.8));
  // crimp seals: foil bands with heat-seal ridges
  const band = (y0: number, h: number, top: boolean) => {
    gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, "#8d96a4"); gr.addColorStop(0.45, "#f3f6fa"); gr.addColorStop(1, "#7d8796"); g.fillStyle = gr; g.fillRect(0, y0, PACK3_W, h);
    g.fillStyle = "rgba(0,0,0,0.16)"; for (let x = 0; x < PACK3_W; x += 9) g.fillRect(x, y0, 3, h);
    g.fillStyle = "rgba(255,255,255,0.35)"; for (let x = 4; x < PACK3_W; x += 9) g.fillRect(x, y0, 1.5, h);
    g.fillStyle = set; g.fillRect(0, top ? y0 + h - 7 : y0, PACK3_W, 7);
  };
  band(0, PACK3_H * CRIMP_T, true);
  band(PACK3_H * (1 - CRIMP_B), PACK3_H * CRIMP_B, false);
  // tear notch
  g.fillStyle = "#14161c"; g.beginPath(); g.moveTo(PACK3_W - 70, PACK3_H * CRIMP_T); g.lineTo(PACK3_W - 52, PACK3_H * CRIMP_T + 22); g.lineTo(PACK3_W - 34, PACK3_H * CRIMP_T); g.closePath(); g.fill();
  txt(g, "TEAR HERE ▸", PACK3_W - 90, PACK3_H * CRIMP_T + 30, `800 15px ${BODY}`, a(T.ink, 0.65), "right", "0.24em", "middle");
  g.restore();
}

/** Pack masks: R/G the set title (embossed), A the crimp bands. Same layout as drawPackPrint3. */
export function packMasks3(spec: PackArtSpec): { width: number; height: number; data: Uint8Array } {
  const w = 500, h = 800, k = w / PACK3_W;
  const T = PACK_THEMES[spec.design] ?? PACK_THEMES.pinstripe;
  const title = (g: Ctx) => { g.save(); g.scale(k, k); const c = canvas(PACK3_W, PACK3_H); const cg = c.getContext("2d")!; T.title(cg, spec.setName.toUpperCase(), 1170); g.drawImage(tinted(c, "#fff"), 0, 0); g.restore(); };
  const r = layer(w, h, title), s = layer(w, h, title, 2);
  const al = layer(w, h, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h * CRIMP_T); g.fillRect(0, h * (1 - CRIMP_B), w, h * CRIMP_B); });
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i += 1) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s[i * 4 + 3]!; data[i * 4 + 2] = 0; data[i * 4 + 3] = al[i * 4 + 3]!; }
  return { width: w, height: h, data };
}

/* =================================================================== BOX */

export const BOX3_W = 1000, BOX3_H = 640, BOX3_D = 700;
export type BoxFace3 = "front" | "back" | "side" | "lid" | "inside";
export interface BoxArtSpec3 extends PackArtSpec { size: number; hitLabel: string; kindLabel?: string | undefined }

/** One face of the display box, in the set's design. */
export function drawBoxFace3(g: Ctx, spec: BoxArtSpec3, face: BoxFace3) {
  const T = PACK_THEMES[spec.design] ?? PACK_THEMES.pinstripe;
  const set = validHex(spec.setColor) ?? T.accent;
  const w = face === "side" ? BOX3_D : BOX3_W, h = face === "lid" || face === "inside" ? BOX3_D : BOX3_H;
  g.save();
  if (face === "inside") {
    g.fillStyle = "#0e0f13"; g.fillRect(0, 0, w, h);
    g.strokeStyle = a(set, 0.4); g.lineWidth = 3; for (let x = 60; x < w; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.restore(); return;
  }
  // stock: the pack's palette
  let gr = g.createLinearGradient(0, 0, 0, h); T.base.forEach((c, i) => gr.addColorStop(i / Math.max(1, T.base.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // borrow the pack art, scaled into the face
  const art = canvas(PACK3_W, PACK3_H); const ag = art.getContext("2d")!;
  T.art(ag, spec);
  if (face === "front" || face === "lid") {
    g.save(); g.globalAlpha = face === "lid" ? 0.35 : 0.95; g.drawImage(art, 0, PACK3_H * 0.25, PACK3_W, PACK3_H * 0.55, face === "lid" ? 0 : w * 0.38, face === "lid" ? h * 0.05 : 0, face === "lid" ? w : w * 0.62, face === "lid" ? h * 0.9 : h); g.restore();
    // left panel
    gr = g.createLinearGradient(0, 0, w * 0.6, 0); gr.addColorStop(0, T.base[0]!); gr.addColorStop(0.75, a(T.base[0]!, 0.92)); gr.addColorStop(1, a(T.base[0]!, 0)); g.fillStyle = gr; g.fillRect(0, 0, w * 0.6, h);
    const name = spec.setName.toUpperCase();
    if (face === "front") {
      txt(g, "BB SPORTS  ·  HOBBY BOX", 56, 74, `800 26px ${BODY}`, T.ink, "left", "0.34em", "middle");
      const c2 = canvas(PACK3_W, PACK3_H); T.title(c2.getContext("2d")!, name, 800);
      g.drawImage(c2, 0, 800 - 160, PACK3_W, 320, 24, 116, 580, 186);
      txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}   ·   ${(spec.kindLabel ?? (spec.kind ? PACK_KIND_LABEL[spec.kind] : spec.sport)).toUpperCase()}`, 58, 340, `700 24px ${BODY}`, T.ink, "left", "0.3em", "middle");
      g.save(); g.font = `150px ${DISPLAY}`; g.fillStyle = T.ink; g.fillText(String(spec.size), 54, 520); const nw = g.measureText(String(spec.size)).width; g.restore();
      txt(g, "PACKS", 74 + nw, 470, `56px ${DISPLAY}`, T.ink, "left", "0.1em");
      txt(g, "3 SET CARDS + 1 MULTIPLIER EACH", 76 + nw, 506, `700 18px ${BODY}`, a(T.ink, 0.7), "left", "0.14em");
      // hit badge
      g.save(); g.translate(w - 150, h - 150); g.rotate(0.12);
      g.beginPath(); for (let i = 0; i < 40; i += 1) { const an = (i / 40) * Math.PI * 2; const rad = i % 2 ? 110 : 98; g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); } g.closePath();
      gr = g.createRadialGradient(-30, -30, 10, 0, 0, 110); gr.addColorStop(0, "#fff6d6"); gr.addColorStop(0.6, "#e2b84e"); gr.addColorStop(1, "#8a6420"); g.fillStyle = gr; g.fill();
      g.strokeStyle = "rgba(60,40,10,0.6)"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.stroke();
      g.fillStyle = "#2a1c06"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 18px ${BODY}`; spacing(g, "0.2em"); g.fillText("BOX HIT", 0, -36);
      g.font = `70px ${DISPLAY}`; spacing(g, "0em"); g.fillText("1", 0, 6);
      const hl = spec.hitLabel.toUpperCase(); fit(g, hl, (s) => `800 ${s}px ${BODY}`, 18, 140, 9); g.fillText(hl, 0, 48);
      g.restore();
    } else {
      const c2 = canvas(PACK3_W, PACK3_H); T.title(c2.getContext("2d")!, name, 800);
      g.drawImage(c2, 0, 800 - 160, PACK3_W, 320, 60, h * 0.32, w - 120, h * 0.36);
      txt(g, "BB SPORTS", w / 2, h * 0.2, `800 30px ${BODY}`, T.ink, "center", "0.6em", "middle");
      txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}  ·  ${spec.size} PACKS  ·  PULL TO OPEN`, w / 2, h * 0.8, `700 22px ${BODY}`, T.ink, "center", "0.3em", "middle");
    }
  } else if (face === "side") {
    g.save(); g.globalAlpha = 0.28; g.drawImage(art, 0, PACK3_H * 0.3, PACK3_W, PACK3_H * 0.45, 0, 0, w, h); g.restore();
    g.save(); spacing(g, "0.04em"); const ss = fit(g, spec.setName.toUpperCase(), (s) => `${s}px ${DISPLAY}`, 170, w - 140, 60); g.restore();
    txt(g, spec.setName.toUpperCase(), w / 2, h * 0.45, `${ss}px ${DISPLAY}`, T.ink, "center", "0.04em", "middle");
    txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}  ·  BB SPORTS`, w / 2, h * 0.62, `700 22px ${BODY}`, a(T.ink, 0.8), "center", "0.4em", "middle");
    g.fillStyle = set; g.fillRect(0, h - 24, w, 24);
  } else {
    // back: the odds, printed
    txt(g, "ODDS PER CARD", 60, 70, `800 24px ${BODY}`, T.ink, "left", "0.3em", "middle");
    const rows: Array<[string, number]> = [["Chrome", FINISH_ODDS.holo], ["Prism", FINISH_ODDS.refractor], ["Etch /250", FINISH_ODDS.ice], ["Stained Glass /150", FINISH_ODDS.glass], ["Nebula /99", FINISH_ODDS.nebula], ["Gold /50", FINISH_ODDS.goldfoil], ["Molten /25", FINISH_ODDS.molten], ["Apex /10", FINISH_ODDS.super], ["Black 1/1", FINISH_ODDS.black]];
    rows.forEach(([n, p], i) => { const y = 116 + i * 46; txt(g, n.toUpperCase(), 60, y, `700 22px ${BODY}`, T.ink, "left", "0.14em", "middle"); txt(g, `1 : ${Math.round(1 / p).toLocaleString()}`, w - 60, y, `700 22px ${BODY}`, T.ink, "right", "0.1em", "middle"); g.fillStyle = a(T.ink, 0.15); g.fillRect(60, y + 22, w - 120, 1.5); });
    barcode(g, w - 260, h - 96, 200, 52, T.ink);
    txt(g, "BB SPORTS · DIGITAL COLLECTIBLES · NO CASH VALUE", 60, h - 50, `700 16px ${BODY}`, a(T.ink, 0.6), "left", "0.2em", "middle");
  }
  // edge trim
  g.fillStyle = set; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
  g.restore();
}

/** The back of a card that isn't a player's game (the Multiplier): the set's back with its own header and a how-it-works block. */
export interface PlainBack { big: string; title: string; sub: string; lines: string[] }
export function drawPlainBack3(g: Ctx, spec: SetCardArtSpec, info: PlainBack) {
  const S = backStyle(spec);
  const L = LAYOUTS[spec.design];
  g.save(); rr(g, 0, 0, W, H, 40); g.clip();
  g.fillStyle = S.stock; g.fillRect(0, 0, W, H);
  g.save(); L.frame(g); g.clip();
  g.fillStyle = S.panel; g.fillRect(0, 0, W, H);
  if (spec.design === "circuit") { g.strokeStyle = a(S.accent, 0.08); for (let x = 30; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } }
  if (spec.design === "monolith") { const m = noiseCache.get("marble"); if (m) { g.globalAlpha = 0.55; g.drawImage(m, 0, 0, W, H); g.globalAlpha = 1; } }
  g.fillStyle = S.head; g.fillRect(0, 0, W, 300);
  if (spec.design === "pinstripe") { g.fillStyle = "rgba(255,255,255,0.07)"; for (let x = 40; x < W; x += 16) g.fillRect(x, 0, 2, 300); }
  const onHead = spec.design === "monolith" ? "#2c2822" : spec.design === "wave" ? "#efe6d2" : "#ffffff";
  g.save(); g.font = `${fit(g, info.big, (s) => `${s}px ${DISPLAY}`, 190, 300, 80)}px ${DISPLAY}`; g.fillStyle = onHead; g.textBaseline = "alphabetic"; g.fillText(info.big, 90, 200); const bw = g.measureText(info.big).width; g.restore();
  const hx = Math.min(460, 90 + bw + 44);
  txt(g, `${spec.setName.toUpperCase()} · SET ${String(spec.setNumber).padStart(2, "0")}`, hx, 104, `700 22px ${S.font}`, a(onHead, 0.75), "left", "0.3em", "middle");
  g.save(); g.font = `${fit(g, info.title.toUpperCase(), (s) => `${s}px ${DISPLAY}`, 84, W - hx - 80, 36)}px ${DISPLAY}`; g.fillStyle = onHead; g.textBaseline = "middle"; g.fillText(info.title.toUpperCase(), hx, 170); g.restore();
  txt(g, info.sub.toUpperCase(), hx, 236, `700 22px ${S.font}`, a(onHead, 0.8), "left", "0.22em", "middle");
  g.fillStyle = S.accent; g.fillRect(0, 300, W, 8);
  txt(g, "HOW IT WORKS", 90, 380, `800 22px ${S.font}`, S.accent, "left", "0.32em", "middle");
  g.save(); g.font = `500 30px ${S.font}`; g.fillStyle = S.ink; g.textBaseline = "top";
  let y = 420;
  for (const para of info.lines) {
    let line = "";
    for (const w of para.split(" ")) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > W - 180) { g.fillText(line, 90, y); y += 42; line = w; } else line = t; }
    if (line) { g.fillText(line, 90, y); y += 42; }
    y += 22;
  }
  g.restore();
  g.fillStyle = S.rule; g.fillRect(90, 1060, W - 180, 2);
  txt(g, spec.setName.toUpperCase(), 90, 1130, `64px ${DISPLAY}`, S.accent, "left", "0.1em");
  txt(g, `SET ${String(spec.setNumber).padStart(2, "0")}   ·   ${info.title.toUpperCase()}`, 92, 1170, `700 20px ${S.font}`, S.dim, "left", "0.24em", "middle");
  hologram(g, W - 160, 1140, 56);
  txt(g, "BB SPORTS · DIGITAL TRADING CARD · NO CASH VALUE", 90, 1232, `600 15px ${S.font}`, S.dim, "left", "0.2em", "middle");
  g.restore();
  g.lineWidth = 5; g.strokeStyle = S.accent; L.frame(g); g.stroke();
  grain(g, 0.16, seedOf(spec) + 2, spec.design === "halo" || spec.design === "circuit");
  g.restore();
}
