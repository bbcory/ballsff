import { livePollMs } from "@/lib/fantasy-push";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { matchupWinHistory, myMatchup } from "./engine.functions";
import { lastMatchup, rememberMatchup } from "./matchup-cache";
import { rememberMyTeam } from "./my-team-cache";
import { sameLeaguePlaceholder } from "./league-scope";
import { getGameOfWeek, featuredLeague, leagueWatchlist, leaguePlayoffs, leagueProjectedBracket, draftRecap, draftState, myDraftQueue, leagueBundle, leagueTrades, leagueTradeDeadline, leagueTransactions, leagueSchedule, leagueSettings, leagueStandings, leaguePlayoffOdds, leagueWeekInfo, listMyLeagues, leagueWaivers, playerDetail, playerPool, teamOwners, teamRoster, teamWeek, weekScoreboard, myTeamOpen, matchupOpponent } from "./engine.functions";


import { getTradeNews } from "./trade.functions";
import { leagueRecap, leagueRecapList } from "./recap.functions";

type TeamWeekShape = {
  slots?: { slotId: string; slot: string; index: number; player: { id: string } | null }[] | null;
  unassigned?: { id: string }[] | null;
};

/** Instantly pull a dropped player out of every cached team-week view so the
 *  roster updates the moment the drop is confirmed, not after the refetch. */
export function removePlayerFromTeamWeekCache(
  qc: QueryClient,
  leagueId: string | null | undefined,
  teamId: string | null | undefined,
  playerId: string | null | undefined,
) {
  if (!leagueId || !teamId || !playerId) return;
  qc.setQueriesData<TeamWeekShape>({ queryKey: ["engine", "teamweek", leagueId, teamId] }, (old) => {
    if (!old || !Array.isArray(old.slots)) return old;
    return {
      ...old,
      slots: old.slots.map((s) => (s.player?.id === playerId ? { ...s, player: null } : s)),
      unassigned: (old.unassigned ?? []).filter((p) => p.id !== playerId),
    };
  });
}

/**
 * After a lineup save: only the screens that show lineups and scores refetch,
 * not every league query (bundle, standings, pool, settings…).
 */
export function invalidateLineup(qc: QueryClient, leagueId: string | null | undefined) {
  if (!leagueId) return Promise.resolve();
  return Promise.all(
    (["teamweek", "my-team-open", "my-matchup", "scoreboard"] as const).map((k) =>
      qc.invalidateQueries({ queryKey: ["engine", k, leagueId] }),
    ),
  );
}

/** After an add, drop, claim or trade: lineups plus rosters, the pool and waivers. */
export function invalidateRosterMove(qc: QueryClient, leagueId: string | null | undefined) {
  if (!leagueId) return Promise.resolve();
  return Promise.all([
    invalidateLineup(qc, leagueId),
    ...(["pool", "rosters", "waivers", "watchlist", "transactions", "trade-hub", "player", "league", "dynasty", "dynasty-rankings", "dynasty-report", "dynasty-forecast"] as const).map((k) =>
      qc.invalidateQueries({ queryKey: ["engine", k, leagueId] }),
    ),
  ]);
}

export const featuredLeagueQuery = queryOptions({
  queryKey: ["engine", "featured-league"],
  queryFn: () => featuredLeague(),
  staleTime: 60_000,
});

