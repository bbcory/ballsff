import { queryOptions } from "@tanstack/react-query";
import { under100 } from "./percents";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { getDailyDynastyOverview, getDailyRookieBoard, getDynastyOverview, getDynastyRankings, getDynastyReport, getLeagueDynastyRanks, getRookieBoard, getRookieScouting, getDynastyForecast, getPickRace, getPickRaceTeam, getTaxiBoard, getScoutingHub, getRookieFit, getHubLeague, getPickRaceDuel, getCapSheet } from "./dynasty.functions";

export const dynastyOverviewQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty", leagueId],
    queryFn: () => getDynastyOverview({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
    // An older saved copy was served while the server builds a new one: ask again shortly.
    refetchInterval: (q) => ((q.state.data as { refreshing?: boolean } | null | undefined)?.refreshing ? 4_000 : false),
  });

export const rookieBoardQuery = (season: number) =>
  queryOptions({
    queryKey: ["engine", "rookie-class", season],
    queryFn: () => getRookieBoard({ data: { season } }),
    staleTime: 10 * 60_000,
  });

export const rookieScoutingQuery = (leagueId: string | null, season: number) =>
  queryOptions({
    queryKey: ["engine", "rookie-scouting", leagueId, season],
    queryFn: () => getRookieScouting({ data: { leagueId: leagueId!, season } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const dynastyRankingsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-rankings", leagueId],
    queryFn: () => getDynastyRankings({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
    // An older saved copy was served while the server builds a new one: ask again shortly.
    refetchInterval: (q) => ((q.state.data as { refreshing?: boolean } | null | undefined)?.refreshing ? 4_000 : false),
  });

export const dynastyReportQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-report", leagueId],
    queryFn: () => getDynastyReport({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
  });

export const dailyDynastyOverviewQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-daily", leagueId],
    queryFn: () => getDailyDynastyOverview({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const dailyRookieBoardQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-daily-rookies", leagueId],
    queryFn: () => getDailyRookieBoard({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

/** playerId → [dynasty rank, rank at his position] for a dynasty league. One read per league, shared by every badge. */
export const leagueDynastyRanksQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-ranks", leagueId],
    queryFn: () => getLeagueDynastyRanks({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });

export const dynastyForecastQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "dynasty-forecast", leagueId],
    queryFn: () => getDynastyForecast({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
    // An older saved copy was served while the server builds a new one: ask again shortly.
    refetchInterval: (q) => ((q.state.data as { refreshing?: boolean } | null | undefined)?.refreshing ? 4_000 : false),
  });

/** One team's graded taxi squad. Under ["engine","rosters",league] so every roster move refreshes it. */
export const taxiBoardQuery = (leagueId: string | null, teamId: string | null, enabled: boolean) =>
  queryOptions({
    queryKey: ["engine", "rosters", leagueId, "taxi-board", teamId],
    queryFn: () => getTaxiBoard({ data: { leagueId: leagueId!, teamId: teamId! } }),
    enabled: enabled && Boolean(leagueId) && Boolean(teamId),
    // Never show another team's taxi squad while this one loads (the app-wide default keeps
    // the previous screen's data within a league; Cory saw his own taxi on a rival's team).
    placeholderData: (prev: unknown, prevQuery: { queryKey: readonly unknown[] } | undefined) => (prevQuery?.queryKey[4] === teamId ? prev : undefined) as never,
    staleTime: 20_000,
    // Taxi players' live stat lines: every 30 s while one of them is playing.
    refetchInterval: (q) => ((q.state.data as { taxi?: Array<{ live?: { gameStatus?: string } | null }> } | undefined)?.taxi?.some((t) => t.live?.gameStatus === "in") ? 30_000 : false),
  });

/** Race to the first pick. Asks again every 30 s while games are on, every 5 min otherwise. */
export const pickRaceTeamQuery = (leagueId: string | null, teamId: string | null) =>
  queryOptions({
    queryKey: ["engine", "pick-race", leagueId, "team", teamId],
    queryFn: () => getPickRaceTeam({ data: { leagueId: leagueId!, teamId: teamId! } }),
    enabled: Boolean(leagueId && teamId),
    staleTime: 30_000,
    // Never show another team's lineups while this one loads.
    placeholderData: (prev: unknown, prevQuery: { queryKey: readonly unknown[] } | undefined) => (prevQuery?.queryKey[4] === teamId ? prev : undefined) as never,
  });

/** The chances at the first pick, as whole numbers that don't pass 100 together. Under 1 and over 99 keep their own words. */
function wholeOdds<T>(d: T): T {
  if (!arcadeOn()) return d;
  const v = d as { race?: { first: number | null }[]; playoff?: { first: number | null }[] };
  const rows = [...(v.race ?? []), ...(v.playoff ?? [])];
  const shown = under100(rows.map((r) => r.first ?? 0));
  const by = new Map(rows.map((r, i) => [r, r.first === null || r.first < 1 || r.first > 99 ? r.first : shown[i]!]));
  const set = <R extends { first: number | null }>(l: R[] | undefined) => l?.map((r) => ({ ...r, first: by.get(r)! }));
  return v.race ? ({ ...d, race: set(v.race), playoff: set(v.playoff) } as T) : d;
}

export const pickRaceQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "pick-race", leagueId],
    queryFn: () => getPickRace({ data: { leagueId: leagueId! } }),
    select: wholeOdds,
    enabled: Boolean(leagueId),
    staleTime: 20_000,
    // While the exact season numbers are still being added up on the server, check back every few seconds.
    refetchInterval: (q) => {
      const d = q.state.data as { liveNow?: boolean; building?: boolean } | undefined;
      return d?.building ? 6_000 : d?.liveNow ? 30_000 : 5 * 60_000;
    },
    refetchOnWindowFocus: true,
  });

/** Is this league's Trades tab the Scouting hub right now? Only asked for football dynasty leagues. */
export const scoutingHubQuery = (leagueId: string | null, enabled: boolean) =>
  queryOptions({
    queryKey: ["engine", "scouting-hub", leagueId],
    queryFn: () => getScoutingHub({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId) && enabled,
    staleTime: 5 * 60_000,
  });

/** Scouting hub Rookie Board for one league (the "My team" view is the signed-in manager's). */
export const rookieFitQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "rookie-fit", leagueId],
    queryFn: () => getRookieFit({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

/** Scouting hub My Picks and Teams for one league. */
export const hubLeagueQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "hub-league", leagueId],
    queryFn: () => getHubLeague({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

/** Matchup screen "Race for the 1.01": both teams' live week estimate. Asked every 30 s while shown. */
export const pickRaceDuelQuery = (leagueId: string | null, a: string | null, b: string | null, on: boolean) =>
  queryOptions({
    queryKey: ["engine", "pick-race", leagueId, "duel", a, b],
    queryFn: () => getPickRaceDuel({ data: { leagueId: leagueId!, teamIds: [a!, b!] } }),
    enabled: Boolean(leagueId && a && b) && on,
    staleTime: 20_000,
    refetchInterval: 30_000,
  });


/** Contracts & cap (contracts.server capSheet): every team's room and one team's books. */
export const capSheetQuery = (leagueId: string | null, teamId: string | null, enabled = true) =>
  queryOptions({
    queryKey: ["engine", "cap-sheet", leagueId, teamId],
    queryFn: () => getCapSheet({ data: { leagueId: leagueId!, teamId } }),
    enabled: Boolean(leagueId) && enabled,
    staleTime: 60_000,
  });
