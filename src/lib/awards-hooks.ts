import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { awardsQuery } from "./awards-queries";
import { syncWeeklyAwards } from "./awards.functions";
import type { BadgeDefinition, TeamBadge, WeeklyAwardRow } from "./awards";

const EMPTY = {
  definitions: [] as BadgeDefinition[],
  badges: [] as TeamBadge[],
  awards: [] as WeeklyAwardRow[],
};

/** Badge + award data, with a background sync of any newly finished week. */
export function useAwards() {
  const queryClient = useQueryClient();
  const sync = useServerFn(syncWeeklyAwards) as () => Promise<{ inserted: number }>;
  const { data } = useQuery(awardsQuery);

  useQuery({
    queryKey: ["awards-sync"],
    staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const result = await sync();
      if (result.inserted > 0) await queryClient.invalidateQueries({ queryKey: ["awards"] });
      return result;
    },
  });

  return data ?? EMPTY;
}
