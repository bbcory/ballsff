import { useEffect, useMemo, useState } from "react";
import { Download, Image, Send, Share2, Link as LinkIcon } from "lucide-react";
import { gameShareUrl } from "@/lib/growth";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { graphicFilename, playerForGraphic, topPerformers, type GraphicPlayer, type GraphicTable, type TopPerformer, type TopRank } from "@/lib/box-score-graphic";
import { saveImageToPhotos } from "@/lib/median-native";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import { openShare } from "@/components/chat/share-button";
import type { ShareInput } from "@/lib/chat-share";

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

export async function renderGraphic({ sport, game, linescore, player }: { sport: SportKey; game: ShareGame; linescore: Linescore; player: GraphicPlayer | null }) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const bg = cssColor("--background", "#11151c");
  const surface = cssColor("--surface-2", "#242d39");
  const fg = cssColor("--foreground", "#f2f5f7");
  const muted = cssColor("--muted-foreground", "#98a2b3");
  const primary = cssColor("--primary", "#3b82f6");
  const danger = cssColor("--destructive", "#ef4444");
  const display = "'Bebas Neue', sans-serif";
  const body = "'Barlow', sans-serif";
  const text = (value: string, x: number, y: number, size: number, color = fg, max = 952, family = display) => {
    ctx.fillStyle = color;
    fit(ctx, value, max, size, family);
    ctx.fillText(value, x, y);
  };
  const rule = (y: number, x = 64, width = 952) => {
    ctx.fillStyle = surface; ctx.fillRect(x, y, width, 2);
  };
  const contain = (bitmap: ImageBitmap, x: number, y: number, width: number, height: number) => {
    const scale = Math.min(width / bitmap.width, height / bitmap.height);
    const w = bitmap.width * scale; const h = bitmap.height * scale;
    ctx.drawImage(bitmap, x + (width - w) / 2, y + (height - h) / 2, w, h);
  };
  const date = new Date(`${game.gameDate}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const status = game.status === "in" ? "LIVE" : game.status === "post" ? "FINAL" : game.statusDetail || "SCHEDULED";
  const [awayLogo, homeLogo, headshot] = await Promise.all([image(game.away.logo), image(game.home.logo), image(player?.headshot ?? "")]);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = primary; ctx.fillRect(64, 55, 6, 43);
  text("BB SPORTS", 87, 95, 48);
  ctx.textAlign = "right";
  text(sportConfig(sport).label.toUpperCase(), 1016, 80, 22, muted, 440, body);
  text(date.toUpperCase(), 1016, 109, 18, muted, 440, body);
  ctx.textAlign = "left";
  rule(138);

  if (player) {
    // A full-size, aspect-preserving portrait replaces the small boxed avatar.
    ctx.save(); ctx.beginPath(); ctx.rect(492, 157, 588, 487); ctx.clip();
    const teamLogo = player.team === game.home.code || player.team === game.home.name ? homeLogo : awayLogo;
    if (teamLogo) {
      ctx.globalAlpha = 0.09; contain(teamLogo, 530, 170, 490, 450); ctx.globalAlpha = 1;
    }
    if (headshot) contain(headshot, 492, 164, 588, 480);
    else {
      text(player.name.split(/\s+/).map((part) => part[0] ?? "").slice(-2).join(""), 650, 480, 180, muted, 350);
    }
    ctx.restore();
    text("PLAYER PERFORMANCE", 64, 195, 19, primary, 430, body);
    const parts = player.name.trim().split(/\s+/);
    const surname = parts.length > 1 ? parts.slice(1).join(" ") : parts[0] ?? "";
    const firstName = parts.length > 1 ? parts[0] ?? "" : "";
    text(firstName.toUpperCase(), 64, 288, 68, fg, 425);
    text(surname.toUpperCase(), 64, 389, 104, fg, 425);
    text([player.team, player.detail].filter(Boolean).join(" / ").toUpperCase(), 67, 438, 23, muted, 410, body);
    ctx.fillStyle = primary; ctx.fillRect(64, 471, 72, 5);
    // A compact score rail keeps the player, not the matchup, as the focal point.
    rule(645);
    const sides = [{ side: game.away, logo: awayLogo, x: 64 }, { side: game.home, logo: homeLogo, x: 470 }];
    for (const { side, logo, x } of sides) {
      if (logo) contain(logo, x, 672, 52, 52);
      text(side.code, x + 67, 708, 30, fg, 170);
      text(game.status === "pre" ? "–" : String(side.score), x + 252, 714, 46, fg, 100);
    }
    ctx.textAlign = "right"; text(status.toUpperCase(), 1016, 704, 20, game.status === "in" ? danger : primary, 140, body); ctx.textAlign = "left";
    rule(748);
    const stats = player.stats.slice(0, 10);
    const rows = stats.length > 5 ? 2 : 1;
    const columns = Math.max(1, Math.ceil(stats.length / rows));
    const cellW = 952 / columns;
    stats.forEach((stat, i) => {
      const col = i % columns; const row = Math.floor(i / columns);
      const x = 64 + col * cellW; const y = 780 + row * 113;
      if (col > 0) { ctx.fillStyle = surface; ctx.fillRect(x - 18, y, 2, 78); }
      text(stat.value, x, y + 53, rows === 1 ? 66 : 56, i === 0 ? primary : fg, cellW - 34);
      text(stat.label, x + 1, y + 82, 18, muted, cellW - 34, body);
    });
  } else {
    text("GAME REPORT", 64, 193, 21, primary, 600, body);
    ctx.textAlign = "right"; text(status.toUpperCase(), 1016, 193, 21, game.status === "in" ? danger : primary, 300, body); ctx.textAlign = "left";
    const sides = [{ side: game.away, logo: awayLogo, center: 295 }, { side: game.home, logo: homeLogo, center: 785 }];
    for (const { side, logo, center } of sides) {
      if (logo) contain(logo, center - 66, 223, 132, 132);
      ctx.textAlign = "center";
      text(game.status === "pre" ? "–" : String(side.score), center, 496, 158, fg, 350);
      text((side.name || side.code).toUpperCase(), center, 550, 38, fg, 424);
      ctx.textAlign = "left";
    }
    ctx.textAlign = "center"; text("—", 540, 432, 40, muted, 60); ctx.textAlign = "left";
    rule(587);
    if (linescore?.periods.length) {
      const labels = [...linescore.periods, "T"];
      const cellW = 710 / labels.length;
      ctx.textAlign = "center";
      labels.forEach((label, i) => text(label, 306 + (i + 0.5) * cellW, 626, 18, muted, cellW - 6, body));
      linescore.rows.slice(0, 2).forEach((row, r) => {
        const y = 670 + r * 43;
        ctx.textAlign = "left"; text(row.team, 64, y, 25, fg, 225);
        ctx.textAlign = "center";
        [...row.values, row.total].slice(0, labels.length).forEach((value, i) => text(value || "–", 306 + (i + 0.5) * cellW, y, 25, i === labels.length - 1 ? primary : fg, cellW - 6, body));
      });
      ctx.textAlign = "left";
    }
    rule(741);
    const leaders = game.leaders.slice(0, 4);
    leaders.forEach((leader, i) => {
      const x = 64 + (i % 2) * 490; const y = 781 + Math.floor(i / 2) * 101;
      text(`${leader.team} / ${leader.label}`.toUpperCase(), x, y, 17, primary, 445, body);
      text(leader.player, x, y + 35, 31, fg, 445, body);
      text(leader.stat, x, y + 63, 21, muted, 445, body);
    });
  }
  for (const bitmap of [awayLogo, homeLogo, headshot]) bitmap?.close();
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create image")), "image/png"));
}

export async function renderTopGraphic({ sport, game, players, rank }: { sport: SportKey; game: ShareGame; players: TopPerformer[]; rank: TopRank }) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const bg = cssColor("--background", "#11151c");
  const surface = cssColor("--surface-2", "#242d39");
  const fg = cssColor("--foreground", "#f2f5f7");
  const muted = cssColor("--muted-foreground", "#98a2b3");
  const primary = cssColor("--primary", "#3b82f6");
  const danger = cssColor("--destructive", "#ef4444");
  const display = "'Bebas Neue', sans-serif";
  const body = "'Barlow', sans-serif";
  const text = (value: string, x: number, y: number, size: number, color = fg, max = 952, family = display, weight = "700") => {
    ctx.fillStyle = color; fit(ctx, value, max, size, family, weight); ctx.fillText(value, x, y);
  };
  const contain = (bitmap: ImageBitmap, x: number, y: number, width: number, height: number) => {
    const scale = Math.min(width / bitmap.width, height / bitmap.height);
    const w = bitmap.width * scale; const h = bitmap.height * scale;
    ctx.drawImage(bitmap, x + (width - w) / 2, y + (height - h) / 2, w, h);
  };
  const football = sport === "nfl" || sport === "ncaaf";
  const date = new Date(`${game.gameDate}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const status = game.status === "in" ? "LIVE" : game.status === "post" ? "FINAL" : game.statusDetail || "SCHEDULED";
  const [awayLogo, homeLogo, ...shots] = await Promise.all([image(game.away.logo), image(game.home.logo), ...players.map((p) => image(p.headshot))]);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1080);
  // Angled accent stripes behind the title.
  ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = primary;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(620 + i * 90, 0); ctx.lineTo(700 + i * 90, 0); ctx.lineTo(540 + i * 90, 300); ctx.lineTo(460 + i * 90, 300); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = primary; ctx.fillRect(64, 55, 6, 43);
  text("BB SPORTS", 87, 95, 48);
  ctx.textAlign = "right";
  text(`${sportConfig(sport).label.toUpperCase()} · ${date.toUpperCase()}`, 1016, 92, 20, muted, 520, body);
  ctx.textAlign = "left";
  text("TOP PERFORMERS", 64, 205, 104, fg, 640);
  // Scoreline chip.
  const sides = [{ side: game.away, logo: awayLogo }, { side: game.home, logo: homeLogo }];
  sides.forEach(({ side, logo }, i) => {
    const x = 64 + i * 230;
    if (logo) contain(logo, x, 232, 40, 40);
    text(side.code, x + 50, 264, 30, fg, 90);
    text(game.status === "pre" ? "–" : String(side.score), x + 140, 266, 36, i === 0 ? (game.away.score >= game.home.score ? primary : fg) : (game.home.score >= game.away.score ? primary : fg), 70);
  });
  text(status.toUpperCase(), 540, 262, 22, game.status === "in" ? danger : muted, 300, body);
  ctx.fillStyle = surface; ctx.fillRect(64, 296, 952, 2);
  const top = 318; const bottom = 1040;
  const h = (bottom - top) / Math.max(players.length, 1);
  const rowH = Math.min(h, 220);
  players.forEach((p, i) => {
    const y = top + i * h + (h - rowH) / 2;
    ctx.fillStyle = surface; ctx.globalAlpha = i === 0 ? 0.9 : 0.5; ctx.beginPath(); ctx.roundRect(64, y + 6, 952, rowH - 12, 14); ctx.fill(); ctx.globalAlpha = 1;
    if (i === 0) { ctx.fillStyle = primary; ctx.fillRect(64, y + 6, 8, rowH - 12); }
    const mid = y + rowH / 2;
    text(String(i + 1), 92, mid + rowH * 0.18, rowH * 0.5, i === 0 ? primary : muted, 60);
    const shotSize = rowH - 24;
    const shot = shots[i];
    ctx.save(); ctx.beginPath(); ctx.roundRect(160, y + 12, shotSize, shotSize, 12); ctx.clip();
    const teamLogo = p.team === game.home.code || p.team === game.home.name ? homeLogo : awayLogo;
    if (teamLogo) { ctx.globalAlpha = 0.14; contain(teamLogo, 160, y + 12, shotSize, shotSize); ctx.globalAlpha = 1; }
    if (shot) contain(shot, 160, y + 12, shotSize, shotSize);
    else { ctx.textAlign = "center"; text(p.name.split(/\s+/).map((s) => s[0] ?? "").slice(-2).join(""), 160 + shotSize / 2, mid + shotSize * 0.15, shotSize * 0.45, muted, shotSize); ctx.textAlign = "left"; }
    ctx.restore();
    const tx = 160 + shotSize + 24; const maxW = 1016 - 190 - tx;
    const nameSize = Math.min(54, rowH * 0.3);
    text(p.name.toUpperCase(), tx, mid - rowH * 0.06, nameSize, fg, maxW);
    text([p.team, p.detail].filter(Boolean).join(" · ").toUpperCase(), tx, mid + rowH * 0.12, Math.min(20, rowH * 0.12), muted, maxW, body, "600");
    const line = p.stats.slice(0, 4).map((s) => `${s.value} ${s.label}`).join("  ·  ");
    text(line, tx, mid + rowH * 0.32, Math.min(26, rowH * 0.15), fg, maxW, body, "600");
    const value = rank === "ppr" && football && p.ppr != null ? p.ppr.toFixed(1) : p.bbScore != null ? String(Math.round(p.bbScore)) : p.ppr != null ? p.ppr.toFixed(1) : "";
    const label = rank === "ppr" && football && p.ppr != null ? "PPR PTS" : p.bbScore != null ? "BB SCORE" : p.ppr != null ? "PPR PTS" : "";
    if (value) {
      ctx.textAlign = "right";
      text(value, 990, mid + rowH * 0.12, Math.min(84, rowH * 0.45), i === 0 ? primary : fg, 170);
      text(label, 990, mid + rowH * 0.3, Math.min(18, rowH * 0.11), muted, 170, body);
      ctx.textAlign = "left";
    }
  });
  for (const bitmap of [awayLogo, homeLogo, ...shots]) bitmap?.close();
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create image")), "image/png"));
}

