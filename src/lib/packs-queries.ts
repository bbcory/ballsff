import { queryOptions } from "@tanstack/react-query";
import { getBinder, getCraftOptions, getLiveSet, getPackBadge, getPackStore, getSetStudio } from "./packs.functions";

/** Under ["cards", ...] so one invalidate refreshes every card screen. */
export const packStoreQuery = () =>
  queryOptions({ queryKey: ["cards", "packs"], queryFn: () => getPackStore(), staleTime: 15_000 });

export const liveSetQuery = () =>
  queryOptions({ queryKey: ["cards", "live-set"], queryFn: () => getLiveSet(), staleTime: 300_000 });

export const binderQuery = () =>
  queryOptions({ queryKey: ["cards", "binder"], queryFn: () => getBinder(), staleTime: 30_000 });

export const craftOptionsQuery = (sport: string, athleteId: string) =>
  queryOptions({ queryKey: ["cards", "craft", sport, athleteId], queryFn: () => getCraftOptions({ data: { sport, athleteId } }), staleTime: 30_000 });

export const setStudioQuery = () =>
  queryOptions({ queryKey: ["cards", "set-studio"], queryFn: () => getSetStudio(), staleTime: 30_000 });

export const packBadgeQuery = () =>
  queryOptions({ queryKey: ["cards", "pack-badge"], queryFn: () => getPackBadge(), staleTime: 60_000, refetchOnWindowFocus: true });
