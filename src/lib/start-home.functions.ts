import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { GameForYou, GameLite, Lane } from "@/lib/start-home";

/**
 * Start screen data. One lane per league you manage (your matchup this week,
 * same loaders and win chance as the league home), plus the waiver pickup for
 * waiver night. Pure ordering/hero rules live in start-home.ts.
 */

const MAX_LANES = 6;

type SideLike = {
  id: string;
  name: string;
  actual: number;
  projected: number;
  liveProjected: number;
  inPlay: number;
  yetToPlay: number;
  top?: Array<{ name: string; points: number }>;
  issues?: Array<{ name: string; why: string }>;
  emptySlots?: number;
  proTeams?: string[];
};

export interface StartRecap {
  leagueId: string;
  leagueName: string;
  week: number;
  won: boolean | null;
  mine: number;
  them: number;
  opponent: string;
  mvp: { name: string; points: number } | null;
}

export interface StartTrade {
  leagueId: string;
  leagueName: string;
  sport: string;
  count: number;
  from: string;
}

export interface StartLeague {
  id: string;
  name: string;
  sport: string;
  isTest: boolean;
}

export const getStartLanes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listUserLeagues } = await import("@/lib/engine.server");
    const { isDailySport } = await import("@/lib/fantasy-sports");
    const { winChance } = await import("@/lib/win-probability");
    const { canonicalTeamCode } = await import("@/lib/nfl-team-codes");
    const home = await import("@/lib/start-home");
    const now = new Date();
    const all = (await listUserLeagues(context.userId)).filter(
      (l) => l.myTeamId && l.status !== "setup" && l.status !== "drafting" && !l.isKnockout,
    );
    // Real leagues before test leagues; the cap keeps the screen fast.
    const picked = [...all.filter((l) => !l.isTest), ...all.filter((l) => l.isTest)].slice(0, MAX_LANES);

    const lanes = await Promise.all(
      picked.map(async (l): Promise<Lane | null> => {
        try {
          const m = isDailySport(l.sport)
            ? await (await import("@/lib/hoops.server")).getHoopsMyMatchup(l.id, context.userId)
            : await (await import("@/lib/lineup.server")).getMyMatchup(l.id, context.userId);
          const game = m.game as unknown as { home: SideLike; away: SideLike } | null;
          if (!game) return null;
          const mineHome = game.home.id === l.myTeamId;
          const mine = mineHome ? game.home : game.away;
          const them = mineHome ? game.away : game.home;
          const chance = winChance(mine as never, them as never);
          const top = mine.top?.[0];
          const side = (s: SideLike) => ({
            name: s.name,
            actual: Number(s.actual) || 0,
            liveProjected: Number(s.liveProjected) || 0,
            inPlay: Number(s.inPlay) || 0,
            yetToPlay: Number(s.yetToPlay) || 0,
          });
          return {
            leagueId: l.id,
            leagueName: l.name,
            sport: l.sport,
            week: Number(m.week) || 0,
            mine: side(mine),
            them: side(them),
            chance: chance.mine,
            decided: Boolean(chance.decided),
            top: top && top.points > 0 ? { name: top.name, points: top.points } : null,
            note: chance.note,
            issues: mine.issues ?? [],
            emptySlots: Number(mine.emptySlots) || 0,
            proTeams: isDailySport(l.sport) ? [] : (mine.proTeams ?? []).map((c) => canonicalTeamCode(c)),
          };
        } catch (e) {
          console.error("[start-lanes]", l.id, e);
          return null;
        }
      }),
    );

    const leagues: StartLeague[] = picked.map((l) => ({ id: l.id, name: l.name, sport: l.sport, isTest: l.isTest }));
    const good = lanes.filter((x): x is Lane => Boolean(x));
    const extras = await startExtras(context.userId, picked, good, now, home, canonicalTeamCode).catch((e) => {
      console.error("[start-extras]", e);
      return { trades: [] as StartTrade[], recaps: [] as StartRecap[], live: [] as GameForYou[], upNext: [] as GameForYou[], labWeek: null as number | null, followToday: false };
    });
    return {
      lanes: good,
      leagues,
      totalLeagues: all.length,
      ...extras,
    };
  });

type LeagueRow = { id: string; name: string; sport: string; myTeamId: string | null };

