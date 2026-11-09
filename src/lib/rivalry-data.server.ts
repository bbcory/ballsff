/* eslint-disable @typescript-eslint/no-explicit-any */
import type { RivalryData } from "./war-room.functions";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Every meeting between franchises (imported ESPN seasons + this season) and this week's pairs. Server only. */
export async function loadRivalryData(leagueId: string): Promise<RivalryData> {
  const data = { leagueId };
    const a = await db();
    const { data: sportLeague } = await a.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    const { isDailySport } = await import("./fantasy-sports");
    if (isDailySport(sportLeague?.sport)) {
      const [{ hoopsLoreGames }, { historyGames, formerTeams }] = await Promise.all([import("./hoops.server"), import("./league-history")]);
      const [{ data: teams }, { data: hf }, { data: hm }, native] = await Promise.all([
        a.from("teams_v2").select("id,name,owner_user_id").eq("league_id", data.leagueId),
        a.from("league_history_franchises").select("season,espn_team_id,owner_ids,team_name,team_id,former_label").eq("league_id", data.leagueId),
        a.from("league_history_matchups").select("season,week,home_espn_id,away_espn_id,home_pts,away_pts,is_playoff").eq("league_id", data.leagueId),
        hoopsLoreGames(data.leagueId),
      ]);
      const imported = historyGames((hf ?? []) as any, (hm ?? []) as any);
      const covered = new Set(imported.map((g) => `${g.season}:${g.week}:${[g.homeId, g.awayId].sort().join(":")}`));
      const current = native.games.filter((g) => !covered.has(`${native.season}:${g.week}:${[g.home, g.away].sort().join(":")}`)).map((g) => ({ season: native.season, week: g.week, homeId: g.home, awayId: g.away, homePts: g.homePts, awayPts: g.awayPts, playoff: g.playoff }));
      return { teams: [...(teams ?? []), ...formerTeams((hf ?? []) as any)], games: [...imported, ...current] };
    }
    const { currentWeek } = await import("./lineup.server");
    const [{ season, week }, { data: teams }, { data: league }, { data: sched }, { data: scores }] = await Promise.all([
      currentWeek(),
      a.from("teams_v2").select("id, name, owner_user_id").eq("league_id", data.leagueId),
      a.from("leagues").select("season_year").eq("id", data.leagueId).maybeSingle(),
      a.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", data.leagueId),
      a.from("team_week_scores").select("team_id, week, actual").eq("league_id", data.leagueId),
    ]);
    const pts = new Map((scores ?? []).map((s) => [`${s.team_id}:${s.week}`, s.actual as number | null]));
    const yr = (league?.season_year as number | null) ?? season;
    const games = (sched ?? [])
      .filter((g) => g.week < week && g.home_team_id && g.away_team_id)
      .map((g) => ({ g, h: pts.get(`${g.home_team_id}:${g.week}`), w: pts.get(`${g.away_team_id}:${g.week}`) }))
      .filter((x) => x.h != null && x.w != null)
      .map(({ g, h, w }) => ({ season: yr, week: g.week, homeId: g.home_team_id, awayId: g.away_team_id, homePts: Number(h), awayPts: Number(w), playoff: Boolean(g.is_playoff) }));
    // Imported older ESPN seasons (never the current season).
    const [{ data: hf }, { data: hm }] = await Promise.all([
      a.from("league_history_franchises").select("season, espn_team_id, owner_ids, team_name, team_id, former_label").eq("league_id", data.leagueId),
      a.from("league_history_matchups").select("season, week, home_espn_id, away_espn_id, home_pts, away_pts, is_playoff").eq("league_id", data.leagueId).lt("season", yr),
    ]);
    const { historyGames, formerTeams } = await import("./league-history");
    const past = historyGames((hf ?? []) as any, (hm ?? []) as any);
    const pairs = (sched ?? [])
      .filter((g) => g.week === week && g.home_team_id && g.away_team_id)
      .map((g) => ({ homeId: g.home_team_id as string, awayId: g.away_team_id as string }));
    return {
      teams: [...(teams ?? []), ...formerTeams((hf ?? []) as any)],
      games: [...past, ...games],
      upcoming: pairs.length ? { season: yr, week, pairs } : undefined,
    };
}

