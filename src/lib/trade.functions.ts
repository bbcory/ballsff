import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { getLeagueSettings } from "./engine.server";
import {
  blendBoardOrder,
  fixedStarters,
  marketFlag,
  replacementLevels,
  rosterCapacity,
  scoreTeamRooms,
  startingTotals,
  type PlayerRole,
  type ValuedPlayer,
} from "./player-value";
import {
  loadPlayerValues,
  marketValuesByPlayer,
  normalizeGroup,
} from "./player-value.server";
import {
  blendValue,
  verdictFor,
  type LineupImpact,
  type TradeGrade,
  type TradePlayerValue,
  type TradeSideTotals,
} from "./trade-value";
import { buildValuation, type ValuationPlayer } from "./trade-value-legacy";

interface GradeInput {
  leagueId: string;
  teamAId: string;
  teamBId: string;
  sendA: string[];
  sendB: string[];
  marketWeight?: number;
  playoffWeighted?: boolean;
}

type RosterRow = {
  team_id: string;
  nfl_players: {
    id: string;
    full_name: string;
    position: string | null;
    nfl_team: string | null;
    headshot_url: string | null;
    injury_status: string | null;
  } | null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Grade a trade with the league's own value engine.
 *
 * League value is rest-of-season points above replacement in this league's
 * exact scoring, ordered by the commissioner's rankings board. The public
 * market is rescaled onto the same points scale as a second opinion, and the
 * old standalone formula is carried along as a third column.
 */
export const gradeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: GradeInput) => d)
  .handler(async ({ data, context }): Promise<TradeGrade> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: membership } = await supabaseAdmin
      .from("league_members")
      .select("role")
      .eq("league_id", data.leagueId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership) throw new Error("You are not in this league.");

    const settings = await getLeagueSettings(data.leagueId);
    const playoffWeighted = Boolean(data.playoffWeighted);
    const marketWeight = Math.min(0.6, Math.max(0, data.marketWeight ?? 0.25));

    const [{ data: teams }, { data: spots }, boardRes, flat, weighted, market] = await Promise.all([
      supabaseAdmin.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
      supabaseAdmin
        .from("roster_spots")
        .select("team_id, nfl_players(id, full_name, position, nfl_team, headshot_url, injury_status)")
        .eq("league_id", data.leagueId),
      supabaseAdmin
        .from("ranking_board_entries")
        .select("player_id, position, position_rank")
        .order("overall_rank"),
      loadPlayerValues(settings),
      playoffWeighted ? loadPlayerValues(settings, { playoffWeighted: true }) : null,
      marketValuesByPlayer(),
    ]);

    const values = weighted ?? flat;
    const teamRows = (teams ?? []) as { id: string; name: string }[];
    const rosterRows = (spots ?? []) as unknown as RosterRow[];
    const boardRows = (boardRes.data ?? []) as {
      player_id: string;
      position: string;
      position_rank: number;
    }[];

    /* Board order decides who is ahead, projections decide by how much. */
    const byPosition = new Map<string, { id: string; ros: number; boardRank: number }[]>();
    for (const row of boardRows) {
      const position = normalizeGroup(row.position);
      const list = byPosition.get(position) ?? [];
      list.push({
        id: row.player_id,
        ros: values.ros.get(row.player_id) ?? 0,
        boardRank: row.position_rank,
      });
      byPosition.set(position, list);
    }
    const blended = new Map<string, number>();
    for (const list of byPosition.values()) {
      for (const [id, value] of blendBoardOrder(list)) blended.set(id, value);
    }
    const boardRankByPlayer = new Map(boardRows.map((r) => [r.player_id, r.position_rank]));

    const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);

    /* Every rostered player, valued. */
    const byTeam = new Map<string, ValuedPlayer[]>();
    const meta = new Map<string, RosterRow["nfl_players"]>();
    const teamOf = new Map<string, string>();
    for (const row of rosterRows) {
      const p = row.nfl_players;
      if (!p) continue;
      const group = normalizeGroup(p.position);
      const ros = blended.get(p.id) ?? values.ros.get(p.id) ?? 0;
      const list = byTeam.get(row.team_id) ?? [];
      list.push({
        id: p.id,
        name: p.full_name,
        position: group,
        ros,
        vor: Math.max(0, round1(ros - (levels[group] ?? 0))),
        boardRank: boardRankByPlayer.get(p.id) ?? 0,
      });
      byTeam.set(row.team_id, list);
      meta.set(p.id, p);
      teamOf.set(p.id, row.team_id);
    }

    const rostered = [...byTeam.values()].flat();

    /* Roles on the current roster, for the per-player breakdown. */
    const roleOf = new Map<string, PlayerRole>();
    for (const [teamId, list] of byTeam) {
      const rooms = scoreTeamRooms(list, settings.slots);
      for (const room of Object.values(rooms)) {
        for (const p of room.players) roleOf.set(`${teamId}:${p.id}`, p.role);
      }
    }

    /* Market, rescaled onto the same points scale as league value. */
    const replacementIndex: Record<string, number> = {};
    for (const [position, list] of Object.entries(values.pool)) {
      replacementIndex[position] = list.filter((v) => v > (levels[position] ?? 0)).length;
    }
    const marketByPosition = new Map<string, number[]>();
    for (const entry of market.values()) {
      const list = marketByPosition.get(entry.position) ?? [];
      list.push(entry.value);
      marketByPosition.set(entry.position, list);
    }
    for (const list of marketByPosition.values()) list.sort((a, b) => b - a);
    const marketReplacement: Record<string, number> = {};
    for (const [position, list] of marketByPosition) {
      const index = Math.min(replacementIndex[position] ?? list.length, Math.max(list.length - 1, 0));
      marketReplacement[position] = list[index] ?? 0;
    }
    const marketSurplus = (id: string, position: string) => {
      const entry = market.get(id);
      if (!entry) return null;
      return Math.max(0, entry.value - (marketReplacement[position] ?? 0));
    };

    let leagueSum = 0;
    let marketSum = 0;
    for (const p of rostered) {
      const surplus = marketSurplus(p.id, p.position);
      if (surplus === null) continue;
      leagueSum += p.vor;
      marketSum += surplus;
    }
    const hasMarket = marketSum > 0;
    const marketScale = hasMarket ? leagueSum / marketSum : 0;

    /* Legacy formula, rescaled the same way, as a third opinion. */
    const legacyPool: ValuationPlayer[] = rostered.map((p) => ({
      playerId: p.id,
      name: p.name,
      position: p.position,
      proTeam: meta.get(p.id)?.nfl_team ?? "",
      injury: meta.get(p.id)?.injury_status ?? "",
      seasonProjection: flat.ros.get(p.id) ?? p.ros,
    }));
    const legacyValues = buildValuation(legacyPool, values.context.week);
    const legacyTotal = rostered.reduce((n, p) => n + (legacyValues.get(p.id)?.finalTV ?? 0), 0);
    const leagueSumAll = rostered.reduce((n, p) => n + p.vor, 0);
    const legacyScale = legacyTotal > 0 ? leagueSumAll / legacyTotal : 0;

    const describe = (id: string): TradePlayerValue | null => {
      const owner = teamOf.get(id);
      const valued = owner ? byTeam.get(owner)?.find((p) => p.id === id) : undefined;
      if (!owner || !valued) return null;
      const info = meta.get(id);
      const surplus = marketSurplus(id, valued.position);
      const marketRaw = market.get(id)?.value ?? 0;
      const flatRos = flat.ros.get(id) ?? 0;
      return {
        id,
        name: valued.name,
        position: valued.position,
        nflTeam: (info?.nfl_team ?? "").toUpperCase(),
        headshot: info?.headshot_url ?? null,
        injury: info?.injury_status ?? "",
        ros: round1(valued.ros),
        replacement: round1(levels[valued.position] ?? 0),
        vor: valued.vor,
        market: surplus === null ? valued.vor : round1(surplus * marketScale),
        marketRaw,
        marketRank: market.get(id)?.positionRank ?? null,
        legacy: round1((legacyValues.get(id)?.finalTV ?? 0) * legacyScale),
        boardRank: valued.boardRank,
        role: roleOf.get(`${owner}:${id}`) ?? "insurance",
        offMarket: marketFlag(valued.boardRank, market.get(id)?.positionRank ?? null),
        playoffShare:
          playoffWeighted && flatRos > 0 ? Math.round((valued.ros / flatRos - 1) * 100) / 100 : 0,
      };
    };

    const nameOf = (id: string) => teamRows.find((t) => t.id === id)?.name ?? "Team";

    const sideFor = (teamId: string, ids: string[]): TradeSideTotals => {
      const players = ids.map(describe).filter((p): p is TradePlayerValue => Boolean(p));
      const league = round1(players.reduce((n, p) => n + p.vor, 0));
      const marketTotal = round1(players.reduce((n, p) => n + p.market, 0));
      const legacy = round1(players.reduce((n, p) => n + p.legacy, 0));
      return {
        teamId,
        teamName: nameOf(teamId),
        league,
        market: marketTotal,
        legacy,
        blended: blendValue(league, marketTotal, marketWeight),
        players,
      };
    };

    const a = sideFor(data.teamAId, data.sendA);
    const b = sideFor(data.teamBId, data.sendB);

    const max = Math.max(a.blended, b.blended);
    const gap = max > 0 ? Math.abs(a.blended - b.blended) / max : 0;
    const verdict = verdictFor(gap);

    /* What the deal does to each starting lineup. */
    const weeksLeft = Math.max(1, values.context.weeksLeft);
    const limit = rosterCapacity(settings.slots);

    const impactFor = (teamId: string, out: string[], incoming: string[]): LineupImpact => {
      const before = byTeam.get(teamId) ?? [];
      const outSet = new Set(out);
      const gained = incoming
        .map((id) => {
          const owner = teamOf.get(id);
          return owner ? byTeam.get(owner)?.find((p) => p.id === id) : undefined;
        })
        .filter((p): p is ValuedPlayer => Boolean(p));
      const after = [...before.filter((p) => !outSet.has(p.id)), ...gained];

      const beforeTotals = startingTotals(before, settings.slots);
      const afterTotals = startingTotals(after, settings.slots);

      const groups = [...new Set([...Object.keys(beforeTotals.byGroup), ...Object.keys(afterTotals.byGroup)])]
        .filter((g) => fixedStarters(settings.slots, g) > 0 || ["RB", "WR", "TE", "QB"].includes(g))
        .map((group) => {
          const beforeValue = beforeTotals.byGroup[group] ?? 0;
          const afterValue = afterTotals.byGroup[group] ?? 0;
          return { group, before: beforeValue, after: afterValue, delta: round1(afterValue - beforeValue) };
        })
        .filter((g) => g.before > 0 || g.after > 0)
        .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

      const starterGain = round1((afterTotals.total - beforeTotals.total) / weeksLeft);
      const depthLoss = round1(
        before.filter((p) => outSet.has(p.id)).reduce((n, p) => n + p.vor, 0) -
          gained.reduce((n, p) => n + p.vor, 0),
      );

      const rosterAfter = after.length;
      const warning =
        rosterAfter > limit && rosterAfter > before.length
          ? `${rosterAfter - limit} over the ${limit}-man roster limit — someone has to go.`
          : rosterAfter < limit - 2
            ? `${limit - rosterAfter} open roster spots after the deal — waiver help needed.`
            : "";

      return {
        teamId,
        teamName: nameOf(teamId),
        beforePerWeek: round1(beforeTotals.total / weeksLeft),
        afterPerWeek: round1(afterTotals.total / weeksLeft),
        deltaPerWeek: starterGain,
        beforeRos: beforeTotals.total,
        afterRos: afterTotals.total,
        groups,
        rosterBefore: before.length,
        rosterAfter,
        rosterLimit: limit,
        starterGain,
        depthLoss,
        warning,
      };
    };

    return {
      a,
      b,
      gap: Math.round(gap * 1000) / 1000,
      verdict,
      favors: gap <= 0.05 || a.blended === b.blended ? null : a.blended > b.blended ? "b" : "a",
      impact: {
        a: impactFor(data.teamAId, data.sendA, data.sendB),
        b: impactFor(data.teamBId, data.sendB, data.sendA),
      },
      weeksLeft,
      week: values.context.week,
      playoffWeeks: settings.schedule.playoff_weeks ?? [],
      playoffWeighted,
      marketWeight,
      hasMarket,
      hasCustomBoard: boardRows.length > 0,
    };
  });