export const teamOwnersQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "team-owners", leagueId],
    queryFn: () => teamOwners({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const myLeaguesQuery = queryOptions({
  queryKey: ["engine", "leagues"],
  queryFn: () => listMyLeagues(),
  staleTime: 60_000,
});

export const leagueBundleQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "league", leagueId],
    queryFn: () => leagueBundle({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const playerPoolQuery = (leagueId: string | null, position: string, search: string, limit = 300) =>
  queryOptions({
    queryKey: ["engine", "pool", leagueId, position, search, limit],
    queryFn: () => {
      if (!leagueId) throw new Error("Choose a league first.");
      return playerPool({ data: { leagueId, position, search, limit } });
    },
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

/**
 * The league draft's status and picks. withBoard adds the available-player board (heavy):
 * only the home draft card needs it, and it refreshes slower. Everything else (the pop-up
 * mounted on every screen, rules, settings) asks without it — every phone in the league
 * pulling the board every 3 seconds slowed the whole draft down.
 */
export const draftStateQuery = (leagueId: string | null, opts: { withBoard?: boolean } = {}) =>
  queryOptions({
    queryKey: ["engine", "draft", leagueId, opts.withBoard ? "board" : "lite"],
    queryFn: () => draftState({ data: { leagueId: leagueId!, board: Boolean(opts.withBoard) } }),
    enabled: Boolean(leagueId),
    // Fast only while the draft is actually running; otherwise check in once a minute.
    refetchInterval: (q) => {
      const status = (q.state.data as { draft?: { status?: string } | null } | undefined)?.draft?.status;
      return status === "live" ? (opts.withBoard ? 10_000 : 4_000) : 60_000;
    },
    staleTime: 0,
  });

export const draftRecapQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "draft-recap", leagueId],
    queryFn: () => draftRecap({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });



export const leagueRostersQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "rosters", leagueId],
    queryFn: () => teamRoster({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const weekInfoQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "week", leagueId],
    queryFn: () => leagueWeekInfo({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

/**
 * Games being played: every 6 s. Around game time but nothing live yet (30 min before a
 * kickoff, between games): every 20 s, so a kickoff shows without a manual refresh.
 * Otherwise every 2 min.
 */
const livePoll = (data: { live?: boolean; gameWindow?: boolean } | undefined) => (data?.live ? livePollMs() : data?.gameWindow ? 20_000 : 120_000);
/**
 * A shared copy came back while a newer one builds (fantasy-copy.server.ts): ask again shortly. The league signal
 * (live-realtime.ts) brings the new copy the moment it is saved; this is the backup. Dec 21, 2026: 3 s, not 1.2 s.
 * The server now answers a refreshing read at once instead of after a 2 s wait, so 1.2 s would have tripled how
 * often each open screen asks during a rebuild, and a read that lands on another server can start a second build.
 */
const copyPoll = (data: { live?: boolean; gameWindow?: boolean; refreshing?: boolean } | undefined) => (data?.refreshing ? 3_000 : livePoll(data));


/**
 * My Team in one request: the server resolves your team and the current week,
 * and the answer seeds the week and team-week caches the screen reads.
 */
export const myTeamOpenQuery = (qc: QueryClient, leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "my-team-open", leagueId],
    queryFn: async () => {
      const res = await myTeamOpen({ data: { leagueId: leagueId! } });
      qc.setQueryData(["engine", "week", leagueId], res.info);
      if (res.teamId && res.teamWeek) {
        qc.setQueryData(["engine", "teamweek", leagueId, res.teamId, res.info.week], res.teamWeek);
        rememberMyTeam(leagueId, { teamId: res.teamId, week: res.info.week, weeks: res.info.weeks, season: res.info.season, data: res.teamWeek });
      }
      return { teamId: res.teamId, week: res.info.week };
    },
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

/**
 * `past`: a finished week. Nothing in it changes, so it stays on the phone (no refetch on focus, 30 min fresh).
 * Never shows another team's or week's lineup while this one loads (Dec 15, 2026: the app-wide placeholder kept
 * the last team/week on screen under the new label, which looked like the arrows did nothing).
 */
export const teamWeekQuery = (leagueId: string | null, teamId: string | null, week: number | null, past = false) =>
  queryOptions({
    queryKey: ["engine", "teamweek", leagueId, teamId, week],
    queryFn: () => teamWeek({ data: { leagueId: leagueId!, teamId: teamId!, week: week! } }),
    enabled: Boolean(leagueId && teamId && week),
    staleTime: past ? 30 * 60_000 : 5_000,
    refetchOnWindowFocus: !past,
    placeholderData: (prev: unknown, prevQuery: { queryKey: readonly unknown[] } | undefined) =>
      (prevQuery?.queryKey[3] === teamId && prevQuery?.queryKey[4] === week ? prev : undefined) as never,
    refetchInterval: (q) => copyPoll(q.state.data as { live?: boolean; gameWindow?: boolean; refreshing?: boolean } | undefined),
  });

export const scoreboardQuery = (leagueId: string | null, week: number | null) =>
  queryOptions({
    queryKey: ["engine", "scoreboard", leagueId, week],
    queryFn: () => weekScoreboard({ data: { leagueId: leagueId!, week: week! } }),
    enabled: Boolean(leagueId && week),
    staleTime: 10_000,
    // Keep the week you were looking at on screen while the next one loads.
    placeholderData: sameLeaguePlaceholder,
    refetchOnWindowFocus: true,
    // A saved copy came back while a fresh one builds: ask again shortly.
    refetchInterval: (q) => copyPoll(q.state.data as { live?: boolean; gameWindow?: boolean; refreshing?: boolean } | undefined),
  });

/** A team's opponent for a week (tiny lookup; the matchup screen loads both sides with it). */
export const matchupOpponentQuery = (leagueId: string | null, teamId: string | null, week: number | null) =>
  queryOptions({
    queryKey: ["engine", "opponent", leagueId, teamId, week],
    queryFn: () => matchupOpponent({ data: { leagueId: leagueId!, teamId: teamId!, week: week! } }),
    enabled: Boolean(leagueId && teamId && week),
    staleTime: 5 * 60_000,
  });

/** Your own game only — the first thing the home screen asks for. */
export type MyMatchup = Awaited<ReturnType<typeof myMatchup>>;

export type ScoreboardWeek = Awaited<ReturnType<typeof weekScoreboard>>;
export type ScoreboardSide = ScoreboardWeek["games"][number]["home"];
export type TopPerformer = NonNullable<ScoreboardWeek["topPerformers"]>[number];

export const myMatchupQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "my-matchup", leagueId],
    queryFn: async () => {
      const res = await myMatchup({ data: { leagueId: leagueId! } });
      rememberMatchup(leagueId, res);
      return res;
    },
    enabled: Boolean(leagueId),
    staleTime: 10_000,
    placeholderData: (prev: MyMatchup | undefined, prevQuery) =>
      sameLeaguePlaceholder(prev, prevQuery) ?? lastMatchup<MyMatchup>(leagueId),
    refetchOnWindowFocus: true,
    refetchInterval: (q) => copyPoll(q.state.data as { live?: boolean; gameWindow?: boolean; refreshing?: boolean } | undefined),
  });


export const winHistoryQuery = (leagueId: string | null, week: number | null, homeTeamId: string | null) =>
  queryOptions({
    queryKey: ["engine", "win-history", leagueId, week, homeTeamId],
    queryFn: () => matchupWinHistory({ data: { leagueId: leagueId!, week: week!, homeTeamId: homeTeamId! } }),
    enabled: Boolean(leagueId && week && homeTeamId),
    staleTime: 30_000,
  });

export const standingsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "standings", leagueId],
    queryFn: () => leagueStandings({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const scheduleQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "schedule", leagueId],
    queryFn: () => leagueSchedule({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const leagueSettingsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "settings", leagueId],
    queryFn: () => leagueSettings({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const leaguePlayoffsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "playoffs", leagueId],
    queryFn: () => leaguePlayoffs({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const projectedBracketQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "projected-bracket", leagueId],
    queryFn: () => leagueProjectedBracket({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

/** Trade deadline for the countdown (home tile, Trades banner). The clock itself ticks on the phone. */
export const tradeDeadlineQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "trade-deadline", leagueId],
    queryFn: () => leagueTradeDeadline({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
  });

export const leagueTradesQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "trades", leagueId],
    queryFn: () => leagueTrades({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 3_000,
    // While any deal is open (waiting on a team, a ruling or review), check every 4 s so an
    // accept or approval shows up right away; otherwise every 30 s. Paused in the background.
    refetchInterval: (q) => {
      const rows = (q.state.data as { trades?: { status: string }[] } | undefined)?.trades ?? [];
      return rows.some((t) => t.status === "pending" || t.status === "in_review") ? 4_000 : 30_000;
    },
    refetchOnWindowFocus: true,
  });

export const leagueTransactionsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "transactions", leagueId],
    queryFn: () => leagueTransactions({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 15_000,
  });

export const playerDetailQuery = (leagueId: string | null, playerId: string | null) =>
  queryOptions({
    queryKey: ["engine", "player", leagueId, playerId],
    queryFn: () => playerDetail({ data: { leagueId: leagueId!, playerId: playerId! } }),
    enabled: Boolean(leagueId && playerId),
    // Never show the last player opened while this one loads (the app-wide default keeps the
    // previous screen's data within a league; for a player card that is the wrong player).
    placeholderData: (prev: unknown, prevQuery: { queryKey: readonly unknown[] } | undefined) => (prevQuery?.queryKey[3] === playerId ? prev : undefined) as never,
    staleTime: 10_000,
    refetchInterval: (q) => {
      const d = q.state.data as { live?: { gameStatus?: string } } | undefined;
      return d?.live?.gameStatus === "in" ? 12_000 : 120_000;
    },
  });


export const leagueWaiversQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "waivers", leagueId],
    queryFn: () => leagueWaivers({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const myDraftQueueQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "draft-queue", leagueId],
    queryFn: () => myDraftQueue({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10_000,
  });

export const leagueWatchlistQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "watchlist", leagueId],
    queryFn: () => leagueWatchlist({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 20_000,
  });

export const leagueRecapQuery = (leagueId: string | null, season?: number, week?: number) =>
  queryOptions({
    queryKey: ["engine", "recap", leagueId, season ?? null, week ?? null],
    queryFn: () => leagueRecap({ data: { leagueId: leagueId!, season, week } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const leagueRecapListQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "recap-list", leagueId],
    queryFn: () => leagueRecapList({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });

export const tradeNewsQuery = (leagueId: string | null, limit = 3, mode: "promoted" | "archive" | "all" = "all") =>
  queryOptions({
    queryKey: ["engine", "trade-news", leagueId, limit, mode],
    queryFn: () => getTradeNews({ data: { leagueId: leagueId!, limit, mode } }),
    enabled: Boolean(leagueId),
    staleTime: 60_000,
  });

export const gameOfWeekQuery = (leagueId: string | null, week: number | null) =>
  queryOptions({
    queryKey: ["engine", "game-of-week", leagueId, week],
    queryFn: () => getGameOfWeek({ data: { leagueId: leagueId!, week: week! } }),
    enabled: Boolean(leagueId && week),
    staleTime: 60_000,
  });

export const playoffOddsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "playoff-odds", leagueId],
    queryFn: () => leaguePlayoffOdds({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
  });

/** Projection moves (Monday 12 AM ET): built once and saved, so a light 5-minute stale time is plenty. */
export const projectionMovesQuery = (leagueId: string | null, teamId: string | null = null) =>
  queryOptions({
    queryKey: ["engine", "projection-moves", leagueId, teamId],
    queryFn: async () => (await import("./engine.functions")).projectionMoves({ data: { leagueId: leagueId!, teamId } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });
