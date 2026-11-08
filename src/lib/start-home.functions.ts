import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Lane } from "@/lib/start-home";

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
};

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
          };
        } catch (e) {
          console.error("[start-lanes]", l.id, e);
          return null;
        }
      }),
    );

    const leagues: StartLeague[] = picked.map((l) => ({ id: l.id, name: l.name, sport: l.sport, isTest: l.isTest }));
    return {
      lanes: lanes.filter((x): x is Lane => Boolean(x)),
      leagues,
      totalLeagues: all.length,
    };
  });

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
          rules: settings?.scoring_json as import("@/lib/league-settings").ScoringRules | null,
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
