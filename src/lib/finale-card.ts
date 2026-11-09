/**
 * Browser-only: story-sized (1080×1920) share images for Season Wrapped,
 * Awards Night and other big moments. Colors are read from the theme once at
 * draw time and painted as fixed values, so exports never come out black.
 */

export interface FinaleCardSpec {
  kicker: string;
  title: string;
  big?: string | undefined;
  bigLabel?: string | undefined;
  lines?: string[] | undefined;
  /** Small line above the footer, e.g. the league name. */
  sub?: string | undefined;
  tone?: "gold" | "cyan" | "muted" | undefined;
}

function cssVar(token: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return v || fallback;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, start: number, min: number, maxW: number) {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > min && ctx.measureText(text).width > maxW) { size -= 6; ctx.font = `${weight} ${size}px ${family}`; }
  return size;
}

export async function drawFinaleCard(spec: FinaleCardSpec): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080, H = 1920, PAD = 90;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const bg = cssVar("--background", "#0a0a0a"), fg = cssVar("--foreground", "#f5f2ea"), muted = cssVar("--muted-foreground", "#9a958a");
  const gold = cssVar("--primary", "#d4af37"), cyan = cssVar("--lab", "#4fd1e8");
  const accent = spec.tone === "cyan" ? cyan : spec.tone === "muted" ? muted : gold;
  const display = "'Bebas Neue', sans-serif", sans = "'Barlow', sans-serif";

  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.8, H * 0.18, 30, W * 0.8, H * 0.18, 1100);
  glow.addColorStop(0, accent); glow.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.22; ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  // Fine diagonal lines for texture.
  ctx.strokeStyle = fg; ctx.globalAlpha = 0.04; ctx.lineWidth = 2;
  for (let x = -H; x < W; x += 42) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
  ctx.globalAlpha = 1;

  ctx.fillStyle = accent; ctx.fillRect(PAD, 140, 10, 66);
  ctx.fillStyle = fg; ctx.font = `700 76px ${display}`; ctx.fillText("BB SPORTS", PAD + 30, 200);
  ctx.fillStyle = accent; ctx.font = `800 34px ${sans}`;
  ctx.fillText(spec.kicker.toUpperCase().slice(0, 44), PAD, 300);

  ctx.fillStyle = fg;
  ctx.font = `700 96px ${display}`;
  let y = 410;
  for (const line of wrap(ctx, spec.title.toUpperCase(), W - PAD * 2).slice(0, 3)) { ctx.fillText(line, PAD, y); y += 96; }

  if (spec.big) {
    y += 40;
    const size = fit(ctx, spec.big, display, 700, 380, 140, W - PAD * 2);
    ctx.fillStyle = accent; ctx.font = `700 ${size}px ${display}`;
    y += size * 0.82;
    ctx.fillText(spec.big, PAD - 6, y);
    if (spec.bigLabel) {
      y += 70;
      ctx.fillStyle = muted; ctx.font = `700 40px ${sans}`;
      for (const line of wrap(ctx, spec.bigLabel, W - PAD * 2).slice(0, 2)) { ctx.fillText(line, PAD, y); y += 52; }
    }
  }

  if (spec.lines?.length) {
    y = Math.max(y + 60, 1100);
    ctx.font = `600 44px ${sans}`;
    for (const raw of spec.lines.slice(0, 7)) {
      if (y > H - 300) break;
      ctx.fillStyle = accent; ctx.fillRect(PAD, y - 30, 8, 36);
      ctx.fillStyle = fg;
      const [first] = wrap(ctx, raw, W - PAD * 2 - 40);
      ctx.fillText(first ?? raw, PAD + 34, y);
      y += 82;
    }
  }

  ctx.fillStyle = muted; ctx.font = `600 34px ${sans}`;
  if (spec.sub) ctx.fillText(spec.sub.slice(0, 50), PAD, H - 200);
  ctx.fillStyle = fg; ctx.font = `700 54px ${display}`; ctx.fillText("BBSPORTS.APP", PAD, H - 120);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not create image"))), "image/png"));
}

export async function shareFinaleCard(spec: FinaleCardSpec, filename: string) {
  const blob = await drawFinaleCard(spec);
  const { shareImage } = await import("./story-card");
  await shareImage(blob, filename, spec.title);
}
