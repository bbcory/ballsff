import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { useMyTeam } from "@/lib/my-team";
import { PageHeader } from "@/components/league/page-header";
import { SosPanel } from "@/components/league/sos-panel";
import { YouTag } from "@/components/league/you-tag";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/matchups")({
  loader: ({ context }) => context.queryClient.ensureQueryData(espnLeagueQuery),
  head: () => ({
    meta: [
      { title: "Weekly Matchups & Scores — Balls League" },
      {
        name: "description",
        content: "Every head-to-head matchup and score for the week, synced live from our ESPN league.",
      },
      { property: "og:title", content: "Weekly Matchups & Scores — Balls League" },
      { property: "og:description", content: "Head-to-head scoreboard for every week of the season." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MatchupsPage,
});

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function MatchupsPage() {
  const { data, refetch, isFetching } = useSuspenseQuery(espnLeagueQuery);
  const [week, setWeek] = useState(data.currentWeek);
  const { teamId: myEspnId } = useMyTeam();

  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const weeks = Array.from(new Set(data.matchups.map((m) => m.week))).sort((a, b) => a - b);
  const games = data.matchups.filter((m) => m.week === week);

  return (
    <>
      <PageHeader
        eyebrow="Scoreboard"
        title="Matchups"
        description={`Week ${week} of the ${data.season} season — scores update straight from ESPN.`}
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {data.error && <p className="panel mb-5 px-4 py-3 text-sm text-destructive">{data.error}</p>}

      <SosPanel
        matchups={data.matchups}
        espnTeams={data.teams.map((t) => ({ id: t.id, name: t.name }))}
        currentWeek={data.currentWeek}
      />

      <div className="mb-5 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {weeks.map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => setWeek(w)}
            className={`num shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              w === week ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            W{w}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {games.map((m, i) => {
          const home = teamById.get(m.homeTeamId) ?? null;
          const away = m.awayTeamId === null ? null : (teamById.get(m.awayTeamId) ?? null);
          const live = m.winner === "UNDECIDED" && (m.homeScore > 0 || m.awayScore > 0);
          return (
            <Link
              key={i}
              to="/matchups/$week/$home"
              params={{ week: String(m.week), home: String(m.homeTeamId) }}
              className="panel block p-4 transition-colors hover:border-primary/50"
            >
              <div className="mb-3 flex items-center justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
                <span>Week {m.week}</span>
                <span className={live ? "text-primary" : ""}>
                  {m.winner === "UNDECIDED" ? (live ? "In progress" : "Scheduled") : "Final"}
                </span>
              </div>
              <Side
                team={away}
                score={m.awayScore}
                win={m.winner === "AWAY"}
                mine={away?.id === myEspnId}
              />
              <div className="my-3 h-px bg-border" />
              <Side
                team={home}
                score={m.homeScore}
                win={m.winner === "HOME"}
                mine={home?.id === myEspnId}
              />
            </Link>
          );
        })}
        {games.length === 0 && (
          <p className="panel col-span-full px-6 py-12 text-center text-sm text-muted-foreground">
            No matchups scheduled for week {week}.
          </p>
        )}
      </div>
    </>
  );
}

function Side({
  team,
  score,
  win,
  mine,
}: {
  team: { name: string; logo: string | null; owner: string; wins: number; losses: number; ties: number } | null;
  score: number;
  win: boolean;
  mine: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
        {team?.logo ? (
          <img src={team.logo} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`flex items-center gap-2 truncate text-sm ${win ? "font-bold" : "font-medium"}`}>
          <span className="truncate">{team?.name ?? "Bye"}</span>
          {mine && <YouTag />}
        </p>
        <p className="num truncate text-xs text-muted-foreground">
          {team ? `${team.wins}-${team.losses}${team.ties ? `-${team.ties}` : ""}` : ""}
          {team?.owner ? ` · ${team.owner}` : ""}
        </p>
      </div>
      <span className={`num text-lg ${win ? "font-bold text-primary" : "text-muted-foreground"}`}>
        {fmt(score)}
      </span>
    </div>
  );
}
