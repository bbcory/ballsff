import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Medal, Share2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { recordText, stubDate, stubResult, teamKey, type Stub } from "@/lib/stubs";

/* ---------------------------------------------------------------- stats */

export function stubHighlights(stubs: Stub[]) {
  // Team you've seen most, and your record when you're there for a side.
  const seen = new Map<string, { name: string; n: number }>();
  for (const s of stubs) {
    for (const [name, code] of [[s.home_team, s.home_code], [s.away_team, s.away_code]] as const) {
      const k = teamKey(name, code);
      const cur = seen.get(k) ?? { name, n: 0 };
      cur.n++;
      seen.set(k, cur);
    }
  }
  const topTeam = [...seen.values()].sort((a, b) => b.n - a.n)[0] ?? null;
  // Team you cheer for most, with the record in those games.
  const rooting = new Map<string, { name: string; w: number; l: number; t: number; n: number }>();
  for (const s of stubs) {
    if (s.side === "neutral") continue;
    const name = s.side === "home" ? s.home_team : s.away_team;
    const k = teamKey(name, s.side === "home" ? s.home_code : s.away_code);
    const cur = rooting.get(k) ?? { name, w: 0, l: 0, t: 0, n: 0 };
    cur.n++;
    const r = stubResult(s);
    if (r === "W") cur.w++; else if (r === "L") cur.l++; else if (r === "T") cur.t++;
    rooting.set(k, cur);
  }
  const fav = [...rooting.values()].sort((a, b) => b.n - a.n)[0] ?? null;
  // Longest run of wins, oldest first.
  let run = 0, best = 0;
  for (const s of [...stubs].sort((a, b) => a.game_date.localeCompare(b.game_date))) {
    const r = stubResult(s);
    if (r === null) continue;
    run = r === "W" ? run + 1 : 0;
    best = Math.max(best, run);
  }
  const venues = new Set(stubs.map((s) => s.venue.split(" · ")[0]?.trim().toLowerCase()).filter(Boolean));
  const sports = new Set(stubs.map((s) => s.sport));
  const thisYear = String(new Date().getFullYear());
  return {
    topTeam,
    fav,
    bestWinStreak: best,
    venues: venues.size,
    sports: sports.size,
    thisYear: stubs.filter((s) => s.game_date.startsWith(thisYear)).length,
    big: stubs.some((s) => /playoff|championship|final|bowl/i.test(s.stage ?? "")),
    live: stubs.some((s) => s.status === "in" || s.created_at.slice(0, 10) === s.game_date),
  };
}

/** Badge thresholds mirror the server award rules in badges.server.ts. */
export function badgeProgress(stubs: Stub[]) {
  const h = stubHighlights(stubs);
  const n = stubs.length;
  const next = [10, 25, 50, 100].find((x) => n < x);
  const names: Record<number, string> = { 10: "Season Ticket", 25: "Regular", 50: "Lifer", 100: "Hall Pass" };
  const items = [
    ...(next ? [{ slug: `st_${next}`, name: names[next]!, have: n, need: next, unit: "games" }] : []),
    { slug: "st_venues5", name: "Road Tripper", have: h.venues, need: 5, unit: "stadiums" },
    { slug: "st_sports3", name: "Multi-Sport Fan", have: h.sports, need: 3, unit: "sports" },
    { slug: "st_lucky3", name: "Lucky Charm", have: h.bestWinStreak, need: 3, unit: "straight wins" },
    { slug: "st_live", name: "I'm Here", have: h.live ? 1 : 0, need: 1, unit: "game-day check-in" },
  ];
  return items.filter((i) => i.have < i.need).sort((a, b) => b.have / b.need - a.have / a.need).slice(0, 3);
}

