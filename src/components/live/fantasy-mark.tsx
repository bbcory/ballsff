import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { getMyLiveFantasy } from "@/lib/live-fantasy.functions";
import { canonicalTeamCode } from "@/lib/nfl-team-codes";
import type { LiveFantasyAthlete } from "@/lib/live-fantasy.server";

const FANTASY_SPORTS = new Set(["nfl", "nba", "nhl", "mlb", "ncaaf"]);

/** ESPN athlete id → your fantasy player (across your leagues in this sport). Empty when signed out. */
export function useMyLiveFantasy(sport: string): Map<string, LiveFantasyAthlete> {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["live-fantasy", user?.id ?? null, sport],
    queryFn: () => getMyLiveFantasy({ data: { sport } }),
    enabled: Boolean(user) && FANTASY_SPORTS.has(sport),
    staleTime: 5 * 60_000,
  });
  const athletes = q.data?.athletes;
  return useMemo(() => new Map(Object.entries(athletes ?? {})), [athletes]);
}

/** Your fantasy players on either team in a game. */
export function myPlayersInGame(mine: Map<string, LiveFantasyAthlete>, home: string, away: string) {
  const teams = new Set([canonicalTeamCode(home), canonicalTeamCode(away)]);
  return [...mine.entries()].filter(([, a]) => teams.has(a.team)).map(([id, a]) => ({ id, ...a }));
}

/** Small gold trophy next to a player on your fantasy team. */
export function FantasyMark({ athlete }: { athlete: LiveFantasyAthlete | undefined }) {
  if (!athlete) return null;
  const where = athlete.leagues.map((l) => `${l.team} (${l.league})`).join(", ");
  return (
    <span title={`On your fantasy team: ${where}`} aria-label="On your fantasy team" className="inline-flex shrink-0 items-center text-primary">
      <Trophy className="h-3 w-3" />
    </span>
  );
}
