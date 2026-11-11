import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Images, MonitorPlay } from "lucide-react";
import { toast } from "sonner";
import { saveImageToPhotos } from "@/lib/median-native";
import { makeZip } from "@/lib/zip";
import { BRAND_MARK } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { talkPages, type TalkBoard, type TalkPage, type TalkRow, type TalkTrend } from "./talk-board-model";

/**
 * Talk-over board: a 1080x1920 background for TikTok's green screen. Painted
 * on a canvas (own palette, like the cover) so the saved PNG matches the
 * preview. Built for a phone viewer:
 *  - everything sits in the top 60–65%, so the creator stands in the bottom
 *    part without covering it and TikTok's caption never overlaps;
 *  - nothing under the top status zone, and the lower right stays clear of
 *    TikTok's button rail;
 *  - big type only: no line smaller than 28px on the 1080 canvas.
 */
const W = 1080, H = 1920;
const TOP = 150, LEFT = 64, RIGHT = W - 64;
/** Where the info zone ends: the overview keeps the bottom 40% free; a player's own sheet runs a little lower to fit every number. */
const BOTTOM_ALL = 1150, BOTTOM_SOLO = 1264;
const INK = "#070708", PANEL = "rgba(255,255,255,0.055)", LINE = "rgba(226,190,106,0.38)";
const GOLD = "#e2be6a", GOLD_HI = "#fbeec4", GOLD_LO = "#9c7424", WHITE = "#f7f3ea", SOFT = "rgba(247,243,234,0.74)";
const DISPLAY = '"Bebas Neue", Impact, sans-serif', SANS = '"Barlow", system-ui, sans-serif';

