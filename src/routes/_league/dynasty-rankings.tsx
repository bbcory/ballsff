import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { getDynastyRankings, setDynastyAdjust } from "@/lib/rankings.functions";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { positionFilters } from "@/lib/fantasy-sports";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/dynasty-rankings")({
  head: () => ({
    meta: [
      { title: "Dynasty Rankings — BB Sports" },
      { name: "description", content: "Long-term dynasty rankings for football and basketball, weighted for age and situation." },
      { property: "og:title", content: "Dynasty Rankings — BB Sports" },
      { property: "og:description", content: "Who holds value for years, not just this season." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { sport?: "nfl" | "nba" | "nhl" | "mlb" } =>
    s["sport"] === "nba" || s["sport"] === "nhl" || s["sport"] === "mlb" || s["sport"] === "nfl" ? { sport: s["sport"] } : {},
  component: DynastyRankingsPage,
});

type RankSport = "nfl" | "nba" | "nhl" | "mlb";

function DynastyRankingsPage() {
  const fn = useServerFn(getDynastyRankings);
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const search = Route.useSearch();
  // Opens on the league's own sport (or ?sport=) instead of always football.
  const leagueSport = activeLeague?.sport;
  const [sport, setSport] = useState<RankSport>(() => search.sport ?? (leagueSport === "nba" || leagueSport === "nhl" || leagueSport === "mlb" ? leagueSport : "nfl"));
  const [sf, setSf] = useState(false);
  const [pos, setPos] = useState("ALL");
  const { isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const adjustFn = useServerFn(setDynastyAdjust);
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const q = useQuery({
    queryKey: ["dynasty-rankings", sport, sf, activeLeagueId ?? ""],
    queryFn: () => fn({ data: { sport, superflex: sf, leagueId: activeLeagueId ?? null } }),
    staleTime: 10 * 60_000,
  });
  const leagueBoard = sport === "nfl" && !!q.data?.league;
  const adjust = async (playerId: string, pct: number) => {
    setSaving(true);
    try {
      await adjustFn({ data: { playerId, pct } });
      await qc.invalidateQueries({ queryKey: ["dynasty-rankings"] });
      toast.success(pct ? `Adjusted ${pct > 0 ? "+" : ""}${pct}%` : "Adjustment cleared");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const positions = sport === "nfl" ? ["ALL", "QB", "RB", "WR", "TE"] : positionFilters(sport);
  const rows = (q.data?.rows ?? []).filter((r) => pos === "ALL" || r.position.split("/").includes(pos)).slice(0, 200);

  const chip = (on: boolean) =>
    cn("h-8 shrink-0 rounded-full px-3 text-xs font-semibold", on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground");

  return (
    <>
      <PageHeader
        eyebrow="Dynasty"
        title="Dynasty Rankings"
        description={
          sport === "nfl"
            ? `${leagueBoard ? "Built for this league's scoring and lineup. " : ""}60% dynasty trade market, 40% our model: scoring above a waiver-level starter, years of prime left, and games missed over the last three seasons. Tap a player for the reasons.`
            : sport === "nba" ? "Our model: projected fantasy value carried over five seasons on the NBA age curve." : "Our model: current production weighted toward younger players who have more prime years left."
        }
      />
      {sport === "nfl" && (
        <Link to="/dynasty-mock" className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-dynasty/40 bg-dynasty/10 px-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm font-bold">Mock draft with these rankings</span>
            <span className="block text-[11px] text-muted-foreground">Startup mock against AI managers, graded at the end.</span>
          </span>
          <span className="shrink-0 text-xs font-black uppercase text-dynasty">Start</span>
        </Link>
      )}
      <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
        <button className={chip(sport === "nfl")} onClick={() => { setSport("nfl"); setPos("ALL"); }}>Football</button>
        <button className={chip(sport === "nba")} onClick={() => { setSport("nba"); setPos("ALL"); }}>Basketball</button>
        <button className={chip(sport === "nhl")} onClick={() => { setSport("nhl"); setPos("ALL"); }}>Hockey</button>
        <button className={chip(sport === "mlb")} onClick={() => { setSport("mlb"); setPos("ALL"); }}>Baseball</button>
        {sport === "nfl" && !leagueBoard && <button className={chip(sf)} onClick={() => setSf((v) => !v)}>Superflex</button>}
      </div>
      <div className="mb-3 flex gap-1 overflow-x-auto no-scrollbar">
        {positions.map((p) => (
          <button key={p} className={chip(pos === p)} onClick={() => setPos(p)}>{p}</button>
        ))}
      </div>
      {q.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading rankings…</LoadingLine>}
      <ol className="divide-y divide-border rounded-xl border border-border bg-card">
        {rows.map((r) => {
          const diff = r.redraftRank - r.dynastyRank;
          return (
            <li key={r.id}>
              <button type="button" className="flex w-full items-center gap-2.5 px-3 py-2 text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <span className="w-8 text-right text-sm font-bold tabular-nums">{r.dynastyRank}</span>
                <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
                  {r.headshot && <img decoding="async" src={r.headshot} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {r.position} · {r.team ?? "FA"} · {r.age ? `age ${r.age}` : "age —"}
                    {r.notes?.[0] ? ` · ${r.notes[0]}` : ""}
                  </span>
                </span>
                <span className="text-right">
                  <span className={cn("block text-xs font-bold tabular-nums", diff > 0 ? "text-primary" : diff < 0 ? "text-destructive" : "text-muted-foreground")}>
                    {diff > 0 ? `▲${diff}` : diff < 0 ? `▼${-diff}` : "—"}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">vs redraft</span>
                </span>
              </button>
              {open === r.id && sport === "nfl" && (
                <div className="space-y-2 border-t border-border/60 bg-surface-2/40 px-3 py-2.5 text-[11px]">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div><p className="font-bold tabular-nums">{r.marketRank ?? "—"}</p><p className="text-muted-foreground">Trade market rank</p></div>
                    <div><p className="font-bold tabular-nums">{r.modelRank ?? "—"}</p><p className="text-muted-foreground">Our model rank</p></div>
                    <div><p className="font-bold tabular-nums">{r.games ? `${r.games - (r.missed ?? 0)}/${r.games}` : "—"}</p><p className="text-muted-foreground">Games played, last 3 seasons</p></div>
                  </div>
                  {(r.notes ?? []).length > 0 && <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">{(r.notes ?? []).map((n) => <li key={n}>{n}</li>)}</ul>}
                  {isSiteAdmin && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
                      <span className="mr-1 font-semibold">Admin: move him</span>
                      {[-20, -10, -5, 5, 10, 20].map((step) => (
                        <button key={step} type="button" disabled={saving} className="h-7 rounded-md border border-border bg-background px-2 font-semibold tabular-nums disabled:opacity-50" onClick={() => void adjust(r.id, (r.adjust ?? 0) + step)}>
                          {step > 0 ? `+${step}` : step}%
                        </button>
                      ))}
                      {!!r.adjust && <button type="button" disabled={saving} className="h-7 rounded-md border border-border bg-background px-2 font-semibold disabled:opacity-50" onClick={() => void adjust(r.id, 0)}>Clear ({r.adjust > 0 ? "+" : ""}{r.adjust}%)</button>}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
