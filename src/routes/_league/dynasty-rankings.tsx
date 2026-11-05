import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { PageHeader } from "@/components/league/page-header";
import { getDynastyRankings } from "@/lib/rankings.functions";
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
  component: DynastyRankingsPage,
});

function DynastyRankingsPage() {
  const fn = useServerFn(getDynastyRankings);
  const [sport, setSport] = useState<"nfl" | "nba" | "nhl" | "mlb">("nfl");
  const [sf, setSf] = useState(false);
  const [pos, setPos] = useState("ALL");
  const q = useQuery({
    queryKey: ["dynasty-rankings", sport, sf],
    queryFn: () => fn({ data: { sport, superflex: sf } }),
    staleTime: 10 * 60_000,
  });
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
            ? "60% dynasty trade market, 40% our age-curve model. Age and years of prime left matter more than this season."
            : sport === "nba" ? "Our model: projected fantasy value carried over five seasons on the NBA age curve." : "Our model: current production weighted toward younger players who have more prime years left."
        }
      />
      <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
        <button className={chip(sport === "nfl")} onClick={() => { setSport("nfl"); setPos("ALL"); }}>Football</button>
        <button className={chip(sport === "nba")} onClick={() => { setSport("nba"); setPos("ALL"); }}>Basketball</button>
        <button className={chip(sport === "nhl")} onClick={() => { setSport("nhl"); setPos("ALL"); }}>Hockey</button>
        <button className={chip(sport === "mlb")} onClick={() => { setSport("mlb"); setPos("ALL"); }}>Baseball</button>
        {sport === "nfl" && <button className={chip(sf)} onClick={() => setSf((v) => !v)}>Superflex</button>}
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
            <li key={r.id} className="flex items-center gap-2.5 px-3 py-2">
              <span className="w-8 text-right text-sm font-bold tabular-nums">{r.dynastyRank}</span>
              <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {r.headshot && <img src={r.headshot} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{r.name}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {r.position} · {r.team ?? "FA"} · {r.age ? `age ${r.age}` : "age —"}
                </span>
              </span>
              <span className="text-right">
                <span className={cn("block text-xs font-bold tabular-nums", diff > 0 ? "text-primary" : diff < 0 ? "text-destructive" : "text-muted-foreground")}>
                  {diff > 0 ? `▲${diff}` : diff < 0 ? `▼${-diff}` : "—"}
                </span>
                <span className="block text-[10px] text-muted-foreground">vs redraft</span>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
