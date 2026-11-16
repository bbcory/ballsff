/**
 * Surfaces for the Card Room (room-hub.ts), painted once on 2D canvases:
 * walnut, oak floor planks, felt, plaster, a woven rug, leather, a ball's
 * seams, a framed Moment, the TV screen, the binder page, signs. Fixed colors,
 * no images, so nothing is fetched and every device draws the same room.
 */
import { CARD_H, CARD_W, drawMoment, drawPlayerCard, MOMENT_H, MOMENT_W, type CardArtSpec, type MomentArtSpec } from "@/lib/card-art";
import { drawBoxFace3, drawPackPrint3, drawSetPrint3, PACK3_H, PACK3_W, BOX3_W, BOX3_H, BOX3_D, type BoxFace3 } from "@/lib/card-print3";
import type { SetCardArtSpec, PackArtSpec } from "@/lib/card-art";
import type { TeamIdentity } from "@/lib/team-identity";
import { drawSkyline, skylineFor } from "@/lib/skylines";

export type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasOf(w: number, h: number, paint: Paint): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (g) paint(g, w, h);
  return c;
}

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Smooth value noise for grain. */
function noise2(seed: number) {
  const r = rng(seed); const P = Array.from({ length: 256 }, () => r());
  const h = (x: number, y: number) => P[(((x * 57 + y * 131) % 256) + 256) % 256]!;
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
}

/** Walnut: dark brown with long grain and a few figure rings. */
export const walnut: Paint = (g, w, h) => {
  const n = noise2(7);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const warp = n(x / 90, y / 18) * 6;
    const grain = 0.5 + 0.5 * Math.sin((y / h) * 90 + warp + n(x / 14, y / 3) * 1.5);
    const fine = n(x / 3, y / 0.8);
    const v = 0.55 + grain * 0.3 + fine * 0.15;
    const i = (y * w + x) * 4;
    img.data[i] = 70 * v + 12; img.data[i + 1] = 38 * v + 6; img.data[i + 2] = 20 * v + 3; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
};

/** Oak floor planks: staggered boards with seams and their own tone each. */
export const planks: Paint = (g, w, h) => {
  const r = rng(11); const n = noise2(3);
  const rows = 8, bh = h / rows;
  for (let row = 0; row < rows; row += 1) {
    let x = -r() * w * 0.5;
    while (x < w) {
      const len = w * (0.35 + r() * 0.45);
      const tone = 0.75 + r() * 0.35;
      for (let yy = 0; yy < bh; yy += 2) {
        const v = tone * (0.85 + 0.15 * Math.sin(yy * 0.5 + n(x / 50, (row * bh + yy) / 6) * 6));
        g.fillStyle = `rgb(${Math.round(120 * v)},${Math.round(78 * v)},${Math.round(46 * v)})`;
        g.fillRect(x, row * bh + yy, len, 2);
      }
      g.fillStyle = "rgba(20,10,4,0.75)"; g.fillRect(x, row * bh, 2, bh);
      x += len;
    }
    g.fillStyle = "rgba(20,10,4,0.8)"; g.fillRect(0, row * bh, w, 2);
  }
};

