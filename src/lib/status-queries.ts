import { queryOptions } from "@tanstack/react-query";

import type { SportKey } from "@/lib/sports-config";
import { getStatusBoardData, getStatusExtrasData } from "@/lib/status-board.functions";

/** One league's injury report. Shared by Status, the body map and route preloads so they reuse one cache entry. */
export const statusBoardQuery = (sport: SportKey) =>
  queryOptions({
    queryKey: ["status-board", sport],
    queryFn: () => getStatusBoardData({ data: { sport } }),
    staleTime: 5 * 60_000,
  });

/** Next game, recovery history and fantasy context for every player on that report. */
export const statusExtrasQuery = (sport: SportKey) =>
  queryOptions({
    queryKey: ["status-extras", sport],
    queryFn: () => getStatusExtrasData({ data: { sport } }),
    staleTime: 5 * 60_000,
  });
