import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/league/page-header";
import { SectionCard } from "@/components/league/section-card";
import { RecapShareButton } from "@/components/league/recap-share";
import { useActiveLeague } from "@/lib/active-league";
import { leagueRecapListQuery, leagueRecapQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/recap")({
  head: () => ({
    meta: [
      { title: "Weekly Recap — BB Sports" },
      { name: "description", content: "Every matchup, awards, standings and the week ahead, written up each Tuesday." },
      { property: "og:title", content: "Weekly Recap — BB Sports" },
      { property: "og:description", content: "Matchup recaps, awards, standings and next week's games." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RecapPage,
});

function RecapPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const list = useQuery(leagueRecapListQuery(activeLeagueId));
  const [pick, setPick] = useState<{ season: number; week: number } | null>(null);
  const recapQ = useQuery(leagueRecapQuery(activeLeagueId, pick?.season, pick?.week));
  const recap = recapQ.data?.recap;

  return (
    <div>
      <PageHeader
        eyebrow="League office"
        title="Weekly recap"
        description="Posted every Tuesday at midnight."
        action={<Link to="/my-week" className="text-[11px] font-semibold uppercase tracking-wider text-primary">My week</Link>}
      />

      {(list.data?.recaps.length ?? 0) > 1 && (
        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {list.data!.recaps.map((r) => {
            const active = (pick?.week ?? list.data!.recaps[0]!.week) === r.week;
            return (
              <button
                key={`${r.season}-${r.week}`}
                onClick={() => setPick({ season: r.season, week: r.week })}
                className={`min-h-9 shrink-0 rounded-lg border px-3 text-xs font-semibold uppercase tracking-widest ${
                  active ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
                }`}
              >
                Week {r.week}
              </button>
            );
          })}
        </div>
      )}

      {recapQ.isLoading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Writing the recap…</p>
      ) : !recap ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
          No recap yet — the first one posts once a week of games is in the books.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="panel rounded-lg p-4">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">Week {recap.data.week}</p>
            <h2 className="mt-1 text-lg font-bold tracking-tight">{recap.headline}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{recap.summary}</p>
          </div>
          <RecapShareButton league={activeLeague?.name ?? "My league"} week={recap.data.week} matchups={recap.data.matchups} />

          <SectionCard title="Every matchup">
            <ul className="space-y-3">
              {recap.data.matchups.map((m, i) => (
                <li key={i} className="rounded-lg border border-border bg-surface-2 p-3">
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span className="truncate">{m.awayName}</span>
                    <span className="num shrink-0">
                      {m.awayScore} – {m.homeScore}
                    </span>
                    <span className="truncate text-right">{m.homeName}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{m.note}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {m.awayTop ? `${m.awayTop.name} ${m.awayTop.points}` : "—"} ·{" "}
                    {m.homeTop ? `${m.homeTop.name} ${m.homeTop.points}` : "—"}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">{recap.data.closest}</p>
            <p className="text-xs text-muted-foreground">{recap.data.blowout}</p>
          </SectionCard>

          {recap.data.awards.length > 0 && (
            <SectionCard title="Awards">
              <ul className="space-y-2">
                {recap.data.awards.map((a, i) => (
                  <li key={i} className="rounded-lg border border-border bg-surface-2 px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">{a.label}</p>
                    <p className="text-sm font-semibold">{a.team}</p>
                    <p className="text-xs text-muted-foreground">{a.detail}</p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {recap.data.standings.length > 0 && (
            <SectionCard title="Standings and playoff picture">
              <ul className="divide-y divide-border">
                {recap.data.standings.map((s) => (
                  <li key={s.seed} className="flex items-center gap-3 py-2 text-sm">
                    <span className="num w-6 text-right text-xs text-muted-foreground">{s.seed}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                    <span className="num text-xs text-muted-foreground">{s.record}</span>
                    <span className="num w-16 text-right text-xs text-muted-foreground">{s.pointsFor}</span>
                    <span
                      className={`shrink-0 text-[10px] font-semibold uppercase tracking-widest ${
                        s.inPlayoffs ? "text-success" : "text-muted-foreground"
                      }`}
                    >
                      {s.inPlayoffs ? "In" : "Out"}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-muted-foreground">Top {recap.data.playoffTeams} teams make the playoffs.</p>
            </SectionCard>
          )}

          {recap.data.transactions.length > 0 && (
            <SectionCard title="Waivers and trades" collapsible defaultOpen={false}>
              <ul className="space-y-2">
                {recap.data.transactions.map((t, i) => (
                  <li key={i} className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs">
                    <span className="mr-2 text-[10px] font-semibold uppercase tracking-widest text-primary">{t.kind}</span>
                    {t.summary}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard title={`Week ${recap.data.nextWeek.week} ahead`}>
            <p className="mb-2 text-xs text-muted-foreground">{recap.data.nextWeek.headline}</p>
            <ul className="divide-y divide-border">
              {recap.data.nextWeek.games.map((g, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{g.away}</span>
                  <span className="num shrink-0 text-xs text-muted-foreground">
                    {g.awayProj} – {g.homeProj}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right">{g.home}</span>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