/** Felt for the break mat: fibers, a stitched border in the set color, BB SPORTS printed soft. */
export function feltMat(color: string): Paint {
  return (g, w, h) => {
    const n = noise2(5);
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const v = 0.75 + n(x / 1.5, y / 1.5) * 0.25 + n(x / 30, y / 30) * 0.1;
      const i = (y * w + x) * 4;
      img.data[i] = 16 * v; img.data[i + 1] = 18 * v; img.data[i + 2] = 24 * v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const m = Math.round(w * 0.03);
    g.strokeStyle = color; g.lineWidth = Math.max(3, w * 0.008); g.setLineDash([w * 0.012, w * 0.008]);
    g.strokeRect(m, m, w - m * 2, h - m * 2); g.setLineDash([]);
    g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 2; g.strokeRect(m * 2.2, m * 2.2, w - m * 4.4, h - m * 4.4);
    g.fillStyle = "rgba(255,255,255,0.06)"; g.font = `${Math.round(h * 0.16)}px 'Bebas Neue','Impact',sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("BB SPORTS", w / 2, h * 0.8);
  };
}

/** Dark plaster for the walls above the wainscot. */
export const plaster: Paint = (g, w, h) => {
  const n = noise2(9);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const v = 0.8 + n(x / 40, y / 40) * 0.15 + n(x / 4, y / 4) * 0.08;
    const i = (y * w + x) * 4;
    img.data[i] = 26 * v; img.data[i + 1] = 28 * v; img.data[i + 2] = 36 * v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
};

/** Raised-panel wainscot: walnut with recessed panels. */
export const wainscot: Paint = (g, w, h) => {
  walnut(g, w, h);
  const cols = 4, pad = w * 0.03;
  for (let i = 0; i < cols; i += 1) {
    const x = (i / cols) * w + pad, pw = w / cols - pad * 2, y = h * 0.14, ph = h * 0.66;
    g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x, y, pw, ph);
    g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = 4; g.strokeRect(x, y, pw, ph);
    g.strokeStyle = "rgba(255,210,160,0.12)"; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, pw - 10, ph - 10);
  }
  g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, h * 0.92, w, h * 0.08);
};

/** The rug under the table: a woven border in the set color. */
export function rug(color: string): Paint {
  return (g, w, h) => {
    const n = noise2(13);
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 1 : 0.9;
      const v = (0.7 + n(x / 3, y / 3) * 0.3) * weave;
      const i = (y * w + x) * 4;
      img.data[i] = 34 * v; img.data[i + 1] = 30 * v; img.data[i + 2] = 30 * v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const b = Math.round(Math.min(w, h) * 0.08);
    g.globalAlpha = 0.75; g.strokeStyle = color; g.lineWidth = b * 0.35; g.strokeRect(b, b, w - b * 2, h - b * 2);
    g.strokeStyle = "#c9b98f"; g.lineWidth = b * 0.08; g.strokeRect(b * 1.5, b * 1.5, w - b * 3, h - b * 3);
    g.globalAlpha = 1;
  };
}

export const leather: Paint = (g, w, h) => {
  const n = noise2(17);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const v = 0.75 + n(x / 2.5, y / 2.5) * 0.2 + n(x / 20, y / 20) * 0.1;
    const i = (y * w + x) * 4;
    img.data[i] = 28 * v; img.data[i + 1] = 26 * v; img.data[i + 2] = 30 * v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
};

export const basketball: Paint = (g, w, h) => {
  const n = noise2(19);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const v = 0.85 + n(x / 1.2, y / 1.2) * 0.15;
    const i = (y * w + x) * 4;
    img.data[i] = 205 * v; img.data[i + 1] = 86 * v; img.data[i + 2] = 26 * v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = "#141010"; g.lineWidth = w * 0.012;
  for (const x of [0, w * 0.25, w * 0.5, w * 0.75]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  for (const cx of [w * 0.125, w * 0.625]) { g.beginPath(); for (let y = 0; y <= h; y += 4) { const x = cx + Math.sin((y / h) * Math.PI) * w * 0.09; if (y) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
};

export const football: Paint = (g, w, h) => {
  const n = noise2(23);
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const v = 0.8 + n(x / 1.5, y / 1.5) * 0.2;
    const i = (y * w + x) * 4;
    img.data[i] = 96 * v; img.data[i + 1] = 44 * v; img.data[i + 2] = 22 * v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = "#f2efe6"; g.fillRect(w * 0.47, h * 0.3, w * 0.06, h * 0.4);
  for (let k = 0; k < 7; k += 1) g.fillRect(w * 0.44, h * (0.33 + k * 0.05), w * 0.12, h * 0.018);
  g.fillRect(w * 0.18, 0, w * 0.02, h); g.fillRect(w * 0.8, 0, w * 0.02, h);
};

export const baseball: Paint = (g, w, h) => {
  g.fillStyle = "#efeadf"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#c8202a"; g.lineWidth = w * 0.01;
  for (const off of [0.25, 0.75]) { g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h * (0.5 + Math.sin((x / w) * Math.PI * 2 + off * Math.PI * 2) * 0.28); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
};

/** A sign: text on a dark board, or neon tubes when `neon`. */
export function sign(text: string, color: string, neon = false): Paint {
  return (g, w, h) => {
    if (!neon) { g.fillStyle = "#121216"; g.fillRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = h * 0.06; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    else g.clearRect(0, 0, w, h);
    g.textAlign = "center"; g.textBaseline = "middle";
    let fs = h * 0.62; g.font = `${fs}px 'Bebas Neue','Impact',sans-serif`;
    (g as unknown as { letterSpacing: string }).letterSpacing = "0.08em";
    while (fs > 10 && g.measureText(text).width > w * 0.88) { fs -= 2; g.font = `${fs}px 'Bebas Neue','Impact',sans-serif`; }
    if (neon) {
      g.lineJoin = "round"; g.lineCap = "round";
      g.shadowColor = color; g.shadowBlur = h * 0.25; g.strokeStyle = color; g.lineWidth = h * 0.09; g.strokeText(text, w / 2, h * 0.54);
      g.shadowBlur = 0; g.strokeStyle = "#fff4f8"; g.lineWidth = h * 0.03; g.strokeText(text, w / 2, h * 0.54);
    } else { g.fillStyle = "#f4f1e8"; g.fillText(text, w / 2, h * 0.55); }
  };
}

/** The TV: the binder rankings as a broadcast board. */
export function tvScreen(rows: Array<{ rank: number; name: string; value: number }>, color: string, title = "TOP BINDERS", me = ""): Paint {
  return (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#0b1530"); bg.addColorStop(1, "#05070f"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = color; g.fillRect(0, 0, w, h * 0.16);
    g.fillStyle = "#06070c"; g.font = `${Math.round(h * 0.11)}px 'Bebas Neue','Impact',sans-serif`; g.textBaseline = "middle"; g.fillText(title, w * 0.04, h * 0.085);
    g.textAlign = "right"; g.font = `800 ${Math.round(h * 0.045)}px 'Barlow','Inter',sans-serif`; g.fillText("BB SPORTS · LIVE", w * 0.96, h * 0.085); g.textAlign = "left";
    const list = rows.length ? rows.slice(0, 5) : [{ rank: 1, name: "Open packs to get ranked", value: 0 }];
    list.forEach((r, i) => {
      const y = h * (0.26 + i * 0.145);
      const mine = Boolean(me) && r.name.toLowerCase() === me.toLowerCase();
      g.fillStyle = mine ? `${color}55` : i % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)"; g.fillRect(w * 0.03, y - h * 0.06, w * 0.94, h * 0.12);
      g.fillStyle = i === 0 ? color : "#ffffff"; g.font = `${Math.round(h * 0.09)}px 'Bebas Neue','Impact',sans-serif`; g.fillText(String(r.rank), w * 0.06, y + h * 0.005);
      g.fillStyle = "#ffffff"; g.font = `700 ${Math.round(h * 0.06)}px 'Barlow','Inter',sans-serif`; g.fillText(r.name.slice(0, 22), w * 0.15, y);
      if (r.value) { g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,0.8)"; g.fillText(r.value.toLocaleString(), w * 0.94, y); g.textAlign = "left"; }
    });
    // scanlines
    g.fillStyle = "rgba(0,0,0,0.12)"; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  };
}

/** A Player Card face for the trophy case stands. */
export function playerCard(spec: CardArtSpec): Paint {
  return (g, w, h) => { g.save(); g.scale(w / CARD_W, h / CARD_H); drawPlayerCard(g, spec); g.restore(); };
}

/** An empty card stand placard. */
export const emptyStand: Paint = (g, w, h) => {
  g.fillStyle = "#121216"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,255,255,0.25)"; g.setLineDash([12, 10]); g.lineWidth = 6; g.strokeRect(20, 20, w - 40, h - 40); g.setLineDash([]);
  g.fillStyle = "rgba(255,255,255,0.45)"; g.textAlign = "center"; g.font = `${Math.round(w * 0.12)}px 'Bebas Neue','Impact',sans-serif`; g.fillText("YOUR CARD", w / 2, h * 0.48); g.font = `700 ${Math.round(w * 0.05)}px 'Barlow',sans-serif`; g.fillText("HERE", w / 2, h * 0.56);
};

/** A framed Moment: the mat and the Moment art (or an empty mat). */
export function momentInFrame(spec: MomentArtSpec | null, live: boolean): Paint {
  return (g, w, h) => {
    g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h);
    const m = w * 0.09, iw = w - m * 2, ih = iw * (MOMENT_H / MOMENT_W);
    const y = (h - ih) / 2;
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(m - 3, y - 3, iw + 6, ih + 6);
    if (spec) { g.save(); g.translate(m, y); g.scale(iw / MOMENT_W, ih / MOMENT_H); drawMoment(g, spec); g.restore(); }
    else { g.fillStyle = "#1a1a1f"; g.fillRect(m, y, iw, ih); g.fillStyle = "rgba(255,255,255,0.4)"; g.textAlign = "center"; g.font = `${Math.round(ih * 0.16)}px 'Bebas Neue',sans-serif`; g.fillText("NEXT MOMENT", w / 2, y + ih / 2 + ih * 0.05); }
    if (live) { g.fillStyle = "#e5262e"; g.fillRect(m, y - h * 0.08, w * 0.2, h * 0.06); g.fillStyle = "#fff"; g.font = `800 ${Math.round(h * 0.04)}px 'Barlow',sans-serif`; g.textAlign = "center"; g.fillText("LIVE", m + w * 0.1, y - h * 0.035); }
  };
}

/** One page of the binder on the desk: nine pockets with Set Cards from the live set. */
export function binderPage(specs: SetCardArtSpec[], owned: boolean[]): Paint {
  return (g, w, h) => {
    g.fillStyle = "#0e0e11"; g.fillRect(0, 0, w, h);
    const pad = w * 0.06, gap = w * 0.025;
    const cw = (w - pad * 2 - gap * 2) / 3, ch = cw * 1.4;
    const top = (h - (ch * 3 + gap * 2)) / 2;
    for (let i = 0; i < 9; i += 1) {
      const x = pad + (i % 3) * (cw + gap), y = top + Math.floor(i / 3) * (ch + gap);
      g.fillStyle = "#16161b"; g.fillRect(x, y, cw, ch);
      const spec = specs[i];
      if (spec && owned[i]) {
        const c = canvasOf(CARD_W / 4, CARD_H / 4, (cg) => { cg.scale(0.25, 0.25); drawSetPrint3(cg, spec); });
        g.drawImage(c, x + 3, y + 3, cw - 6, ch - 6);
      } else if (spec) {
        g.strokeStyle = "rgba(255,255,255,0.18)"; g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeRect(x + 6, y + 6, cw - 12, ch - 12); g.setLineDash([]);
        g.fillStyle = "rgba(255,255,255,0.3)"; g.textAlign = "center"; g.font = `${Math.round(cw * 0.2)}px 'Bebas Neue',sans-serif`; g.fillText(`#${String(i + 1).padStart(2, "0")}`, x + cw / 2, y + ch / 2);
      }
      const sh = g.createLinearGradient(x, y, x + cw, y + ch); sh.addColorStop(0, "rgba(255,255,255,0.10)"); sh.addColorStop(0.35, "rgba(255,255,255,0)"); sh.addColorStop(0.55, "rgba(255,255,255,0.06)"); sh.addColorStop(0.7, "rgba(255,255,255,0)");
      g.fillStyle = sh; g.fillRect(x, y, cw, ch);
      g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 2; g.strokeRect(x, y, cw, ch);
    }
  };
}

