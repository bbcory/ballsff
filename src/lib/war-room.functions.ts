import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { WarStarter } from "./war-room";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function assertMember(leagueId: string, userId: string) {
  const a = await db();
  const { data } = await a.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!data) throw new Error("You are not in this league.");
}

export interface WarPlay {
  key: string;
  gameId: string;
  sequence: number;
  period: number;
  clock: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  wallclock: string | null;
  hits: { playerId: string; name: string; side: "me" | "opp"; why: "lead" | "qb" | "defense" }[];
}

export interface WarGame {
  gameId: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  status: "pre" | "in" | "post";
  shortDetail: string;
  mine: string[];
  theirs: string[];
}

export interface WarRoomData {
  supported: boolean;
  week: number;
  me: { id: string; name: string; points: number; liveProjected: number } | null;
  opp: { id: string; name: string; points: number; liveProjected: number } | null;
  matchupHome: string | null;
  starters: WarStarter[];
  games: WarGame[];
  plays: WarPlay[];
  live: boolean;
}

export const getWarRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }): Promise<WarRoomData> => {
    await assertMember(data.leagueId, context.userId);
    const a = await db();
    const { currentWeek, getTeamWeek } = await import("./lineup.server");
    const { listWeekGames } = await import("./live-scores.server");
    const { involvedStarters } = await import("./war-room");
    const empty: WarRoomData = { supported: true, week: 0, me: null, opp: null, matchupHome: null, starters: [], games: [], plays: [], live: false };

    const { data: league } = await a.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    const sport = league?.sport ?? "nfl";
    const { isDailySport } = await import("./fantasy-sports");
    if (sport !== "nfl" && isDailySport(sport)) {
      // Daily sports: same War Room screen from the shared lineup engine; per-play
      // credits need a feed athlete ID, so plays stay empty rather than guessed.
      const hoops = await import("./hoops.server");
      const m = await hoops.getHoopsMyMatchup(data.leagueId, context.userId);
      empty.week = m.week;
      if (!m.myTeamId) return empty;
      const oppId = m.game ? (m.game.home.id === m.myTeamId ? m.game.away.id : m.game.home.id) : null;
      const [mine, theirs] = await Promise.all([
        hoops.getHoopsTeamWeek(data.leagueId, m.myTeamId, m.week),
        oppId ? hoops.getHoopsTeamWeek(data.leagueId, oppId, m.week) : Promise.resolve(null),
      ]);
      const pick = (tw: typeof mine | null, side: "me" | "opp"): WarStarter[] =>
        (tw?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player).map((s) => ({ playerId: s.player!.id, name: s.player!.name, position: s.player!.position, nflTeam: s.player!.nflTeam, espnId: null, side, points: s.player!.points ?? 0 }));
      const starters = [...pick(mine, "me"), ...pick(theirs, "opp")];
      const teams = new Set(starters.map((s) => s.nflTeam));
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
      const { data: rows } = await a.from("hoops_game_times").select("game_id, home_code, away_code, state, starts_at").eq("sport", sport).eq("game_date", today);
      const status = (s: string): "pre" | "in" | "post" => (s === "in" ? "in" : s === "post" ? "post" : "pre");
      const games: WarGame[] = (rows ?? [])
        .filter((g) => teams.has(g.home_code) || teams.has(g.away_code))
        .map((g) => ({
          gameId: g.game_id, home: g.home_code, away: g.away_code, homeScore: 0, awayScore: 0, status: status(g.state),
          shortDetail: status(g.state) === "pre" ? new Date(g.starts_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET" : status(g.state) === "in" ? "Live" : "Final",
          mine: starters.filter((s) => s.side === "me" && (s.nflTeam === g.home_code || s.nflTeam === g.away_code)).map((s) => s.name),
          theirs: starters.filter((s) => s.side === "opp" && (s.nflTeam === g.home_code || s.nflTeam === g.away_code)).map((s) => s.name),
        }))
        .sort((x, y) => ({ in: 0, pre: 1, post: 2 })[x.status] - ({ in: 0, pre: 1, post: 2 })[y.status]);
      return {
        supported: true,
        week: m.week,
        me: { id: m.myTeamId, name: mine.team?.name ?? "My team", points: Math.round(mine.actual * 10) / 10, liveProjected: mine.liveProjected },
        opp: oppId && theirs ? { id: oppId, name: theirs.team?.name ?? "Opponent", points: Math.round(theirs.actual * 10) / 10, liveProjected: theirs.liveProjected } : null,
        matchupHome: m.game?.home.id ?? null,
        starters,
        games,
        plays: [],
        live: games.some((g) => g.status === "in"),
      };
    }
    if (sport !== "nfl") return { ...empty, supported: false };

    const { season, week } = await currentWeek();
    empty.week = week;
    const myTeam = await (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string }>(data.leagueId, context.userId, "id, name");
    if (!myTeam) return empty;
    const { data: game } = await a
      .from("schedule_matchups")
      .select("home_team_id, away_team_id")
      .eq("league_id", data.leagueId)
      .eq("week", week)
      .or(`home_team_id.eq.${myTeam.id},away_team_id.eq.${myTeam.id}`)
      .maybeSingle();
    const oppId = game ? (game.home_team_id === myTeam.id ? game.away_team_id : game.home_team_id) : null;

    const [mine, theirs] = await Promise.all([
      getTeamWeek(data.leagueId, myTeam.id, week),
      oppId ? getTeamWeek(data.leagueId, oppId, week) : Promise.resolve(null),
    ]);
    const startersOf = (tw: Awaited<ReturnType<typeof getTeamWeek>> | null, side: "me" | "opp") =>
      (tw?.slots ?? [])
        .filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player)
        .map((s) => ({ playerId: s.player!.id, name: s.player!.name, position: s.player!.position, nflTeam: s.player!.nflTeam, espnId: null as string | null, side, points: s.player!.points ?? 0 }));
    const starters: WarStarter[] = [...startersOf(mine, "me"), ...startersOf(theirs, "opp")];

    const ids = starters.map((s) => s.playerId);
    if (ids.length) {
      const { data: rows } = await a.from("nfl_players").select("id, espn_id").in("id", ids);
      const byId = new Map((rows ?? []).map((r) => [r.id, r.espn_id ? String(r.espn_id) : null]));
      for (const s of starters) s.espnId = byId.get(s.playerId) ?? null;
    }

    const teams = new Set(starters.map((s) => s.nflTeam));
    const weekGames = (await listWeekGames(season, week)).filter((g) => teams.has(g.home) || teams.has(g.away));
    const games: WarGame[] = weekGames
      .map((g) => ({
        gameId: g.externalId,
        home: g.home,
        away: g.away,
        homeScore: g.homeScore,
        awayScore: g.awayScore,
        status: g.status,
        shortDetail: g.shortDetail,
        mine: starters.filter((s) => s.side === "me" && (s.nflTeam === g.home || s.nflTeam === g.away)).map((s) => s.name),
        theirs: starters.filter((s) => s.side === "opp" && (s.nflTeam === g.home || s.nflTeam === g.away)).map((s) => s.name),
      }))
      .sort((x, y) => ({ in: 0, pre: 1, post: 2 })[x.status] - ({ in: 0, pre: 1, post: 2 })[y.status]);

    const started = weekGames.filter((g) => g.status !== "pre");
    const plays: WarPlay[] = [];
    if (started.length) {
      const { data: rows } = await a
        .from("game_plays")
        .select("external_game_id, sequence, period, clock, team, play_type, text, is_scoring, is_turnover, wallclock, athlete_id, athlete_role")
        .eq("sport", "nfl")
        .in("external_game_id", started.map((g) => g.externalId))
        .order("wallclock", { ascending: false, nullsFirst: false })
        .limit(1500);
      const teamsOf = new Map(started.map((g) => [g.externalId, [g.home, g.away] as [string, string]]));
      for (const r of rows ?? []) {
        const gt = teamsOf.get(r.external_game_id as string);
        if (!gt) continue;
        const hits = involvedStarters(
          { team: (r.team as string) ?? "", playType: (r.play_type as string) ?? "", athleteId: r.athlete_id ? String(r.athlete_id) : null, athleteRole: (r.athlete_role as string | null) ?? null, isScoring: Boolean(r.is_scoring), isTurnover: Boolean(r.is_turnover) },
          gt,
          starters,
        );
        if (!hits.length) continue;
        plays.push({
          key: `${r.external_game_id}:${r.sequence}`,
          gameId: r.external_game_id as string,
          sequence: Number(r.sequence),
          period: (r.period as number) ?? 0,
          clock: (r.clock as string) ?? "",
          text: (r.text as string) ?? "",
          isScoring: Boolean(r.is_scoring),
          isTurnover: Boolean(r.is_turnover),
          wallclock: (r.wallclock as string | null) ?? null,
          hits: hits.map((h) => ({ playerId: h.starter.playerId, name: h.starter.name, side: h.starter.side, why: h.why })),
        });
        if (plays.length >= 120) break;
      }
    }

    const sum = (side: "me" | "opp") => Math.round(starters.filter((s) => s.side === side).reduce((t, s) => t + s.points, 0) * 10) / 10;
    return {
      supported: true,
      week,
      me: { id: myTeam.id, name: myTeam.name, points: sum("me"), liveProjected: mine.liveProjected },
      opp: oppId && theirs ? { id: oppId, name: theirs.team?.name ?? "Opponent", points: sum("opp"), liveProjected: theirs.liveProjected } : null,
      matchupHome: game?.home_team_id ?? null,
      starters,
      games,
      plays,
      live: weekGames.some((g) => g.status === "in"),
    };
  });

export const warRoomQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["war-room", leagueId],
    queryFn: () => getWarRoom({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5_000,
    refetchInterval: (q) => (q.state.data?.live ? 15_000 : false),
    refetchIntervalInBackground: false,
  });

export interface RivalryData {
  teams: { id: string; name: string; owner_user_id: string | null }[];
  games: import("./rivalry-series").SeriesGame[];
  /** This week's pairings (season-long leagues), for Rivalry of the Week. */
  upcoming?: { season: number; week: number; pairs: { homeId: string; awayId: string }[] } | undefined;
}

export const getRivalries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }): Promise<RivalryData> => {
    await assertMember(data.leagueId, context.userId);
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
  });

export const rivalriesQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["rivalries", leagueId],
    queryFn: () => getRivalries({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 5 * 60_000,
  });