/** Trades waiting on you, last week's result (Tuesday morning), live games and your next games, ordered for you. */
async function startExtras(
  userId: string,
  picked: LeagueRow[],
  lanes: Lane[],
  now: Date,
  home: typeof import("@/lib/start-home"),
  canon: (c: string) => string,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { easternDayKey } = await import("@/lib/sports-config");
  const db = supabaseAdmin as any;
  const myTeamIds = picked.map((l) => l.myTeamId).filter((x): x is string => Boolean(x));
  const today = easternDayKey(now);
  const days = [easternDayKey(now, -1), today, ...Array.from({ length: 6 }, (_, i) => easternDayKey(now, i + 1))];

  const [tradesR, prefsR, liveR, nextR, labR] = await Promise.all([
    myTeamIds.length
      ? db.from("league_trades").select("league_id, from_team_id").eq("status", "pending").in("to_team_id", myTeamIds)
      : Promise.resolve({ data: [] }),
    db.from("user_sport_prefs").select("favorite_teams").eq("user_id", userId).maybeSingle(),
    db.from("sport_games").select("sport, external_id, status, home_code, away_code, home_score, away_score, period, status_detail, start_time").eq("status", "in").in("game_date", days.slice(0, 2)).limit(80),
    db.from("sport_games").select("sport, external_id, status, home_code, away_code, home_score, away_score, period, status_detail, start_time").eq("status", "pre").in("game_date", days.slice(1)).order("start_time", { ascending: true }).limit(400),
    db.from("forecast_calls").select("week").order("week", { ascending: false }).limit(1),
  ]);

  // Trades: count per league, with the first sender's team name.
  const tradeRows = (tradesR.data ?? []) as Array<{ league_id: string; from_team_id: string }>;
  const fromIds = [...new Set(tradeRows.map((t) => t.from_team_id))];
  const { data: fromTeams } = fromIds.length ? await db.from("teams_v2").select("id, name").in("id", fromIds) : { data: [] };
  const trades: StartTrade[] = [];
  for (const l of picked) {
    const rows = tradeRows.filter((t) => t.league_id === l.id);
    if (!rows.length) continue;
    const from = ((fromTeams ?? []) as Array<{ id: string; name: string }>).find((t) => t.id === rows[0]!.from_team_id)?.name ?? "A league mate";
    trades.push({ leagueId: l.id, leagueName: l.name, sport: l.sport, count: rows.length, from });
  }

  // Games: your starters' teams (football) and teams you follow.
  const favorites = ((prefsR.data?.favorite_teams ?? {}) as Record<string, string[]>);
  const myTeams: Record<string, number> = {};
  for (const l of lanes) for (const c of new Set(l.proTeams)) myTeams[`nfl:${c}`] = (myTeams[`nfl:${c}`] ?? 0) + 1;
  const toLite = (r: Record<string, any>): GameLite => {
    const nfl = r["sport"] === "nfl";
    return {
      sport: String(r["sport"]),
      id: String(r["external_id"]),
      status: String(r["status"]),
      home: nfl ? canon(String(r["home_code"])) : String(r["home_code"]),
      away: nfl ? canon(String(r["away_code"])) : String(r["away_code"]),
      homeScore: Number(r["home_score"]) || 0,
      awayScore: Number(r["away_score"]) || 0,
      period: Number(r["period"]) || 0,
      detail: String(r["status_detail"] ?? ""),
      startTime: r["start_time"] ? String(r["start_time"]) : null,
    };
  };
  const live = home.rankLiveGames(((liveR.data ?? []) as Array<Record<string, any>>).map(toLite), myTeams, favorites).slice(0, 8);
  const upNext = home.upNextGames(((nextR.data ?? []) as Array<Record<string, any>>).map(toLite), myTeams, favorites, now, 3);
  const followToday = upNext.some((g) => g.reason === "follow" && g.startTime && easternDayKey(new Date(g.startTime)) === today);

  // Recap: Tuesday morning, last week's football results.
  const recaps: StartRecap[] = [];
  if (home.isRecapWindow(now)) {
    const { getMyMatchup } = await import("@/lib/lineup.server");
    for (const l of picked.filter((x) => x.sport === "nfl" && x.myTeamId).slice(0, 3)) {
      try {
        const cur = lanes.find((x) => x.leagueId === l.id)?.week;
        if (!cur || cur < 2) continue;
        const m = await getMyMatchup(l.id, userId, cur - 1);
        const game = m.game as unknown as { home: SideLike; away: SideLike } | null;
        if (!game) continue;
        const mine = game.home.id === l.myTeamId ? game.home : game.away;
        const them = game.home.id === l.myTeamId ? game.away : game.home;
        const a = Number(mine.actual) || 0;
        const b = Number(them.actual) || 0;
        const mvp = mine.top?.[0];
        recaps.push({ leagueId: l.id, leagueName: l.name, week: cur - 1, won: a === b ? null : a > b, mine: a, them: b, opponent: them.name, mvp: mvp ? { name: mvp.name, points: mvp.points } : null });
      } catch (e) {
        console.error("[start-recap]", l.id, e);
      }
    }
  }

  const labWeek = labR.error ? null : (((labR.data ?? []) as Array<{ week: number }>)[0]?.week ?? null);
  return { trades, recaps, live, upNext, labWeek, followToday };
}

