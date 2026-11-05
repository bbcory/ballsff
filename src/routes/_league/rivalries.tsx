import { createFileRoute } from "@tanstack/react-router";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { rivalriesQuery } from "@/lib/war-room.functions";
import { buildSeries, fromSide } from "@/lib/rivalry-series";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/rivalries")({
  head: () => ({
    meta: [
      { title: "Rivalries — BB Sports" },
      { name: "description", content: "All-time head-to-head records, streaks and biggest wins between every team in your league." },
      { property: "og:title", content: "Rivalries — BB Sports" },
      { property: "og:description", content: "Head-to-head series records for every team in your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RivalriesPage,
});

function RivalriesPage() {
  const { activeLeagueId } = useActiveLeague();
  const { user } = useAuth();
  const q = useQuery(rivalriesQuery(activeLeagueId));
  // The league bundle's myTeamId already counts co-managed teams.
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeam = bundle.data?.myTeamId ?? q.data?.teams.find((t) => t.owner_user_id === user?.id)?.id ?? null;
  const [teamId, setTeamId] = useState<string | null>(null);
  const focus = teamId ?? myTeam ?? q.data?.teams[0]?.id ?? null;
  const series = useMemo(() => buildSeries(q.data?.games ?? []), [q.data]);
  const name = (id: string) => q.data?.teams.find((t) => t.id === id)?.name ?? "Team";
  const mine = series.filter((s) => focus && (s.a === focus || s.b === focus));

  return (
    <>
      <PageHeader eyebrow="Season" title="Rivalries" description="Head-to-head records between every team, from finished weeks." />
      {q.isLoading ? (
        <LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading rivalries…</LoadingLine>
      ) : !q.data || series.length === 0 ? (
        <p className="panel p-6 text-center text-sm text-muted-foreground">No finished matchups yet. Records show up here after Week 1 is final.</p>
      ) : (
        <>
          <div className="-mx-1 no-scrollbar mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
            {q.data.teams.map((t) => (
              <button key={t.id} onClick={() => setTeamId(t.id)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${focus === t.id ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
                {t.name}{t.id === myTeam ? " (you)" : ""}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {mine.map((s) => {
              const v = fromSide(s, focus!);
              const big = s.biggest;
              const close = s.closest;
              return (
                <article key={`${s.a}${s.b}`} className="panel p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="truncate text-sm font-bold">vs {name(v.opponentId)}</h2>
                    <span className="num text-lg font-black">{v.wins}-{v.losses}{v.ties ? `-${v.ties}` : ""}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {s.streak.teamId ? `${s.streak.teamId === focus ? "You've" : `${name(s.streak.teamId)} has`} won ${s.streak.count} straight` : "Last meeting tied"} · Points {v.pointsFor.toFixed(1)}–{v.pointsAgainst.toFixed(1)}
                  </p>
                  {s.games.length > 1 && big && close && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Biggest win: Week {big.week}, by {Math.abs(big.homePts - big.awayPts).toFixed(1)} · Closest: Week {close.week}, by {Math.abs(close.homePts - close.awayPts).toFixed(1)}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.games.map((g) => {
                      const my = g.homeId === focus ? g.homePts : g.awayPts;
                      const th = g.homeId === focus ? g.awayPts : g.homePts;
                      const res = my > th ? "W" : my < th ? "L" : "T";
                      return (
                        <span key={`${g.season}-${g.week}`} className={`num rounded-md border px-2 py-1 text-[10px] font-semibold ${res === "W" ? "border-primary/40 text-primary" : res === "L" ? "border-destructive/40 text-destructive" : "border-border text-muted-foreground"}`}>
                          {g.season} W{g.week} {res} {my.toFixed(1)}-{th.toFixed(1)}
                        </span>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