export function packFace(spec: PackArtSpec): Paint {
  return (g, w, h) => { g.save(); g.scale(w / PACK3_W, h / PACK3_H); drawPackPrint3(g, spec); g.restore(); };
}

export function boxFace(spec: PackArtSpec, face: BoxFace3): Paint {
  return (g, w, h) => {
    const fw = face === "side" ? BOX3_D : BOX3_W, fh = face === "lid" || face === "inside" ? BOX3_D : BOX3_H;
    g.save(); g.scale(w / fw, h / fh); drawBoxFace3(g, { ...spec, size: 10, hitLabel: "Gold or better" }, face); g.restore();
  };
}

/** The mailbox decal and the door poster. */
export const poster: Paint = (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#1b2a6b"); bg.addColorStop(1, "#0b0f22"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#e3b341"; g.lineWidth = w * 0.03; g.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
  g.fillStyle = "#e3b341"; g.textAlign = "center"; g.font = `${Math.round(w * 0.3)}px 'Bebas Neue',sans-serif`; g.fillText("RIP", w / 2, h * 0.38); g.fillText("COLLECT", w / 2, h * 0.58); g.fillText("REPEAT", w / 2, h * 0.78);
};

/* ------------------------------------------------------- personal decor */


const BB: TeamIdentity = { sport: "nfl", code: "BB", city: "BB", nick: "Sports", primary: "#1c2370", secondary: "#e3b341" };
function lum(hex: string) { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
/** A readable ink on a team color. */
function inkOn(bg: string, alt: string) { return Math.abs(lum(bg) - lum(alt)) > 0.35 ? alt : lum(bg) > 0.55 ? "#111111" : "#ffffff"; }
function spaced(g: CanvasRenderingContext2D, v: string) { (g as unknown as { letterSpacing: string }).letterSpacing = v; }
function fitFont(g: CanvasRenderingContext2D, text: string, font: (s: number) => string, start: number, max: number) { let s = start; g.font = font(s); while (s > 8 && g.measureText(text).width > max) { s -= 2; g.font = font(s); } return s; }

/** A felt pennant in a team's colors (or BB Sports when no team). Drawn on a canvas twice as wide as tall; the shape is cut by the mesh. */
export function pennant(team: TeamIdentity | null): Paint {
  const t = team ?? BB;
  return (g, w, h) => {
    g.fillStyle = t.primary; g.fillRect(0, 0, w, h);
    g.fillStyle = t.secondary; g.fillRect(0, 0, w * 0.12, h);
    const ink = inkOn(t.primary, t.secondary);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    spaced(g, "0.06em");
    fitFont(g, t.nick.toUpperCase(), (s) => `${s}px 'Bebas Neue','Impact',sans-serif`, h * 0.5, w * 0.62);
    g.save(); g.translate(w * 0.5, h / 2); g.fillText(t.nick.toUpperCase(), 0, 0); g.restore();
    // felt fibers
    for (let i = 0; i < 900; i += 1) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.05)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  };
}

