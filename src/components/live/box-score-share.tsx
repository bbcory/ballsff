import { useEffect, useMemo, useState } from "react";
import { Download, Image, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { graphicFilename, playerForGraphic, type GraphicPlayer, type GraphicTable } from "@/lib/box-score-graphic";
import { sportConfig, type SportKey } from "@/lib/sports-config";

export type ShareGame = {
  externalId: string;
  gameDate: string;
  status: "pre" | "in" | "post";
  statusDetail: string;
  home: { code: string; name: string; logo: string; score: number };
  away: { code: string; name: string; logo: string; score: number };
  leaders: Array<{ team: string; label: string; player: string; stat: string }>;
};

type Linescore = { periods: string[]; rows: Array<{ team: string; logo: string; values: string[]; total: string }> } | null;

function cssColor(token: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value || fallback;
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number, size: number, family: string, weight = "700") {
  let current = size;
  do {
    ctx.font = `${weight} ${current}px ${family}`;
    if (ctx.measureText(text).width <= max) return current;
    current -= 2;
  } while (current > 20);
  return current;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

async function image(url: string) {
  if (!url) return null;
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

async function renderGraphic({ sport, game, linescore, player }: { sport: SportKey; game: ShareGame; linescore: Linescore; player: GraphicPlayer | null }) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const bg = cssColor("--background", "#11151c");
  const card = cssColor("--card", "#1b222c");
  const surface = cssColor("--surface-2", "#242d39");
  const fg = cssColor("--foreground", "#f2f5f7");
  const muted = cssColor("--muted-foreground", "#98a2b3");
  const primary = cssColor("--primary", "#3b82f6");
  const danger = cssColor("--destructive", "#ef4444");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 1080, 12);

  ctx.fillStyle = fg;
  ctx.font = "700 50px 'Bebas Neue', sans-serif";
  ctx.fillText("BB SPORTS", 64, 86);
  ctx.fillStyle = game.status === "in" ? danger : muted;
  ctx.font = "700 22px 'Barlow', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(game.status === "in" ? `LIVE · ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : game.status === "post" ? "FINAL" : game.statusDetail || "SCHEDULED", 1016, 76);
  ctx.textAlign = "left";

  ctx.fillStyle = card;
  roundRect(ctx, 48, 118, 984, 302, 18);
  const [awayLogo, homeLogo] = await Promise.all([image(game.away.logo), image(game.home.logo)]);
  const sides = [{ side: game.away, logo: awayLogo, x: 96 }, { side: game.home, logo: homeLogo, x: 584 }];
  for (const { side, logo, x } of sides) {
    if (logo) ctx.drawImage(logo, x, 160, 108, 108);
    else {
      ctx.fillStyle = surface;
      ctx.beginPath(); ctx.arc(x + 54, 214, 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fg; ctx.font = "700 34px 'Bebas Neue', sans-serif"; ctx.textAlign = "center"; ctx.fillText(side.code.slice(0, 4), x + 54, 226); ctx.textAlign = "left";
    }
    ctx.fillStyle = fg;
    ctx.font = "700 104px 'Bebas Neue', sans-serif";
    ctx.fillText(game.status === "pre" ? "–" : String(side.score), x + 132, 253);
    const name = side.name || side.code;
    fit(ctx, name.toUpperCase(), 380, 38, "'Bebas Neue', sans-serif");
    ctx.fillText(name.toUpperCase(), x, 330);
    ctx.fillStyle = muted; ctx.font = "600 22px 'Barlow', sans-serif"; ctx.fillText(side.code, x, 364);
  }
  ctx.fillStyle = primary; ctx.fillRect(530, 166, 3, 198);

  const date = new Date(`${game.gameDate}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  ctx.fillStyle = muted; ctx.font = "600 20px 'Barlow', sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`${sportConfig(sport).label.toUpperCase()} · ${date}`, 540, 398); ctx.textAlign = "left";

  if (player) {
    ctx.fillStyle = card; roundRect(ctx, 48, 444, 984, 492, 18);
    const headshot = await image(player.headshot);
    if (headshot) {
      // Cover-fit the headshot so faces are never squished.
      const scale = Math.max(224 / headshot.width, 224 / headshot.height);
      const w = headshot.width * scale; const h = headshot.height * scale;
      ctx.save(); ctx.beginPath(); ctx.roundRect(76, 480, 224, 224, 14); ctx.clip();
      ctx.drawImage(headshot, 76 + (224 - w) / 2, 480 + (224 - h) / 2, w, h); ctx.restore();
    } else {
      ctx.fillStyle = surface; roundRect(ctx, 76, 480, 224, 224, 14);
      ctx.fillStyle = fg; ctx.font = "700 72px 'Bebas Neue', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(player.name.split(/\s+/).map((part) => part[0] ?? "").slice(-2).join(""), 188, 620); ctx.textAlign = "left";
    }
    ctx.fillStyle = primary; ctx.font = "700 20px 'Barlow', sans-serif"; ctx.fillText("PLAYER BOX SCORE", 332, 506);
    ctx.fillStyle = fg; fit(ctx, player.name.toUpperCase(), 680, 55, "'Bebas Neue', sans-serif"); ctx.fillText(player.name.toUpperCase(), 332, 566);
    ctx.fillStyle = muted; ctx.font = "600 23px 'Barlow', sans-serif"; ctx.fillText([player.team, player.detail].filter(Boolean).join(" · "), 332, 604);

    // Stat tiles: at most two rows that always fit inside the card (724..916).
    const stats = player.stats.slice(0, 10);
    const rows = stats.length > 5 ? 2 : 1;
    const columns = Math.ceil(stats.length / rows);
    const gap = 14;
    const statW = (956 - 76 - gap * (columns - 1)) / columns;
    const tileH = (186 - gap * (rows - 1)) / rows;
    stats.forEach((stat, index) => {
      const col = index % columns; const row = Math.floor(index / columns);
      const x = 76 + col * (statW + gap); const y = 724 + row * (tileH + gap);
      ctx.fillStyle = surface; roundRect(ctx, x, y, statW, tileH, 10);
      ctx.fillStyle = fg;
      const valueSize = fit(ctx, stat.value, statW - 28, Math.round(tileH * 0.44), "'Bebas Neue', sans-serif");
      ctx.fillText(stat.value, x + 14, y + tileH * 0.48);
      ctx.fillStyle = muted;
      fit(ctx, stat.label, statW - 28, Math.min(17, Math.round(tileH * 0.2)), "'Barlow', sans-serif");
      ctx.fillText(stat.label, x + 14, y + tileH * 0.82);
      void valueSize;
    });
  } else {
    ctx.fillStyle = card; roundRect(ctx, 48, 444, 984, 492, 18);
    ctx.fillStyle = fg; ctx.font = "700 34px 'Bebas Neue', sans-serif"; ctx.fillText("GAME SNAPSHOT", 76, 500);
    if (linescore?.periods.length) {
      const labels = [...linescore.periods, "T"];
      const cellW = Math.min(100, 600 / labels.length);
      ctx.font = "700 18px 'Barlow', sans-serif"; ctx.fillStyle = muted;
      labels.forEach((label, i) => ctx.fillText(label, 400 + i * cellW, 500));
      linescore.rows.slice(0, 2).forEach((row, r) => {
        const y = 556 + r * 70; ctx.fillStyle = fg; ctx.font = "700 30px 'Bebas Neue', sans-serif"; ctx.fillText(row.team, 78, y);
        [...row.values, row.total].forEach((value, i) => { ctx.font = "700 25px 'Barlow', sans-serif"; ctx.fillText(value || "–", 400 + i * cellW, y); });
      });
    }
    ctx.fillStyle = primary; ctx.fillRect(76, 684, 928, 2);
    const leaders = game.leaders.slice(0, 6);
    leaders.forEach((leader, index) => {
      const col = index % 2; const row = Math.floor(index / 2); const x = 76 + col * 470; const y = 738 + row * 68;
      ctx.fillStyle = muted; ctx.font = "700 15px 'Barlow', sans-serif"; ctx.fillText(`${leader.team} · ${leader.label}`.toUpperCase(), x, y);
      ctx.fillStyle = fg; ctx.font = "700 24px 'Barlow', sans-serif"; ctx.fillText(`${leader.player}  ${leader.stat}`.slice(0, 35), x, y + 29);
    });
  }
  ctx.fillStyle = muted; ctx.font = "600 18px 'Barlow', sans-serif"; ctx.fillText("BB SPORTS", 64, 1018);
  ctx.textAlign = "right"; ctx.fillText("FANTASY · LIVE SCORES", 1016, 1018); ctx.textAlign = "left";
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create image")), "image/png"));
}

export function BoxScoreShare({ sport, game, linescore, tables, playerId, open, onOpenChange }: { sport: SportKey; game: ShareGame; linescore: Linescore; tables: GraphicTable[]; playerId: string | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const player = useMemo(() => {
    if (!playerId) return null;
    const tablePlayer = playerForGraphic(sport, tables, playerId);
    if (tablePlayer) return tablePlayer;
    if (sport !== "ufc") return null;
    const side = playerId === "ufc-away" ? game.away : game.home;
    return {
      athleteId: playerId,
      name: side.name || side.code,
      detail: game.statusDetail,
      headshot: side.logo,
      team: sportConfig(sport).label,
      stats: game.leaders.filter((leader) => leader.team === side.code).map((leader) => ({ label: leader.label, value: leader.stat, group: "Fight" })).slice(0, 9),
    };
  }, [game, playerId, sport, tables]);
  const [url, setUrl] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true; let objectUrl = "";
    setBusy(true); setUrl(""); setBlob(null);
    void renderGraphic({ sport, game, linescore, player }).then((next) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(next); setBlob(next); setUrl(objectUrl);
    }).catch(() => toast.error("Couldn't create this graphic")).finally(() => active && setBusy(false));
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [game, linescore, open, player, sport]);
  const filename = graphicFilename(player ? "player" : "game", game.externalId, player?.name);
  const save = () => { if (!url) return; const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); toast.success("Image saved"); };
  const share = async () => {
    if (!blob) return;
    const file = new File([blob], filename, { type: "image/png" });
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title: player ? `${player.name} box score` : `${game.away.code} vs ${game.home.code}` });
      } else save();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      save();
    }
  };
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" data-no-game-swipe data-no-swipe-back className="max-h-[94dvh] overflow-y-auto rounded-t-xl border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
      <SheetHeader className="pr-8 text-left"><SheetTitle className="font-display text-2xl uppercase">{player ? "Player graphic" : "Game graphic"}</SheetTitle><SheetDescription>Ready for a square post.</SheetDescription></SheetHeader>
      <div className="mx-auto mt-4 aspect-square w-full max-w-md overflow-hidden rounded-md border border-border bg-card shadow-[var(--shadow-card)]">
        {busy ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Building graphic…</div> : url ? <img src={url} alt="Share graphic preview" className="h-full w-full object-contain" /> : null}
      </div>
      <div className="mx-auto mt-4 grid w-full max-w-md grid-cols-2 gap-2">
        <Button type="button" variant="outline" disabled={!blob || busy} onClick={save}><Download />Save image</Button>
        <Button type="button" disabled={!blob || busy} onClick={() => void share()}><Share2 />Share</Button>
      </div>
    </SheetContent>
  </Sheet>;
}

export function GraphicIcon() { return <Image aria-hidden />; }
