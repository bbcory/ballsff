/**
 * Draws a league rules sheet (league-rules-sheet.ts) as phone-screen images
 * (1080×1920, 9:16), so each page opens full screen with nothing cut off.
 * Sections are measured first and flow onto as many pages as they need; long
 * sections continue on the next page and every value wraps or shrinks to fit.
 * Fixed colors only (canvas exports go black with CSS variables).
 */
import type { RulesRow, RulesSection, RulesSheet } from "./league-rules-sheet";

const W = 1080;
const H = 1920;
const PAD = 60;
const CARD_PAD = 34;
const GAP = 22;
const FOOT = 120;
const C = {
  bg: "#0a0a0a",
  card: "#141414",
  cardEdge: "#2a2620",
  gold: "#d4af37",
  goldSoft: "#e9cf7a",
  fg: "#f5f2ea",
  muted: "#9a958a",
  line: "#26231e",
  chip: "#1c1a16",
};
const DISPLAY = "'Bebas Neue', Impact, 'Arial Narrow', sans-serif";
const SANS = "'Barlow', system-ui, -apple-system, 'Segoe UI', sans-serif";

type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, weight: number | string, size: number, family = SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !line) line = test;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  // A single word wider than the line gets squeezed by the caller's fit.
  return lines.length ? lines : [""];
}

/** Largest size (down to min) at which the text fits on one line. */
function fitSize(ctx: Ctx, text: string, weight: number | string, size: number, min: number, maxW: number, family = SANS) {
  let s = size;
  font(ctx, weight, s, family);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 2; font(ctx, weight, s, family); }
  return s;
}

