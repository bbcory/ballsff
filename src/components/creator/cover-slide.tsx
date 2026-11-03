import { useEffect, useRef, useState } from "react";
import { Download, Images } from "lucide-react";
import { toast } from "sonner";
import type { LabPlayer } from "@/lib/lab";
import { playerPhotoSources } from "@/lib/player-photo";
import { saveImageToPhotos } from "@/lib/median-native";
import logo from "@/assets/bb-sports-logo.jpeg.asset.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlayerPhoto } from "./player-photo";

/**
 * TikTok slideshow cover (1080x1920), painted straight onto a canvas so the
 * saved PNG always matches the preview and keeps every headshot.
 * Canvas pixels can't read CSS tokens, so this artwork owns its own palette.
 */
const W = 1080, H = 1920;
const INK = "#060b1a", NAVY = "#0d1a3a", GOLD = "#f5c242", WHITE = "#ffffff", SOFT = "rgba(255,255,255,0.72)";
export type CoverPlayer = { player: LabPlayer; stat: string };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => resolve(i.naturalWidth ? i : null); i.onerror = () => resolve(null); i.src = src; });
}
async function headshot(p: LabPlayer) {
  for (const src of playerPhotoSources(p)) { const img = await loadImage(src); if (img) return img; }
  return null;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number, start: number, family: string) {
  let size = start;
  do { ctx.font = `${size}px ${family}`; size -= 4; } while (ctx.measureText(text).width > max && size > 40);
  return size + 4;
}
/** Blacked-out cutout of the real headshot with a gold rim glow; the pose stays, the face doesn't. */
function drawSilhouette(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const off = document.createElement("canvas"); off.width = Math.round(w); off.height = Math.round(h);
  const o = off.getContext("2d"); if (!o) return;
  o.drawImage(img, 0, 0, off.width, off.height);
  o.globalCompositeOperation = "source-in"; o.fillStyle = "#02050d"; o.fillRect(0, 0, off.width, off.height);
  ctx.save(); ctx.shadowColor = GOLD; ctx.shadowBlur = 38; ctx.drawImage(off, x, y, w, h); ctx.shadowBlur = 14; ctx.drawImage(off, x, y, w, h); ctx.restore();
}

