import { queryOptions } from "@tanstack/react-query";
import { tradeHub } from "./trade-block.functions";

export const tradeHubQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "trade-hub", leagueId],
    queryFn: () => tradeHub({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });
