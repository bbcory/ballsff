/**
 * Card types (inserts) — the printed layer for City Lights, Boom, Milestone,
 * Rookie, Duo and Holiday cards. Like card-print.ts: plain 2D canvas with fixed
 * colors, plus masks (R hero glyph, G soft hero, B accents, A frame + lettering)
 * for the GPU pass in card-gl.ts. The finish is drawn on top by the GPU.
 */
import type { SetCardArtSpec } from "./card-art";
import { FINISH_LABEL } from "./packs";
import { skylineFor, drawSkyline, skylineBuildings } from "./skylines";
import { statPairs, gameParts } from "./card-print";

const W = 1000, H = 1400;
const D = "'Bebas Neue', Impact, sans-serif";
const B = "'Barlow', 'Inter', system-ui, sans-serif";
const C = "'Barlow Condensed', 'Barlow', sans-serif";
const COMIC = "'Bangers', 'Bebas Neue', Impact, sans-serif";
type Ctx = CanvasRenderingContext2D;
export type Tex = { width: number; height: number; data: Uint8Array };

export function canvas(w = W, h = H) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function ls(g: Ctx, v: string) { (g as any).letterSpacing = v; }
function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function hex(c: string) { const n = parseInt(c.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function A(c: string, a: number) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }
function txt(g: Ctx, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "center", sp = "0em", shadow = true) {
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = "alphabetic"; ls(g, sp);
  if (shadow) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillText(t, x, y + 2); }
  g.fillStyle = color; g.fillText(t, x, y); g.restore();
}
function fitFont(g: Ctx, t: string, font: (s: number) => string, start: number, max: number, min = 30) { let s = start; g.font = font(s); while (s > min && g.measureText(t).width > max) { s -= 2; g.font = font(s); } return s; }
function seeded(seed: number) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function layer(draw: (g: Ctx) => void, blur = 0): Uint8ClampedArray { const c = canvas(); const g = c.getContext("2d")!; if (blur) g.filter = `blur(${blur}px)`; draw(g); return g.getImageData(0, 0, W, H).data; }
function pack(r: Uint8ClampedArray, s: Uint8ClampedArray, b: Uint8ClampedArray, a: Uint8ClampedArray): Tex {
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = r[i * 4 + 3]!; data[i * 4 + 1] = s[i * 4 + 3]!; data[i * 4 + 2] = b[i * 4 + 3]!; data[i * 4 + 3] = a[i * 4 + 3]!; }
  return { width: W, height: H, data };
}
function frame(g: Ctx, col = "#fff", lw = 8) { g.strokeStyle = col; g.lineWidth = lw; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke(); g.lineWidth = 2; rr(g, 28, 28, W - 56, H - 56, 24); g.stroke(); }
function plateBottom(g: Ctx, from = 1040, alpha = 0.92) {
  const gr = g.createLinearGradient(0, from, 0, H); gr.addColorStop(0, "rgba(6,7,12,0)"); gr.addColorStop(0.3, `rgba(6,7,12,${alpha})`); gr.addColorStop(1, "rgba(6,7,12,.98)"); g.fillStyle = gr; g.fillRect(0, from, W, H - from);
}
function split(name: string) { const p = name.trim().split(/\s+/); return { first: p.length > 1 ? p.slice(0, -1).join(" ") : "", last: p[p.length - 1] ?? name }; }
function nameBlock(g: Ctx, name: string, y: number, color = "#f6efe0", accent = "#e7c778", size = 92) {
  const { first, last } = split(name);
  if (first) txt(g, first.toUpperCase(), W / 2, y - 64, `500 26px ${B}`, "rgba(246,239,224,.82)", "center", "0.45em");
  const s = fitFont(g, last.toUpperCase(), (z) => `${z}px ${D}`, size, W - 170, 44);
  g.save(); g.font = `${s}px ${D}`; ls(g, "0.05em"); g.textAlign = "center"; g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 14; g.shadowOffsetY = 3; g.fillStyle = color; g.fillText(last.toUpperCase(), W / 2 + 3, y); g.restore();
  g.fillStyle = A(accent, 0.6); g.fillRect(W / 2 - 160, y + 24, 320, 1);
  return s;
}
function nameMask(g: Ctx, name: string, y: number, size = 92) {
  const { last } = split(name); const s = fitFont(g, last.toUpperCase(), (z) => `${z}px ${D}`, size, W - 170, 44);
  g.font = `${s}px ${D}`; ls(g, "0.05em"); g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText(last.toUpperCase(), W / 2 + 3, y);
}
function statRow(g: Ctx, pairs: Array<[string, string]>, y: number, color: string) {
  const n = pairs.length, span = W - 220, step = span / n;
  pairs.forEach(([v, l], i) => {
    const x = 110 + step * (i + 0.5);
    txt(g, v, x, y, `64px ${D}`, "#ffffff", "center", "0.02em");
    txt(g, l, x, y + 30, `700 17px ${B}`, color, "center", "0.24em", false);
    if (i) { g.fillStyle = "rgba(246,239,224,.18)"; g.fillRect(110 + step * i, y - 50, 1, 80); }
  });
}
function topPlate(g: Ctx, left: string, sub: string, right: string, rsub: string, accent: string) {
  g.fillStyle = "rgba(8,10,18,.55)"; g.fillRect(0, 0, W, 150);
  txt(g, left, 70, 70, `700 22px ${B}`, "#f6efe0", "left", "0.32em"); txt(g, sub, 70, 100, `500 14px ${B}`, "rgba(246,239,224,.7)", "left", "0.3em");
  txt(g, right, W - 70, 70, `700 22px ${B}`, accent, "right", "0.32em"); txt(g, rsub, W - 70, 100, `500 14px ${B}`, "rgba(246,239,224,.65)", "right", "0.24em");
}
function topMask(g: Ctx, left: string, right: string) { g.font = `700 22px ${B}`; ls(g, "0.32em"); g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText(left, 70, 70); g.textAlign = "right"; g.fillText(right, W - 70, 70); }

