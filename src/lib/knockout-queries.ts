import { queryOptions } from "@tanstack/react-query";
import { getKnockoutBoard } from "./knockout.functions";

export const knockoutBoardQuery = (leagueId: string | null, week?: number) =>
  queryOptions({
    queryKey: ["engine", "knockout", leagueId, week ?? "now"],
    queryFn: () => getKnockoutBoard({ data: { leagueId: leagueId!, week } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
