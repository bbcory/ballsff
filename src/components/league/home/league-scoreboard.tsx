import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Every other game this week, one compact line each. */
export function LeagueScoreboard() {
  const { data: espn } = useQuery(espnLeagueQuery);
  const { data: branding = [] } = useQuery(teamBrandingQuery);
  const { espnTeamId } = useMyLeagueTeam();

  if (!espn) return null;
  const week = espn.currentWeek;
  const identity = new Map(espn.teams.map((t) => teamIdentity(t, branding)).map((t) => [t.id, t]));
  const games = espn.matchups.filter(
    (m) => m.week === week && m.homeTeamId !== espnTeamId && m.awayTeamId !== espnTeamId,
  );
  if (games.length === 0) return null;

  return (
    <section className="panel mb-4">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-lg uppercase tracking-tight">Around the league</h2>
        <Link to="/matchups" className="flex min-h-11 items-center text-xs font-semibold uppercase tracking-widest text-primary">
          All scores →
        </Link>
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {games.map((game) => {
          const home = identity.get(game.homeTeamId);
          const away = game.awayTeamId != null ? identity.get(game.awayTeamId) : undefined;
          const homeLeads = game.homeScore >= game.awayScore;
          return (
            <li key={`${game.week}-${game.homeTeamId}`}>
              <Link
                to="/matchups/$week/$home"
                params={{ week: String(game.week), home: String(game.homeTeamId) }}
                className="flex min-h-12 items-center gap-2 px-4 py-2 text-sm"
              >
                <span className={`min-w-0 flex-1 truncate ${homeLeads ? "text-muted-foreground" : "font-semibold"}`}>
                  {away?.name ?? "Bye"}
                </span>
                <span className={`num w-12 text-right ${homeLeads ? "text-muted-foreground" : "font-bold"}`}>
                  {fmt(game.awayScore)}
                </span>
                <span className="text-[10px] text-muted-foreground">·</span>
                <span className={`num w-12 ${homeLeads ? "font-bold" : "text-muted-foreground"}`}>
                  {fmt(game.homeScore)}
                </span>
                <span className={`min-w-0 flex-1 truncate text-right ${homeLeads ? "font-semibold" : "text-muted-foreground"}`}>
                  {home?.name ?? "—"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
