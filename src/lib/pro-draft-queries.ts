import { queryOptions } from "@tanstack/react-query";

import { draftWindowSports, type ProDraftSport } from "./pro-draft";
import { getDraftLeagueContextFn, getDraftPulsesFn, getProDraftFn } from "./pro-draft.functions";

/** One sport's draft. Polls fast only while picks are being made. */
export const proDraftQuery = (sport: ProDraftSport) =>
  queryOptions({
    queryKey: ["pro-draft", sport],
    queryFn: () => getProDraftFn({ data: { sport } }),
    staleTime: 5_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => {
      const d = q.state.data?.draft;
      if (!d) return 60_000;
      if (d.state === "live") return d.stateLabel === "Live" ? 7_000 : 45_000;
      return d.state === "pre" ? 60_000 : false;
    },
  });

/** Draft banners. Costs nothing outside draft weeks: the query is off unless a sport is in its window. */
export const draftPulsesQuery = () =>
  queryOptions({
    queryKey: ["pro-draft-pulses"],
    queryFn: () => getDraftPulsesFn(),
    enabled: draftWindowSports().length > 0,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => ((q.state.data ?? []).some((p) => p.kind === "live") ? 30_000 : 5 * 60_000),
  });

export const draftLeagueContextQuery = (leagueId: string) =>
  queryOptions({
    queryKey: ["pro-draft-league", leagueId],
    queryFn: () => getDraftLeagueContextFn({ data: { leagueId } }),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
