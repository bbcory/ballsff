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
const TEAM: Record<string, string> = {
  ARI: "#97233f", ATL: "#a71930", BAL: "#241773", BUF: "#00338d", CAR: "#0085ca", CHI: "#c83803", CIN: "#fb4f14", CLE: "#ff3c00",
  DAL: "#003594", DEN: "#fb4f14", DET: "#0076b6", GB: "#203731", HOU: "#a71930", IND: "#002c5f", JAX: "#006778", KC: "#e31837",
  LV: "#a5acaf", LAC: "#0080c6", LAR: "#003594", MIA: "#008e97", MIN: "#4f2683", NE: "#c60c30", NO: "#d3bc8d", NYG: "#0b2265",
  NYJ: "#125740", PHI: "#004c54", PIT: "#ffb612", SF: "#aa0000", SEA: "#69be28", TB: "#d50a0a", TEN: "#4b92db", WAS: "#773141", WSH: "#773141",
};
const teamColor = (t: string) => TEAM[t?.toUpperCase()] ?? "#2f6bff";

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
function wrapTitle(title: string): string[] {
  const words = title.toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [words.join(" ")];
  const lines: string[] = []; let line = "";
  for (const w of words) { if ((line + " " + w).trim().length > 11 && line) { lines.push(line); line = w; } else line = (line + " " + w).trim(); }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export async function paintCover(canvas: HTMLCanvasElement, opts: { title: string; kicker: string; players: CoverPlayer[] }) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  await document.fonts.load('100px "Bebas Neue"').catch(() => undefined);
  await document.fonts.load('700 40px "Barlow"').catch(() => undefined);
  const display = '"Bebas Neue", Impact, sans-serif', sans = '"Barlow", system-ui, sans-serif';
  const [hero, ...rest] = opts.players;
  const accent = hero ? teamColor(hero.player.team) : "#2f6bff";
  const [heroImg, ...restImgs] = await Promise.all(opts.players.map((p) => headshot(p.player)));
  const logoImg = await loadImage(logo.url);

  // Backdrop: deep navy, team-colour bloom, diagonal speed stripes.
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  let g = ctx.createRadialGradient(W / 2, 1060, 60, W / 2, 1060, 900);
  g.addColorStop(0, accent + "cc"); g.addColorStop(0.45, accent + "44"); g.addColorStop(1, "transparent");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, NAVY + "00"); g.addColorStop(0.75, INK + "00"); g.addColorStop(1, INK);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = WHITE;
  for (let x = -H; x < W; x += 70) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 18, H); ctx.lineTo(x + 18 + H * 0.6, 0); ctx.lineTo(x + H * 0.6, 0); ctx.fill(); }
  ctx.restore();
  // Giant ghost number / initials behind the hero.
  if (hero) { ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = WHITE; ctx.font = `760px ${display}`; ctx.textAlign = "center"; ctx.fillText(hero.player.team, W / 2, 1320); ctx.restore(); }

  // Players.
  const drawPhoto = (img: HTMLImageElement | null, cx: number, bottom: number, h: number, color: string) => {
    const r = h * 0.42;
    const ring = ctx.createRadialGradient(cx, bottom - h * 0.45, r * 0.2, cx, bottom - h * 0.45, r * 1.25);
    ring.addColorStop(0, color + "aa"); ring.addColorStop(1, "transparent");
    ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(cx, bottom - h * 0.45, r * 1.25, 0, Math.PI * 2); ctx.fill();
    if (!img) return;
    const w = h * (img.naturalWidth / img.naturalHeight);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 40; ctx.drawImage(img, cx - w / 2, bottom - h, w, h); ctx.restore();
  };
  const plate = (cp: CoverPlayer, cx: number, top: number, scale: number) => {
    const name = cp.player.name.toUpperCase();
    const size = fitText(ctx, name, (rest.length ? 460 : 880) * scale, 120 * scale, display);
    ctx.textAlign = "center"; ctx.font = `${size}px ${display}`; ctx.fillStyle = WHITE; ctx.fillText(name, cx, top + size * 0.8);
    ctx.font = `700 ${Math.round(34 * scale)}px ${sans}`; ctx.fillStyle = SOFT;
    ctx.fillText(`${cp.player.pos} · ${cp.player.team}`, cx, top + size * 0.8 + 50 * scale);
    if (cp.stat) {
      ctx.font = `800 ${Math.round(40 * scale)}px ${sans}`;
      const sw = ctx.measureText(cp.stat).width + 48 * scale, sy = top + size * 0.8 + 76 * scale;
      ctx.fillStyle = teamColor(cp.player.team); ctx.beginPath(); ctx.roundRect(cx - sw / 2, sy, sw, 60 * scale, 30 * scale); ctx.fill();
      ctx.fillStyle = WHITE; ctx.fillText(cp.stat, cx, sy + 43 * scale);
    }
  };
  const photoBottom = 1390;
  if (rest.length) {
    const side = rest.length === 1 ? [W * 0.74] : [W * 0.2, W * 0.8];
    rest.forEach((cp, i) => drawPhoto(restImgs[i] ?? null, side[i] ?? W / 2, photoBottom - 40, 470, teamColor(cp.player.team)));
    if (hero) drawPhoto(heroImg ?? null, rest.length === 1 ? W * 0.34 : W / 2, photoBottom, 720, accent);
  } else if (hero) drawPhoto(heroImg ?? null, W / 2, photoBottom, 780, accent);
  // Fade photos into the name zone.
  g = ctx.createLinearGradient(0, photoBottom - 220, 0, photoBottom + 20); g.addColorStop(0, INK + "00"); g.addColorStop(1, INK);
  ctx.fillStyle = g; ctx.fillRect(0, photoBottom - 220, W, 260);
  ctx.fillStyle = INK; ctx.fillRect(0, photoBottom + 20, W, H);
  ctx.fillStyle = GOLD; ctx.fillRect(W / 2 - 60, photoBottom + 12, 120, 6);
  if (hero && rest.length === 0) plate(hero, W / 2, photoBottom + 30, 0.82);
  else if (hero) {
    const all = [hero, ...rest], cols = all.length === 2 ? [W * 0.27, W * 0.73] : [W / 6, W / 2, (W * 5) / 6];
    const order = all.length === 2 ? [hero, rest[0]!] : [rest[0]!, hero, rest[1]!];
    order.forEach((cp, i) => plate(cp, cols[i]!, photoBottom + 40, cp === hero ? 0.62 : 0.52));
  }

  // Top kicker pill.
  ctx.font = `700 34px ${sans}`; ctx.textAlign = "left";
  const kw = ctx.measureText(opts.kicker.toUpperCase()).width + 56;
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.roundRect((W - kw) / 2, 120, kw, 64, 32); ctx.fill();
  ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.fillText(opts.kicker.toUpperCase(), W / 2, 164);

  // Title, last line in gold with a hard drop shadow.
  const lines = wrapTitle(opts.title || "Top players this week");
  let y = 340;
  lines.forEach((line, i) => {
    const size = fitText(ctx, line, W - 120, lines.length > 2 ? 190 : 220, display);
    ctx.font = `${size}px ${display}`; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(line, W / 2 + 8, y + 10);
    ctx.fillStyle = i === lines.length - 1 && lines.length > 1 ? GOLD : WHITE; ctx.fillText(line, W / 2, y);
    y += size * 0.88;
  });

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
  const available = players.map((p) => p.player.id);
  const ids = heroIds.filter((id) => available.includes(id));
  const picked = (ids.length ? ids : available.slice(0, 1)).map((id) => players.find((p) => p.player.id === id)!).filter(Boolean);
  const text = customTitle ?? title;
  const key = `${text}|${kicker}|${picked.map((p) => p.player.id + p.stat).join(",")}`;
  useEffect(() => { setCustomTitle(null); }, [title]);
  useEffect(() => { if (ref.current) void paintCover(ref.current, { title: text, kicker, players: picked }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle(id: string) {
    const cur = ids.length ? ids : available.slice(0, 1);
    if (cur.includes(id)) { if (cur.length > 1) setHeroIds(cur.filter((x) => x !== id)); }
    else if (cur.length < 3) setHeroIds([...cur, id]);
    else toast.message("A cover fits up to 3 players");
  }
  async function save() {
    const canvas = ref.current; if (!canvas || saving) return; setSaving(true);
    try {
      await paintCover(canvas, { title: text, kicker, players: picked });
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
    <Input aria-label="Cover title" value={text} onChange={(e) => setCustomTitle(e.target.value)} maxLength={40} />
    <div className="flex flex-wrap gap-2" aria-label="Cover players">{players.map((p) => { const on = picked.some((x) => x.player.id === p.player.id); return <Button key={p.player.id} variant="outline" size="sm" aria-pressed={on} className={`h-11 gap-2 ${on ? "border-dynasty bg-dynasty/10" : ""}`} onClick={() => toggle(p.player.id)}><PlayerPhoto player={p.player} className="h-8 w-8" />{p.player.name.split(" ").slice(-1)[0]}{picked[0]?.player.id === p.player.id && <span className="text-[9px] uppercase text-dynasty">Hero</span>}</Button>; })}</div>
    <p className="text-xs text-muted-foreground">Tap up to 3 players. The first one picked is the big hero.</p>
    <canvas ref={ref} width={W} height={H} className="mx-auto block w-full max-w-[300px] rounded-md" aria-label="Cover slide preview" />
  </section>;
}
