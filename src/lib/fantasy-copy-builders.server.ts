/**
 * What goes into each shared fantasy copy (fantasy-copy.server.ts). One typed
 * factory per screen, used by the screens' server functions AND by the
 * background prebuild, so a copy is always built the same way. Football and
 * the daily sports (basketball, hockey, baseball, college) share the keys and
 * rules; only the builder differs.
 */
import { isDailySport } from "./fantasy-sports";
import { teamWeekPlayerIds, type CopyKind } from "./fantasy-copy";
import type { CopySpec } from "./fantasy-copy.server";

async function conn() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** A league's sport never changes after creation: cache it for ten minutes. */
const sportMemo = new Map<string, { at: number; value: Promise<string> }>();
export function leagueSportCached(leagueId: string): Promise<string> {
  const hit = sportMemo.get(leagueId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.value;
  const value = (async () => {
    const db = await conn();
    const { data } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
    return String(data?.sport ?? "nfl");
  })();
  value.catch(() => sportMemo.delete(leagueId));
  sportMemo.set(leagueId, { at: Date.now(), value });
  return value;
}

/** Player ids on these teams' rosters (football and daily sports keep rosters in different tables). */
async function rosterIds(leagueId: string, daily: boolean, teamIds: (string | null | undefined)[] | null): Promise<string[]> {
  const db = await conn();
  const table = daily ? "fantasy_rosters" : "roster_spots";
  let q = db.from(table).select("player_id").eq("league_id", leagueId);
  const ids = (teamIds ?? []).filter((t): t is string => Boolean(t));
  if (teamIds) {
    if (!ids.length) return [];
    q = q.in("team_id", ids);
  }
  const { data } = await q.limit(5_000);
  return [...new Set(((data ?? []) as { player_id: string }[]).map((r) => String(r.player_id)))];
}

/** One team's week (matchup screen sides, My Team). */
export async function teamWeekCopy(leagueId: string, teamId: string, week: number) {
  const daily = isDailySport(await leagueSportCached(leagueId));
  const build = async () =>
    daily
      ? (await import("./hoops.server")).getHoopsTeamWeek(leagueId, teamId, week)
      : (await import("./lineup.server")).getTeamWeek(leagueId, teamId, week);
  type T = Awaited<ReturnType<typeof build>>;
  // A finished football week: served from its copy at once (decideCopy finalSince).
  let finalSince: number | null = null;
  if (!daily) {
    const { leagueNow } = await import("./lineup.server");
    const { week: nowWeek, season } = await leagueNow(leagueId);
    if (week < nowWeek) finalSince = (await import("./season-week")).weekStart(season, week + 1).getTime();
  }
  const spec: CopySpec<T> = { kind: "teamweek", leagueId, teamId, week, screen: daily ? "team week (daily)" : "team week", build, playerIds: (d) => teamWeekPlayerIds(d), finalSince };
  return spec;
}

/** A team's home-screen matchup. `week` null = this week as the league sees it. */
export async function matchupCopy(leagueId: string, teamId: string, week: number | null) {
  const daily = isDailySport(await leagueSportCached(leagueId));
  const build = async () =>
    daily
      ? (await import("./hoops.server")).getHoopsTeamMatchup(leagueId, teamId, week ?? undefined)
      : (await import("./lineup.server")).getTeamMatchup(leagueId, teamId, week ?? undefined);
  type T = Awaited<ReturnType<typeof build>>;
  const spec: CopySpec<T> = {
    kind: "matchup",
    leagueId,
    teamId,
    week,
    screen: daily ? "home matchup (daily)" : "home matchup",
    build,
    playerIds: (d) => {
      const g = (d as { game?: { home?: { id?: string }; away?: { id?: string } } | null }).game;
      return rosterIds(leagueId, daily, [teamId, g?.home?.id, g?.away?.id]);
    },
  };
  return spec;
}

/** The whole league's board for a week (league Scores, matchup screen header). */
export async function boardCopy(leagueId: string, week: number) {
  const daily = isDailySport(await leagueSportCached(leagueId));
  const build = async () => {
    // Score snapshots and win-history readings never hold up the answer: they run after it.
    const after = (work: () => Promise<unknown>) => {
      void import("./background.server").then(({ runInBackground }) => {
        if (!runInBackground(work)) void work().catch(() => null);
      });
    };
    if (daily) {
      const board = await (await import("./hoops.server")).getHoopsScoreboard(leagueId, week);
      after(async () => (await import("./win-history.server")).recordWinHistory(leagueId, week, board.games).catch(() => null));
      return board;
    }
    const l = await import("./lineup.server");
    const board = await l.getScoreboard(leagueId, week);
    // Only the week in progress needs them.
    const { week: liveWeek } = await l.leagueNow(leagueId);
    if (week === liveWeek) {
      after(async () => {
        const { recordWinHistory } = await import("./win-history.server");
        await Promise.all([
          l.snapshotWeekScores(leagueId, week, board).catch(() => null),
          recordWinHistory(leagueId, week, board.games).catch(() => null),
        ]);
      });
    }
    return board;
  };
  type T = Awaited<ReturnType<typeof build>>;
  const spec: CopySpec<T> = { kind: "board", leagueId, week, screen: daily ? "league board (daily)" : "league board", build, playerIds: () => rosterIds(leagueId, daily, null) };
  return spec;
}

/** Rebuild a stored copy from its row (background prebuild). */
export async function specFromRow(row: { kind: string; league_id: string; team_id: string | null; week: number | null }): Promise<CopySpec<unknown> | null> {
  const kind = row.kind as CopyKind;
  if (kind === "teamweek" && row.team_id && row.week !== null) return (await teamWeekCopy(row.league_id, row.team_id, row.week)) as unknown as CopySpec<unknown>;
  if (kind === "matchup" && row.team_id) return (await matchupCopy(row.league_id, row.team_id, row.week)) as unknown as CopySpec<unknown>;
  if (kind === "board" && row.week !== null) return (await boardCopy(row.league_id, row.week)) as unknown as CopySpec<unknown>;
  return null;
}