export function BoxScoreShare({ sport, competition = "", game, linescore, tables, playerId, open, onOpenChange, grades = [], initialTop = false }: { sport: SportKey; competition?: string; game: ShareGame; linescore: Linescore; tables: GraphicTable[]; playerId: string | null; open: boolean; onOpenChange: (open: boolean) => void; grades?: Array<{ athleteId: string; score: number }>; initialTop?: boolean }) {
  const football = sport === "nfl" || sport === "ncaaf";
  const [topMode, setTopMode] = useState(initialTop);
  const [rank, setRank] = useState<TopRank>(football ? "ppr" : "bb");
  const [count, setCount] = useState(5);
  useEffect(() => { if (open) setTopMode(initialTop); }, [open, initialTop]);
  const canTop = !playerId && tables.length > 0;
  const top = canTop && topMode;
  const performers = useMemo(() => top ? topPerformers(sport, tables, grades, rank, count) : [], [top, sport, tables, grades, rank, count]);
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
  const [story, setStory] = useState(false);
  const link = gameShareUrl(sport, game.externalId, competition);
  useEffect(() => {
    if (!open) return;
    let active = true; let objectUrl = "";
    setBusy(true); setUrl(""); setBlob(null);
    void (top ? renderTopGraphic({ sport, game, players: performers, rank }) : renderGraphic({ sport, game, linescore, player })).then(async (square) => {
      const next = story ? await (await import("@/lib/story-card")).toStory(square, { kicker: top ? `Top performers · ${game.away.code} vs ${game.home.code}` : player ? `${player.name} · ${game.away.code} vs ${game.home.code}` : `${game.away.code} vs ${game.home.code}`, link }) : square;
      if (!active) return;
      objectUrl = URL.createObjectURL(next); setBlob(next); setUrl(objectUrl);
    }).catch(() => toast.error("Couldn't create this graphic")).finally(() => active && setBusy(false));
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [game, linescore, open, player, sport, story, link, top, performers, rank]);
  const filename = graphicFilename(player ? "player" : "game", game.externalId, top ? "top-performers" : player?.name).replace(/\.png$/, story ? "-story.png" : ".png");
  const save = async () => { if (!url || !blob) return; try { if (await saveImageToPhotos(blob)) { toast.success("Saved to Photos"); return; } } catch { /* fall back */ } const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); toast.success("Image saved"); };
  // Into a chat: the box score card (top performers), or one player's line.
  const sendToChat = () => {
    const comp = competition && competition !== "all" ? `&competition=${encodeURIComponent(competition)}` : "";
    const path = `/live/${encodeURIComponent(game.externalId)}?sport=${sport}${comp}`;
    const sides = [
      { name: game.away.name || game.away.code, short: game.away.code, logo: game.away.logo || null, score: game.status === "pre" ? null : String(game.away.score) },
      { name: game.home.name || game.home.code, short: game.home.code, logo: game.home.logo || null, score: game.status === "pre" ? null : String(game.home.score) },
    ];
    const badge = game.status === "post" ? "Final" : game.statusDetail || null;
    let input: ShareInput;
    if (player) {
      input = {
        kind: "boxscore",
        path,
        kicker: "Box score line",
        title: player.name,
        subtitle: `${player.team ? `${player.team} · ` : ""}${game.away.code} ${game.away.score} – ${game.home.code} ${game.home.score}${badge ? ` · ${badge}` : ""}`,
        image: player.headshot || null,
        stats: player.stats.slice(0, 6).map((st) => ({ label: st.label, value: st.value })),
      };
    } else {
      const leaders = topPerformers(sport, tables, grades, football ? "ppr" : "bb", 5);
      input = {
        kind: "boxscore",
        path,
        title: `${game.away.code} ${game.away.score}, ${game.home.code} ${game.home.score}`,
        sides,
        badge,
        subtitle: leaders.length ? "Top performers" : null,
        rows: leaders.map((pl) => ({
          label: pl.name,
          sub: pl.team || null,
          image: pl.headshot || null,
          value: pl.stats.slice(0, 3).map((st) => `${st.value} ${st.label}`).join(" · "),
        })),
      };
    }
    const shot = blob;
    onOpenChange(false);
    openShare({ share: input, image: shot ? async () => shot : undefined, filename });
  };

  const share = async () => {
    if (!blob) return;
    const file = new File([blob], filename, { type: "image/png" });
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title: player ? `${player.name} box score` : `${game.away.code} vs ${game.home.code}`, url: gameShareUrl(sport, game.externalId, competition) });
      } else save();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      save();
    }
  };
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" data-no-game-swipe data-no-swipe-back className="max-h-[94dvh] overflow-y-auto rounded-t-xl border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
      <SheetHeader className="pr-8 text-left"><SheetTitle className="font-display text-2xl uppercase">{top ? "Top performers" : player ? "Player graphic" : "Game graphic"}</SheetTitle><SheetDescription>{story ? "Sized for Instagram, TikTok and X stories, with your game link." : "Ready for a square post."}</SheetDescription></SheetHeader>
      {canTop ? <div className="mx-auto mt-3 grid w-full max-w-md grid-cols-2 gap-2" role="group" aria-label="Graphic type">
        <Button type="button" size="sm" variant={top ? "outline" : "default"} onClick={() => setTopMode(false)}>Game report</Button>
        <Button type="button" size="sm" variant={top ? "default" : "outline"} onClick={() => setTopMode(true)}>Top performers</Button>
      </div> : null}
      {top ? <div className="mx-auto mt-2 flex w-full max-w-md flex-wrap gap-2">
        {football ? <div className="grid flex-1 grid-cols-2 gap-1" role="group" aria-label="Rank by">
          <Button type="button" size="sm" variant={rank === "ppr" ? "secondary" : "ghost"} onClick={() => setRank("ppr")}>PPR points</Button>
          <Button type="button" size="sm" variant={rank === "bb" ? "secondary" : "ghost"} onClick={() => setRank("bb")}>BB Score</Button>
        </div> : null}
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Players shown">
          {[3, 4, 5].map((n) => <Button key={n} type="button" size="sm" variant={count === n ? "secondary" : "ghost"} onClick={() => setCount(n)}>Top {n}</Button>)}
        </div>
      </div> : null}
      <div className="mx-auto mt-3 grid w-full max-w-md grid-cols-2 gap-2" role="group" aria-label="Graphic size">
        <Button type="button" size="sm" variant={story ? "outline" : "default"} onClick={() => setStory(false)}>Post 1:1</Button>
        <Button type="button" size="sm" variant={story ? "default" : "outline"} onClick={() => setStory(true)}>Story 9:16</Button>
      </div>
      <div className={`mx-auto mt-4 w-full overflow-hidden rounded-md border border-border bg-card shadow-[var(--shadow-card)] ${story ? "aspect-[9/16] max-w-[17rem]" : "aspect-square max-w-md"}`}>
        {busy ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Building graphic…</div> : url ? <img decoding="async" src={url} alt="Share graphic preview" className="h-full w-full object-contain" /> : null}
      </div>
      <div className="mx-auto mt-4 grid w-full max-w-md grid-cols-2 gap-2">
        <Button type="button" variant="outline" disabled={!blob || busy} onClick={() => void save()}><Download />Save image</Button>
        <Button type="button" disabled={!blob || busy} onClick={() => void share()}><Share2 />Share</Button>
        <Button type="button" className="col-span-2" variant="secondary" onClick={sendToChat}><Send />Send to a chat</Button>
        <Button type="button" className="col-span-2" variant="ghost" onClick={async () => { try { await navigator.clipboard.writeText(gameShareUrl(sport, game.externalId, competition)); toast.success("Game link copied"); } catch { toast.error("Couldn't copy the game link"); } }}><LinkIcon /> Copy game link</Button>
      </div>
    </SheetContent>
  </Sheet>;
}

export function GraphicIcon() { return <Image aria-hidden />; }