/* ------------------------------------------------------------ card types */

export interface TypeSpec {
  name: string; team: string; sport: "nba" | "nfl"; jersey: string; teamColor: string; teamColor2: string;
  opponent: string; date: string; score: string; stats: Array<[string, string]>; position: string; serial?: string;
  name2?: string; jersey2?: string; stats2?: Array<[string, string]>; headline?: string; big?: string; bigLabel?: string;
}

/** City Lights: the player's city at night, his number as a rooftop neon sign. */
export function cityLights(s: TypeSpec) {
  const sk = skylineFor(s.sport, s.team); const yH = 960;
  const neon = s.teamColor, neon2 = "#ff4fd8";
  const c = canvas(); const g = c.getContext("2d")!;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, 0, yH); gr.addColorStop(0, "#03040c"); gr.addColorStop(0.45, "#0b0f2c"); gr.addColorStop(0.8, "#2a1640"); gr.addColorStop(1, "#4a1f4a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // city glow on the clouds
  gr = g.createRadialGradient(W / 2, yH, 10, W / 2, yH, 700); gr.addColorStop(0, "rgba(255,120,200,.35)"); gr.addColorStop(0.5, "rgba(120,80,220,.12)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(3); for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; const x = r() * W, y = r() * 600; g.fillRect(x, y, r() < 0.1 ? 2 : 1, r() < 0.1 ? 2 : 1); }
  // moon
  g.save(); g.shadowColor = "rgba(220,230,255,.8)"; g.shadowBlur = 60; g.fillStyle = "#e9eefc"; g.beginPath(); g.arc(790, 250, 46, 0, 7); g.fill(); g.restore();
  g.fillStyle = "rgba(10,14,40,.35)"; g.beginPath(); g.arc(772, 240, 12, 0, 7); g.arc(808, 268, 8, 0, 7); g.fill();
  // three depths of skyline
  drawSkyline(g, sk, -200, yH - 40, 1400, 0.9, "#1a1838", { color: "rgba(255,180,230,.35)", density: 4 });
  drawSkyline(g, sk, -60, yH, 1120, 1.45, "#0c0b1e", { color: "rgba(255,214,150,.75)", density: 9 });
  // rooftop + sign frame
  g.fillStyle = "#07060f"; g.fillRect(250, 620, 500, 22); for (const x of [300, 420, 580, 700]) g.fillRect(x, 640, 8, yH - 640);
  g.strokeStyle = "#07060f"; g.lineWidth = 5; g.beginPath(); for (let x = 300; x < 700; x += 60) { g.moveTo(x, 640); g.lineTo(x + 60, 720); g.moveTo(x + 60, 640); g.lineTo(x, 720); } g.stroke();
  // neon number (tube, drawn bright; the shader adds the glow + flicker)
  g.save(); g.font = `430px ${D}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = neon; g.shadowBlur = 50; g.lineWidth = 16; g.strokeStyle = A(neon, 0.9); g.strokeText(s.jersey, W / 2, 430);
  g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = "#ffffff"; g.strokeText(s.jersey, W / 2, 430); g.restore();
  // marquee: city name in pink neon script-caps
  g.save(); g.font = `700 34px ${B}`; ls(g, "0.5em"); g.textAlign = "center"; g.shadowColor = neon2; g.shadowBlur = 22; g.fillStyle = "#ffd6f5"; g.fillText(sk.city.toUpperCase(), W / 2 + 8, 690); g.restore();
  // wet street
  gr = g.createLinearGradient(0, yH, 0, H); gr.addColorStop(0, "#1a0f24"); gr.addColorStop(1, "#05050a"); g.fillStyle = gr; g.fillRect(0, yH, W, H - yH);
  g.save(); g.globalAlpha = 0.28; g.translate(0, yH * 2); g.scale(1, -1); drawSkyline(g, sk, -60, yH, 1120, 1.45, "#120f26", { color: "rgba(255,214,150,.9)", density: 9 }); g.restore();
  g.strokeStyle = "rgba(255,210,120,.35)"; g.lineWidth = 3; g.setLineDash([40, 30]); g.beginPath(); g.moveTo(W / 2, yH + 20); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
  plateBottom(g, 1060, 0.75);
  topPlate(g, "BB SPORTS", "CITY LIGHTS · INSERT", "CITY LIGHTS", s.serial ?? "", neon2);
  nameBlock(g, s.name, 1200, "#ffffff", neon2);
  txt(g, s.stats.map(([v, l]) => `${v} ${l}`).join("   ·   "), W / 2, 1268, `600 24px ${C}`, "#ffd6f5", "center", "0.16em");
  txt(g, `${s.score}   ·   ${s.date}`, W / 2, 1310, `500 15px ${B}`, "rgba(246,239,224,.72)", "center", "0.22em");
  g.strokeStyle = "rgba(255,190,240,.8)"; g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.restore();
  const tube = (gg: Ctx, w: number) => { gg.font = `430px ${D}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.lineWidth = w; gg.strokeStyle = "#fff"; gg.strokeText(s.jersey, W / 2, 430); };
  const R = layer((gg) => tube(gg, 14)), S = layer((gg) => tube(gg, 30), 22);
  const Bm = layer((gg) => { const wr = seeded(sk.seed * 7 + 3); const bs = skylineBuildings(sk); gg.fillStyle = "#fff"; for (let i = 0; i < 520; i++) { const b = bs[Math.floor(wr() * bs.length)]!; const sx = 1120 / 1000; const x = -60 + b.x * sx - (b.w * 1.45) / 2 + wr() * b.w * 1.45 * 0.9; const y = yH - wr() * b.h * 1.45 * 0.8; if (y < yH - 6) gg.fillRect(x, y, 3, 4); } gg.font = `700 34px ${B}`; ls(gg, "0.5em"); gg.textAlign = "center"; gg.fillText(sk.city.toUpperCase(), W / 2 + 8, 690); });
  const Am = layer((gg) => { frame(gg); nameMask(gg, s.name, 1200); topMask(gg, "BB SPORTS", "CITY LIGHTS"); });
  return { print: c, masks: pack(R, S, Bm, Am) };
}

