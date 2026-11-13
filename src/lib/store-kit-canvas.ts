/**
 * Browser-only: draws one App Store screenshot panel (black + gold, headline,
 * phone bezel, your raw screenshot inside) at an exact App Store size.
 * Fixed colors on purpose — exports must look the same in every theme.
 */
import { CREATIVE_COPY, fitCover, panelLayout, searchPhones, wrapLines, type StoreCreative, type StorePanel, type StoreSize } from "./store-kit";
import { BRAND_MARK } from "./brand";

const BG = "#07070a";
const GOLD = "#d4a93a";
const GOLD_SOFT = "#f0d27a";
const FG = "#f7f4ec";
const MUTED = "#a39c8c";
const BEZEL = "#141418";

async function loadImage(src: string | Blob): Promise<HTMLImageElement> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    if (typeof src !== "string") setTimeout(() => URL.revokeObjectURL(url), 5_000);
  }
}

export async function renderStorePanel(panel: StorePanel, size: StoreSize, screenshot: Blob | null): Promise<Blob> {
  await document.fonts.ready;
  const L = panelLayout(size);
  const c = document.createElement("canvas");
  c.width = L.w; c.height = L.h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");

  // Background with a gold glow behind the phone.
  ctx.fillStyle = BG; ctx.fillRect(0, 0, L.w, L.h);
  const glow = ctx.createRadialGradient(L.w / 2, L.frame.y + L.frame.h * 0.35, 0, L.w / 2, L.frame.y + L.frame.h * 0.35, L.w * 0.9);
  glow.addColorStop(0, "rgba(212,169,58,0.32)");
  glow.addColorStop(0.55, "rgba(212,169,58,0.06)");
  glow.addColorStop(1, "rgba(212,169,58,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, L.w, L.h);

  // Thin gold rule at the very top.
  const rule = ctx.createLinearGradient(0, 0, L.w, 0);
  rule.addColorStop(0, "rgba(212,169,58,0)"); rule.addColorStop(0.5, GOLD); rule.addColorStop(1, "rgba(212,169,58,0)");
  ctx.fillStyle = rule; ctx.fillRect(0, 0, L.w, Math.max(4, Math.round(L.w / 320)));

  // Brand kicker: mark + wordmark above the headline.
  try {
    const mark = await loadImage(BRAND_MARK);
    const m = Math.round(L.kicker.size * 1.3);
    ctx.font = `400 ${L.kicker.size}px 'Bebas Neue', 'Barlow', sans-serif`;
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const text = "BB SPORTS";
    const gap = Math.round(m * 0.35);
    const total = m + gap + ctx.measureText(text).width;
    const x0 = (L.w - total) / 2;
    ctx.drawImage(mark, x0, L.kicker.y - m * 0.8, m, m);
    ctx.fillStyle = GOLD;
    ctx.fillText(text, x0 + m + gap, L.kicker.y);
  } catch { /* mark missing — skip the kicker */ }

  // Headline (display font, two lines max) with a soft gold gradient.
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = `400 ${L.headline.size}px 'Bebas Neue', 'Barlow', sans-serif`;
  const headLines = wrapLines(panel.headline.toUpperCase(), L.headline.maxWidth, (s) => ctx.measureText(s).width, 2);
  const headGrad = ctx.createLinearGradient(0, L.headline.y - L.headline.size, 0, L.headline.y + L.headline.lineGap);
  headGrad.addColorStop(0, FG); headGrad.addColorStop(1, GOLD_SOFT);
  ctx.fillStyle = headGrad;
  headLines.forEach((line, i) => ctx.fillText(line, L.w / 2, L.headline.y + i * L.headline.lineGap));

  // Sub line(s).
  ctx.font = `500 ${L.sub.size}px 'Barlow', sans-serif`;
  ctx.fillStyle = MUTED;
  const subY = L.headline.y + (headLines.length - 1) * L.headline.lineGap + Math.round(L.sub.size * 1.6);
  const subLines = wrapLines(panel.sub, L.sub.maxWidth, (s) => ctx.measureText(s).width, 3);
  subLines.forEach((line, i) => ctx.fillText(line, L.w / 2, subY + i * L.sub.lineGap));

  // Phone bezel with a gold edge and a drop shadow.
  const F = L.frame, S = L.screen;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.75)"; ctx.shadowBlur = Math.round(L.w * 0.06); ctx.shadowOffsetY = Math.round(L.w * 0.025);
  ctx.fillStyle = BEZEL;
  ctx.beginPath(); ctx.roundRect(F.x, F.y, F.w, F.h, F.r); ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(3, Math.round(L.w / 400));
  ctx.strokeStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(F.x + ctx.lineWidth / 2, F.y + ctx.lineWidth / 2, F.w - ctx.lineWidth, F.h - ctx.lineWidth, F.r); ctx.stroke();

  // Screen: the raw screenshot, cover-fit and clipped; a placeholder if none yet.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(S.x, S.y, S.w, S.h, S.r); ctx.clip();
  ctx.fillStyle = "#0e0e12"; ctx.fillRect(S.x, S.y, S.w, S.h);
  if (screenshot) {
    const img = await loadImage(screenshot);
    const fit = fitCover({ w: img.naturalWidth, h: img.naturalHeight }, { w: S.w, h: S.h });
    ctx.drawImage(img, S.x + fit.x, S.y + fit.y, fit.w, fit.h);
  } else {
    ctx.fillStyle = MUTED; ctx.textAlign = "center";
    ctx.font = `600 ${Math.round(L.sub.size * 0.95)}px 'Barlow', sans-serif`;
    ctx.fillText("Add a screenshot", S.x + S.w / 2, S.y + S.h / 2 - L.sub.size * 0.6);
    ctx.font = `500 ${Math.round(L.sub.size * 0.7)}px 'Barlow', sans-serif`;
    ctx.fillText(panel.route, S.x + S.w / 2, S.y + S.h / 2 + L.sub.size * 0.7);
  }
  ctx.restore();

  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not create image"))), "image/png"));
}


/** A screenshot drawn into a rounded phone at an angle (search asset). */
function drawPhone(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, r: { x: number; y: number; w: number; h: number; rot: number }, label: string) {
  const border = Math.round(r.w * 0.035);
  const rad = Math.round(r.w * 0.15);
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.rotate(r.rot);
  ctx.translate(-r.w / 2, -r.h / 2);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = Math.round(r.w * 0.22); ctx.shadowOffsetY = Math.round(r.w * 0.08);
  ctx.fillStyle = BEZEL;
  ctx.beginPath(); ctx.roundRect(0, 0, r.w, r.h, rad); ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(3, Math.round(r.w / 90));
  ctx.strokeStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(ctx.lineWidth / 2, ctx.lineWidth / 2, r.w - ctx.lineWidth, r.h - ctx.lineWidth, rad); ctx.stroke();
  const S = { x: border, y: border, w: r.w - border * 2, h: r.h - border * 2 };
  ctx.beginPath(); ctx.roundRect(S.x, S.y, S.w, S.h, rad - border); ctx.clip();
  ctx.fillStyle = "#0e0e12"; ctx.fillRect(S.x, S.y, S.w, S.h);
  if (img) {
    const fit = fitCover({ w: img.naturalWidth, h: img.naturalHeight }, { w: S.w, h: S.h });
    ctx.drawImage(img, S.x + fit.x, S.y + fit.y, fit.w, fit.h);
  } else {
    ctx.fillStyle = MUTED; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(r.w * 0.09)}px 'Barlow', sans-serif`;
    ctx.fillText(label, S.x + S.w / 2, S.y + S.h / 2);
  }
  ctx.restore();
}

/**
 * The two creative assets. Search results: what the app is, at a glance — three words
 * and three real screens. Header: one idea, the brand over one screen. Everything that
 * matters sits inside Apple's safe area; the rest is background that can be cropped.
 * `shots` are raw screenshots in the order the asset wants them (missing ones draw a placeholder).
 */
export async function renderCreative(c: StoreCreative, shots: Array<Blob | null>, labels: string[] = []): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = c.w; canvas.height = c.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const imgs = await Promise.all(shots.map((b) => (b ? loadImage(b).catch(() => null) : Promise.resolve(null))));
  const { safe } = c;
  const copy = CREATIVE_COPY[c.id];

  // Background: near-black with a gold glow behind the art and fine diagonal light lines.
  ctx.fillStyle = BG; ctx.fillRect(0, 0, c.w, c.h);
  if (c.id === "header" && imgs[0]) {
    // One screen, huge and dimmed, as the backdrop.
    const img = imgs[0];
    const w = c.w * 0.62, h = (img.naturalHeight / img.naturalWidth) * w;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.translate(c.w * 0.5, c.h * 0.5); ctx.rotate(-0.12);
    ctx.drawImage(img, -w / 2, -h * 0.38, w, h);
    ctx.restore();
    const veil = ctx.createRadialGradient(c.w / 2, c.h / 2, 0, c.w / 2, c.h / 2, c.w * 0.6);
    veil.addColorStop(0, "rgba(7,7,10,0.86)"); veil.addColorStop(0.45, "rgba(7,7,10,0.7)"); veil.addColorStop(1, "rgba(7,7,10,0.94)");
    ctx.fillStyle = veil; ctx.fillRect(0, 0, c.w, c.h);
  }
  const gx = c.id === "search" ? safe.x + safe.w * 0.7 : c.w / 2, gy = safe.y + safe.h / 2;
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, c.w * 0.5);
  glow.addColorStop(0, "rgba(212,169,58,0.34)"); glow.addColorStop(0.5, "rgba(212,169,58,0.07)"); glow.addColorStop(1, "rgba(212,169,58,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, c.w, c.h);
  ctx.save();
  ctx.globalAlpha = 0.07; ctx.strokeStyle = GOLD_SOFT; ctx.lineWidth = 3;
  for (let x = -c.h; x < c.w + c.h; x += 150) { ctx.beginPath(); ctx.moveTo(x, c.h); ctx.lineTo(x + c.h * 0.6, 0); ctx.stroke(); }
  ctx.restore();

  const drawKicker = async (x: number, y: number, size: number, align: "left" | "center") => {
    ctx.font = `400 ${size}px 'Bebas Neue', 'Barlow', sans-serif`;
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    const m = Math.round(size * 1.3), gap = Math.round(m * 0.35);
    const total = m + gap + ctx.measureText(copy.kicker).width;
    const x0 = align === "center" ? x - total / 2 : x;
    try { const mark = await loadImage(BRAND_MARK); ctx.drawImage(mark, x0, y - m * 0.8, m, m); } catch { /* no mark */ }
    ctx.fillStyle = GOLD; ctx.fillText(copy.kicker, x0 + m + gap, y);
  };

  if (c.id === "search") {
    // Left of the safe area: three words. Right: three phones.
    const phones = searchPhones(c);
    const textW = phones[0]!.x - safe.x - Math.round(safe.w * 0.05);
    let size = Math.round(safe.h * 0.215);
    ctx.font = `400 ${size}px 'Bebas Neue', 'Barlow', sans-serif`;
    const widest = Math.max(...copy.lines.map((l) => ctx.measureText(l.toUpperCase()).width));
    if (widest > textW) size = Math.floor(size * (textW / widest));
    const lineGap = Math.round(size * 0.96);
    const blockH = lineGap * copy.lines.length;
    const top = safe.y + (safe.h - blockH) / 2 + size * 0.42;
    await drawKicker(safe.x, top - size * 0.95, Math.round(size * 0.3), "left");
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = `400 ${size}px 'Bebas Neue', 'Barlow', sans-serif`;
    copy.lines.forEach((line, i) => {
      const y = top + i * lineGap;
      const g = ctx.createLinearGradient(0, y - size, 0, y);
      g.addColorStop(0, i === copy.lines.length - 1 ? GOLD_SOFT : FG); g.addColorStop(1, i === copy.lines.length - 1 ? GOLD : GOLD_SOFT);
      ctx.fillStyle = g; ctx.fillText(line.toUpperCase(), safe.x, y);
    });
    ctx.font = `500 ${Math.round(size * 0.2)}px 'Barlow', sans-serif`;
    ctx.fillStyle = MUTED;
    wrapLines(copy.sub, textW, (t) => ctx.measureText(t).width, 2).forEach((line, i) => ctx.fillText(line, safe.x, top + (copy.lines.length - 1) * lineGap + size * 0.36 + i * size * 0.26));
    // Outer phones first so the middle one sits on top.
    for (const i of [0, 2, 1]) drawPhone(ctx, imgs[i] ?? null, phones[i]!, labels[i] ?? "Add a screenshot");
  } else {
    // Header: brand, two lines, one tagline — centered in the safe area.
    let size = Math.round(safe.h * 0.3);
    ctx.font = `400 ${size}px 'Bebas Neue', 'Barlow', sans-serif`;
    const widest = Math.max(...copy.lines.map((l) => ctx.measureText(l.toUpperCase()).width));
    if (widest > safe.w * 0.96) size = Math.floor(size * ((safe.w * 0.96) / widest));
    const lineGap = Math.round(size * 0.96);
    const cx = safe.x + safe.w / 2;
    const top = safe.y + safe.h * 0.5 - (lineGap * copy.lines.length) / 2 + size * 0.62;
    await drawKicker(cx, top - size * 1.0, Math.round(size * 0.28), "center");
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.font = `400 ${size}px 'Bebas Neue', 'Barlow', sans-serif`;
    copy.lines.forEach((line, i) => {
      const y = top + i * lineGap;
      const g = ctx.createLinearGradient(0, y - size, 0, y);
      g.addColorStop(0, i ? GOLD_SOFT : FG); g.addColorStop(1, i ? GOLD : GOLD_SOFT);
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.7)"; ctx.shadowBlur = size * 0.2;
      ctx.fillStyle = g; ctx.fillText(line.toUpperCase(), cx, y); ctx.restore();
    });
    ctx.font = `600 ${Math.round(size * 0.2)}px 'Barlow', sans-serif`;
    ctx.fillStyle = MUTED;
    ctx.fillText(copy.sub.toUpperCase(), cx, top + (copy.lines.length - 1) * lineGap + size * 0.36);
  }

  // JPEG: creative assets can't have transparency.
  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not create image"))), "image/jpeg", 0.93));
}
