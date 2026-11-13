import { queryOptions } from "@tanstack/react-query";
import { getTradeAdmin, getTradeBadge, getTradeBuilder, getTradeCenter, getTradeDetail } from "./card-trades.functions";

/** Under ["cards", ...] so one invalidate refreshes every card screen. */
export const tradeCenterQuery = () =>
  queryOptions({ queryKey: ["cards", "trades", "center"], queryFn: () => getTradeCenter(), staleTime: 15_000 });

export const tradeBadgeQuery = () =>
  queryOptions({ queryKey: ["cards", "trades", "badge"], queryFn: () => getTradeBadge(), staleTime: 30_000 });

export const tradeBuilderQuery = (partnerId: string) =>
  queryOptions({ queryKey: ["cards", "trades", "builder", partnerId], queryFn: () => getTradeBuilder({ data: { partnerId } }), staleTime: 10_000 });

export const tradeDetailQuery = (tradeId: string) =>
  queryOptions({ queryKey: ["cards", "trades", "detail", tradeId], queryFn: () => getTradeDetail({ data: { tradeId } }), staleTime: 5_000 });

export const tradeAdminQuery = () =>
  queryOptions({ queryKey: ["cards", "trades", "admin"], queryFn: () => getTradeAdmin(), staleTime: 10_000 });