export type StartLanes = Awaited<ReturnType<typeof getStartLanes>>;

export const startLanesQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ["start", "lanes"],
    queryFn: () => getStartLanes(),
    enabled,
    staleTime: 15_000,
    refetchInterval: (q) => {
      const d = q.state.data as StartLanes | undefined;
      return d?.lanes.some((l) => l.mine.inPlay + l.them.inPlay > 0) ? 20_000 : 120_000;
    },
    refetchIntervalInBackground: false,
  });

/**
 * Waiver night: the free agent that helps your best lineup most in your first
 * NFL league that runs waivers, with a FAAB range and who to drop. Same Lab
 * pipeline as the waiver digest push.
 */
export const getStartPickup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueIds: z.array(z.string().uuid()).max(MAX_LANES) }).parse(d))
  .handler(async ({ data, context }) => {
    const { listUserLeagues } = await import("@/lib/engine.server");
    const mineAll = await listUserLeagues(context.userId);
    const nfl = data.leagueIds
      .map((id) => mineAll.find((l) => l.id === id))
      .filter((l): l is NonNullable<typeof l> => Boolean(l && l.myTeamId && l.sport === "nfl" && !l.isKnockout));
    if (!nfl.length) return null;

    const { admin, appLeagueCore, buildPool } = await import("@/lib/lab.server");
    const db = await admin();
    for (const l of nfl) {
      const { data: settings } = await db
        .from("league_settings")
        .select("scoring_json, projection_source, waiver_json")
        .eq("league_id", l.id)
        .maybeSingle();
      const waiver = (settings?.waiver_json ?? {}) as { type?: string; process_time?: string };
      if (waiver.type === "none") continue;
      try {
        const { buildIntel } = await import("@/lib/lab-intel.server");
        const { bestPickups, faabRange } = await import("@/lib/lab");
        const { depthChart, positionRanks } = await import("@/lib/player-context");
        const league = await appLeagueCore(l.id);
        const pool = await buildPool(league.scoring, {
          rules: settings?.scoring_json as unknown as import("@/lib/league-settings").ScoringRules | null,
          useApp: settings?.projection_source !== "feed",
        });
        const intel = await buildIntel(league.scoring).catch(() => null);
        const roles = depthChart(pool.players, intel?.usage);
        const ranks = positionRanks(pool.players);
        const byId = new Map(pool.players.map((p) => [p.id, p]));
        const rostered = new Set(league.teams.flatMap((t) => t.playerIds));
        const free = pool.players.filter((p) => !rostered.has(p.id));
        const team = league.teams.find((t) => t.id === l.myTeamId);
        if (!team) continue;
        const roster = team.playerIds.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
        const pick = bestPickups(roster, free, league.slots, 1, { roles, ranks, scoring: league.scoring })[0];
        if (!pick) continue;
        const bid = league.faabBudget !== null && team.faabLeft !== null ? faabRange(pick.gain, team.faabLeft, pool.weeksLeft) : null;
        return {
          leagueId: l.id,
          leagueName: l.name,
          processTime: waiver.process_time || "06:00",
          player: { id: pick.player.id, name: pick.player.name, pos: pick.player.pos, team: pick.player.team ?? "" },
          gain: pick.gain,
          bid: bid && bid.high > 0 ? { low: bid.low, high: bid.high, left: team.faabLeft } : null,
          drop: pick.drop ? pick.drop.name : null,
        };
      } catch (e) {
        console.error("[start-pickup]", l.id, e);
      }
    }
    return null;
  });

export type StartPickup = Awaited<ReturnType<typeof getStartPickup>>;

export const startPickupQuery = (leagueIds: string[], enabled: boolean) =>
  queryOptions({
    queryKey: ["start", "pickup", leagueIds],
    queryFn: () => getStartPickup({ data: { leagueIds } }),
    enabled: enabled && leagueIds.length > 0,
    staleTime: 10 * 60_000,
  });
