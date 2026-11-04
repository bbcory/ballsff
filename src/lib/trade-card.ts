/**
 * High-quality trade share image, drawn on a canvas with a fixed brand palette.
 * Fixed colors (not CSS theme vars) so the export never renders black-on-black.
 */
export type TradeCardPlayer = { name: string; meta: string; photos: string[]; grade?: number | null | undefined; note?: string | undefined };
export type TradeCardSide = { label: string; sub?: string | undefined; players: TradeCardPlayer[]; pct?: number | null; winner?: boolean };
export type TradeCardStat = { label: string; a: string; b: string; better?: "a" | "b" | null };
export type TradeCardSpec = {
  kicker: string;
  verdict: string;
  headline: string;
  sides: [TradeCardSide, TradeCardSide];
  showBar: boolean;
  stats: TradeCardStat[];
  notes: string[];
  footer: string;
  format: "post" | "story";
};

const C = {
  bg: "#070d1a", bg2: "#0e1a33", panel: "#121f3b", panel2: "#1a2a4d", line: "#2a3d66",
  fg: "#f4f7fd", muted: "#93a3c4", cyan: "#3fd5ff", gold: "#ffc94a", green: "#3ee08f", red: "#ff6b6b",
};
const FONT = "'Archivo', 'Inter', system-ui, -apple-system, sans-serif";
const photoCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  const cached = photoCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const t = setTimeout(() => { photoCache.delete(src); resolve(null); }, 10000);
    img.onload = () => { clearTimeout(t); resolve(img.naturalWidth ? img : null); };
    img.onerror = () => { clearTimeout(t); photoCache.delete(src); resolve(null); };
    // A normal on-screen portrait may be cached without CORS headers. Give the
    // anonymous canvas request its own cache key rather than reusing that response.
    const url = new URL(src, window.location.href);
    if (url.protocol === "https:" || url.protocol === "http:") url.searchParams.set("bb-trade-export", "1");
    img.src = url.href;
  });
  photoCache.set(src, pending);
  return pending;
}
async function firstImage(srcs: string[]) {
  for (const s of srcs) { const i = await loadImage(s); if (i) return i; }
  return null;
}
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function clip(g: CanvasRenderingContext2D, t: string, max: number) {
  if (g.measureText(t).width <= max) return t;
  let s = t; while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}