/** Boom: a comic-book blast for monster stat lines. */
export function boom(s: TypeSpec) {
  const c = canvas(); const g = c.getContext("2d")!;
  const cx = W / 2, cy = 560;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  g.fillStyle = "#ffd21f"; g.fillRect(0, 0, W, H);
  // radial action rays alternating red/orange
  for (let i = 0; i < 48; i++) { const a0 = (i / 48) * Math.PI * 2, a1 = ((i + 0.5) / 48) * Math.PI * 2; g.fillStyle = i % 2 ? "#ff3b1f" : "#ff7a1a"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * 1600, cy + Math.sin(a0) * 1600); g.lineTo(cx + Math.cos(a1) * 1600, cy + Math.sin(a1) * 1600); g.closePath(); g.fill(); }
  // halftone dots, bigger toward the edges
  g.fillStyle = "rgba(120,0,40,.28)"; for (let y = 0; y < H; y += 18) for (let x = (y / 18) % 2 ? 9 : 0; x < W; x += 18) { const d = Math.hypot(x - cx, y - cy) / 900; const r = Math.min(8, 1 + d * 7); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // speed lines
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3; const r = seeded(9); for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, r0 = 380 + r() * 120, r1 = r0 + 120 + r() * 300; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke(); }
  // starburst
  const star = (gg: Ctx, k = 1) => { gg.beginPath(); const n = 22; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; const rad = (i % 2 ? 250 : 400 + (i % 4) * 30) * k; gg.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.95); } gg.closePath(); };
  g.save(); g.translate(14, 18); star(g); g.fillStyle = "#1a0a12"; g.fill(); g.restore();
  star(g); g.fillStyle = "#fff6c9"; g.fill(); g.lineWidth = 12; g.strokeStyle = "#1a0a12"; g.stroke();
  star(g, 0.86); g.fillStyle = "#ffe14d"; g.fill();
  // the stat, comic lettering with drop shadow
  const big = s.big ?? "45", lab = s.bigLabel ?? "POINTS";
  g.save(); g.translate(cx, cy - 10); g.rotate(-0.08); g.font = `330px ${COMIC}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 30; g.strokeStyle = "#1a0a12"; g.strokeText(big, 10, 14); g.fillStyle = "#1a0a12"; g.fillText(big, 10, 14);
  g.lineWidth = 22; g.strokeStyle = "#1a0a12"; g.strokeText(big, 0, 0); const gr = g.createLinearGradient(0, -150, 0, 150); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#ffe9a8"); gr.addColorStop(1, "#ff9a1f"); g.fillStyle = gr; g.fillText(big, 0, 0);
  g.font = `86px ${COMIC}`; g.lineWidth = 14; g.strokeText(lab, 0, 175); g.fillStyle = "#ff2d55"; g.fillText(lab, 0, 175); g.restore();
  // BOOM! callout
  g.save(); g.translate(250, 235); g.rotate(-0.22); g.font = `140px ${COMIC}`; g.textAlign = "center"; g.lineJoin = "round"; g.lineWidth = 22; g.strokeStyle = "#1a0a12"; g.strokeText("BOOM!", 8, 10); g.fillStyle = "#1a0a12"; g.fillText("BOOM!", 8, 10); g.lineWidth = 16; g.strokeText("BOOM!", 0, 0); g.fillStyle = "#ff2d55"; g.fillText("BOOM!", 0, 0); g.restore();
  // caption box
  g.save(); g.translate(0, 0); g.fillStyle = "#fff6c9"; g.strokeStyle = "#1a0a12"; g.lineWidth = 8; g.beginPath(); g.moveTo(70, 1010); g.lineTo(W - 70, 990); g.lineTo(W - 80, 1340); g.lineTo(80, 1350); g.closePath(); g.fill(); g.stroke(); g.restore();
  const { first, last } = split(s.name);
  txt(g, first.toUpperCase(), W / 2, 1075, `44px ${COMIC}`, "#1a0a12", "center", "0.12em", false);
  const ns = fitFont(g, last.toUpperCase(), (z) => `${z}px ${COMIC}`, 128, W - 220, 50);
  g.save(); g.font = `${ns}px ${COMIC}`; g.textAlign = "center"; ls(g, "0.04em"); g.fillStyle = "#ff2d55"; g.fillText(last.toUpperCase(), W / 2 + 5, 1192); g.fillStyle = "#1a0a12"; g.fillText(last.toUpperCase(), W / 2, 1186); g.restore();
  txt(g, s.stats.map(([v, l]) => `${v} ${l}`).join("  ·  "), W / 2, 1262, `40px ${COMIC}`, "#1a0a12", "center", "0.08em", false);
  txt(g, `${s.score}  ·  ${s.date}`, W / 2, 1310, `700 18px ${B}`, "rgba(26,10,18,.75)", "center", "0.2em", false);
  // corner tag
  g.fillStyle = "#1a0a12"; g.beginPath(); g.moveTo(W - 300, 40); g.lineTo(W - 40, 40); g.lineTo(W - 40, 130); g.lineTo(W - 330, 130); g.closePath(); g.fill();
  txt(g, "BB SPORTS · BOOM", W - 60, 98, `40px ${COMIC}`, "#ffe14d", "right", "0.08em", false);
  g.strokeStyle = "#1a0a12"; g.lineWidth = 14; rr(g, 10, 10, W - 20, H - 20, 40); g.stroke();
  g.restore();
  const R = layer((gg) => { gg.translate(cx, cy - 10); gg.rotate(-0.08); gg.font = `330px ${COMIC}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillStyle = "#fff"; gg.fillText(big, 0, 0); gg.font = `86px ${COMIC}`; gg.fillText(lab, 0, 175); });
  const S = layer((gg) => { gg.translate(cx, cy - 10); gg.rotate(-0.08); gg.font = `330px ${COMIC}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillStyle = "#fff"; gg.fillText(big, 0, 0); }, 4);
  const Bm = layer((gg) => { star(gg); gg.fillStyle = "#fff"; gg.fill(); });
  const Am = layer((gg) => { gg.strokeStyle = "#fff"; gg.lineWidth = 14; rr(gg, 10, 10, W - 20, H - 20, 40); gg.stroke(); gg.save(); gg.translate(250, 235); gg.rotate(-0.22); gg.font = `140px ${COMIC}`; gg.textAlign = "center"; gg.fillStyle = "#fff"; gg.fillText("BOOM!", 0, 0); gg.restore(); });
  return { print: c, masks: pack(R, S, Bm, Am) };
}

function laurel(g: Ctx, cx: number, cy: number, rad: number, fill: string) {
  g.save(); g.fillStyle = fill;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const t = i / 12; const a = Math.PI / 2 + side * (0.35 + t * 2.3);
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad * 1.05;
      g.save(); g.translate(x, y); g.rotate(a + side * 0.9 + Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 15 - t * 4, 40 - t * 10, 0, 0, 7); g.fill(); g.restore();
      const a2 = a + side * 0.12; const x2 = cx + Math.cos(a2) * (rad - 34), y2 = cy + Math.sin(a2) * (rad - 34) * 1.05;
      g.save(); g.translate(x2, y2); g.rotate(a2 - side * 0.5 + Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 12 - t * 3, 32 - t * 8, 0, 0, 7); g.fill(); g.restore();
    }
    g.lineWidth = 6; g.strokeStyle = fill; g.beginPath(); g.arc(cx, cy, rad - 16, Math.PI / 2 + side * 0.3, Math.PI / 2 + side * 2.7, side < 0); g.stroke();
  }
  g.restore();
}

/** Milestone: career highs and records on a marble plaque with a laurel. */
export function milestone(s: TypeSpec) {
  const c = canvas(); const g = c.getContext("2d")!;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#14161c"); gr.addColorStop(0.5, "#22252e"); gr.addColorStop(1, "#0c0d11"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // marble veins
  const r = seeded(21); g.lineCap = "round";
  for (let k = 0; k < 26; k++) { let x = r() * W, y = r() * H; g.strokeStyle = `rgba(${200 + r() * 55},${200 + r() * 40},${190 + r() * 30},${0.04 + r() * 0.12})`; g.lineWidth = 0.6 + r() * 2.6; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 26; i++) { x += (r() - 0.35) * 70; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  gr = g.createRadialGradient(W / 2, 560, 50, W / 2, 560, 620); gr.addColorStop(0, "rgba(231,199,120,.16)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // plaque
  g.strokeStyle = "rgba(231,199,120,.5)"; g.lineWidth = 3; rr(g, 90, 190, W - 180, 760, 30); g.stroke(); g.lineWidth = 1; rr(g, 106, 206, W - 212, 728, 22); g.stroke();
  laurel(g, W / 2, 560, 330, "#c9a24e");
  txt(g, s.headline ?? "CAREER HIGH", W / 2, 268, `700 34px ${B}`, "#e7c778", "center", "0.5em");
  const big = s.big ?? "52";
  g.save(); g.font = `400px ${D}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 30; g.shadowOffsetY = 14;
  gr = g.createLinearGradient(0, 360, 0, 760); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#cfd4dc"); gr.addColorStop(0.55, "#8a919c"); gr.addColorStop(1, "#e8ebf0"); g.fillStyle = gr; g.fillText(big, W / 2, 560); g.restore();
  txt(g, s.bigLabel ?? "POINTS", W / 2, 830, `64px ${D}`, "#f6efe0", "center", "0.3em");
  // ribbon
  g.fillStyle = "#7a1424"; g.beginPath(); g.moveTo(240, 875); g.lineTo(W - 240, 875); g.lineTo(W - 210, 905); g.lineTo(W - 240, 935); g.lineTo(240, 935); g.lineTo(210, 905); g.closePath(); g.fill();
  txt(g, `${s.score}  ·  ${s.date}`, W / 2, 913, `700 18px ${B}`, "#f6efe0", "center", "0.22em", false);
  topPlate(g, "BB SPORTS", "MILESTONE", "MILESTONE", s.serial ?? "", "#e7c778");
  plateBottom(g, 1020, 0.6);
  nameBlock(g, s.name, 1170, "#ffffff", "#e7c778");
  txt(g, s.stats.map(([v, l]) => `${v} ${l}`).join("   ·   "), W / 2, 1240, `600 24px ${C}`, "#e7c778", "center", "0.16em");
  txt(g, `${s.position} · ${s.team} · Nº ${s.jersey}`, W / 2, 1290, `500 15px ${B}`, "rgba(246,239,224,.6)", "center", "0.3em");
  g.strokeStyle = "rgba(231,199,120,.9)"; g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke(); g.strokeStyle = "rgba(255,250,230,.4)"; g.lineWidth = 1.5; rr(g, 28, 28, W - 56, H - 56, 24); g.stroke();
  g.restore();
  const num = (gg: Ctx) => { gg.font = `400px ${D}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillStyle = "#fff"; gg.fillText(big, W / 2, 560); };
  const R = layer(num), S = layer(num, 5);
  const Bm = layer((gg) => { laurel(gg, W / 2, 560, 330, "#fff"); });
  const Am = layer((gg) => { frame(gg); gg.lineWidth = 3; rr(gg, 90, 190, W - 180, 760, 30); gg.stroke(); nameMask(gg, s.name, 1170); topMask(gg, "BB SPORTS", "MILESTONE"); gg.font = `700 34px ${B}`; ls(gg, "0.5em"); gg.textAlign = "center"; gg.fillText(s.headline ?? "CAREER HIGH", W / 2, 268); });
  return { print: c, masks: pack(R, S, Bm, Am) };
}

function shield(g: Ctx, x: number, y: number, s: number) { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.85, y - s * 0.7); g.lineTo(x + s * 0.8, y + s * 0.2); g.quadraticCurveTo(x + s * 0.6, y + s * 0.8, x, y + s * 1.05); g.quadraticCurveTo(x - s * 0.6, y + s * 0.8, x - s * 0.8, y + s * 0.2); g.lineTo(x - s * 0.85, y - s * 0.7); g.closePath(); }

/** Rookie: first-year players, chrome with an RC shield. */
export function rookie(s: TypeSpec) {
  const c = canvas(); const g = c.getContext("2d")!;
  const t1 = s.teamColor, t2 = s.teamColor2;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#aab2bd"); gr.addColorStop(0.35, "#545c68"); gr.addColorStop(0.6, "#b9c1cb"); gr.addColorStop(1, "#2c323b"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // brushed lines
  const r = seeded(5); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.08})`; g.fillRect(0, r() * H, W, 1); }
  // racing stripes
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.42);
  g.fillStyle = t1; g.fillRect(-1200, -150, 2400, 170); g.fillStyle = "#ffffff"; g.fillRect(-1200, 30, 2400, 22); g.fillStyle = t2; g.fillRect(-1200, 62, 2400, 70);
  g.restore();
  // number
  g.save(); g.font = `560px ${D}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 30; g.shadowOffsetY = 18;
  gr = g.createLinearGradient(0, 300, 0, 820); gr.addColorStop(0, "#1b2230"); gr.addColorStop(0.5, "#3b4658"); gr.addColorStop(1, "#0e121a"); g.fillStyle = gr; g.fillText(s.jersey, W / 2 - 40, 580); g.shadowBlur = 0; g.lineWidth = 6; g.strokeStyle = "rgba(255,255,255,.85)"; g.strokeText(s.jersey, W / 2 - 40, 580); g.restore();
  // ROOKIE vertical
  g.save(); g.translate(W - 110, 640); g.rotate(-Math.PI / 2); txt(g, "ROOKIE · FIRST YEAR", 0, 0, `44px ${D}`, "#0e121a", "center", "0.3em", false); g.restore();
  // RC shield
  g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 20; g.shadowOffsetY = 8; shield(g, 190, 300, 115); gr = g.createLinearGradient(80, 190, 300, 420); gr.addColorStop(0, "#fff2c2"); gr.addColorStop(0.4, "#e7c778"); gr.addColorStop(0.6, "#fff6dc"); gr.addColorStop(1, "#8a6a2a"); g.fillStyle = gr; g.fill(); g.restore();
  g.lineWidth = 6; g.strokeStyle = "#5c4318"; shield(g, 190, 300, 100); g.stroke();
  txt(g, "RC", 190, 340, `130px ${D}`, "#3d2a0c", "center", "0.02em", false);
  plateBottom(g, 1000, 0.9);
  nameBlock(g, s.name, 1170, "#ffffff", t1);
  statRow(g, s.stats, 1260, "#cfd8e2");
  txt(g, `${s.score}   ·   ${s.date}   ·   ${s.position}`, W / 2, 1340, `500 15px ${B}`, "rgba(246,239,224,.65)", "center", "0.22em");
  topPlate(g, "BB SPORTS", "ROOKIE · INSERT", "RC", s.serial ?? "", "#e7c778");
  g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.restore();
  const num = (gg: Ctx) => { gg.font = `560px ${D}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillStyle = "#fff"; gg.fillText(s.jersey, W / 2 - 40, 580); };
  const R = layer(num), S = layer(num, 5);
  const Bm = layer((gg) => { gg.fillStyle = "#fff"; shield(gg, 190, 300, 115); gg.fill(); });
  const Am = layer((gg) => { frame(gg); topMask(gg, "BB SPORTS", "RC"); gg.save(); gg.translate(W / 2, H / 2); gg.rotate(-0.42); gg.fillStyle = "#fff"; gg.fillRect(-1200, -150, 2400, 170); gg.fillRect(-1200, 62, 2400, 70); gg.restore(); nameMask(gg, s.name, 1170); });
  return { print: c, masks: pack(R, S, Bm, Am) };
}

