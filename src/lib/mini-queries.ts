/** Query options for Mini Games and Bank. */

import { queryOptions } from "@tanstack/react-query";

import { getMiniBoard, getMiniHistory, getMiniHub } from "./mini.functions";
import { getBank, getFlexBoard, getShowcases } from "./bank.functions";

export const miniHubQuery = () =>
  queryOptions({
    queryKey: ["mini", "hub"],
    queryFn: () => getMiniHub(),
    staleTime: 15_000,
  });

export const miniRunsQuery = () =>
  queryOptions({
    queryKey: ["mini", "runs"],
    queryFn: () => getMiniHistory(),
    staleTime: 30_000,
  });

export const miniBoardQuery = (leagueId?: string) =>
  queryOptions({
    queryKey: ["mini", "board", leagueId ?? "mine"],
    queryFn: () => getMiniBoard({ data: { leagueId } }),
    staleTime: 60_000,
  });

export const bankQuery = () =>
  queryOptions({
    queryKey: ["bank", "home"],
    queryFn: () => getBank(),
    staleTime: 30_000,
  });

export const flexQuery = (scope: "league" | "global") =>
  queryOptions({
    queryKey: ["bank", "flex", scope],
    queryFn: () => getFlexBoard({ data: { scope } }),
    staleTime: 60_000,
  });

export const showcasesQuery = (userIds: string[]) =>
  queryOptions({
    queryKey: ["bank", "showcases", [...userIds].sort().join(",")],
    queryFn: () => getShowcases({ data: { userIds } }),
    staleTime: 120_000,
    enabled: userIds.length > 0,
  });
