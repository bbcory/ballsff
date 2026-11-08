/**
 * Browser-only: draws one App Store screenshot panel (black + gold, headline,
 * phone bezel, your raw screenshot inside) at an exact App Store size.
 * Fixed colors on purpose — exports must look the same in every theme.
 */
import { fitCover, panelLayout, wrapLines, type StorePanel, type StoreSize } from "./store-kit";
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
