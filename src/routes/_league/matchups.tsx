import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";
import { useMyTeam } from "@/lib/my-team";
import { PageHeader } from "@/components/league/page-header";
import { SosPanel } from "@/components/league/sos-panel";
import { YouTag } from "@/components/league/you-tag";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/matchups")({
  loader: ({ context }) => context.queryClient.ensureQueryData(espnLeagueQuery),
  head: () => ({
    meta: [
      { title: "Weekly Matchups & Scores — BB Fantasy" },
      {
        name: "description",
        content: "Every head-to-head matchup and score for the week, synced live from our ESPN league.",
      },
      { property: "og:title", content: "Weekly Matchups & Scores — BB Fantasy" },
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
  const { data: branding = [] } = useSuspenseQuery(teamBrandingQuery);
  const [week, setWeek] = useState(data.currentWeek);
  const { teamId: myEspnId } = useMyTeam();

  const teams = data.teams.map((team) => teamIdentity(team, branding));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const weeks = Array.from(new Set(data.matchups.map((m) => m.week))).sort((a, b) => a - b);
  const games = data.matchups.filter((m) => m.week === week);

  const myGame = games.find((game) => game.homeTeamId === myEspnId || game.awayTeamId === myEspnId);
  const otherGames = myGame ? games.filter((game) => game !== myGame) : games;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Week ${week} scoreboard`}
        title="Matchups"
        description="Live scores, projections, and every head-to-head matchup from ESPN."
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {data.error && <p className="panel px-4 py-3 text-sm text-destructive">{data.error}</p>}

      {myGame && (
        <section>
          <p className="mb-2 text-[11px] font-bold uppercase text-primary">Your matchup</p>
          <MatchupCard game={myGame} teamById={teamById} myEspnId={myEspnId} featured />
        </section>
      )}

      <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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

      <section>
        <div className="mb-2 flex items-center justify-between"><h2 className="text-lg uppercase">League matchups</h2><span className="text-[11px] text-muted-foreground">Tap for lineups</span></div>
        <div className="grid gap-3 sm:grid-cols-2">
        {otherGames.map((game, index) => <MatchupCard key={`${game.week}-${index}`} game={game} teamById={teamById} myEspnId={myEspnId} />)}
        {games.length === 0 && (
          <p className="panel col-span-full px-6 py-12 text-center text-sm text-muted-foreground">
            No matchups scheduled for week {week}.
          </p>
        )}
        </div>
      </section>

      <div className="pt-2">
        <p className="mb-2 text-[11px] font-bold uppercase text-muted-foreground">Schedule outlook</p>
        <SosPanel
          matchups={data.matchups}
          espnTeams={teams.map((t) => ({ id: t.id, name: t.name }))}
          currentWeek={data.currentWeek}
        />
      </div>
    </div>
  );
}

function MatchupCard({ game, teamById, myEspnId, featured = false }: {
  game: { week: number; homeTeamId: number; awayTeamId: number | null; homeScore: number; awayScore: number; winner: string };
  teamById: Map<number, { id: number; name: string; logo: string | null; owner: string; wins: number; losses: number; ties: number }>;
  myEspnId: number | null;
  featured?: boolean;
}) {
  const home = teamById.get(game.homeTeamId) ?? null;
  const away = game.awayTeamId === null ? null : (teamById.get(game.awayTeamId) ?? null);
  const live = game.winner === "UNDECIDED" && (game.homeScore > 0 || game.awayScore > 0);
  return (
    <Link to="/matchups/$week/$home" params={{ week: String(game.week), home: String(game.homeTeamId) }} className={`panel block rounded-lg transition-colors hover:border-primary/50 ${featured ? "border-primary/35 p-5 shadow-[var(--shadow-glow)]" : "p-4"}`}>
      <div className="mb-4 flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>{live ? "Live scoring" : game.winner === "UNDECIDED" ? "Upcoming" : "Final"}</span><span>Week {game.week}</span></div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <CompactSide team={away} score={game.awayScore} win={game.winner === "AWAY"} mine={away?.id === myEspnId} />
        <div className="text-center"><p className="font-display text-xl text-muted-foreground">VS</p><p className="text-[9px] uppercase text-muted-foreground">Details</p></div>
        <CompactSide team={home} score={game.homeScore} win={game.winner === "HOME"} mine={home?.id === myEspnId} reverse />
      </div>
    </Link>
  );
}

function CompactSide({ team, score, win, mine, reverse = false }: { team: { name: string; logo: string | null; wins: number; losses: number } | null; score: number; win: boolean; mine: boolean; reverse?: boolean }) {
  return <div className={`min-w-0 ${reverse ? "text-right" : "text-left"}`}>
    <div className={`mb-2 flex items-center gap-2 ${reverse ? "justify-end" : ""}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">{team?.logo ? <img src={team.logo} alt="" className="h-full w-full object-cover" /> : null}</span>
      {mine && <YouTag />}
    </div>
    <p className="truncate text-xs font-bold">{team?.name ?? "Bye"}</p>
    <p className="text-[10px] text-muted-foreground">{team ? `${team.wins}-${team.losses}` : ""}</p>
    <p className={`num mt-1 text-xl font-bold ${win ? "text-primary" : "text-foreground"}`}>{fmt(score)}</p>
  </div>;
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