/** Draw text squeezed horizontally if it still overflows at its smallest size. */
function fillFit(ctx: Ctx, text: string, x: number, y: number, maxW: number) {
  const w = ctx.measureText(text).width;
  if (w <= maxW) { ctx.fillText(text, x, y); return; }
  // Text alignment is relative to the origin, so left/center/right all survive the squeeze.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(maxW / w, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/* ---------------- Blocks ---------------- */

interface Block {
  height: number;
  draw: (ctx: Ctx, y: number) => void;
}

const INNER = W - PAD * 2 - CARD_PAD * 2;
const TITLE_H = 58;

function cardFrame(ctx: Ctx, y: number, h: number, title: string) {
  ctx.fillStyle = C.card;
  roundRect(ctx, PAD, y, W - PAD * 2, h, 28);
  ctx.fill();
  ctx.strokeStyle = C.cardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = C.gold;
  roundRect(ctx, PAD + CARD_PAD, y + CARD_PAD + 4, 8, 34, 4);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const size = fitSize(ctx, title.toUpperCase(), 800, 30, 22, INNER - 30);
  font(ctx, 800, size);
  ctx.fillStyle = C.fg;
  fillFit(ctx, title.toUpperCase(), PAD + CARD_PAD + 24, y + CARD_PAD + 32, INNER - 30);
}

/** One-column rows: label (+ note) on the left, value on the right; long values drop under the label. */
function rowLayout(ctx: Ctx, r: RulesRow) {
  font(ctx, 600, 31);
  const labelW = ctx.measureText(r.label).width;
  font(ctx, 800, 31);
  const valueW = ctx.measureText(r.value).width;
  const stacked = labelW + valueW + 30 > INNER;
  font(ctx, 800, 31);
  const valueLines = stacked ? wrap(ctx, r.value, INNER) : [r.value];
  font(ctx, 500, 23);
  const noteLines = r.note ? wrap(ctx, r.note, stacked ? INNER : INNER - valueW - 30) : [];
  const h = 16 + 34 + (stacked ? valueLines.length * 40 : 0) + noteLines.length * 30 + 14;
  return { stacked, valueLines, noteLines, h };
}

function rowsBlock(ctx: Ctx, title: string, rows: RulesRow[], columns: 1 | 2): Block {
  if (columns === 2) {
    const colW = (INNER - 24) / 2;
    const cellH = 98;
    const lines = Math.ceil(rows.length / 2);
    const height = CARD_PAD + TITLE_H + lines * cellH + CARD_PAD - 10;
    return {
      height,
      draw(c, y) {
        cardFrame(c, y, height, title);
        rows.forEach((r, i) => {
          const col = i % 2, line = Math.floor(i / 2);
          const x = PAD + CARD_PAD + col * (colW + 24);
          const cy = y + CARD_PAD + TITLE_H + line * cellH;
          c.fillStyle = C.chip;
          roundRect(c, x, cy, colW, cellH - 14, 18);
          c.fill();
          c.textAlign = "left";
          const ls = fitSize(c, r.label.toUpperCase(), 700, 22, 16, colW - 160);
          font(c, 700, ls);
          c.fillStyle = C.muted;
          const labelLines = wrap(c, r.label.toUpperCase(), colW - 170).slice(0, 2);
          labelLines.forEach((l, j) => fillFit(c, l, x + 22, cy + (labelLines.length > 1 ? 36 : 50) + j * 26, colW - 170));
          c.textAlign = "right";
          const vs = fitSize(c, r.value, 400, 58, 30, 150, DISPLAY);
          font(c, 400, vs, DISPLAY);
          c.fillStyle = r.value.startsWith("−") ? C.fg : C.goldSoft;
          fillFit(c, r.value, x + colW - 22, cy + 62, 150);
        });
      },
    };
  }
  const layouts = rows.map((r) => rowLayout(ctx, r));
  const height = CARD_PAD + TITLE_H + layouts.reduce((n, l) => n + l.h, 0) + CARD_PAD - 18;
  return {
    height,
    draw(c, y) {
      cardFrame(c, y, height, title);
      let cy = y + CARD_PAD + TITLE_H;
      rows.forEach((r, i) => {
        const l = layouts[i]!;
        if (i > 0) { c.fillStyle = C.line; c.fillRect(PAD + CARD_PAD, cy, INNER, 2); }
        const base = cy + 16 + 30;
        c.textAlign = "left";
        font(c, 600, 31);
        c.fillStyle = C.fg;
        fillFit(c, r.label, PAD + CARD_PAD, base, l.stacked ? INNER : INNER * 0.6);
        let ny = base;
        if (l.stacked) {
          font(c, 800, 31);
          c.fillStyle = C.goldSoft;
          l.valueLines.forEach((v, j) => fillFit(c, v, PAD + CARD_PAD, base + 40 * (j + 1), INNER));
          ny = base + 40 * l.valueLines.length;
        } else {
          c.textAlign = "right";
          font(c, 800, 31);
          c.fillStyle = C.goldSoft;
          fillFit(c, r.value, W - PAD - CARD_PAD, base, INNER);
          c.textAlign = "left";
        }
        font(c, 500, 23);
        c.fillStyle = C.muted;
        l.noteLines.forEach((n, j) => fillFit(c, n, PAD + CARD_PAD, ny + 32 + j * 30, INNER));
        cy += l.h;
      });
    },
  };
}

function lineupBlock(section: Extract<RulesSection, { kind: "lineup" }>): Block {
  const perRow = section.chips.length > 10 ? 6 : 5;
  const chipW = (INNER - (perRow - 1) * 14) / perRow;
  const chipH = 132;
  const chipLines = Math.ceil(section.chips.length / perRow);
  const extraH = 112;
  const height = CARD_PAD + TITLE_H + chipLines * (chipH + 14) + 12 + extraH + CARD_PAD - 10;
  return {
    height,
    draw(c, y) {
      cardFrame(c, y, height, section.title);
      section.chips.forEach((chip, i) => {
        const col = i % perRow, line = Math.floor(i / perRow);
        const x = PAD + CARD_PAD + col * (chipW + 14);
        const cy = y + CARD_PAD + TITLE_H + line * (chipH + 14);
        c.fillStyle = C.chip;
        roundRect(c, x, cy, chipW, chipH, 20);
        c.fill();
        c.strokeStyle = ["SF", "OP", "FLEX", "W/R", "W/T"].includes(chip.label) ? C.gold : C.cardEdge;
        c.lineWidth = 2;
        c.stroke();
        c.textAlign = "center";
        const s = fitSize(c, chip.label, 400, 64, 36, chipW - 16, DISPLAY);
        font(c, 400, s, DISPLAY);
        c.fillStyle = C.fg;
        c.fillText(chip.label, x + chipW / 2, cy + 74);
        font(c, 600, 18);
        c.fillStyle = C.muted;
        const sub = wrap(c, chip.sub, chipW - 14).slice(0, 2);
        sub.forEach((t, j) => fillFit(c, t, x + chipW / 2, cy + 100 + j * 20 - (sub.length - 1) * 4, chipW - 12));
      });
      const ey = y + CARD_PAD + TITLE_H + chipLines * (chipH + 14) + 12;
      const n = section.extras.length;
      const ew = (INNER - (n - 1) * 14) / n;
      section.extras.forEach((e, i) => {
        const x = PAD + CARD_PAD + i * (ew + 14);
        const total = e.label === "Total";
        c.fillStyle = total ? "rgba(212,175,55,0.14)" : C.chip;
        roundRect(c, x, ey, ew, extraH - 12, 18);
        c.fill();
        if (total) { c.strokeStyle = C.gold; c.lineWidth = 2; c.stroke(); }
        c.textAlign = "center";
        font(c, 400, 56, DISPLAY);
        c.fillStyle = total ? C.gold : C.fg;
        c.fillText(e.value, x + ew / 2, ey + 58);
        font(c, 700, 20);
        c.fillStyle = C.muted;
        c.fillText(e.label.toUpperCase(), x + ew / 2, ey + 86);
      });
    },
  };
}

function teamsBlock(title: string, teams: { name: string; manager: string; badge?: string }[]): Block {
  const colW = (INNER - 20) / 2;
  const cellH = 96;
  const lines = Math.ceil(teams.length / 2);
  const height = CARD_PAD + TITLE_H + lines * cellH + CARD_PAD - 14;
  return {
    height,
    draw(c, y) {
      cardFrame(c, y, height, title);
      teams.forEach((t, i) => {
        const col = i % 2, line = Math.floor(i / 2);
        const x = PAD + CARD_PAD + col * (colW + 20);
        const cy = y + CARD_PAD + TITLE_H + line * cellH;
        c.fillStyle = C.chip;
        roundRect(c, x, cy, colW, cellH - 12, 16);
        c.fill();
        c.textAlign = "left";
        const s = fitSize(c, t.name, 700, 28, 20, colW - (t.badge ? 80 : 36));
        font(c, 700, s);
        c.fillStyle = C.fg;
        fillFit(c, t.name, x + 18, cy + 38, colW - (t.badge ? 80 : 36));
        font(c, 500, 22);
        c.fillStyle = C.muted;
        fillFit(c, t.manager, x + 18, cy + 68, colW - 36);
        if (t.badge) {
          c.fillStyle = C.gold;
          roundRect(c, x + colW - 54, cy + 14, 38, 30, 8);
          c.fill();
          c.textAlign = "center";
          font(c, 800, 20);
          c.fillStyle = C.bg;
          c.fillText(t.badge, x + colW - 35, cy + 36);
        }
      });
    },
  };
}

function sectionBlocks(ctx: Ctx, s: RulesSection): (Block & { split?: (room: number) => [Block, RulesSection] | null })[] {
  if (s.kind === "lineup") return [lineupBlock(s)];
  if (s.kind === "teams") {
    const b = teamsBlock(s.title, s.teams);
    return [{ ...b, split: (room) => {
      const per = Math.floor((room - CARD_PAD * 2 - TITLE_H) / 96) * 2;
      if (per < 2 || per >= s.teams.length) return null;
      return [teamsBlock(s.title, s.teams.slice(0, per)), { ...s, title: `${s.title} (cont.)`, teams: s.teams.slice(per) }];
    } }];
  }
  const b = rowsBlock(ctx, s.title, s.rows, s.columns);
  return [{ ...b, split: (room) => {
    for (let n = s.rows.length - 1; n >= 2; n--) {
      const take = s.columns === 2 && n % 2 ? n - 1 : n;
      if (take < 2) break;
      const first = rowsBlock(ctx, s.title, s.rows.slice(0, take), s.columns);
      if (first.height <= room) return [first, { ...s, title: `${s.title} (cont.)`, rows: s.rows.slice(take) }];
    }
    return null;
  } }];
}

/* ---------------- Headers ---------------- */

interface HeroLayout { height: number; nameSize: number; nameLines: string[]; aboutLines: string[]; badgeRows: string[][] }

function heroLayout(ctx: Ctx, sheet: RulesSheet): HeroLayout {
  const maxW = W - PAD * 2;
  let nameSize = fitSize(ctx, sheet.name.toUpperCase(), 400, 150, 84, maxW, DISPLAY);
  font(ctx, 400, nameSize, DISPLAY);
  let nameLines = [sheet.name.toUpperCase()];
  if (ctx.measureText(nameLines[0]!).width > maxW) {
    nameSize = 96;
    font(ctx, 400, nameSize, DISPLAY);
    nameLines = wrap(ctx, sheet.name.toUpperCase(), maxW).slice(0, 2);
  }
  font(ctx, 500, 31);
  const aboutLines = wrap(ctx, sheet.about, maxW - 60);
  font(ctx, 700, 26);
  const badgeRows: string[][] = [[]];
  let rowW = 0;
  for (const b of sheet.badges) {
    const w = ctx.measureText(b.toUpperCase()).width + 44 + 12;
    if (rowW + w > maxW && badgeRows[badgeRows.length - 1]!.length) { badgeRows.push([]); rowW = 0; }
    badgeRows[badgeRows.length - 1]!.push(b);
    rowW += w;
  }
  const height = 150 + nameLines.length * (nameSize * 0.92) + 16 + 78 + 50 + badgeRows.length * 62 + 24 + (aboutLines.length * 42 + 56) + 26 + 160 + 10;
  return { height, nameSize, nameLines, aboutLines, badgeRows };
}

function brandRow(ctx: Ctx, page: number, pages: number) {
  ctx.fillStyle = C.gold;
  ctx.fillRect(0, 0, W, 10);
  ctx.textAlign = "left";
  font(ctx, 800, 26);
  ctx.fillStyle = C.gold;
  ctx.fillText("BB SPORTS  ·  LEAGUE RULES", PAD, 84);
  ctx.textAlign = "right";
  font(ctx, 700, 26);
  ctx.fillStyle = C.muted;
  ctx.fillText(`${page} / ${pages}`, W - PAD, 84);
}

function drawHero(ctx: Ctx, sheet: RulesSheet, l: HeroLayout, page: number, pages: number) {
  brandRow(ctx, page, pages);
  let y = 150;
  ctx.textAlign = "left";
  font(ctx, 400, l.nameSize, DISPLAY);
  ctx.fillStyle = C.fg;
  for (const line of l.nameLines) {
    y += l.nameSize * 0.92;
    fillFit(ctx, line, PAD, y - l.nameSize * 0.12, W - PAD * 2);
  }
  y += 16;
  const ts = fitSize(ctx, sheet.title.toUpperCase(), 400, 78, 48, W - PAD * 2, DISPLAY);
  font(ctx, 400, ts, DISPLAY);
  ctx.fillStyle = C.gold;
  fillFit(ctx, sheet.title.toUpperCase(), PAD, y + 64, W - PAD * 2);
  y += 78;
  font(ctx, 600, 30);
  ctx.fillStyle = C.muted;
  fillFit(ctx, sheet.subtitle, PAD, y + 34, W - PAD * 2);
  y += 50;
  // badges
  for (const row of l.badgeRows) {
    let x = PAD;
    for (const b of row) {
      font(ctx, 700, 26);
      const w = ctx.measureText(b.toUpperCase()).width + 44;
      const first = b === sheet.badges[0];
      ctx.fillStyle = first ? C.gold : C.chip;
      roundRect(ctx, x, y + 10, w, 48, 24);
      ctx.fill();
      if (!first) { ctx.strokeStyle = C.cardEdge; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.textAlign = "left";
      ctx.fillStyle = first ? C.bg : C.fg;
      ctx.fillText(b.toUpperCase(), x + 22, y + 44);
      x += w + 12;
    }
    y += 62;
  }
  y += 24;
  // about
  const aboutH = l.aboutLines.length * 42 + 56;
  ctx.fillStyle = "rgba(212,175,55,0.08)";
  roundRect(ctx, PAD, y, W - PAD * 2, aboutH, 24);
  ctx.fill();
  ctx.fillStyle = C.gold;
  roundRect(ctx, PAD, y, 8, aboutH, 4);
  ctx.fill();
  font(ctx, 500, 31);
  ctx.fillStyle = C.fg;
  ctx.textAlign = "left";
  l.aboutLines.forEach((line, i) => ctx.fillText(line, PAD + 34, y + 54 + i * 42));
  y += aboutH + 26;
  // tiles
  const n = sheet.tiles.length;
  const tw = (W - PAD * 2 - (n - 1) * 16) / n;
  sheet.tiles.forEach((t, i) => {
    const x = PAD + i * (tw + 16);
    ctx.fillStyle = C.card;
    roundRect(ctx, x, y, tw, 150, 22);
    ctx.fill();
    ctx.strokeStyle = C.cardEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    const vs = fitSize(ctx, t.value, 400, 76, 40, tw - 24, DISPLAY);
    font(ctx, 400, vs, DISPLAY);
    ctx.fillStyle = C.gold;
    fillFit(ctx, t.value, x + tw / 2, y + 88, tw - 24);
    font(ctx, 700, 22);
    ctx.fillStyle = C.muted;
    ctx.fillText(t.label.toUpperCase(), x + tw / 2, y + 126);
  });
}

const COMPACT_H = 250;

function drawCompactHeader(ctx: Ctx, sheet: RulesSheet, page: number, pages: number) {
  brandRow(ctx, page, pages);
  ctx.textAlign = "left";
  const s = fitSize(ctx, sheet.name.toUpperCase(), 400, 84, 48, W - PAD * 2, DISPLAY);
  font(ctx, 400, s, DISPLAY);
  ctx.fillStyle = C.fg;
  fillFit(ctx, sheet.name.toUpperCase(), PAD, 172, W - PAD * 2);
  const t = fitSize(ctx, sheet.title.toUpperCase(), 400, 44, 30, W - PAD * 2, DISPLAY);
  font(ctx, 400, t, DISPLAY);
  ctx.fillStyle = C.gold;
  fillFit(ctx, `${sheet.title} · ${sheet.subtitle}`.toUpperCase(), PAD, 222, W - PAD * 2);
}

function drawBackground(ctx: Ctx) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, 120, 20, W * 0.85, 120, 900);
  glow.addColorStop(0, "rgba(212,175,55,0.20)");
  glow.addColorStop(1, "rgba(212,175,55,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(245,242,234,0.03)";
  ctx.lineWidth = 2;
  for (let x = -H; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
}

function drawFooter(ctx: Ctx, stamp: string) {
  ctx.fillStyle = C.line;
  ctx.fillRect(PAD, H - FOOT + 20, W - PAD * 2, 2);
  ctx.textAlign = "left";
  font(ctx, 400, 40, DISPLAY);
  ctx.fillStyle = C.fg;
  ctx.fillText("BBSPORTS.APP", PAD, H - 46);
  ctx.textAlign = "right";
  font(ctx, 600, 24);
  ctx.fillStyle = C.muted;
  ctx.fillText(stamp, W - PAD, H - 50);
}

/* ---------------- Pages ---------------- */

export async function drawRulesPages(sheet: RulesSheet): Promise<Blob[]> {
  if (typeof document !== "undefined" && document.fonts) {
    await Promise.all([document.fonts.load(`400 80px 'Bebas Neue'`), document.fonts.load(`700 30px 'Barlow'`), document.fonts.load(`500 30px 'Barlow'`)]).catch(() => null);
    await document.fonts.ready;
  }
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Image generation isn't available on this device.");
  const hero = heroLayout(measure, sheet);

  // Lay out: which blocks go on which page, at what y.
  const pages: { block: Block; y: number }[][] = [[]];
  let y = hero.height + 10;
  const bottom = H - FOOT;
  const queue: RulesSection[] = [...sheet.sections];
  while (queue.length) {
    const s = queue.shift()!;
    const [b] = sectionBlocks(measure, s);
    if (!b) continue;
    const room = bottom - y;
    if (b.height > room) {
      const fillIdx = queue.findIndex((later) => {
        const [lb] = sectionBlocks(measure, later);
        return !!lb && lb.height <= room;
      });
      if (fillIdx >= 0) {
        const [later] = queue.splice(fillIdx, 1);
        const [lb] = sectionBlocks(measure, later!);
        pages[pages.length - 1]!.push({ block: lb!, y });
        y += lb!.height + GAP;
        queue.unshift(s);
        continue;
      }
    }
    if (b.height <= room) {
      pages[pages.length - 1]!.push({ block: b, y });
      y += b.height + GAP;
      continue;
    }
    const fresh = bottom - COMPACT_H;
    // Only split a section that can't fit whole even on a fresh page.
    const part = b.split && b.height > fresh && room > 300 ? b.split(room) : null;
    if (part) {
      pages[pages.length - 1]!.push({ block: part[0], y });
      queue.unshift(part[1]);
    } else {
      queue.unshift(s);
      if (y === COMPACT_H && pages.length > 1) {
        // Taller than a page and can't split: place it anyway rather than loop.
        pages[pages.length - 1]!.push({ block: b, y });
        queue.shift();
        y += b.height + GAP;
        continue;
      }
    }
    pages.push([]);
    y = COMPACT_H;
  }
  const used = pages.filter((p, i) => i === 0 || p.length);
  const stamp = `Updated ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  const blobs: Blob[] = [];
  for (let i = 0; i < used.length; i++) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image generation isn't available on this device.");
    drawBackground(ctx);
    if (i === 0) drawHero(ctx, sheet, hero, 1, used.length);
    else drawCompactHeader(ctx, sheet, i + 1, used.length);
    for (const { block, y: by } of used[i]!) block.draw(ctx, by);
    drawFooter(ctx, stamp);
    blobs.push(await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not create the image."))), "image/png")));
  }
  return blobs;
}

/** Save each page: straight to Photos in the app, one share sheet with every page elsewhere, or downloads. */
export async function saveRulesPages(blobs: Blob[], baseName: string) {
  const files = blobs.map((b, i) => new File([b], `${baseName}-${i + 1}.png`, { type: "image/png" }));
  try {
    const { saveImageToPhotos } = await import("./median-native");
    let saved = 0;
    for (const b of blobs) if (await saveImageToPhotos(b)) saved++;
    if (saved === blobs.length) return "photos" as const;
  } catch { /* fall back to the browser */ }
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.share && (!nav.canShare || nav.canShare({ files }))) {
    try { await nav.share({ files, title: baseName }); return "shared" as const; }
    catch (e) { if (e instanceof DOMException && e.name === "AbortError") return "cancelled" as const; }
  }
  for (const f of files) {
    const href = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = href;
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }
  return "downloaded" as const;
}