type Ctx = CanvasRenderingContext2D;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => resolve(i.naturalWidth ? i : null); i.onerror = () => resolve(null); i.src = src; });
}
function metal(ctx: Ctx, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD_HI); g.addColorStop(0.45, GOLD); g.addColorStop(1, GOLD_LO);
  return g;
}
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const spaced = (ctx: Ctx, px: number) => { (ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`; };
const font = (ctx: Ctx, size: number, family: string, weight = "") => { ctx.font = `${weight}${size}px ${family}`; };

/** Largest size (start → min) at which the text fits the width. */
function fit(ctx: Ctx, text: string, max: number, start: number, min: number, family: string, weight = "") {
  let size = start;
  for (; size > min; size -= 2) { font(ctx, size, family, weight); if (ctx.measureText(text).width <= max) break; }
  font(ctx, size, family, weight);
  return size;
}
/** Cut with an ellipsis at the current font. */
function clip(ctx: Ctx, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
/** Word-wrap at the current font, at most `lines` lines (the last one clipped). */
function wrap(ctx: Ctx, text: string, max: number, lines: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  kept[lines - 1] = clip(ctx, out.slice(lines - 1).join(" "), max);
  return kept;
}

async function photoOf(row: TalkRow) {
  for (const src of row.photo ?? []) { const img = await loadImage(src); if (img) return img; }
  return null;
}
/** Round headshot on a dark disc with a gold ring (the photo is cropped from the top so the face stays in). */
function portrait(ctx: Ctx, img: HTMLImageElement, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
  const bg = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  bg.addColorStop(0, "#3a3323"); bg.addColorStop(1, "#141416");
  ctx.fillStyle = bg; ctx.fill(); ctx.clip();
  const scale = (r * 2) / img.naturalWidth * 1.12, w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  ctx.drawImage(img, cx - w / 2, cy - r + r * 0.12, w, h);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(3, r * 0.06); ctx.strokeStyle = metal(ctx, cx - r, cy - r, cx + r, cy + r); ctx.stroke();
}

/** Week-by-week bars: value on top, week below, the latest week in full gold. */
function bars(ctx: Ctx, trend: TalkTrend, x: number, y: number, w: number, h: number) {
  roundRect(ctx, x, y, w, h, 18); ctx.fillStyle = PANEL; ctx.fill();
  spaced(ctx, 2); font(ctx, 28, SANS, "700 "); ctx.fillStyle = GOLD; ctx.textAlign = "left"; ctx.fillText(clip(ctx, trend.label.toUpperCase(), w - 40), x + 20, y + 40); spaced(ctx, 0);
  const pts = trend.points, n = pts.length, max = Math.max(1, ...pts.map((p) => p.v));
  const top = y + 92, floor = y + h - 46, slot = (w - 40) / n, bw = Math.min(84, slot * 0.62);
  pts.forEach((p, i) => {
    const cx = x + 20 + slot * (i + 0.5), bh = Math.max(6, ((floor - top) * Math.max(0, p.v)) / max), last = i === n - 1;
    roundRect(ctx, cx - bw / 2, floor - bh, bw, bh, 8);
    ctx.fillStyle = last ? metal(ctx, 0, floor - bh, 0, floor) : "rgba(226,190,106,0.34)"; ctx.fill();
    ctx.textAlign = "center";
    font(ctx, 30, SANS, "800 "); ctx.fillStyle = last ? GOLD_HI : WHITE; ctx.fillText(Number.isInteger(p.v) ? String(p.v) : p.v.toFixed(1), cx, floor - bh - 10);
    font(ctx, 26, SANS, "600 "); ctx.fillStyle = SOFT; ctx.fillText(p.x, cx, floor + 34);
  });
  ctx.textAlign = "left";
}

/** Gold pill with dark text; returns its width. */
function pill(ctx: Ctx, text: string, x: number, baseline: number, size: number) {
  spaced(ctx, 2); font(ctx, size, SANS, "800 ");
  const label = text.toUpperCase(), w = ctx.measureText(label).width + size * 0.9, h = size * 1.5;
  roundRect(ctx, x, baseline - size * 1.08, w, h, h / 2);
  ctx.fillStyle = metal(ctx, x, baseline - size, x + w, baseline); ctx.fill();
  ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.fillText(label, x + size * 0.45, baseline);
  spaced(ctx, 0);
  return w;
}

function ground(ctx: Ctx, BOTTOM: number) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  let glow = ctx.createRadialGradient(W * 0.2, 260, 20, W * 0.2, 260, 900);
  glow.addColorStop(0, "rgba(226,190,106,0.17)"); glow.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // A soft floor light where the creator stands.
  glow = ctx.createRadialGradient(W / 2, 1640, 40, W / 2, 1640, 700);
  glow.addColorStop(0, "rgba(226,190,106,0.20)"); glow.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, BOTTOM, W, H - BOTTOM);
  ctx.save(); ctx.strokeStyle = WHITE; ctx.globalAlpha = 0.025; ctx.lineWidth = 2;
  for (let x = -H; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.47, 0); ctx.stroke(); }
  ctx.restore();
  const fl = ctx.createLinearGradient(LEFT, 0, RIGHT, 0);
  fl.addColorStop(0, "rgba(226,190,106,0)"); fl.addColorStop(0.5, LINE); fl.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = fl; ctx.fillRect(LEFT, BOTTOM + 26, RIGHT - LEFT, 2);
}

function brand(ctx: Ctx, logo: HTMLImageElement | null, kicker: string) {
  const y = TOP + 44;
  let x = LEFT;
  if (logo) { ctx.save(); ctx.beginPath(); ctx.arc(x + 26, y - 16, 26, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, x, y - 42, 52, 52); ctx.restore(); x += 66; }
  ctx.textAlign = "left"; font(ctx, 48, DISPLAY); spaced(ctx, 3);
  ctx.fillStyle = WHITE; ctx.fillText("BB", x, y); const bb = ctx.measureText("BB ").width;
  ctx.fillStyle = metal(ctx, x + bb, y - 40, x + bb + 150, y); ctx.fillText("SPORTS", x + bb, y);
  const used = x + bb + ctx.measureText("SPORTS").width + 30;
  spaced(ctx, 3);
  const text = kicker.toUpperCase();
  fit(ctx, text, RIGHT - used, 30, 22, SANS, "700 ");
  ctx.fillStyle = GOLD; ctx.textAlign = "right"; ctx.fillText(clip(ctx, text, RIGHT - used), RIGHT, y - 6);
  ctx.textAlign = "left"; spaced(ctx, 0);
  ctx.fillStyle = metal(ctx, LEFT, 0, RIGHT, 0); ctx.fillRect(LEFT, y + 22, RIGHT - LEFT, 3);
  return y + 25;
}

/** Headline in a fixed box: as big as fits in up to two lines. Returns the y where it ends. */
function headline(ctx: Ctx, text: string, top: number, boxH: number) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const maxW = RIGHT - LEFT;
  let size = 132, lines: string[] = [];
  for (; size >= 56; size -= 4) {
    font(ctx, size, DISPLAY);
    lines = []; let line = "";
    for (const w of words) { const next = line ? `${line} ${w}` : w; if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = w; } else line = next; }
    if (line) lines.push(line);
    if (lines.length <= 2 && lines.length * size * 0.92 <= boxH && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
  }
  if (lines.length > 2) lines = [lines[0]!, clip(ctx, lines.slice(1).join(" "), maxW)];
  lines.forEach((l, i) => {
    const y = top + size * 0.84 + i * size * 0.92;
    ctx.fillStyle = i === lines.length - 1 && lines.length > 1 ? metal(ctx, 0, y - size * 0.8, 0, y) : WHITE;
    ctx.fillText(l, LEFT, y);
  });
  return top + lines.length * size * 0.92 + 8;
}

function overview(ctx: Ctx, page: TalkPage, top: number, photos: (HTMLImageElement | null)[]) {
  const BOTTOM = BOTTOM_ALL;
  const rows = page.rows;
  const n = rows.length, gap = 14;
  const h = Math.min(236, (BOTTOM - top - gap * (n - 1)) / n);
  rows.forEach((r, i) => {
    const y = top + i * (h + gap);
    roundRect(ctx, LEFT, y, RIGHT - LEFT, h, 22); ctx.fillStyle = PANEL; ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = metal(ctx, LEFT, y, LEFT, y + h); roundRect(ctx, LEFT, y + 14, 8, h - 28, 4); ctx.fill();
    const img = photos[i], pr = Math.min(64, (h - 24) / 2);
    if (img) portrait(ctx, img, LEFT + 30 + pr, y + h / 2, pr);
    const x = LEFT + 30 + (img ? pr * 2 + 22 : 0), pad = Math.max(12, h * 0.1);
    // Big number on the right.
    let valueW = 0;
    if (r.value) {
      const vs = fit(ctx, r.value, 230, Math.min(104, h * 0.5), 44, DISPLAY);
      valueW = Math.max(ctx.measureText(r.value).width, 120) + 30;
      ctx.textAlign = "right"; ctx.fillStyle = metal(ctx, 0, y + pad, 0, y + pad + vs);
      const vy = y + h / 2 + vs * 0.22 - (r.unit ? 14 : 0);
      ctx.fillText(r.value, RIGHT - 26, vy);
      if (r.unit) { spaced(ctx, 2); fit(ctx, r.unit.toUpperCase(), valueW, 28, 22, SANS, "700 "); ctx.fillStyle = SOFT; ctx.fillText(r.unit.toUpperCase(), RIGHT - 26, vy + 36); spaced(ctx, 0); }
      ctx.textAlign = "left";
    }
    const textW = RIGHT - 26 - valueW - x;
    const nameSize = Math.max(42, Math.min(70, h * 0.34)), lineSize = h >= 150 ? 30 : 28;
    let base = y + pad + nameSize * 0.8;
    fit(ctx, r.name.toUpperCase(), textW, nameSize, 36, DISPLAY);
    ctx.fillStyle = WHITE; ctx.fillText(clip(ctx, r.name.toUpperCase(), textW), x, base);
    // Call + meta.
    base += lineSize + 14;
    if (base <= y + h - 8) {
      let mx = x;
      if (r.call) mx += pill(ctx, r.call, x, base, lineSize - 4) + 12;
      font(ctx, lineSize, SANS, "600 "); ctx.fillStyle = SOFT;
      if (r.meta) ctx.fillText(clip(ctx, r.meta, x + textW - mx), mx, base);
    }
    // Then the key facts, then the why, as far as the row has room.
    const extras: { text: string; gold: boolean }[] = [];
    // As many facts as fit whole on one line (two, else one).
    const factLine = (k: number) => r.facts.slice(0, k).map((f) => (f.label ? `${f.label}: ${f.value}` : f.value)).join("   ·   ");
    font(ctx, lineSize, SANS, "700 ");
    const facts = ctx.measureText(factLine(2)).width <= textW ? factLine(2) : factLine(1);
    if (facts) extras.push({ text: facts, gold: true });
    if (r.why) extras.push({ text: r.why, gold: false });
    for (const e of extras) {
      base += lineSize + 12;
      if (base > y + h - 10) break;
      font(ctx, lineSize, SANS, e.gold ? "700 " : "500 "); ctx.fillStyle = e.gold ? GOLD : WHITE;
      ctx.fillText(clip(ctx, e.text, textW), x, base);
    }
  });
}

function solo(ctx: Ctx, row: TalkRow, top: number, img: HTMLImageElement | null) {
  const BOTTOM = BOTTOM_SOLO;
  const fullW = RIGHT - LEFT;
  // Headshot top right; the name takes the rest.
  const pr = 92, headW = img ? fullW - pr * 2 - 28 : fullW;
  if (img) portrait(ctx, img, RIGHT - pr, top + pr + 2, pr);
  // Name: one big line, or two when it's long.
  const upper = row.name.toUpperCase(), parts = upper.split(" ");
  let y = top;
  font(ctx, 96, DISPLAY);
  if (parts.length > 1 && ctx.measureText(upper).width > headW) {
    const first = parts[0]!, rest = parts.slice(1).join(" ");
    const s1 = fit(ctx, first, headW, 84, 48, DISPLAY); ctx.fillStyle = WHITE; ctx.fillText(first, LEFT, y + s1 * 0.84);
    const s2 = fit(ctx, rest, headW, 104, 52, DISPLAY); ctx.fillStyle = metal(ctx, 0, y + s1, 0, y + s1 + s2); ctx.fillText(clip(ctx, rest, headW), LEFT, y + s1 * 0.9 + s2 * 0.84);
    y += s1 * 0.9 + s2 * 0.9;
  } else {
    const ns = fit(ctx, upper, headW, 150, 60, DISPLAY);
    y += ns * 0.84; ctx.fillStyle = WHITE; ctx.fillText(upper, LEFT, y);
  }
  // Call + meta.
  y += 56;
  let mx = LEFT;
  if (row.call) mx += pill(ctx, row.call, LEFT, y, 34) + 16;
  font(ctx, 36, SANS, "600 "); ctx.fillStyle = SOFT;
  if (row.meta) ctx.fillText(clip(ctx, row.meta, LEFT + headW - mx), mx, y);
  y = Math.max(y + 30, img ? top + pr * 2 + 22 : 0);
  // The big number with its one-line context.
  if (row.value) {
    const boxH = 176;
    roundRect(ctx, LEFT, y, fullW, boxH, 24); ctx.fillStyle = PANEL; ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
    const vs = fit(ctx, row.value, 330, 150, 70, DISPLAY);
    const vw = Math.max(ctx.measureText(row.value).width, 150);
    ctx.fillStyle = metal(ctx, 0, y + 14, 0, y + 14 + vs); ctx.fillText(row.value, LEFT + 28, y + boxH / 2 + vs * 0.3 - (row.unit ? 16 : 0));
    if (row.unit) { spaced(ctx, 2); fit(ctx, row.unit.toUpperCase(), vw + 60, 30, 22, SANS, "700 "); ctx.fillStyle = SOFT; ctx.fillText(row.unit.toUpperCase(), LEFT + 30, y + boxH - 22); spaced(ctx, 0); }
    if (row.note) {
      const nx = LEFT + 28 + vw + 44;
      font(ctx, 36, SANS, "600 "); ctx.fillStyle = WHITE;
      const lines = wrap(ctx, row.note, RIGHT - 28 - nx, 3);
      const startY = y + boxH / 2 - ((lines.length - 1) * 44) / 2 + 12;
      lines.forEach((l, i) => ctx.fillText(l, nx, startY + i * 44));
    }
    y += boxH + 18;
  }
  // The why, pinned to the bottom of the info zone.
  let whyTop = BOTTOM;
  if (row.why) {
    font(ctx, 34, SANS, "600 ");
    const lines = wrap(ctx, row.why, fullW - 44, 3);
    const boxH = lines.length * 44 + 30;
    whyTop = BOTTOM - boxH;
    ctx.fillStyle = metal(ctx, LEFT, whyTop, LEFT, BOTTOM); roundRect(ctx, LEFT, whyTop, 8, boxH, 4); ctx.fill();
    ctx.fillStyle = WHITE; lines.forEach((l, i) => ctx.fillText(l, LEFT + 30, whyTop + 46 + i * 44));
    whyTop -= 18;
  }
  // Facts: two columns, as many rows as fit. A trend chart takes the left column of the first two rows.
  const colGap = 16, colW = (fullW - colGap) / 2;
  const fitRows = Math.max(0, Math.floor((whyTop - y + 12) / (104 + 12)));
  // Cells stretch a little so the sheet runs flush to the why instead of leaving a gap.
  const usedRows = Math.min(fitRows, Math.max(row.trend ? 2 : 0, Math.ceil((row.facts.length + (row.trend && fitRows >= 2 ? 2 : 0)) / 2)));
  const cellH = usedRows ? Math.min(136, Math.max(104, (whyTop - y - 12 * (usedRows - 1)) / usedRows)) : 104;
  const chart = row.trend && fitRows >= 2 ? row.trend : null;
  if (chart) bars(ctx, chart, LEFT, y, colW, cellH * 2 + 12);
  // Cell slots in reading order, skipping the two the chart covers.
  const slots: { col: number; line: number }[] = [];
  for (let line = 0; line < fitRows; line++) for (let col = 0; col < 2; col++) if (!(chart && col === 0 && line < 2)) slots.push({ col, line });
  const facts = row.facts.slice(0, slots.length);
  facts.forEach((f, i) => {
    const slot = slots[i]!;
    const wide = i === facts.length - 1 && slot.col === 0;
    const cx = LEFT + slot.col * (colW + colGap), cy = y + slot.line * (cellH + 12), cw = wide ? fullW : colW;
    roundRect(ctx, cx, cy, cw, cellH, 18); ctx.fillStyle = PANEL; ctx.fill();
    if (f.label) {
      spaced(ctx, 2); font(ctx, 28, SANS, "700 "); ctx.fillStyle = GOLD; ctx.fillText(clip(ctx, f.label.toUpperCase(), cw - 40), cx + 20, cy + 38); spaced(ctx, 0);
      fit(ctx, f.value, cw - 40, cellH > 120 ? 52 : 44, 30, SANS, "700 "); ctx.fillStyle = WHITE; ctx.fillText(clip(ctx, f.value, cw - 40), cx + 20, cy + cellH - 20);
    } else {
      font(ctx, 34, SANS, "600 "); ctx.fillStyle = WHITE;
      const lines = wrap(ctx, f.value, cw - 40, 2);
      lines.forEach((l, k) => ctx.fillText(l, cx + 20, cy + (lines.length === 1 ? 64 : 44) + k * 42));
    }
  });
}

export async function paintTalkBoard(canvas: HTMLCanvasElement, page: TalkPage) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  await document.fonts.load('100px "Bebas Neue"').catch(() => undefined);
  await document.fonts.load('700 40px "Barlow"').catch(() => undefined);
  const logo = await loadImage(BRAND_MARK);
  ground(ctx, page.solo ? BOTTOM_SOLO : BOTTOM_ALL);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  const photos = await Promise.all(page.rows.map(photoOf));
  let y = brand(ctx, logo, page.kicker) + 22;
  if (page.solo && page.rows[0]) { solo(ctx, page.rows[0], y, photos[0] ?? null); return; }
  y = headline(ctx, page.title || "BB Sports", y, 190) + 10;
  if (page.verdict) {
    fit(ctx, page.verdict, RIGHT - LEFT, 38, 28, SANS, "700 ");
    ctx.fillStyle = GOLD; ctx.fillText(clip(ctx, page.verdict, RIGHT - LEFT), LEFT, y + 34);
    y += 58;
  }
  overview(ctx, page, y, photos);
}

async function pngOf(page: TalkPage) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  await paintTalkBoard(c, page);
  return new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

/** Preview + save for a post's talk-over backgrounds. */
export function TalkBoardPanel({ board }: { board: TalkBoard | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pages = useMemo(() => (board ? talkPages(board) : []), [board]);
  const [at, setAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const page = pages[Math.min(at, pages.length - 1)] ?? null;
  const key = JSON.stringify(page);
  useEffect(() => { if (ref.current && page) void paintTalkBoard(ref.current, page); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveOne() {
    if (!page || saving) return; setSaving(true);
    try {
      const blob = await pngOf(page); if (!blob) throw new Error("Export failed");
      try { if (await saveImageToPhotos(blob)) { toast.success("Background saved to your camera roll"); return; } } catch { /* fall back */ }
      const file = new File([blob], `bb-sports-background-${Date.now()}.png`, { type: "image/png" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try { await navigator.share({ files: [file], title: "BB Sports background" }); return; } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
      }
      download(blob, file.name); toast.success("Background downloaded");
    } catch (e) { console.error("Talk board export failed", e); toast.error("Couldn't save the background. Please try again."); } finally { setSaving(false); }
  }
  async function saveAll() {
    if (!pages.length || saving) return; setSaving(true);
    try {
      const blobs: Blob[] = [];
      for (const p of pages) { const b = await pngOf(p); if (!b) throw new Error("Export failed"); blobs.push(b); }
      // In the app: straight to the camera roll, in talking order.
      let toPhotos = 0;
      for (const b of blobs) { try { if (await saveImageToPhotos(b)) toPhotos++; else break; } catch { break; } }
      if (toPhotos === blobs.length) { toast.success(`${blobs.length} backgrounds saved to your camera roll`); return; }
      const entries = await Promise.all(blobs.slice(toPhotos).map(async (b, i) => ({ name: `${String(toPhotos + i + 1).padStart(2, "0")}-${(pages[toPhotos + i]?.label ?? "page").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`, data: new Uint8Array(await b.arrayBuffer()) })));
      download(new Blob([makeZip(entries).buffer as ArrayBuffer], { type: "application/zip" }), `bb-sports-backgrounds-${Date.now()}.zip`);
      toast.success("Backgrounds downloaded");
    } catch (e) { console.error("Talk board export failed", e); toast.error("Couldn't save the backgrounds. Please try again."); } finally { setSaving(false); }
  }

  if (!page) return <section aria-label="Talk-over background" className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground"><p className="flex items-center gap-2 font-semibold text-foreground"><MonitorPlay className="h-4 w-4" />Talk-over background</p><p className="mt-1">Add players or items to the post and a green-screen background with every number to talk through is built from it.</p></section>;
  return <section aria-label="Talk-over background" className="space-y-3 rounded-md border border-border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 font-semibold"><MonitorPlay className="h-4 w-4 text-dynasty" />Talk-over background</p><div className="flex gap-2">{pages.length > 1 && <Button size="sm" variant="secondary" disabled={saving} onClick={() => void saveAll()}><Images className="h-4 w-4" />{saving ? "Saving…" : `Save all ${pages.length}`}</Button>}<Button size="sm" disabled={saving} onClick={() => void saveOne()}><Download className="h-4 w-4" />Save</Button></div></div>
    <p className="text-[11px] text-muted-foreground">For TikTok's green screen: the info stays in the top part with big type, so you can stand in the bottom part and point at it. One page for the whole post, plus one per player with all his numbers.</p>
    {pages.length > 1 && <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Background pages">{pages.map((p, i) => <Button key={p.key} size="sm" role="tab" aria-selected={p.key === page.key} variant={p.key === page.key ? "secondary" : "outline"} className="shrink-0" onClick={() => setAt(i)}>{i + 1} · {p.label}</Button>)}</div>}
    <canvas ref={ref} width={W} height={H} className="mx-auto block w-full max-w-[300px] rounded-md" aria-label="Talk-over background preview" />
  </section>;
}