/** A poster for a favorite team: its city at night in the team colors, the nickname big. Without a team, a "pick your team" poster. */
export function teamPoster(team: TeamIdentity | null, owner: string): Paint {
  return (g, w, h) => {
    if (!team) {
      g.fillStyle = "#15161b"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(255,255,255,0.35)"; g.setLineDash([16, 12]); g.lineWidth = 6; g.strokeRect(24, 24, w - 48, h - 48); g.setLineDash([]);
      g.fillStyle = "#f4f1e8"; g.textAlign = "center"; spaced(g, "0.04em");
      g.font = `${Math.round(w * 0.16)}px 'Bebas Neue','Impact',sans-serif`; g.fillText("YOUR TEAM", w / 2, h * 0.44); g.fillText("GOES HERE", w / 2, h * 0.56);
      g.font = `700 ${Math.round(w * 0.045)}px 'Barlow','Inter',sans-serif`; g.fillStyle = "rgba(255,255,255,0.7)"; g.fillText("TAP TO PICK YOUR TEAMS", w / 2, h * 0.7);
      return;
    }
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, team.primary); sky.addColorStop(0.75, "#07080c"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // halftone stars
    for (let i = 0; i < 70; i += 1) { g.fillStyle = "rgba(255,255,255,0.5)"; g.beginPath(); g.arc((i * 97.3) % w, ((i * 53.1) % (h * 0.45)), 1 + (i % 3), 0, 7); g.fill(); }
    const sk = skylineFor(team.sport, team.code);
    drawSkyline(g, sk, 0, h * 0.8, w, (w / 1000) * 1.6, "#05060a", { color: team.secondary, density: 0.35 });
    g.fillStyle = team.secondary; g.fillRect(0, h * 0.8, w, h * 0.012);
    g.textAlign = "center"; g.fillStyle = "#ffffff"; spaced(g, "0.02em");
    fitFont(g, team.nick.toUpperCase(), (s) => `${s}px 'Bebas Neue','Impact',sans-serif`, w * 0.34, w * 0.88);
    g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 20; g.fillText(team.nick.toUpperCase(), w / 2, h * 0.3); g.shadowBlur = 0;
    g.font = `800 ${Math.round(w * 0.05)}px 'Barlow','Inter',sans-serif`; spaced(g, "0.3em"); g.fillStyle = team.secondary === "#000000" ? "#ffffff" : team.secondary;
    g.fillText(team.city.toUpperCase(), w / 2, h * 0.36);
    g.fillStyle = "rgba(255,255,255,0.75)"; g.font = `700 ${Math.round(w * 0.035)}px 'Barlow','Inter',sans-serif`; spaced(g, "0.24em");
    g.fillText(`${owner.toUpperCase()} · SINCE DAY ONE`, w / 2, h * 0.92);
    // poster paper edge and a little wear
    g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = w * 0.025; g.strokeRect(0, 0, w, h);
  };
}

/** A framed jersey in a team's colors with the owner's name and number on it. */
export function teamJersey(team: TeamIdentity | null, name: string, num: string): Paint {
  const t = team ?? BB;
  return (g, w, h) => {
    const mat = g.createLinearGradient(0, 0, 0, h); mat.addColorStop(0, "#efece4"); mat.addColorStop(1, "#d8d3c6"); g.fillStyle = mat; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.11); const k = w / 256; g.scale(k, k);
    g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, 22, 30, 0); g.lineTo(70, 10); g.lineTo(112, 58); g.lineTo(90, 96); g.lineTo(78, 86); g.lineTo(78, 250); g.lineTo(-78, 250); g.lineTo(-78, 86); g.lineTo(-90, 96); g.lineTo(-112, 58); g.lineTo(-70, 10); g.closePath();
    g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = t.primary; g.fill(); g.shadowColor = "transparent";
    g.save(); g.clip();
    const fold = g.createLinearGradient(-90, 0, 90, 0); fold.addColorStop(0, "rgba(0,0,0,0.35)"); fold.addColorStop(0.3, "rgba(255,255,255,0.10)"); fold.addColorStop(0.55, "rgba(0,0,0,0.12)"); fold.addColorStop(0.8, "rgba(255,255,255,0.08)"); fold.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = fold; g.fillRect(-120, 0, 240, 260);
    g.fillStyle = t.secondary; g.fillRect(-120, 60, 240, 9); g.fillRect(-120, 74, 240, 4);
    const ink = inkOn(t.primary, t.secondary === "#000000" ? "#ffffff" : t.secondary);
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    spaced(g, "0.12em"); fitFont(g, name.toUpperCase(), (s) => `800 ${s}px 'Barlow','Inter',sans-serif`, 22, 140); g.fillText(name.toUpperCase(), 0, 100);
    spaced(g, "0em"); g.font = "124px 'Bebas Neue','Impact',sans-serif"; g.lineWidth = 8; g.strokeStyle = t.secondary === ink ? t.primary : t.secondary; g.strokeText(num, 0, 175); g.fillText(num, 0, 175);
    g.restore(); g.restore();
    const br = g.createLinearGradient(w * 0.3, 0, w * 0.7, 0); br.addColorStop(0, "#7a5a1e"); br.addColorStop(0.5, "#f1d48a"); br.addColorStop(1, "#7a5a1e"); g.fillStyle = br; g.fillRect(w * 0.3, h * 0.9, w * 0.4, h * 0.05);
    g.fillStyle = "#2a1c06"; g.textAlign = "center"; g.font = `800 ${Math.round(h * 0.028)}px 'Barlow',sans-serif`; g.fillText(team ? `${team.city} ${team.nick}`.toUpperCase() : "BB SPORTS", w / 2, h * 0.93);
  };
}

