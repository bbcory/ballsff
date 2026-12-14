/**
 * "Recent performances" under a player's profile card: this season's games as a BB Score
 * bar chart (oldest → newest, season average line), then one card per game, newest
 * first — headshot with team badge, the three numbers that mattered, BB Score with its
 * tier, date, opponent and result. Tap a game for its box score.
 */
import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { getBBCurves } from "@/lib/bb-score.functions";
import { bbTier, hasBBScore, setBBCurves } from "@/lib/bb-score";
import { playerHistoryQuery } from "@/lib/player-history.functions";
import { recentGames, seasonBBAverage, type RecentGame } from "@/lib/recent-games";
import type { SportKey } from "@/lib/sports-config";

/** Bar color by BB Score: gold for big games, green for strong, grey for quiet. */
function barTone(score: number | null) {
  if (score == null) return "bg-surface-2";
  if (score >= 82) return "bg-primary";
  if (score >= 70) return "bg-success";
  if (score >= 45) return "bg-foreground/55";
  return "bg-muted-foreground/35";
}
function chipTone(score: number) {
  if (score >= 82) return "border-primary/60 bg-primary/15 text-primary";
  if (score >= 70) return "border-success/50 bg-success/15 text-success";
  if (score >= 45) return "border-border bg-surface-2 text-foreground";
  return "border-border bg-surface-2 text-muted-foreground";
}

function when(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function PlayerRecentGames({
  sport, playerId, position, name, headshot, teamCode, teamLogo, seasonLabel,
}: {
  sport: SportKey; playerId: string; position: string; name: string; headshot: string; teamCode: string; teamLogo: string; seasonLabel: string;
}) {
  const history = useQuery(playerHistoryQuery(sport, playerId));
  const curves = useQuery({ queryKey: ["bb-curves"], queryFn: () => getBBCurves(), staleTime: 600_000, enabled: hasBBScore(sport) });
  if (curves.data) setBBCurves(curves.data.curves);
  const rows = useMemo(
    () => (history.data?.history ? recentGames(sport, history.data.history.games, position) : []),
    // curves change the scores, so recompute when they arrive
    [history.data, sport, position, curves.data], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const avg = seasonBBAverage(rows);
  const showBB = hasBBScore(sport) && rows.some((r) => r.bb != null);
  const short = name.split(" ").length > 1 ? `${name.split(" ")[0]![0]}. ${name.split(" ").slice(1).join(" ")}` : name;

  if (history.isLoading) {
    return <section className="mt-3 border-t border-border/60 pt-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Recent performances</p><div className="bb-pulse mt-2 h-32 rounded-xl bg-surface-2/60" /></section>;
  }
  if (!rows.length) return null;

  return (
    <section className="mt-3 border-t border-border/60 pt-3" aria-label="Recent performances">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-lg uppercase leading-none">Recent performances</h3>
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{seasonLabel || "This"} season · {rows.length} game{rows.length === 1 ? "" : "s"}</span>
      </div>

      {showBB && <BBChart rows={rows} avg={avg} />}

      <ul className="mt-2 divide-y divide-border/60">
        {rows.map((g) => (
          <li key={g.id}>
            <Link to="/live/$gameId" params={{ gameId: g.id }} search={{ sport, date: undefined }} className="flex gap-3 py-3">
              <span className="relative h-12 w-12 shrink-0">
                {headshot ? <img decoding="async" src={headshot} alt="" loading="lazy" className="h-12 w-12 rounded-full bg-surface-2 object-cover" /> : <span className="block h-12 w-12 rounded-full bg-surface-2" />}
                {teamLogo && <img decoding="async" src={teamLogo} alt={teamCode} loading="lazy" className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border border-background bg-surface object-contain p-[1px]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <span className="truncate">{short}</span>
                  {g.post && <span className="rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-primary">Playoffs</span>}
                </span>
                <span className="mt-0.5 flex items-baseline gap-3">
                  {g.line.map((b) => (
                    <span key={b.label} className="whitespace-nowrap">
                      <span className="font-display text-[28px] leading-none tabular-nums">{b.value}</span>
                      <span className="ml-0.5 text-[12px] text-muted-foreground">{b.label}</span>
                    </span>
                  ))}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  {when(g.date)} {g.home ? "vs" : "@"} {g.opp}
                  {g.oppLogo && <img decoding="async" src={g.oppLogo} alt="" loading="lazy" className="h-4 w-4 object-contain" />}
                  {g.result && <span className={`font-bold ${g.result === "W" ? "text-success" : g.result === "L" ? "text-destructive" : ""}`}>{g.result}</span>}
                  {g.score && <span className="tabular-nums">{g.score}</span>}
                </span>
              </span>
              {g.bb != null && (
                <span className="flex shrink-0 flex-col items-end">
                  <span className={`rounded-lg border px-2 py-1 font-display text-xl leading-none tabular-nums ${chipTone(g.bb)}`} aria-label={`BB Score ${g.bb}`}>{g.bb}</span>
                  <span className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{bbTier(g.bb)}</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** BB Score per game this season, oldest on the left; scrolls sideways past ~10 games. */
function BBChart({ rows, avg }: { rows: RecentGame[]; avg: number | null }) {
  const ordered = [...rows].reverse();
  const max = Math.max(100, ...ordered.map((r) => r.bb ?? 0));
  const H = 120;
  const scroller = useRef<HTMLDivElement>(null);
  // Start at the newest game.
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, [rows.length]);
  return (
    <div className="mt-3 rounded-2xl border border-border bg-surface-2/40 px-2 pb-2 pt-3">
      <div className="mb-1 flex items-baseline justify-between px-1">
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">BB Score by game</span>
        {avg != null && <span className="text-[11px] text-muted-foreground">Season avg <strong className="font-display text-base text-foreground">{avg}</strong></span>}
      </div>
      <div ref={scroller} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-no-tab-swipe>
        <div className="relative flex items-end gap-1.5 px-1" style={{ minWidth: ordered.length > 10 ? ordered.length * 38 : undefined }}>
          {avg != null && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary/50" style={{ bottom: 34 + (avg / max) * H }}>
              <span className="absolute -top-3.5 right-1 rounded bg-background/80 px-1 text-[9px] font-bold text-primary">AVG</span>
            </div>
          )}
          {ordered.map((g) => (
            <div key={g.id} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="mb-1 text-[11px] font-semibold tabular-nums">{g.bb ?? "–"}</span>
              <div className={`w-full max-w-[34px] rounded-t-md ${barTone(g.bb)}`} style={{ height: Math.max(4, ((g.bb ?? 0) / max) * H) }} title={`${g.home ? "vs" : "@"} ${g.opp} · BB ${g.bb ?? "–"}`} />
              <span className="mt-1 text-[9px] leading-tight text-muted-foreground">{g.home ? "vs" : "@"}</span>
              <span className="text-[10px] font-semibold leading-tight">{g.opp}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[9px] uppercase tracking-wide text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary" />82+ huge</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-success" />70+ great</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-foreground/55" />45+ solid</span>
      </div>
    </div>
  );
}