export function StubHighlights({ stubs }: { stubs: Stub[] }) {
  const h = useMemo(() => stubHighlights(stubs), [stubs]);
  const tiles = [
    h.fav ? { label: `When you root for ${h.fav.name}`, value: recordText(h.fav.w, h.fav.l, h.fav.t) } : null,
    h.topTeam && h.topTeam.n > 1 ? { label: "Most seen", value: `${h.topTeam.name}`, sub: `${h.topTeam.n} games` } : null,
    h.bestWinStreak > 1 ? { label: "Best win streak", value: `${h.bestWinStreak} straight` } : null,
    { label: `${new Date().getFullYear()} so far`, value: `${h.thisYear} ${h.thisYear === 1 ? "game" : "games"}` },
  ].filter(Boolean) as Array<{ label: string; value: string; sub?: string }>;
  if (!stubs.length) return null;
  return (
    <section className="mt-4">
      <h2 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Your highlights</h2>
      <div className="grid grid-cols-2 gap-1.5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-border/70 bg-surface-1 px-3 py-2.5">
            <p className="truncate text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{t.label}</p>
            <p className="mt-0.5 truncate font-display text-lg leading-tight">{t.value}</p>
            {t.sub && <p className="text-[10px] text-muted-foreground">{t.sub}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function StubBadgeProgress({ stubs }: { stubs: Stub[] }) {
  const { user } = useAuth();
  const earned = useQuery({
    queryKey: ["stub-badges", user?.id ?? ""],
    enabled: Boolean(user),
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("user_badges").select("badge_slug, earned_at").eq("user_id", user!.id).like("badge_slug", "st_%").order("earned_at", { ascending: false }).limit(3);
      const slugs = (data ?? []).map((b) => b.badge_slug as string);
      const { data: cat } = slugs.length ? await supabase.from("badge_catalog").select("slug, name").in("slug", slugs) : { data: [] };
      const name = new Map((cat ?? []).map((c) => [c.slug as string, c.name as string]));
      return (data ?? []).map((b) => ({ slug: b.badge_slug as string, name: name.get(b.badge_slug as string) ?? b.badge_slug, at: b.earned_at as string }));
    },
  });
  const progress = useMemo(() => badgeProgress(stubs), [stubs]);
  const recent = earned.data ?? [];
  return (
    <section className="mt-4 rounded-2xl border border-border bg-surface-1 p-3">
      <Link to="/badges" search={{ source: "stubs" }} className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider"><Medal className="h-4 w-4 text-primary" />Stubs badges</span>
        <span className="flex items-center text-[11px] font-semibold text-primary">All<ChevronRight className="h-3.5 w-3.5" /></span>
      </Link>
      {recent.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {recent.map((b) => (
            <span key={b.slug} className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{b.name}</span>
          ))}
        </div>
      )}
      {progress.length > 0 ? (
        <ul className="space-y-2">
          {progress.map((p) => (
            <li key={p.slug}>
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold">{p.name}</span>
                <span className="text-muted-foreground">{p.need - p.have} more {p.unit}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.round((p.have / p.need) * 100))}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-muted-foreground">Every progress badge is unlocked. Big games and title nights still count.</p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- share */

async function loadImg(src: string) {
  if (!src) return null;
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Draws a ticket-style card from the stub's own saved data. */
async function drawStub(stub: Stub) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => (css.getPropertyValue(n).trim() ? `hsl(${css.getPropertyValue(n).trim()})` : f);
  const bg = "#0b1220", fg = "#f3f6fb", muted = "#8a96ab";
  const accent = stub.side === "away" ? stub.away_color : stub.side === "home" ? stub.home_color : "";
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = accent ? `#${accent.replace("#", "")}` : v("--primary", "#3b82f6");
  g.fillRect(0, 0, W, 18);
  g.fillStyle = fg; g.textAlign = "center";
  g.font = "700 40px sans-serif"; g.fillStyle = muted;
  g.fillText("ADMIT ONE · BB SPORTS STUBS", W / 2, 110);
  const [al, hl] = await Promise.all([loadImg(stub.away_logo), loadImg(stub.home_logo)]);
  if (al) g.drawImage(al, 150, 230, 260, 260);
  if (hl) g.drawImage(hl, W - 410, 230, 260, 260);
  g.fillStyle = fg; g.font = "800 64px sans-serif";
  g.fillText(stub.away_code || stub.away_team.slice(0, 12), 280, 580);
  g.fillText(stub.home_code || stub.home_team.slice(0, 12), W - 280, 580);
  g.font = "700 50px sans-serif"; g.fillStyle = muted; g.fillText("@", W / 2, 380);
  if (stub.home_score != null && stub.away_score != null) {
    g.fillStyle = fg; g.font = "900 180px sans-serif";
    g.fillText(`${stub.away_score}–${stub.home_score}`, W / 2, 800);
  }
  g.font = "600 44px sans-serif"; g.fillStyle = fg;
  g.fillText(stubDate(stub.game_date), W / 2, 930);
  if (stub.venue) { g.fillStyle = muted; g.font = "500 38px sans-serif"; g.fillText(stub.venue.split(" · ")[0]!.slice(0, 40), W / 2, 995); }
  const r = stubResult(stub);
  if (r) { g.fillStyle = fg; g.font = "800 56px sans-serif"; g.fillText(r === "W" ? "I WAS THERE · WIN" : r === "L" ? "I WAS THERE · LOSS" : "I WAS THERE · TIE", W / 2, 1120); }
  else { g.fillStyle = fg; g.font = "800 56px sans-serif"; g.fillText("I WAS THERE", W / 2, 1120); }
  g.setLineDash([18, 14]); g.strokeStyle = muted; g.lineWidth = 4;
  g.beginPath(); g.moveTo(60, 1200); g.lineTo(W - 60, 1200); g.stroke();
  g.setLineDash([]); g.fillStyle = muted; g.font = "500 32px sans-serif"; g.fillText("bbsports.app", W / 2, 1275);
  return new Promise<Blob | null>((resolve) => c.toBlob((b) => resolve(b), "image/png"));
}

export function ShareStubButton({ stub }: { stub: Stub }) {
  const share = async () => {
    const blob = await drawStub(stub).catch(() => null);
    if (!blob) { toast.error("Couldn't make the card."); return; }
    // In the app, straight to the camera roll; elsewhere the share sheet or a download.
    try {
      const { saveImageToPhotos } = await import("@/lib/median-native");
      if (await saveImageToPhotos(blob)) { toast.success("Saved to Photos"); return; }
    } catch { /* fall back */ }
    const file = new File([blob], `stub-${stub.game_date}.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title: "My stub" }).catch(() => null);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <button type="button" onClick={() => void share()} className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 text-sm font-semibold text-primary">
      <Share2 className="h-4 w-4" />Save stub card
    </button>
  );
}