/** A felt letter board: white push-in letters on black ribs. */
export function letterboard(title: string, lines: string[]): Paint {
  return (g, w, h) => {
    g.fillStyle = "#121214"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.035)"; for (let y = 0; y < h; y += 9) g.fillRect(0, y, w, 4);
    g.fillStyle = "#f4f1e8"; g.textAlign = "center"; g.textBaseline = "middle"; spaced(g, "0.18em");
    g.font = `700 ${Math.round(h * 0.085)}px 'Barlow Condensed','Barlow','Inter',sans-serif`; g.fillText(title.toUpperCase(), w / 2, h * 0.12);
    g.fillStyle = "#e3b341"; g.fillRect(w * 0.3, h * 0.19, w * 0.4, 3);
    g.fillStyle = "#f4f1e8"; spaced(g, "0.1em");
    const n = Math.max(1, lines.length); const step = (h * 0.74) / n;
    lines.forEach((l, i) => { const s = fitFont(g, l.toUpperCase(), (z) => `700 ${z}px 'Barlow Condensed','Barlow','Inter',sans-serif`, Math.round(Math.min(step * 0.62, h * 0.075)), w * 0.9); g.font = `700 ${s}px 'Barlow Condensed','Barlow','Inter',sans-serif`; g.fillText(l.toUpperCase(), w / 2, h * 0.26 + step * (i + 0.5)); });
  };
}

/** An LED scoreboard: three readouts in amber digits. */
export function scoreboard(cells: Array<{ label: string; value: string }>, color: string): Paint {
  return (g, w, h) => {
    g.fillStyle = "#0a0a0c"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a2a30"; g.lineWidth = h * 0.06; g.strokeRect(0, 0, w, h);
    const cw = w / cells.length;
    cells.forEach((c, i) => {
      const x = cw * (i + 0.5);
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#c9ccd4"; spaced(g, "0.2em"); g.font = `800 ${Math.round(h * 0.15)}px 'Barlow','Inter',sans-serif`; g.fillText(c.label, x, h * 0.24);
      spaced(g, "0.05em"); fitFont(g, c.value, (s) => `${s}px 'JetBrains Mono','DejaVu Sans Mono',monospace`, Math.round(h * 0.42), cw * 0.86);
      g.shadowColor = color; g.shadowBlur = h * 0.12; g.fillStyle = color; g.fillText(c.value, x, h * 0.62); g.shadowBlur = 0;
      if (i) { g.fillStyle = "#24242a"; g.fillRect(cw * i - 2, h * 0.12, 4, h * 0.76); }
    });
    g.fillStyle = "rgba(0,0,0,0.25)"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5);
  };
}

/** Fridge door stickers: BB Sports, the owner's teams, a few fun ones. */
export function fridgeDoor(teams: TeamIdentity[]): Paint {
  return (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, "#1b1d22"); bg.addColorStop(0.5, "#2a2d33"); bg.addColorStop(1, "#16181c"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const stick = (x: number, y: number, r: number, rot: number, fill: string, text: string, ink: string) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, r + 4, 0, 7); g.fill(); g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle"; fitFont(g, text, (s) => `${s}px 'Bebas Neue','Impact',sans-serif`, r * 0.7, r * 1.6); g.fillText(text, 0, 2); g.restore();
    };
    stick(w * 0.3, h * 0.18, w * 0.16, -0.2, "#e3b341", "BB", "#1c2370");
    teams.slice(0, 2).forEach((t, i) => stick(w * (0.68 - i * 0.25), h * (0.34 + i * 0.16), w * 0.15, 0.15 - i * 0.3, t.primary, t.code, inkOn(t.primary, t.secondary)));
    stick(w * 0.7, h * 0.66, w * 0.13, 0.25, "#e5262e", "1/1", "#ffffff");
    g.save(); g.translate(w * 0.32, h * 0.6); g.rotate(-0.08); g.fillStyle = "#f4f1e8"; g.fillRect(-w * 0.18, -h * 0.07, w * 0.36, h * 0.14); g.fillStyle = "#15161b"; g.font = `700 ${Math.round(w * 0.06)}px 'Barlow',sans-serif`; g.textAlign = "center"; g.fillText("RIP PACKS", 0, -h * 0.01); g.fillText("NOT JEANS", 0, h * 0.04); g.restore();
    g.fillStyle = "#c9ccd4"; g.fillRect(w * 0.88, h * 0.08, w * 0.04, h * 0.5);
  };
}

/** One Set Card face, printed small (cards lying on the table). */
export function binderCard(spec: SetCardArtSpec): Paint {
  return (g, w, h) => { g.save(); g.scale(w / CARD_W, h / CARD_H); drawSetPrint3(g, spec); g.restore(); };
}

/** An engraved brass plaque. */
export function plaque(title: string, sub: string): Paint {
  return (g, w, h) => {
    const br = g.createLinearGradient(0, 0, w, h); br.addColorStop(0, "#8a6a28"); br.addColorStop(0.45, "#f3d98f"); br.addColorStop(0.7, "#c49a3e"); br.addColorStop(1, "#7a5a1e");
    g.fillStyle = br; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(60,40,10,0.7)"; g.lineWidth = h * 0.04; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    g.fillStyle = "#3a2708"; g.textAlign = "center"; g.textBaseline = "middle";
    spaced(g, "0.1em"); fitFont(g, title.toUpperCase(), (z) => `${z}px 'Bebas Neue','Impact',sans-serif`, h * 0.4, w * 0.86); g.fillText(title.toUpperCase(), w / 2, h * 0.42);
    spaced(g, "0.14em"); fitFont(g, sub.toUpperCase(), (z) => `800 ${z}px 'Barlow','Inter',sans-serif`, h * 0.17, w * 0.86); g.fillText(sub.toUpperCase(), w / 2, h * 0.74);
  };
}

/* ------------------------------------------------------------ laptop */

/** What the laptop on the desk shows: your fantasy matchup, or live scores when you have no league. */
export type LaptopInfo =
  | { kind: "team"; league: string; week: number; mine: { name: string; score: number }; them: { name: string; score: number }; chance: number; live: boolean; top: string | null }
  | { kind: "scores"; games: Array<{ away: string; home: string; awayScore: number; homeScore: number; detail: string }> };