/** Duo: two teammates who both went off in the same game. */
export function duo(s: TypeSpec) {
  const c = canvas(); const g = c.getContext("2d")!;
  const t1 = s.teamColor, t2 = s.teamColor2;
  const seam = (gg: Ctx) => { gg.beginPath(); const r = seeded(4); gg.moveTo(1040, 380); let x = 1040, y = 380; while (x > -40) { x -= 60 + r() * 40; y += 40 + r() * 60 - 10; gg.lineTo(x + (r() - 0.5) * 30, y); } };
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, W * 0.6, H * 0.6); gr.addColorStop(0, A(t1, 1)); gr.addColorStop(1, "#05060c"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.moveTo(W, 360); g.lineTo(W, H); g.lineTo(0, H); g.lineTo(0, 1060); g.closePath(); g.clip(); gr = g.createLinearGradient(W, H, W * 0.4, H * 0.4); gr.addColorStop(0, A(t2, 1)); gr.addColorStop(1, "#05060c"); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
  const r = seeded(8); g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 2; for (let i = -H; i < W + H; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - H * 0.7, H); g.stroke(); } void r;
  const num = (gg: Ctx, t: string, x: number, y: number, size: number) => { gg.font = `${size}px ${D}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillText(t, x, y); };
  g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 30; g.shadowOffsetY = 14; g.fillStyle = "#f6efe0"; num(g, s.jersey, 300, 500, 400); g.fillStyle = "#f6efe0"; num(g, s.jersey2 ?? "8", 700, 860, 400); g.restore();
  g.save(); g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.35)"; g.font = `420px ${D}`; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `400px ${D}`; g.strokeText(s.jersey, 300, 500); g.strokeText(s.jersey2 ?? "8", 700, 860); g.restore();
  // seam
  g.save(); seam(g); g.lineWidth = 18; g.strokeStyle = "rgba(160,220,255,.35)"; g.shadowColor = "#9fe0ff"; g.shadowBlur = 30; g.stroke(); g.lineWidth = 4; g.strokeStyle = "#ffffff"; g.stroke(); g.restore();
  // names
  const lastA = split(s.name).last.toUpperCase(), lastB = split(s.name2 ?? "").last.toUpperCase();
  txt(g, split(s.name).first.toUpperCase(), 80, 180, `500 22px ${B}`, "rgba(246,239,224,.8)", "left", "0.4em");
  const szA = fitFont(g, lastA, (z) => `${z}px ${D}`, 76, W - 200, 40), szB = fitFont(g, lastB, (z) => `${z}px ${D}`, 76, W - 200, 40);
  txt(g, lastA, 80, 250, `${szA}px ${D}`, "#ffffff", "left", "0.04em");
  txt(g, s.stats.map(([v, l]) => `${v} ${l}`).join(" · "), 80, 292, `600 22px ${C}`, "#ffffff", "left", "0.14em");
  txt(g, split(s.name2 ?? "").first.toUpperCase(), W - 80, 1120, `500 22px ${B}`, "rgba(246,239,224,.8)", "right", "0.4em");
  txt(g, lastB, W - 80, 1190, `${szB}px ${D}`, "#ffffff", "right", "0.04em");
  txt(g, (s.stats2 ?? []).map(([v, l]) => `${v} ${l}`).join(" · "), W - 80, 1232, `600 22px ${C}`, "#ffffff", "right", "0.14em");
  plateBottom(g, 1240, 0.85);
  txt(g, "DUO", W / 2, 1310, `60px ${D}`, "#e7c778", "center", "0.6em");
  txt(g, `${s.score}  ·  ${s.date}`, W / 2, 1350, `500 15px ${B}`, "rgba(246,239,224,.7)", "center", "0.22em");
  txt(g, "BB SPORTS", W - 70, 70, `700 22px ${B}`, "#f6efe0", "right", "0.32em");
  g.strokeStyle = "rgba(231,199,120,.85)"; g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.restore();
  const both = (gg: Ctx) => { gg.fillStyle = "#fff"; num(gg, s.jersey, 300, 500, 400); num(gg, s.jersey2 ?? "8", 700, 860, 400); };
  const R = layer(both), S = layer(both, 5);
  const Bm = layer((gg) => { seam(gg); gg.lineWidth = 26; gg.strokeStyle = "#fff"; gg.stroke(); }, 6);
  const Am = layer((gg) => { frame(gg); ls(gg, "0.04em"); gg.fillStyle = "#fff"; gg.font = `${szA}px ${D}`; gg.textAlign = "left"; gg.fillText(lastA, 80, 250); gg.font = `${szB}px ${D}`; gg.textAlign = "right"; gg.fillText(lastB, W - 80, 1190); gg.font = `60px ${D}`; ls(gg, "0.6em"); gg.textAlign = "center"; gg.fillText("DUO", W / 2, 1310); });
  // which half each pixel belongs to: stored in the print's alpha? keep it in shader via a line.
  return { print: c, masks: pack(R, S, Bm, Am) };
}

const BULBS: Array<[number, number, string]> = [];
(function bulbs() { const cols = ["#ff3b3b", "#ffd21f", "#2fe07a", "#3fa9ff", "#ff7ad9"]; let k = 0; for (let x = 60; x <= W - 60; x += 56) { const y = 70 + Math.sin(x / 70) * 22 + 30; BULBS.push([x, y, cols[k++ % cols.length]!]); } for (let y = 200; y < 1000; y += 70) { BULBS.push([44, y, cols[k++ % cols.length]!]); BULBS.push([W - 44, y + 35, cols[k++ % cols.length]!]); } })();

/** Holiday: Christmas Day / Thanksgiving games get their own frame. */
export function holiday(s: TypeSpec) {
  const sk = skylineFor(s.sport, s.team);
  const c = canvas(); const g = c.getContext("2d")!;
  g.save(); rr(g, 0, 0, W, H, 56); g.clip();
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#061a14"); gr.addColorStop(0.45, "#0c2c22"); gr.addColorStop(0.7, "#1b3d4a"); gr.addColorStop(1, "#04080a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 600); gr.addColorStop(0, "rgba(255,220,160,.25)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(12); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; g.beginPath(); g.arc(r() * W, r() * 1000, 0.8 + r() * 2.4, 0, 7); g.fill(); }
  // snowy skyline
  drawSkyline(g, sk, -60, 980, 1120, 1.2, "#0a1a20", { color: "rgba(255,220,150,.8)", density: 8 });
  g.fillStyle = "#e8f4ff"; g.globalAlpha = 0.9; for (let x = 0; x < W; x += 3) { const y = 980 - Math.sin(x / 40) * 4; g.fillRect(x, y, 3, 8); } g.globalAlpha = 1;
  gr = g.createLinearGradient(0, 980, 0, H); gr.addColorStop(0, "#dfeefa"); gr.addColorStop(0.2, "#9fb8c9"); gr.addColorStop(1, "#0a1014"); g.fillStyle = gr; g.fillRect(0, 985, W, H - 985);
  // frosted number
  g.save(); g.font = `520px ${D}`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 30; g.shadowOffsetY = 14;
  gr = g.createLinearGradient(0, 300, 0, 820); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#cfe6ff"); gr.addColorStop(1, "#7fa6c9"); g.fillStyle = gr; g.fillText(s.jersey, W / 2, 560);
  g.shadowBlur = 0;
  { const o = canvas(); const og = o.getContext("2d")!; og.font = `520px ${D}`; og.textAlign = "center"; og.textBaseline = "middle"; og.fillStyle = "#000"; og.fillText(s.jersey, W / 2, 560); og.globalCompositeOperation = "source-in"; og.fillStyle = "rgba(200,16,46,.85)"; for (let i = -10; i < 20; i++) { og.save(); og.translate(W / 2 + i * 90, 560); og.rotate(-0.6); og.fillRect(-9, -500, 18, 1000); og.restore(); } g.drawImage(o, 0, 0); }
  g.lineWidth = 5; g.strokeStyle = "rgba(255,255,255,.9)"; g.strokeText(s.jersey, W / 2, 560); g.restore();
  // garland wire + bulbs
  g.strokeStyle = "#0b2a18"; g.lineWidth = 6; g.beginPath(); for (let x = 30; x <= W - 30; x += 6) { const y = 70 + Math.sin(x / 70) * 22 + 22; x === 30 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  for (const [x, y, col] of BULBS) { g.fillStyle = "#1a1a1a"; g.fillRect(x - 5, y - 16, 10, 8); g.save(); g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 11, 16, 0, 0, 7); g.fill(); g.restore(); }
  // banner
  g.fillStyle = "#a40e26"; g.beginPath(); g.moveTo(170, 860); g.lineTo(W - 170, 860); g.lineTo(W - 140, 900); g.lineTo(W - 170, 940); g.lineTo(170, 940); g.lineTo(140, 900); g.closePath(); g.fill();
  txt(g, s.headline ?? "CHRISTMAS DAY", W / 2, 917, `52px ${D}`, "#fff6dc", "center", "0.4em");
  plateBottom(g, 1030, 0.85);
  nameBlock(g, s.name, 1180, "#ffffff", "#e7c778");
  statRow(g, s.stats, 1262, "#e7c778");
  txt(g, `${s.score}   ·   ${s.date}`, W / 2, 1342, `500 15px ${B}`, "rgba(246,239,224,.7)", "center", "0.22em");
  g.strokeStyle = "rgba(231,199,120,.9)"; g.lineWidth = 6; rr(g, 14, 14, W - 28, H - 28, 34); g.stroke();
  g.restore();
  const num = (gg: Ctx) => { gg.font = `520px ${D}`; gg.textAlign = "center"; gg.textBaseline = "middle"; gg.fillStyle = "#fff"; gg.fillText(s.jersey, W / 2, 560); };
  const R = layer(num), S = layer(num, 5);
  const Bm = layer((gg) => { gg.fillStyle = "#fff"; for (const [x, y] of BULBS) { gg.beginPath(); gg.ellipse(x, y, 11, 16, 0, 0, 7); gg.fill(); } });
  const Am = layer((gg) => { frame(gg); nameMask(gg, s.name, 1180); gg.font = `52px ${D}`; ls(gg, "0.4em"); gg.textAlign = "center"; gg.fillStyle = "#fff"; gg.fillText(s.headline ?? "CHRISTMAS DAY", W / 2, 917); });
  return { print: c, masks: pack(R, S, Bm, Am) };
}
export const BULB_POS = BULBS;


/* ----------------------------------------------------------------- entry */

function shiftHue(hex: string, deg: number, light: number): string {
  const [r, g, b] = hex.replace("#", "").match(/../g)!.map((x) => parseInt(x, 16) / 255) as [number, number, number];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0; const l = (mx + mn) / 2; const d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360; const L = Math.max(0, Math.min(1, l + light));
  const c2 = (1 - Math.abs(2 * L - 1)) * s, x = c2 * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - c2 / 2;
  const [R, G, Bb] = h < 60 ? [c2, x, 0] : h < 120 ? [x, c2, 0] : h < 180 ? [0, c2, x] : h < 240 ? [0, x, c2] : h < 300 ? [x, 0, c2] : [c2, 0, x];
  return `#${[R, G, Bb].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}
function dateDots(date: string) { const d = date.slice(0, 10).split("-"); return d.length === 3 ? `${d[1]} · ${d[2]} · ${d[0]!.slice(2)}` : date; }

let NAMES: Partial<Record<string, string>> | null = null;
/** Run `fn` with other finish names printed on inserts (the Look Lab prints the 3.0 names). Live cards are never affected. */
export function withFinishNames<T>(names: Partial<Record<string, string>>, fn: () => T): T {
  const prev = NAMES; NAMES = names;
  try { return fn(); } finally { NAMES = prev; }
}

/** Map a Set Card spec onto the type painters' fields. */
export function typeSpec(spec: SetCardArtSpec): TypeSpec {
  const team = /^#?[0-9a-f]{6}$/i.test(spec.teamColor ?? "") ? (spec.teamColor!.startsWith("#") ? spec.teamColor! : `#${spec.teamColor}`) : "#2f6fd6";
  const gp = gameParts(spec.finalScore, spec.opponent);
  const score = [gp.result === "W" ? "WIN" : gp.result === "L" ? "LOSS" : gp.result === "T" ? "TIE" : "", gp.score, gp.where].filter(Boolean).join(" ");
  const pairs = (st: Record<string, number>) => statPairs(spec.sport, st, 3).map((p) => [p.value, p.label] as [string, string]);
  const label = (NAMES?.[spec.finish] ?? FINISH_LABEL[spec.finish]).toUpperCase();
  const serial = spec.serial && spec.printRun ? `${label} · ${spec.serial}/${spec.printRun}` : label;
  return {
    name: spec.name, team: spec.team, sport: spec.sport, jersey: spec.jersey || "0", teamColor: team, teamColor2: shiftHue(team, 35, -0.08),
    opponent: spec.opponent, date: dateDots(spec.gameDate), score, stats: pairs(spec.statLine), position: spec.position, serial,
    name2: spec.partnerName ?? "", jersey2: spec.partnerJersey || "0", stats2: pairs(spec.partnerStatLine ?? {}),
    headline: spec.headline || undefined, big: spec.bigValue || undefined, bigLabel: spec.bigLabel || undefined,
  } as TypeSpec;
}

const CACHE = new Map<string, { print: HTMLCanvasElement; masks: Tex }>();
/** The print and masks for a card type (built once per card, shared by both calls). */
export function typeArt(spec: SetCardArtSpec): { print: HTMLCanvasElement; masks: Tex } | null {
  const t = spec.cardType ?? "base";
  if (t === "base") return null;
  const key = JSON.stringify([NAMES ? 1 : 0, t, spec.name, spec.team, spec.jersey, spec.gameDate, spec.finalScore, spec.statLine, spec.finish, spec.serial, spec.partnerName, spec.partnerJersey, spec.headline, spec.bigValue, spec.bigLabel, spec.teamColor]);
  const hit = CACHE.get(key);
  if (hit) return hit;
  const ts = typeSpec(spec);
  const out = t === "city" ? cityLights(ts) : t === "boom" ? boom(ts) : t === "milestone" ? milestone(ts) : t === "rookie" ? rookie(ts) : t === "duo" ? duo(ts) : holiday(ts);
  if (CACHE.size > 16) CACHE.delete(CACHE.keys().next().value!);
  CACHE.set(key, out);
  return out;
}

const BULB_HUE: Record<string, number> = { "#ff3b3b": 0.0, "#ffd21f": 0.13, "#2fe07a": 0.38, "#3fa9ff": 0.58, "#ff7ad9": 0.88 };
/** Holiday bulbs for the GPU: [x, y] in 0–1 card space and the bulb's hue. */
export const BULBS_UV: ReadonlyArray<readonly [number, number, number]> = BULB_POS.map(([x, y, c]) => [x / W, y / H, BULB_HUE[c] ?? 0] as const);
export { shiftHue };
