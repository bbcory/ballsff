/** Query options for the Predict screens. */

import { queryOptions } from "@tanstack/react-query";

import {
  getAccuracy,
  getMiniHistory,
  getMyPicks,
  getPredictBoard,
  getPredictLeaders,
  getShop,
  getWallet,
} from "./predict.functions";
import { getBadgeCase, getUnseenBadges } from "./badges.functions";
import type { SportKey } from "./sports-config";

export const walletQuery = () =>
  queryOptions({
    queryKey: ["predict", "wallet"],
    queryFn: () => getWallet(),
    staleTime: 20_000,
  });

export const boardQuery = (sport: SportKey) =>
  queryOptions({
    queryKey: ["predict", "board", sport],
    queryFn: () => getPredictBoard({ data: { sport } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

export const myPicksQuery = (filter: "open" | "graded" | "all") =>
  queryOptions({
    queryKey: ["predict", "picks", filter],
    queryFn: () => getMyPicks({ data: { filter } }),
    staleTime: 20_000,
  });

export const accuracyQuery = () =>
  queryOptions({
    queryKey: ["predict", "accuracy"],
    queryFn: () => getAccuracy(),
    staleTime: 60_000,
  });

export const leadersQuery = (scope: "site" | "league" | "friends", days: number, leagueId?: string) =>
  queryOptions({
    queryKey: ["predict", "leaders", scope, days, leagueId ?? ""],
    queryFn: () => getPredictLeaders({ data: { scope, days, ...(leagueId ? { leagueId } : {}) } }),
    staleTime: 60_000,
  });

export const shopQuery = () =>
  queryOptions({
    queryKey: ["predict", "shop"],
    queryFn: () => getShop(),
    staleTime: 60_000,
  });

export const miniHistoryQuery = () =>
  queryOptions({
    queryKey: ["predict", "mini", "history"],
    queryFn: () => getMiniHistory(),
    staleTime: 30_000,
  });

export const badgeCaseQuery = () =>
  queryOptions({
    queryKey: ["badges", "case"],
    queryFn: () => getBadgeCase(),
    staleTime: 60_000,
  });

export const unseenBadgesQuery = () =>
  queryOptions({
    queryKey: ["badges", "unseen"],
    queryFn: () => getUnseenBadges(),
    staleTime: 30_000,
  });