export function laptopScreen(info: LaptopInfo, color: string): Paint {
  return (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#10131c"); bg.addColorStop(1, "#07080d"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // the app's top bar
    g.fillStyle = "#05060a"; g.fillRect(0, 0, w, h * 0.13);
    g.fillStyle = color; g.font = `${Math.round(h * 0.085)}px 'Bebas Neue','Impact',sans-serif`; g.textBaseline = "middle"; g.textAlign = "left";
    g.fillText("BB SPORTS", w * 0.04, h * 0.068);
    g.fillStyle = "rgba(255,255,255,0.6)"; g.font = `700 ${Math.round(h * 0.04)}px 'Barlow','Inter',sans-serif`; g.textAlign = "right";
    g.fillText(info.kind === "team" ? "FANTASY" : "LIVE SCORES", w * 0.96, h * 0.068);
    g.textAlign = "left";
    if (info.kind === "team") {
      g.fillStyle = "rgba(255,255,255,0.55)"; g.font = `800 ${Math.round(h * 0.042)}px 'Barlow','Inter',sans-serif`;
      g.fillText(`${info.league.toUpperCase().slice(0, 28)} · WEEK ${info.week}${info.live ? "  ·  LIVE" : ""}`, w * 0.05, h * 0.21);
      const row = (y: number, name: string, score: number, me: boolean) => {
        g.fillStyle = me ? `${color}33` : "rgba(255,255,255,0.05)"; g.fillRect(w * 0.04, y - h * 0.085, w * 0.92, h * 0.17);
        g.fillStyle = me ? color : "rgba(255,255,255,0.35)"; g.fillRect(w * 0.04, y - h * 0.085, w * 0.012, h * 0.17);
        g.fillStyle = "#ffffff"; g.font = `700 ${Math.round(h * 0.06)}px 'Barlow','Inter',sans-serif`; g.fillText(name.slice(0, 20), w * 0.08, y);
        g.textAlign = "right"; g.font = `${Math.round(h * 0.12)}px 'Bebas Neue','Impact',sans-serif`; g.fillText(score.toFixed(1), w * 0.93, y + h * 0.005); g.textAlign = "left";
      };
      row(h * 0.35, info.mine.name, info.mine.score, true);
      row(h * 0.55, info.them.name, info.them.score, false);
      // win chance bar
      const c = Math.max(0, Math.min(100, info.chance));
      g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(w * 0.05, h * 0.72, w * 0.9, h * 0.035);
      g.fillStyle = color; g.fillRect(w * 0.05, h * 0.72, w * 0.9 * (c / 100), h * 0.035);
      g.fillStyle = "#ffffff"; g.font = `800 ${Math.round(h * 0.045)}px 'Barlow','Inter',sans-serif`;
      g.fillText(`${Math.round(c)}% TO WIN`, w * 0.05, h * 0.82);
      if (info.top) { g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,0.65)"; g.fillText(info.top.slice(0, 26), w * 0.95, h * 0.82); g.textAlign = "left"; }
    } else {
      const list = info.games.slice(0, 4);
      if (!list.length) {
        g.fillStyle = "rgba(255,255,255,0.7)"; g.textAlign = "center"; g.font = `700 ${Math.round(h * 0.06)}px 'Barlow','Inter',sans-serif`;
        g.fillText("No games on right now", w / 2, h * 0.5); g.textAlign = "left";
      }
      list.forEach((gm, i) => {
        const y = h * (0.25 + i * 0.185);
        g.fillStyle = i % 2 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.08)"; g.fillRect(w * 0.04, y - h * 0.07, w * 0.92, h * 0.165);
        g.fillStyle = "#ffffff"; g.font = `700 ${Math.round(h * 0.05)}px 'Barlow','Inter',sans-serif`;
        g.fillText(gm.away.slice(0, 14), w * 0.07, y - h * 0.015); g.fillText(gm.home.slice(0, 14), w * 0.07, y + h * 0.055);
        g.textAlign = "right"; g.font = `${Math.round(h * 0.07)}px 'Bebas Neue','Impact',sans-serif`;
        g.fillText(String(gm.awayScore), w * 0.7, y - h * 0.012); g.fillText(String(gm.homeScore), w * 0.7, y + h * 0.058);
        g.fillStyle = color; g.font = `800 ${Math.round(h * 0.036)}px 'Barlow','Inter',sans-serif`; g.fillText(gm.detail.toUpperCase().slice(0, 12), w * 0.94, y + h * 0.02);
        g.textAlign = "left";
      });
    }
  };
}

/* ----------------------------------------------------------- banners */

/** A rafter banner, arena style: swallow-tailed, a big line and a small one. */
export function banner(big: string, top: string, sub: string, color: string, accent: string): Paint {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h * 0.86); g.lineTo(0, h); g.closePath();
    const fill = g.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, color); fill.addColorStop(1, shade(color, -0.25)); g.fillStyle = fill; g.fill();
    g.save(); g.clip();
    g.strokeStyle = accent; g.lineWidth = w * 0.035; g.strokeRect(w * 0.06, w * 0.06, w * 0.88, h * 0.82);
    g.restore();
    g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${Math.round(w * 0.075)}px 'Barlow','Inter',sans-serif`; spaced(g, "0.2em"); g.fillText(top.toUpperCase().slice(0, 18), w / 2, h * 0.15);
    spaced(g, "0.01em");
    fitFont(g, big.toUpperCase(), (s) => `${s}px 'Bebas Neue','Impact',sans-serif`, w * 0.42, w * 0.8);
    g.fillText(big.toUpperCase(), w / 2, h * 0.43);
    g.fillStyle = accent === "#000000" ? "#ffffff" : accent; g.font = `800 ${Math.round(w * 0.07)}px 'Barlow','Inter',sans-serif`; spaced(g, "0.16em");
    g.fillText(sub.toUpperCase().slice(0, 18), w / 2, h * 0.68);
    spaced(g, "0em");
  };
}

/** A graded card in its slab: a red-and-white label over the card. */
export function slabLabel(name: string, grade: string): Paint {
  return (g, w, h) => {
    g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c8102e"; g.fillRect(0, 0, w, h * 0.12); g.fillRect(0, h * 0.88, w, h * 0.12);
    g.fillStyle = "#111"; g.textBaseline = "middle"; g.textAlign = "left"; g.font = `800 ${Math.round(h * 0.26)}px 'Barlow','Inter',sans-serif`;
    g.fillText(name.toUpperCase().slice(0, 16), w * 0.05, h * 0.5);
    g.textAlign = "right"; g.font = `${Math.round(h * 0.5)}px 'Bebas Neue','Impact',sans-serif`; g.fillText(grade, w * 0.95, h * 0.52);
  };
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (k < 0 ? c * k : (255 - c) * k))));
  const r = f((n >> 16) & 255), gg = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (gg << 8) | b).toString(16).padStart(6, "0")}`;
}
