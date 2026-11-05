import { Share2 } from "lucide-react";
import { toast } from "sonner";

type Top = { name: string; points: number | string } | null | undefined;
export type RecapMatchup = { awayName: string; homeName: string; awayScore: number | string; homeScore: number | string; awayTop?: Top; homeTop?: Top };

const n = (v: unknown) => Number(v) || 0;
const f = (v: number) => v.toFixed(1);

/** Weekly highlights straight from the posted recap's final scores. */
export function recapHighlights(matchups: RecapMatchup[]) {
  const games = matchups.map((m) => {
    const a = n(m.awayScore), h = n(m.homeScore);
    const awayWon = a > h;
    return { m, a, h, margin: Math.abs(a - h), win: awayWon ? m.awayName : m.homeName, lose: awayWon ? m.homeName : m.awayName, winS: Math.max(a, h), loseS: Math.min(a, h), tie: a === h };
  }).filter((g) => g.a + g.h > 0);
  if (!games.length) return null;
  const decided = games.filter((g) => !g.tie);
  const by = <T,>(arr: T[], k: (x: T) => number) => [...arr].sort((x, y) => k(y) - k(x))[0];
  const closest = decided.length ? by(decided, (g) => -g.margin) : null;
  const blowout = decided.length ? by(decided, (g) => g.margin) : null;
  const badBeat = decided.length ? by(decided, (g) => g.loseS) : null;
  const teams = games.flatMap((g) => [{ name: g.m.awayName, s: g.a }, { name: g.m.homeName, s: g.h }]);
  const top = by(teams, (t) => t.s)!;
  const players = games.flatMap((g) => [g.m.awayTop ? { ...g.m.awayTop, team: g.m.awayName } : null, g.m.homeTop ? { ...g.m.homeTop, team: g.m.homeName } : null]).filter(Boolean) as { name: string; points: number | string; team: string }[];
  const mvp = players.length ? by(players, (p) => n(p.points)) : null;
  return [
    closest && { label: "Matchup of the week", main: `${closest.win} over ${closest.lose}`, sub: `${f(closest.winS)}–${f(closest.loseS)} · by ${f(closest.margin)}` },
    badBeat && { label: "Bad beat", main: badBeat.lose, sub: `Lost with ${f(badBeat.loseS)}` },
    blowout && blowout !== closest && { label: "Blowout", main: `${blowout.win} over ${blowout.lose}`, sub: `by ${f(blowout.margin)}` },
    { label: "Top score", main: top.name, sub: f(top.s) },
    mvp && { label: "MVP", main: mvp.name, sub: `${f(n(mvp.points))} pts · ${mvp.team}` },
  ].filter(Boolean) as { label: string; main: string; sub: string }[];
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  let t = text;
  while (t.length > 3 && ctx.measureText(t).width > max) t = t.slice(0, -2);
  return t === text ? t : `${t}…`;
}

async function draw(league: string, week: number, items: { label: string; main: string; sub: string }[]) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0b1530"); g.addColorStop(1, "#050a18");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3b82f6"; ctx.fillRect(0, 0, W, 14);
  ctx.fillStyle = "#93c5fd"; ctx.font = "700 34px system-ui, sans-serif";
  ctx.fillText(fit(ctx, league.toUpperCase(), W - 160), 80, 120);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 92px system-ui, sans-serif";
  ctx.fillText(`WEEK ${week} RECAP`, 80, 220);
  let y = 300;
  const rowH = Math.min(190, (H - y - 140) / Math.max(items.length, 1));
  for (const it of items) {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath(); ctx.roundRect(60, y, W - 120, rowH - 20, 24); ctx.fill();
    ctx.fillStyle = "#60a5fa"; ctx.font = "800 28px system-ui, sans-serif";
    ctx.fillText(it.label.toUpperCase(), 100, y + 50);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 46px system-ui, sans-serif";
    ctx.fillText(fit(ctx, it.main, W - 200), 100, y + 105);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "500 32px system-ui, sans-serif";
    ctx.fillText(fit(ctx, it.sub, W - 200), 100, y + 148);
    y += rowH;
  }
  ctx.fillStyle = "#64748b"; ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillText("bbsports.app", 80, H - 60);
  return new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
}

export function RecapShareButton({ league, week, matchups }: { league: string; week: number; matchups: RecapMatchup[] }) {
  const items = recapHighlights(matchups);
  if (!items?.length) return null;
  const share = async () => {
    const blob = await draw(league, week, items).catch(() => null);
    if (!blob) { toast.error("Couldn't make the card."); return; }
    // In the app, straight to the camera roll; elsewhere the share sheet or a download.
    try {
      const { saveImageToPhotos } = await import("@/lib/median-native");
      if (await saveImageToPhotos(blob)) { toast.success("Saved to Photos"); return; }
    } catch { /* fall back */ }
    const file = new File([blob], `week-${week}-recap.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: `Week ${week} recap` }).catch(() => null); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <button type="button" onClick={() => void share()} className="flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 text-sm font-semibold text-primary">
      <Share2 className="h-4 w-4" /> Save recap card
    </button>
  );
}
