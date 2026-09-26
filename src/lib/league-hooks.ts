import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { leagueDataQuery, playerRankingsQuery } from "./league-queries";
import { useMyTeam } from "./my-team";
import { useActiveLeague } from "./active-league";

export function useLeague() {
  const { activeLeagueId } = useActiveLeague();
  return useSuspenseQuery(leagueDataQuery(activeLeagueId)).data;
}

export function usePlayerRankings() {
  return useSuspenseQuery(playerRankingsQuery).data;
}

/** The league team (database row) matching the ESPN team this device claimed. */
export function useMyLeagueTeam() {
  const { teamId: espnTeamId } = useMyTeam();
  const data = useLeague();
  const team =
    espnTeamId == null ? null : (data.teams.find((t) => t.espn_team_id === espnTeamId) ?? null);
  return { espnTeamId, team, teamId: team?.id ?? null };
}


export function useLeagueActions() {
  const queryClient = useQueryClient();

  const run = useCallback(
    async (action: () => Promise<unknown>, successMessage: string) => {
      try {
        await action();
        await queryClient.invalidateQueries({ queryKey: ["league"] });
        await queryClient.invalidateQueries({ queryKey: ["player-rankings"] });
        toast.success(successMessage);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Something went wrong.");
        return false;
      }
    },
    [queryClient],
  );

  return { run };
}
