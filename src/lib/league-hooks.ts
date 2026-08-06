import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { leagueQuery, playerRankingsQuery } from "./league-queries";

export function useLeague() {
  return useSuspenseQuery(leagueQuery).data;
}

export function usePlayerRankings() {
  return useSuspenseQuery(playerRankingsQuery).data;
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