function wrap(g: CanvasRenderingContext2D, text: string, max: number, limit: number) {
  const out: string[] = []; let cur = "";
  for (const w of text.split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  if (out.length > limit) { out.length = limit; out[limit - 1] = clip(g, `${out[limit - 1]}…`, max); }
  return out;
}
function initials(n: string) { return n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase(); }
const gradeTone = (v: number) => (v >= 85 ? C.gold : v >= 70 ? C.green : v >= 50 ? C.cyan : C.muted);

/** Renders the card; photos load with CORS and fall back to initials if blocked. */
export async function renderTradeCard(spec: TradeCardSpec, withPhotos = true): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready.catch(() => undefined);
  const W = 1080, H = spec.format === "story" ? 1920 : 1350;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("Unable to create trade image");
  const photos = withPhotos ? await Promise.all(spec.sides.map((s) => Promise.all(s.players.map((p) => firstImage(p.photos))))) : [[], []];

  // Background
  const bgGrad = g.createLinearGradient(0, 0, 0, H); bgGrad.addColorStop(0, C.bg2); bgGrad.addColorStop(1, C.bg);
  g.fillStyle = bgGrad; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.85, 0, 40, W * 0.85, 0, 900); glow.addColorStop(0, "rgba(63,213,255,0.28)"); glow.addColorStop(1, "rgba(63,213,255,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.fillStyle = C.cyan; g.fillRect(0, 0, W, 10);
  g.fillStyle = C.gold; g.fillRect(0, 10, 220, 4);

  const P = 64; let y = spec.format === "story" ? 180 : 100;
  const startY = y;
  const footY = H - (spec.format === "story" ? 150 : 70);
  const colW = (W - P * 2 - 24) / 2;
  const maxRows = Math.max(...spec.sides.map((s) => s.players.length), 1);
  const rowH = spec.format === "story" ? 132 : maxRows > 3 ? 104 : 120;
  const sideH = 96 + maxRows * rowH + 20;
  g.font = `900 62px ${FONT}`;
  const headlineLines = wrap(g, spec.headline, W - P * 2, 2);
  g.font = `600 25px ${FONT}`;
  const noteLines = spec.notes.flatMap((n) => wrap(g, n, W - P * 2 - 30, Number.MAX_SAFE_INTEGER));
  const contentHeight = 78 + headlineLines.length * 70 + 18 + sideH + 30
    + (spec.showBar && spec.sides[0].pct != null ? 66 : 0)
    + (spec.stats.length ? 80 + spec.stats.length * 64 + 56 : 0)
    + noteLines.length * 36;
  // Fit every selected section above the separate footer, keeping fixed export dimensions.
  const scale = Math.min(1, (footY - 80 - startY) / contentHeight);
  g.save();
  g.translate(W * (1 - scale) / 2, startY * (1 - scale));
  g.scale(scale, scale);
  g.textBaseline = "alphabetic";
  // verdict pill
  g.font = `900 30px ${FONT}`; const vw = g.measureText(spec.verdict.toUpperCase()).width + 48;
  g.fillStyle = C.cyan; g.font = `800 30px ${FONT}`; g.fillText(clip(g, spec.kicker.toUpperCase(), W - P * 2 - vw - 24), P, y);
  g.font = `900 30px ${FONT}`;
  const vTone = /fair/i.test(spec.verdict) ? C.cyan : /slight/i.test(spec.verdict) ? C.gold : C.red;
  rr(g, W - P - vw, y - 38, vw, 54, 27); g.fillStyle = vTone; g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
  g.strokeStyle = vTone; g.lineWidth = 3; g.stroke(); g.fillStyle = vTone; g.fillText(spec.verdict.toUpperCase(), W - P - vw + 24, y);
  y += 78;
  g.fillStyle = C.fg; g.font = `900 62px ${FONT}`;
  for (const l of headlineLines) { g.fillText(l, P, y); y += 70; }
  y += 18;

  // Sides
  spec.sides.forEach((s, i) => {
    const x = P + i * (colW + 24);
    rr(g, x, y, colW, sideH, 28); g.fillStyle = C.panel; g.fill();
    g.strokeStyle = s.winner ? C.green : C.line; g.lineWidth = s.winner ? 4 : 2; g.stroke();
    g.fillStyle = C.muted; g.font = `800 22px ${FONT}`; g.fillText(clip(g, s.label.toUpperCase(), colW - 150), x + 28, y + 48);
    if (s.sub) { g.fillStyle = C.fg; g.font = `700 24px ${FONT}`; g.fillText(clip(g, s.sub, colW - 150), x + 28, y + 80); }
    if (s.pct != null) { g.fillStyle = s.winner ? C.green : C.fg; g.font = `900 52px ${FONT}`; const t = `${s.pct}%`; g.fillText(t, x + colW - 28 - g.measureText(t).width, y + 74); }
    s.players.forEach((p, j) => {
      const ry = y + 104 + j * rowH; const sz = rowH - 30; const cx = x + 26;
      g.save(); g.beginPath(); g.arc(cx + sz / 2, ry + sz / 2, sz / 2, 0, Math.PI * 2); g.closePath(); g.fillStyle = C.panel2; g.fill(); g.clip();
      const img = photos[i]?.[j];
      if (img) { const r = img.naturalWidth / img.naturalHeight; const dw = r >= 1 ? sz * r : sz, dh = r >= 1 ? sz : sz / r; g.drawImage(img, cx + (sz - dw) / 2, ry + (sz - dh) / 2 + sz * 0.06, dw, dh); }
      else { g.fillStyle = C.muted; g.font = `800 ${Math.round(sz * 0.34)}px ${FONT}`; const t = initials(p.name); g.fillText(t, cx + (sz - g.measureText(t).width) / 2, ry + sz * 0.62); }
      g.restore();
      g.beginPath(); g.arc(cx + sz / 2, ry + sz / 2, sz / 2, 0, Math.PI * 2); g.strokeStyle = C.line; g.lineWidth = 3; g.stroke();
      const tx = cx + sz + 18; const gradeW = p.grade != null ? 74 : 0; const tw = colW - (tx - x) - 24 - gradeW;
      g.fillStyle = C.fg;
      let nameSize = rowH > 110 ? 30 : 27;
      g.font = `800 ${nameSize}px ${FONT}`;
      while (nameSize > 20 && g.measureText(p.name).width > tw) { nameSize -= 1; g.font = `800 ${nameSize}px ${FONT}`; }
      g.fillText(clip(g, p.name, tw), tx, ry + sz * 0.45);
      g.fillStyle = C.muted; g.font = `600 21px ${FONT}`; g.fillText(clip(g, p.note ? `${p.meta} · ${p.note}` : p.meta, tw), tx, ry + sz * 0.45 + 32);
      if (p.grade != null) {
        const gx = x + colW - 24 - 64, gy = ry + sz / 2 - 30; const tone = gradeTone(p.grade);
        rr(g, gx, gy, 64, 60, 16); g.fillStyle = C.bg; g.fill(); g.strokeStyle = tone; g.lineWidth = 3; g.stroke();
        g.fillStyle = tone; g.font = `900 30px ${FONT}`; const t = String(Math.round(p.grade)); g.fillText(t, gx + (64 - g.measureText(t).width) / 2, gy + 41);
      }
    });
  });
  y += sideH + 30;

  if (spec.showBar && spec.sides[0].pct != null) {
    const a = spec.sides[0].pct ?? 50; const bw = W - P * 2;
    rr(g, P, y, bw, 26, 13); g.fillStyle = C.panel2; g.fill();
    g.save(); rr(g, P, y, bw, 26, 13); g.clip();
    g.fillStyle = C.cyan; g.fillRect(P, y, bw * (a / 100), 26); g.fillStyle = C.green; g.fillRect(P + bw * (a / 100), y, bw * (1 - a / 100), 26);
    g.restore(); g.fillStyle = C.fg; g.fillRect(P + bw / 2 - 2, y - 6, 4, 38);
    y += 66;
  }

  if (spec.stats.length) {
    const rows = spec.stats; const sh = 64;
    rr(g, P, y, W - P * 2, 80 + rows.length * sh, 24); g.fillStyle = C.panel; g.fill();
    g.fillStyle = C.muted; g.font = `800 20px ${FONT}`;
    const A = clip(g, spec.sides[0].sub ?? spec.sides[0].label, 300), B = clip(g, spec.sides[1].sub ?? spec.sides[1].label, 300);
    g.fillText(A.toUpperCase(), P + 470 - g.measureText(A.toUpperCase()).width / 2, y + 40);
    g.fillText(B.toUpperCase(), P + 780 - g.measureText(B.toUpperCase()).width / 2, y + 40);
    rows.forEach((r, i) => {
      const ry = y + 58 + i * sh + 42;
      g.fillStyle = C.fg; g.font = `700 26px ${FONT}`; g.fillText(clip(g, r.label, 300), P + 28, ry);
      g.font = `900 30px ${FONT}`;
      g.fillStyle = r.better === "a" ? C.green : C.fg; g.fillText(r.a, P + 470 - g.measureText(r.a).width / 2, ry);
      g.fillStyle = r.better === "b" ? C.green : C.fg; g.fillText(r.b, P + 780 - g.measureText(r.b).width / 2, ry);
    });
    y += 80 + rows.length * sh + 56;
  }

  if (noteLines.length) {
    g.font = `600 25px ${FONT}`;
    noteLines.forEach((l, i) => { g.fillStyle = C.gold; g.fillRect(P, y + i * 36 - 18, 6, 22); g.fillStyle = C.muted; g.fillText(l, P + 22, y + i * 36); });
  }
  g.restore();

  g.fillStyle = C.line; g.fillRect(P, footY - 44, W - P * 2, 2);
  g.fillStyle = C.fg; g.font = `900 30px ${FONT}`; g.fillText("BB SPORTS", P, footY);
  g.fillStyle = C.cyan; g.font = `800 30px ${FONT}`; g.fillText("TRADE LAB", P + g.measureText("BB SPORTS ").width + 4, footY);
  g.fillStyle = C.muted; g.font = `600 22px ${FONT}`; const ft = clip(g, spec.footer, 520); g.fillText(ft, W - P - g.measureText(ft).width, footY);
  return c;
}

/** Canvas → PNG, redrawing without photos if a cross-origin image tainted the canvas. */
export async function tradeCardBlob(spec: TradeCardSpec): Promise<Blob | null> {
  const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => { try { c.toBlob(r, "image/png"); } catch { r(null); } });
  return (await toBlob(await renderTradeCard(spec, true))) ?? (await toBlob(await renderTradeCard(spec, false)));
}
