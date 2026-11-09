import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leaguePlayoffsQuery, projectedBracketQuery } from "@/lib/engine-queries";
import { rebuildPlayoffBracket } from "@/lib/engine.functions";
import { Button } from "@/components/ui/button";
import { PlayoffOddsTable } from "@/components/league/playoff-odds";
import { WhatIfButton } from "@/components/league/season-implications";

export const Route = createFileRoute("/_league/playoffs")({
  head: () => ({
    meta: [
      { title: "Playoff Bracket — BB Sports" },
      {
        name: "description",
          content: "Seeds, matchups and round-by-round results for your fantasy playoffs.",
      },
      { property: "og:title", content: "Playoff Bracket — BB Sports" },
      { property: "og:description", content: "Follow the bracket from seeding to the championship." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayoffsPage,
});

function PlayoffsPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const playoffs = useQuery(leaguePlayoffsQuery(leagueId));
  const projected = useQuery(projectedBracketQuery(leagueId));
  const rebuild = useServerFn(rebuildPlayoffBracket);
  const [busy, setBusy] = useState(false);

  const role = bundle.data?.role ?? "member";
  const isCommish = role === "commissioner" || role === "co_commissioner";

  const rounds = useMemo(() => {
    const games = playoffs.data?.games ?? [];
    const byWeek = new Map<number, typeof games>();
    for (const g of games) byWeek.set(g.week, [...(byWeek.get(g.week) ?? []), g]);
    return [...byWeek.entries()].sort((a, b) => a[0] - b[0]);
  }, [playoffs.data]);

  async function run(reseed: boolean) {
    if (!leagueId) return;
    setBusy(true);
    try {
      await rebuild({ data: { leagueId, reseed } });
      await qc.invalidateQueries({ queryKey: ["engine", "playoffs", leagueId] });
      toast.success(reseed ? "Bracket reseeded." : "Bracket updated.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not build the bracket.");
    } finally {
      setBusy(false);
    }
  }

  if (!leagueId) {
    return (
      <>
        <PageHeader eyebrow="Postseason" title="Playoffs" />
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">Pick a league first.</p>
      </>
    );
  }

  const seeds = (playoffs.data?.seeds ?? []).filter((s) => s.bracket === "championship");

  return (
    <>
      <PageHeader
        eyebrow="Postseason"
        title="Playoffs"
        description={
          playoffs.data
            ? `Top ${playoffs.data.fieldSize} teams · Weeks ${playoffs.data.playoffWeeks.join(", ")}`
            : "Loading bracket…"
        }
        action={
          isCommish ? (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run(false)}>
                Update
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run(true)}>
                Reseed
              </Button>
            </div>
          ) : undefined
        }
      />

      <WhatIfButton leagueId={leagueId} myTeamId={bundle.data?.myTeamId ?? null} className="mb-3" />
      <PlayoffOddsTable leagueId={leagueId} myTeamId={bundle.data?.myTeamId ?? null} />

      {seeds.length > 0 && (
        <section className="panel mb-6 p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Seeds</h2>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {seeds.map((s) => (
              <li key={s.teamId} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="num w-6 shrink-0 text-xs font-bold text-primary">{s.seed}</span>
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(projected.data?.rounds.length ?? 0) > 0 && (
        <section className="panel mb-6 p-4">
          <h2 className="mb-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Projected bracket
          </h2>
          <p className="mb-3 text-[11px] text-muted-foreground">
            If the season ended today — current standings, higher seed advancing.
          </p>
          <div className="space-y-4">
            {projected.data!.rounds.map((r) => (
              <div key={r.round}>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {r.label}
                  {r.week ? ` · Week ${r.week}` : ""}
                </p>
                <ul className="space-y-1.5">
                  {r.games.map((g, i) => (
                    <li key={i} className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
                      {g.bye ? (
                        <span className="flex items-center gap-2">
                          <span className="num w-5 shrink-0 text-xs font-bold text-primary">{g.home?.seed}</span>
                          <span className="min-w-0 flex-1 truncate">{g.home?.name}</span>
                          <span className="shrink-0 text-[11px] uppercase text-muted-foreground">Bye</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <span className="num w-5 shrink-0 text-xs text-muted-foreground">{g.away?.seed}</span>
                          <span className="min-w-0 flex-1 truncate">{g.away?.name}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">at</span>
                          <span className="min-w-0 flex-1 truncate text-right font-semibold">{g.home?.name}</span>
                          <span className="num w-5 shrink-0 text-right text-xs font-bold text-primary">
                            {g.home?.seed}
                          </span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {projected.data?.champion && (
            <p className="mt-3 text-xs text-muted-foreground">
              Projected champion: <span className="font-bold text-foreground">{projected.data.champion.name}</span>
            </p>
          )}
        </section>
      )}


      {rounds.length === 0 ? (
        <p className="panel px-5 py-12 text-center text-sm text-muted-foreground">
          The bracket appears once the regular season ends.
        </p>
      ) : (
        <div className="space-y-6">
          {rounds.map(([week, games]) => (
            <section key={week}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" /> {games[0]?.round ?? "Playoffs"} · Week {week}
              </h2>
              <div className="space-y-3">
                {games.map((g) => {
                  const homeWon = g.final && g.home.points >= g.away.points;
                  const awayWon = g.final && g.away.points > g.home.points;
                  return (
                    <article key={g.id} className="panel p-4">
                      {[
                        { side: g.away, won: awayWon },
                        { side: g.home, won: homeWon },
                      ].map(({ side, won }) => (
                        <div key={side.id} className="flex items-center gap-3 py-1.5">
                          <span className="num w-6 shrink-0 text-xs text-muted-foreground">{side.seed ?? "—"}</span>
                          <span className={`min-w-0 flex-1 truncate text-sm ${won ? "font-bold" : ""}`}>
                            {side.name}
                          </span>
                          <span className={`num shrink-0 text-sm ${won ? "font-bold text-success" : ""}`}>
                            {side.points.toFixed(1)}
                          </span>
                        </div>
                      ))}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
