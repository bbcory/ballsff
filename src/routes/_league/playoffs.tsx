import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { PlayoffBracket } from "@/components/league/playoff-bracket";
import { leagueBundleQuery, leaguePlayoffsQuery, projectedBracketQuery } from "@/lib/engine-queries";
import { rebuildPlayoffBracket } from "@/lib/engine.functions";
import { Button } from "@/components/ui/button";
import { PlayoffOddsTable } from "@/components/league/playoff-odds";
import { WhatIfButton } from "@/components/league/season-implications";
import { PlayoffBracketView, PlayoffModeHero, usePlayoffMode } from "@/components/league/playoff-mode";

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
  const { activeLeagueId: leagueId, activeLeague } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const playoffs = useQuery(leaguePlayoffsQuery(leagueId));
  const projected = useQuery(projectedBracketQuery(leagueId));
  const rebuild = useServerFn(rebuildPlayoffBracket);
  const pm = usePlayoffMode(leagueId, bundle.data?.myTeamId ?? null);
  const [busy, setBusy] = useState(false);

  const role = bundle.data?.role ?? "member";
  const isCommish = role === "commissioner" || role === "co_commissioner";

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

  if (activeLeague?.isPlayoff) {
    return (
      <>
        <PageHeader eyebrow="Postseason" title="Playoffs" />
        <PlayoffBracket leagueId={leagueId} />
      </>
    );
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
  void projected;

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

      {pm && (pm.situation.phase === "playoffs" || pm.situation.phase === "complete") && <PlayoffModeHero leagueId={leagueId} myTeamId={bundle.data?.myTeamId ?? null} />}

      {pm && pm.view.rounds.length > 0 ? (
        <PlayoffBracketView view={pm.view} names={pm.names} myTeamId={bundle.data?.myTeamId ?? null}
          title={pm.projectedMode ? "If the season ended today" : `${pm.data.season} bracket`} />
      ) : (
        <p className="panel mb-4 px-5 py-12 text-center text-sm text-muted-foreground">
          The bracket appears once the regular season ends.
        </p>
      )}
      {pm?.projectedMode && <p className="-mt-2 mb-4 px-1 text-[11px] text-muted-foreground">Current standings, top {pm.fieldSize} in. The bracket locks when the regular season ends.</p>}

      {pm?.consolation && (
        <>
          <PlayoffBracketView view={pm.consolation.view} names={pm.names} myTeamId={bundle.data?.myTeamId ?? null} title="Consolation ladder" />
          {pm.consolation.view.champion ? (
            <p className="-mt-2 mb-2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-[13px] font-bold">🏆 Consolation champion: {pm.names.get(pm.consolation.view.champion) ?? "Team"}</p>
          ) : null}
          <p className="-mt-2 mb-4 px-1 text-[11px] text-muted-foreground">Teams that missed the playoffs play for the consolation title. Win and you move up; the last game crowns the consolation champion ({pm.consolation.place}th place overall). The title goes on the winner's season recap and league history.</p>
        </>
      )}

      {seeds.length > 0 && (
        <section className="panel mb-6 p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Seeds</h2>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {seeds.map((s) => (
              <li key={s.teamId} className={`flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm ${s.teamId === bundle.data?.myTeamId ? "ring-1 ring-primary/50" : ""}`}>
                <span className="num w-6 shrink-0 text-xs font-bold text-primary">{s.seed}</span>
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {pm && s.seed <= 2 ** pm.view.totalRounds - seeds.length && <span className="text-[10px] font-semibold uppercase text-muted-foreground">Bye</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