export async function paintCover(canvas: HTMLCanvasElement, opts: { title: string; kicker: string; players: CoverPlayer[]; mystery?: boolean }) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  await document.fonts.load('100px "Bebas Neue"').catch(() => undefined);
  await document.fonts.load('700 40px "Barlow"').catch(() => undefined);
  const display = '"Bebas Neue", Impact, sans-serif', sans = '"Barlow", system-ui, sans-serif';
  const [hero, ...rest] = opts.players;
  const [heroImg, ...restImgs] = await Promise.all(opts.players.map((p) => headshot(p.player)));
  const logoImg = await loadImage(logo.url);

  // Topic-first editorial cover: angular field markings, oversized type, supporting portraits.
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = NAVY;
  ctx.beginPath(); ctx.moveTo(0, 980); ctx.lineTo(W, 760); ctx.lineTo(W, 1570); ctx.lineTo(0, 1570); ctx.fill();
  ctx.save(); ctx.strokeStyle = WHITE; ctx.globalAlpha = 0.09; ctx.lineWidth = 2;
  for (let x = 72; x < W; x += 156) { ctx.beginPath(); ctx.moveTo(x, 950); ctx.lineTo(x, 1550); ctx.stroke(); }
  for (let y = 980; y < 1550; y += 120) { ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke(); }
  ctx.restore();
  // Corner brackets and diagonal rails give the headline a broadcast frame.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(62, 330); ctx.lineTo(62, 252); ctx.lineTo(180, 252);
  ctx.moveTo(W - 180, 925); ctx.lineTo(W - 62, 925); ctx.lineTo(W - 62, 847); ctx.stroke();
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 5; i++) {
    const x = 76 + i * 40;
    ctx.beginPath(); ctx.moveTo(x, 980); ctx.lineTo(x + 18, 980); ctx.lineTo(x + 54, 938); ctx.lineTo(x + 36, 938); ctx.fill();
  }
  ctx.font = `700 30px ${sans}`; ctx.textAlign = "left"; ctx.fillStyle = SOFT;
  ctx.fillText("BB SPORTS / FANTASY FOOTBALL", 76, 150);
  ctx.fillStyle = GOLD; ctx.fillRect(76, 187, W - 152, 5);

  // Full headline is the focal point; wrap by measured width, never truncate words.
  const words = (opts.title || "Top players this week").toUpperCase().split(/\s+/).filter(Boolean);
  let titleSize = 208, lines: string[] = [];
  while (titleSize >= 72) {
    ctx.font = `${titleSize}px ${display}`;
    lines = []; let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > W - 184) { lines.push(line); line = word; }
      else line = next;
    }
    if (line) lines.push(line);
    if (lines.length * titleSize * 0.96 <= 570 && lines.every((line) => ctx.measureText(line).width <= W - 184)) break;
    titleSize -= 4;
  }
  const titleTop = 335 + (570 - lines.length * titleSize * 0.96) / 2;
  ctx.textAlign = "left";
  lines.forEach((line, i) => {
    ctx.font = `${titleSize}px ${display}`;
    ctx.fillStyle = i === lines.length - 1 ? GOLD : WHITE;
    ctx.fillText(line, 92, titleTop + titleSize * 0.8 + i * titleSize * 0.96);
  });

  // Smaller portraits support the post topic without revealing individual player details.
  const all = hero ? [hero, ...rest] : [];
  const imgs = [heroImg, ...restImgs];
  const centers = all.length === 1 ? [540] : all.length === 2 ? [350, 730] : [250, 540, 830];
  all.forEach((cp, i) => {
    const img = imgs[i]; if (!img) return;
    const cx = centers[i] ?? 540;
    const h = all.length === 1 ? 470 : i === 0 ? 450 : 380;
    const width = h * img.naturalWidth / img.naturalHeight;
    ctx.save(); ctx.beginPath(); ctx.rect(50, 1030, W - 100, 510); ctx.clip();
    if (opts.mystery) drawSilhouette(ctx, img, cx - width / 2, 1500 - h, width, h);
    else ctx.drawImage(img, cx - width / 2, 1500 - h, width, h);
    ctx.restore();
    if (opts.mystery) {
      ctx.textAlign = "center"; ctx.font = `${all.length === 1 ? 150 : 110}px ${display}`; ctx.fillStyle = GOLD;
      ctx.shadowColor = INK; ctx.shadowBlur = 24; ctx.fillText("?", cx, 1500 - h * 0.42); ctx.shadowBlur = 0;
    }
  });
  ctx.fillStyle = INK; ctx.fillRect(0, 1500, W, H - 1500);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(76, 1510); ctx.lineTo(W - 76, 1510); ctx.stroke();
  if (opts.mystery) {
    ctx.font = `700 30px ${sans}`; ctx.textAlign = "center";
    const tag = "WHO ARE THEY?  ·  SWIPE TO REVEAL", tw = ctx.measureText(tag).width + 56;
    ctx.fillStyle = GOLD; ctx.fillRect((W - tw) / 2, 1040, tw, 54); ctx.fillStyle = INK; ctx.fillText(tag, W / 2, 1078);
  }
  ctx.font = `700 36px ${sans}`;
  const kickerText = opts.kicker.toUpperCase();
  fitText(ctx, kickerText, W - 152, 36, sans);
  ctx.textAlign = "center"; ctx.fillStyle = GOLD; ctx.fillText(kickerText, W / 2, 1580);

  // Brought to you by BB Sports — kept above TikTok's bottom caption zone.
  const by = 1690;
  ctx.textAlign = "center"; ctx.font = `700 26px ${sans}`; ctx.fillStyle = SOFT;
  ctx.fillText("BROUGHT TO YOU BY", W / 2, by);
  const lw = 88, label = "BB SPORTS";
  ctx.font = `76px ${display}`; const tw = ctx.measureText(label).width, total = lw + 22 + tw, lx = (W - total) / 2;
  if (logoImg) { ctx.save(); ctx.beginPath(); ctx.arc(lx + lw / 2, by + 62, lw / 2, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logoImg, lx, by + 18, lw, lw); ctx.restore(); }
  ctx.textAlign = "left"; ctx.fillStyle = WHITE; ctx.fillText(label, logoImg ? lx + lw + 22 : (W - tw) / 2, by + 90);
  ctx.textAlign = "center"; ctx.font = `700 30px ${sans}`; ctx.fillStyle = GOLD; ctx.fillText("bbsports.app  ·  SWIPE  →", W / 2, by + 150);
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
