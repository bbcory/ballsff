import { queryOptions } from "@tanstack/react-query";
import { tradeHub } from "./trade-block.functions";

export const tradeHubQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "trade-hub", leagueId],
    queryFn: () => tradeHub({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
    // Shown from the phone's saved copy or the server's at once; ask again shortly while newer numbers are being built.
    refetchInterval: (q) => (q.state.data?.refreshing && q.state.dataUpdateCount < 20 ? 4_000 : false),
  });
