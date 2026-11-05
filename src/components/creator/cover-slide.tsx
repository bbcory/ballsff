import { useEffect, useRef, useState } from "react";
import { Download, Images } from "lucide-react";
import { toast } from "sonner";
import type { LabPlayer } from "@/lib/lab";
import { playerPhotoSources } from "@/lib/player-photo";
import { saveImageToPhotos } from "@/lib/median-native";
import { BRAND_MARK } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlayerPhoto } from "./player-photo";

/**
 * TikTok slideshow cover (1080x1920), painted straight onto a canvas so the
 * saved PNG always matches the preview and keeps every headshot.
 * Canvas pixels can't read CSS tokens, so this artwork owns its own palette.
 */
const W = 1080, H = 1920;
const INK = "#070708", PANEL = "#141416", GOLD = "#e2be6a", GOLD_HI = "#fbeec4", GOLD_LO = "#9c7424", WHITE = "#f7f3ea", SOFT = "rgba(247,243,234,0.72)";
export type CoverPlayer = { player: LabPlayer; stat: string };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => resolve(i.naturalWidth ? i : null); i.onerror = () => resolve(null); i.src = src; });
}
async function headshot(p: LabPlayer) {
  for (const src of playerPhotoSources(p)) { const img = await loadImage(src); if (img) return img; }
  return null;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number, start: number, family: string, weight = "") {
  let size = start;
  do { ctx.font = `${weight}${size}px ${family}`; size -= 2; } while (ctx.measureText(text).width > max && size > 18);
  return size + 2;
}
function metal(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD_HI); g.addColorStop(0.45, GOLD); g.addColorStop(1, GOLD_LO);
  return g;
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
/** Blacked-out cutout of the real headshot with a gold rim glow; the pose stays, the face doesn't. */
function drawSilhouette(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const off = document.createElement("canvas"); off.width = Math.round(w); off.height = Math.round(h);
  const o = off.getContext("2d"); if (!o) return;
  o.drawImage(img, 0, 0, off.width, off.height);
  o.globalCompositeOperation = "source-in"; o.fillStyle = "#050505"; o.fillRect(0, 0, off.width, off.height);
  ctx.save(); ctx.shadowColor = GOLD; ctx.shadowBlur = 42; ctx.drawImage(off, x, y, w, h); ctx.shadowBlur = 14; ctx.drawImage(off, x, y, w, h); ctx.restore();
}

/**
 * Black + metal cover. Layout keeps everything that matters inside TikTok's
 * safe area: nothing under the top status zone, the headline and players clear
 * of the right action rail, and the swipe prompt above the caption block.
 */
export async function paintCover(canvas: HTMLCanvasElement, opts: { title: string; kicker: string; players: CoverPlayer[]; mystery?: boolean }) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  await document.fonts.load('100px "Bebas Neue"').catch(() => undefined);
  await document.fonts.load('700 40px "Barlow"').catch(() => undefined);
  const display = '"Bebas Neue", Impact, sans-serif', sans = '"Barlow", system-ui, sans-serif';
  const all = opts.players.slice(0, 3);
  const imgs = await Promise.all(all.map((p) => headshot(p.player)));
  const logoImg = await loadImage(BRAND_MARK);
  const spaced = (px: number) => { (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`; };

  // Ground: near-black, warm glow behind the players, faint pinstripes.
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  let glow = ctx.createRadialGradient(W / 2, 1230, 40, W / 2, 1230, 760);
  glow.addColorStop(0, "rgba(226,190,106,0.34)"); glow.addColorStop(0.55, "rgba(226,190,106,0.08)"); glow.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  glow = ctx.createRadialGradient(W * 0.85, 120, 10, W * 0.85, 120, 700);
  glow.addColorStop(0, "rgba(226,190,106,0.16)"); glow.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.strokeStyle = WHITE; ctx.globalAlpha = 0.03; ctx.lineWidth = 2;
  for (let x = -H; x < W; x += 26) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.47, 0); ctx.stroke(); }
  ctx.restore();

  // Brand row.
  const top = 176;
  if (logoImg) { ctx.save(); ctx.beginPath(); ctx.arc(80 + 34, top - 20, 34, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logoImg, 80, top - 54, 68, 68); ctx.restore(); }
  ctx.textAlign = "left"; ctx.font = `60px ${display}`; spaced(4);
  ctx.fillStyle = WHITE; ctx.fillText("BB", 166, top); const bbw = ctx.measureText("BB ").width;
  ctx.fillStyle = metal(ctx, 166 + bbw, top - 50, 166 + bbw + 180, top); ctx.fillText("SPORTS", 166 + bbw, top);
  spaced(3); ctx.font = `700 24px ${sans}`; ctx.fillStyle = SOFT; ctx.textAlign = "right";
  ctx.fillText("SCORES · FANTASY · THE LAB", W - 80, top - 6); ctx.textAlign = "left"; spaced(0);
  ctx.fillStyle = metal(ctx, 80, 0, W - 80, 0); ctx.fillRect(80, top + 34, W - 160, 3);

  // Topic line.
  const kickerText = (opts.kicker || "Fantasy football").toUpperCase();
  spaced(8); const ks = fitText(ctx, kickerText, W - 260, 34, sans, "700 ");
  ctx.font = `700 ${ks}px ${sans}`; ctx.fillStyle = GOLD; ctx.fillText(kickerText, 136, 318);
  ctx.fillStyle = metal(ctx, 80, 0, 124, 0); ctx.fillRect(80, 306, 40, 4); spaced(0);

  // Headline: the focal point. Wraps by measured width; never truncates a word.
  const words = (opts.title || "Top players this week").toUpperCase().split(/\s+/).filter(Boolean);
  const maxW = W - 180, boxH = 520;
  let titleSize = 220, lines: string[] = [];
  while (titleSize >= 72) {
    ctx.font = `${titleSize}px ${display}`;
    lines = []; let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    if (lines.length * titleSize * 0.92 <= boxH && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
    titleSize -= 4;
  }
  const titleTop = 360 + (boxH - lines.length * titleSize * 0.92) / 2;
  lines.forEach((l, i) => {
    ctx.font = `${titleSize}px ${display}`;
    const y = titleTop + titleSize * 0.82 + i * titleSize * 0.92;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.fillStyle = i === lines.length - 1 && lines.length > 1 ? metal(ctx, 0, y - titleSize * 0.8, 0, y) : WHITE;
    ctx.fillText(l, 80, y); ctx.restore();
  });

  // Players: halo, portrait, name + stat plate.
  const n = all.length;
  const centers = n === 1 ? [540] : n === 2 ? [330, 750] : [210, 540, 870];
  const floor = 1470;
  all.forEach((cp, i) => {
    const cx = centers[i] ?? 540;
    const h = n === 1 ? 520 : n === 2 ? 440 : i === 1 ? 420 : 360;
    const halo = ctx.createRadialGradient(cx, floor - h * 0.48, 10, cx, floor - h * 0.48, h * 0.62);
    halo.addColorStop(0, "rgba(251,238,196,0.30)"); halo.addColorStop(0.6, "rgba(226,190,106,0.10)"); halo.addColorStop(1, "rgba(226,190,106,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, floor - h * 0.48, h * 0.62, 0, Math.PI * 2); ctx.fill();
    const img = imgs[i]; if (!img) return;
    const width = h * img.naturalWidth / img.naturalHeight;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 960, W, floor - 960); ctx.clip();
    if (opts.mystery) drawSilhouette(ctx, img, cx - width / 2, floor - h, width, h);
    else { ctx.shadowColor = "rgba(0,0,0,0.65)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.drawImage(img, cx - width / 2, floor - h, width, h); }
    ctx.restore();
    if (opts.mystery) {
      ctx.textAlign = "center"; ctx.font = `${n === 1 ? 170 : 120}px ${display}`; ctx.fillStyle = metal(ctx, 0, floor - h * 0.7, 0, floor - h * 0.3);
      ctx.fillText("?", cx, floor - h * 0.38);
    }
  });
  // Floor line under the portraits.
  const fl = ctx.createLinearGradient(80, 0, W - 80, 0);
  fl.addColorStop(0, "rgba(226,190,106,0)"); fl.addColorStop(0.5, GOLD); fl.addColorStop(1, "rgba(226,190,106,0)");
  ctx.fillStyle = fl; ctx.fillRect(80, floor, W - 160, 3);
  // Name + stat plates.
  all.forEach((cp, i) => {
    const cx = centers[i] ?? 540;
    const plateW = n === 1 ? 560 : n === 2 ? 380 : 300;
    roundRect(ctx, cx - plateW / 2, floor + 22, plateW, 108, 22);
    ctx.fillStyle = PANEL; ctx.fill(); ctx.strokeStyle = "rgba(226,190,106,0.55)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "center";
    const name = opts.mystery ? "WHO IS IT?" : (n === 1 ? cp.player.name : cp.player.name.split(" ").slice(-1)[0] ?? cp.player.name).toUpperCase();
    const ns = fitText(ctx, name, plateW - 40, n === 1 ? 60 : 48, display);
    ctx.font = `${ns}px ${display}`; ctx.fillStyle = WHITE; ctx.fillText(name, cx, floor + 22 + 56);
    const stat = opts.mystery ? "SWIPE TO FIND OUT" : (cp.stat || `${cp.player.pos} · ${cp.player.team}`).toUpperCase();
    spaced(2); const ss = fitText(ctx, stat, plateW - 40, 26, sans, "700 ");
    ctx.font = `700 ${ss}px ${sans}`; ctx.fillStyle = GOLD; ctx.fillText(stat, cx, floor + 22 + 92); spaced(0);
  });
  if (opts.mystery) {
    spaced(4); ctx.font = `800 28px ${sans}`; ctx.textAlign = "center";
    const tag = "GUESS THE PLAYER", tw = ctx.measureText(tag).width + 64;
    roundRect(ctx, (W - tw) / 2, 900, tw, 58, 29); ctx.fillStyle = metal(ctx, (W - tw) / 2, 0, (W + tw) / 2, 0); ctx.fill();
    ctx.fillStyle = INK; ctx.fillText(tag, W / 2, 939); spaced(0);
  }

  // Swipe prompt and site, above TikTok's caption block.
  const sy = 1660;
  ctx.font = `46px ${display}`; spaced(3);
  const cta = "SWIPE FOR THE FULL BREAKDOWN  →", cw = ctx.measureText(cta).width + 80;
  roundRect(ctx, (W - cw) / 2, sy, cw, 84, 42); ctx.fillStyle = metal(ctx, (W - cw) / 2, sy, (W + cw) / 2, sy + 84); ctx.fill();
  ctx.textAlign = "center"; ctx.fillStyle = INK; ctx.fillText(cta, W / 2, sy + 58); spaced(4);
  ctx.font = `700 26px ${sans}`; ctx.fillStyle = SOFT; ctx.fillText("BBSPORTS.APP  ·  FREE", W / 2, sy + 136); spaced(0);
}

export function CoverSlide({ players, title, kicker }: { players: CoverPlayer[]; title: string; kicker: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [heroIds, setHeroIds] = useState<string[]>([]);
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [mystery, setMystery] = useState(false);
  const available = players.map((p) => p.player.id);
  const ids = heroIds.filter((id) => available.includes(id));
  const picked = (ids.length ? ids : available.slice(0, 1)).map((id) => players.find((p) => p.player.id === id)).filter((p): p is CoverPlayer => Boolean(p));
  const text = customTitle ?? title;
  const key = `${text}|${kicker}|${mystery}|${picked.map((p) => p.player.id + p.stat).join(",")}`;
  useEffect(() => { setCustomTitle(null); }, [title]);
  useEffect(() => { if (ref.current) void paintCover(ref.current, { title: text, kicker, players: picked, mystery }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle(id: string) {
    const cur = ids.length ? ids : available.slice(0, 1);
    if (cur.includes(id)) { if (cur.length > 1) setHeroIds(cur.filter((x) => x !== id)); }
    else if (cur.length < 3) setHeroIds([...cur, id]);
    else toast.message("A cover fits up to 3 players");
  }
  async function save() {
    const canvas = ref.current; if (!canvas || saving) return; setSaving(true);
    try {
      await paintCover(canvas, { title: text, kicker, players: picked, mystery });
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png")); if (!blob) throw new Error("Export failed");
      try { if (await saveImageToPhotos(blob)) { toast.success("Cover saved to your camera roll"); return; } } catch { /* fall back */ }
      const file = new File([blob], `bb-sports-cover-${Date.now()}.png`, { type: "image/png" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try { await navigator.share({ files: [file], title: "BB Sports cover" }); return; } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
      }
      const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); URL.revokeObjectURL(url);
      toast.success("Cover downloaded");
    } catch (e) { console.error("Cover export failed", e); toast.error("Couldn't save the cover. Please try again."); } finally { setSaving(false); }
  }

  if (!players.length) return <section aria-label="TikTok cover slide" className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground"><p className="flex items-center gap-2 font-semibold text-foreground"><Images className="h-4 w-4" />TikTok cover slide</p><p className="mt-1">Add players to your post and a first-slide cover will be built from them.</p></section>;
  return <section aria-label="TikTok cover slide" className="space-y-3 rounded-md border border-border p-4">
    <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 font-semibold"><Images className="h-4 w-4 text-dynasty" />TikTok cover slide</p><Button size="sm" disabled={saving} onClick={() => void save()}><Download className="h-4 w-4" />{saving ? "Saving…" : "Save cover"}</Button></div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mystery} onChange={(e) => setMystery(e.target.checked)} />Mystery silhouette (hide who it is)</label>
    <Input aria-label="Cover title" value={text} onChange={(e) => setCustomTitle(e.target.value)} maxLength={40} />
    <div className="flex flex-wrap gap-2" aria-label="Cover players">{players.map((p) => { const on = picked.some((x) => x.player.id === p.player.id); return <Button key={p.player.id} variant="outline" size="sm" aria-pressed={on} className={`h-11 gap-2 ${on ? "border-dynasty bg-dynasty/10" : ""}`} onClick={() => toggle(p.player.id)}><PlayerPhoto player={p.player} className="h-8 w-8" />{p.player.name.split(" ").slice(-1)[0]}</Button>; })}</div>
    <canvas ref={ref} width={W} height={H} className="mx-auto block w-full max-w-[300px] rounded-md" aria-label="Cover slide preview" />
  </section>;
}
