/**
 * Trade grading engine (server-only).
 *
 * Shared by the league Trade Calculator / Trade Hub and the automatic
 * trade-alert news post, so a headline grade can never disagree with the
 * calculator. NFL player and pick values come from the league value board
 * (admin-trade-lab.server cachedValueBoard) — the same values the admin Trade
 * Lab shows — and packages are added up by the shared trade engine
 * (trade-engine.ts), so every calculator gives the same answer.
 */
import { getLeagueSettings } from "./engine.server";
import { marketFlag, rosterCapacity, scoreTeamRooms, startingTotals, fixedStarters, type PlayerRole, type ValuedPlayer } from "./player-value";
import { normalizeGroup } from "./player-value.server";
import { depthCredit, tradeValueShare, type LineupImpact, type TradeGrade, type TradePlayerValue, type TradeSideTotals } from "./trade-value";
import { tradeOverallAnalysis, tradeSideAnalysis } from "./fantasy-narrative";
import { injuryPhase, rosterSpotCost, toTradePoints } from "./trade-scale";
import { isDailySport, type DailySport } from "./fantasy-sports";
import { readDeal } from "./trade-engine";
import type { LabAsset, LabBoard } from "./trade-lab";

export interface GradeInput {
  leagueId: string;
  teamAId: string;
  teamBId: string;
  sendA: string[];
  sendB: string[];
  /** Kept for old callers. The board value is already market-anchored, so it is not blended in again. */
  marketWeight?: number;
  playoffWeighted?: boolean;
  /** Grade a trade that already happened by moving traded players back first. */
  restoreSenders?: boolean;
  /** Dynasty pick asset ids each side sends. */
  picksA?: string[];
  picksB?: string[];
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

export async function computeTradeGrade(data: GradeInput): Promise<TradeGrade> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: league } = await supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
  if (isDailySport(league?.sport)) return computeNbaTradeGrade(data, supabaseAdmin, league!.sport as DailySport);
  return computeNflGrade(data);
}

/** Value of one board asset, optionally leaning harder on the fantasy playoff weeks. */
export function boardValue(asset: Pick<LabAsset, "value" | "playoffShare"> | undefined, playoffWeighted = false): number {
  if (!asset) return 0;
  // The board already counts playoff weeks 1.25x; "playoff weighted" roughly doubles them.
  return round1(asset.value * (playoffWeighted ? 1 + 0.8 * (asset.playoffShare ?? 0) : 1));
}

async function computeNflGrade(data: GradeInput): Promise<TradeGrade> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { cachedValueBoard } = await import("./admin-trade-lab.server");
  const settings = await getLeagueSettings(data.leagueId);
  const playoffWeighted = Boolean(data.playoffWeighted);

  const boardPromise: Promise<LabBoard> = cachedValueBoard(data.leagueId);
  const [{ data: teams }, { data: spots }] = await Promise.all([
    supabaseAdmin.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
    supabaseAdmin
      .from("roster_spots")
      .select("team_id, nfl_players(id, full_name, position, nfl_team, headshot_url, injury_status)")
      .eq("league_id", data.leagueId),
  ]);
  const board: LabBoard = await boardPromise;
  const assetOf = new Map<string, LabAsset>(board.assets.map((a) => [a.id, a] as const));
  const teamRows = (teams ?? []) as { id: string; name: string }[];
  const nameOf = (id: string) => teamRows.find((t) => t.id === id)?.name ?? "Team";

  const rosterRows = ((spots ?? []) as unknown as RosterRow[]).map((row) => {
    // Re-grading a completed trade: put the traded players back on the team
    // that sent them so the engine sees the pre-trade rosters.
    if (!data.restoreSenders || !row.nfl_players) return row;
    const id = row.nfl_players.id;
    if (data.sendA.includes(id)) return { ...row, team_id: data.teamAId };
    if (data.sendB.includes(id)) return { ...row, team_id: data.teamBId };
    return row;
  });

  const byTeam = new Map<string, ValuedPlayer[]>();
  const meta = new Map<string, NonNullable<RosterRow["nfl_players"]>>();
  const teamOf = new Map<string, string>();
  for (const row of rosterRows) {
    const p = row.nfl_players;
    if (!p) continue;
    const asset = assetOf.get(p.id);
    const list = byTeam.get(row.team_id) ?? [];
    list.push({
      id: p.id,
      name: p.full_name,
      position: normalizeGroup(p.position),
      ros: asset?.ros ?? asset?.expectedPoints ?? 0,
      vor: boardValue(asset, playoffWeighted),
      boardRank: asset?.modelRank ?? 0,
    });
    byTeam.set(row.team_id, list);
    meta.set(p.id, p);
    teamOf.set(p.id, row.team_id);
  }

  /* Roles on the current roster, for the per-player breakdown. */
  const roleOf = new Map<string, PlayerRole>();
  for (const [teamId, list] of byTeam) {
    const rooms = scoreTeamRooms(list, settings.slots);
    for (const room of Object.values(rooms)) for (const p of room.players) roleOf.set(`${teamId}:${p.id}`, p.role);
  }

  const describe = (id: string): TradePlayerValue | null => {
    const owner = teamOf.get(id);
    const valued = owner ? byTeam.get(owner)?.find((p) => p.id === id) : undefined;
    const asset = assetOf.get(id);
    if (!owner || !valued) return null;
    const info = meta.get(id);
    const parts = { week: asset?.nowValue ?? 0, ros: asset?.rosValue ?? 0, insurance: asset?.insurance ?? 0 };
    const sum = parts.week + parts.ros + parts.insurance;
    const share = (x: number) => (sum > 0 ? Math.round((valued.vor * x) / sum) : 0);
    return {
      id,
      name: valued.name,
      position: valued.position,
      nflTeam: (info?.nfl_team ?? "").toUpperCase(),
      headshot: info?.headshot_url ?? null,
      injury: info?.injury_status ?? "",
      ros: round1(valued.ros),
      replacement: 0,
      vor: valued.vor,
      market: asset?.market ?? valued.vor,
      marketRaw: asset?.market ?? 0,
      marketRank: asset?.marketRank ?? null,
      // Third column: our model alone, before the market anchor.
      legacy: asset?.model ?? valued.vor,
      boardRank: valued.boardRank,
      role: roleOf.get(`${owner}:${id}`) ?? "insurance",
      offMarket: marketFlag(asset?.modelRank ?? 0, asset?.marketRank ?? null),
      breakdown: { week: share(parts.week), ros: share(parts.ros), insurance: share(parts.insurance) },
      playoffShare: asset?.playoffShare ?? 0,
    };
  };

  // Startup picks are worth the player the board expects to still be there at that pick.
  const startupValue = new Map<string, number>();
  const allPicks = [...(data.picksA ?? []), ...(data.picksB ?? [])];
  if (allPicks.some((id) => id.startsWith("su:"))) {
    const sp = await import("./startup-picks");
    const list = await (await import("./startup-picks.server")).listStartupPicks(data.leagueId).catch(() => []);
    const open = list.filter((p) => !p.used).map((p) => p.overall);
    const firstOpen = open.length ? Math.min(...open) : 1;
    const available = board.assets.filter((a) => a.kind !== "pick" && !teamOf.has(a.id)).map((a) => boardValue(a, playoffWeighted)).sort((x, y) => y - x);
    for (const p of list) startupValue.set(p.id, round1(sp.expectedPickValue(p.overall, firstOpen, available)));
  }
  const pickValueOf = (id: string) => startupValue.get(id) ?? assetOf.get(`pick:${id}`)?.value ?? 0;

  const sideFor = (teamId: string, ids: string[], picks: string[]): TradeSideTotals & { values: number[] } => {
    const players = ids.map(describe).filter((p): p is TradePlayerValue => Boolean(p));
    const values = [...players.map((p) => p.vor), ...picks.map(pickValueOf)];
    const raw = (f: (p: TradePlayerValue) => number) => round1(players.reduce((n, p) => n + f(p), 0) + picks.reduce((n, id) => n + pickValueOf(id), 0));
    return { teamId, teamName: nameOf(teamId), league: raw((p) => p.vor), market: raw((p) => p.market), legacy: raw((p) => p.legacy), blended: raw((p) => p.vor), players, values };
  };

  const a = sideFor(data.teamAId, data.sendA, data.picksA ?? []);
  const b = sideFor(data.teamBId, data.sendB, data.picksB ?? []);

  /* Bench-spot cost: taking back extra bodies over the limit forces a drop. */
  const spotLimit = rosterCapacity(settings.slots);
  const rostered = [...byTeam.values()].flat();
  const spotCostFor = (teamId: string, out: string[], incoming: string[]) => {
    const outSet = new Set(out);
    const keep = (byTeam.get(teamId) ?? []).filter((p) => !outSet.has(p.id)).map((p) => p.vor);
    const added = incoming.map((id) => rostered.find((p) => p.id === id)?.vor ?? 0);
    const before = (byTeam.get(teamId) ?? []).map((p) => p.vor);
    return Math.max(0, rosterSpotCost([...keep, ...added], spotLimit) - rosterSpotCost(before, spotLimit));
  };
  a.spotCost = spotCostFor(data.teamAId, data.sendA, data.sendB);
  b.spotCost = spotCostFor(data.teamBId, data.sendB, data.sendA);

  // One engine for every calculator: consolidation-aware packages, spot costs
  // off what the receiving side gets.
  const deal = readDeal(a.values, b.values, { costA: a.spotCost, costB: b.spotCost });
  a.blended = deal.sentA;
  b.blended = deal.sentB;
  const { verdict, favors, gap } = deal;
  const valueShare = deal.share;

  /* What the deal does to each starting lineup. */
  const weeksLeft = Math.max(1, board.weeksLeft);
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
    const depthLoss = round1(before.filter((p) => outSet.has(p.id)).reduce((n, p) => n + p.vor, 0) - gained.reduce((n, p) => n + p.vor, 0));
    const rosterAfter = after.length;
    const warning =
      rosterAfter > spotLimit && rosterAfter > before.length
        ? `${rosterAfter - spotLimit} over the ${spotLimit}-man roster limit — someone has to go.`
        : rosterAfter < spotLimit - 2
          ? `${spotLimit - rosterAfter} open roster spots after the deal — waiver help needed.`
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
      rosterLimit: spotLimit,
      starterGain,
      depthLoss,
      warning,
    };
  };

  const impactA = impactFor(data.teamAId, data.sendA, data.sendB);
  const impactB = impactFor(data.teamBId, data.sendB, data.sendA);
  const strip = ({ values: _v, ...side }: TradeSideTotals & { values: number[] }): TradeSideTotals => side;
  const sideA = strip(a);
  const sideB = strip(b);
  // Dynasty leagues also get the long view: dynasty value now and two seasons out.
  const dynastyRead = await import("./dynasty-outlook.server")
    .then((m) => m.dynastyTradeFor(data.leagueId, data.sendA, data.sendB, data.picksA ?? [], data.picksB ?? []))
    .catch(() => null);
  return {
    dynasty: dynastyRead,
    a: sideA,
    b: sideB,
    gap,
    valueShare,
    verdict,
    favors,
    impact: { a: impactA, b: impactB },
    weeksLeft,
    week: board.week,
    playoffWeeks: board.playoffWeeks,
    playoffWeighted,
    marketWeight: 0,
    hasMarket: board.assets.some((x) => x.market != null),
    hasCustomBoard: false,
    analysis: {
      a: tradeSideAnalysis({ teamName: sideA.teamName, receives: sideB.players, gives: sideA.players, impact: impactA, verdict, winsValue: favors === "a", playoffWeighted }),
      b: tradeSideAnalysis({ teamName: sideB.teamName, receives: sideA.players, gives: sideB.players, impact: impactB, verdict, winsValue: favors === "b", playoffWeighted }),
      summary: tradeOverallAnalysis({ teamA: sideA.teamName, teamB: sideB.teamName, sentByA: sideA.players, sentByB: sideB.players, impactA, impactB, verdict, favors, valueShare }),
    },
  };
}

async function computeNbaTradeGrade(data: GradeInput, db: any, sport: DailySport = "nba"): Promise<TradeGrade> {
  const { dynastyScore } = await import("./hoops.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const { loadPool } = await import("./hoops.server");
  const { availabilityOf, rosterStrength, tradeValue, waiverLines, GAMES_PER_WEEK, AVG_GAMES_PER_WEEK } = await import("./hoops-model");
  const def = FANTASY_SPORTS[sport];
  const [{ data: teams }, { data: roster }, { data: ls }] = await Promise.all([
    db.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", data.leagueId),
    db.from("league_settings").select("scoring_json, roster_slots_json").eq("league_id", data.leagueId).maybeSingle(),
  ]);
  // This league's own scoring and slots, never the default board.
  const sj = ls?.scoring_json as Record<string, number> | null;
  const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : (def.defaultPoints as Record<string, number>);
  const slotsRaw = ls?.roster_slots_json;
  const slots: { slot: string; count: number }[] = Array.isArray(slotsRaw) && slotsRaw.length ? slotsRaw : def.defaultSlots;
  const pool = await loadPool(db, weights, sport);
  const poolById = new Map(pool.map((player: any) => [player.id, player]));
  const owner = new Map((roster ?? []).map((row: any) => [row.player_id, row.team_id]));
  const teamCount = Math.max(2, (teams ?? []).length);
  const ordered = [...pool].sort((a: any, b: any) => b.value - a.value);
  const replacement = ordered[Math.min(ordered.length - 1, Math.max(0, teamCount * 12))]?.value ?? 0;
  // Value above the waiver line for every daily sport. Basketball reads the per-game projection; the
  // others read season value per team game (goalie share, pitchers' rotation turns, college weekly).
  const perGame = (p: any): number => (sport === "nba" ? p.proj : p.value);
  const gpw = GAMES_PER_WEEK[sport] ?? AVG_GAMES_PER_WEEK;
  const lines = waiverLines(pool.map((p: any) => ({ id: p.id, positions: p.positions, proj: perGame(p), availability: p.availability ?? availabilityOf(p.injury) })), teamCount, slots, def.slotEligibility, def.positions);
  const dynastyModule = await import("./dynasty-rank.server");
  const dynasty = await dynastyModule.isDynastyLeague(data.leagueId);
  const dynastyValues = dynasty
    ? sport === "nba"
      ? new Map((await dynastyModule.nbaDynastyBoard()).map((p) => [p.id, p.score]))
      : new Map(pool.map((p: any) => [p.id, Math.round(dynastyScore(p) * 10) / 10]))
    : new Map<string, number>();
  const nameOf = (teamId: string) => (teams ?? []).find((team: any) => team.id === teamId)?.name ?? "Team";
  const rawNba = (player: any): number => {
    if (dynasty) return dynastyValues.get(player.id) ?? 0;
    if (lines) return tradeValue({ id: player.id, positions: player.positions, proj: perGame(player), availability: player.availability ?? availabilityOf(player.injury) }, lines, gpw);
    const phase = injuryPhase(player.injury);
    const avail = phase === "ir" ? 0.55 : phase === "out" ? 0.85 : phase === "doubtful" ? 0.92 : 1;
    return (Math.max(0, player.value - replacement) + depthCredit(player.value, replacement)) * avail;
  };
  const nbaMax = pool.filter((p: any) => owner.has(p.id)).reduce((m: number, p: any) => Math.max(m, rawNba(p)), 0);
  const lineOf = (player: any) => (lines ? Math.min(...player.positions.map((x: string) => lines[x] ?? 0).filter((x: number) => x > 0), perGame(player)) : replacement);
  const describe = (id: string): TradePlayerValue | null => {
    const player: any = poolById.get(id);
    if (!player || !owner.has(id)) return null;
    const value = toTradePoints(rawNba(player), nbaMax);
    return {
      id,
      name: player.name,
      position: player.positions?.join("/") ?? "UTIL",
      nflTeam: player.team ?? "",
      headshot: player.headshot ?? null,
      injury: player.injury ?? "",
      ros: round1(perGame(player)),
      replacement: round1(lineOf(player)),
      vor: round1(value),
      market: round1(value),
      marketRaw: 0,
      marketRank: null,
      legacy: round1(value),
      boardRank: player.rank ?? 0,
      role: player.rank <= teamCount * 10 ? "starter" : "insurance",
      offMarket: false,
      playoffShare: 0,
    };
  };
  // Dynasty rookie picks: the value of the rookie expected at that slot, on the same
  // board scale as the players (Dynasty HQ shows the same numbers). They used to count as nothing.
  const pickRaw = dynasty && ((data.picksA ?? []).length || (data.picksB ?? []).length)
    ? await (await import("./hoops-dynasty.server")).dailyPickValues(data.leagueId).catch(() => new Map<string, number>())
    : new Map<string, number>();
  const pickPts = (id: string) => round1(toTradePoints(pickRaw.get(id) ?? 0, nbaMax));
  const side = (teamId: string, ids: string[], picks: string[]): TradeSideTotals => {
    const players = ids.map(describe).filter((player): player is TradePlayerValue => Boolean(player));
    const total = round1(players.reduce((sum, player) => sum + player.vor, 0) + picks.reduce((n, id) => n + pickPts(id), 0));
    return { teamId, teamName: nameOf(teamId), league: total, market: total, legacy: total, blended: total, players };
  };
  const a = side(data.teamAId, data.sendA, data.picksA ?? []);
  const b = side(data.teamBId, data.sendB, data.picksB ?? []);
  // Same package math and verdict as every other calculator.
  const deal = readDeal([...a.players.map((p) => p.vor), ...(data.picksA ?? []).map(pickPts)], [...b.players.map((p) => p.vor), ...(data.picksB ?? []).map(pickPts)]);
  a.blended = deal.sentA;
  b.blended = deal.sentB;
  const { gap, verdict, favors } = deal;
  // Lineup impact: each team's best daily lineup (points per week) before and after the deal.
  const weekly = (ids: string[]) => {
    const ps = ids.map((id) => poolById.get(id)).filter(Boolean).map((p: any) => ({ id: p.id, name: p.name, positions: p.positions, value: perGame(p), perGame: perGame(p), availability: p.availability ?? availabilityOf(p.injury), gamesThisWeek: null }));
    // rosterStrength counts a basketball week; rescale to this sport's games per week.
    return rosterStrength("x", ps, slots, def.slotEligibility).starters * (gpw / AVG_GAMES_PER_WEEK);
  };
  const rosterLimit = slots.reduce((n, s) => n + s.count, 0);
  const impact = (teamId: string, sent: TradeSideTotals, received: TradeSideTotals): LineupImpact => {
    const mine = (roster ?? []).filter((row: any) => row.team_id === teamId).map((row: any): string => String(row.player_id));
    const sentIds = new Set(sent.players.map((p) => p.id));
    const after = [...mine.filter((id: string) => !sentIds.has(id)), ...received.players.map((p) => p.id)];
    const beforePerWeek = round1(weekly(mine));
    const afterPerWeek = round1(weekly(after));
    const delta = round1(afterPerWeek - beforePerWeek);
    const over = after.length - rosterLimit;
    return { teamId, teamName: nameOf(teamId), beforePerWeek, afterPerWeek, deltaPerWeek: delta, beforeRos: beforePerWeek, afterRos: afterPerWeek, groups: [], rosterBefore: mine.length, rosterAfter: after.length, rosterLimit, starterGain: delta, depthLoss: round1(sent.league - received.league), warning: over > 0 ? `Would need to drop ${over} player${over === 1 ? "" : "s"}.` : "" };
  };
  const impactA = impact(data.teamAId, a, b);
  const impactB = impact(data.teamBId, b, a);
  return {
    a, b, gap: Math.round(gap * 1000) / 1000, valueShare: tradeValueShare(a.blended, b.blended), verdict, favors,
    impact: { a: impactA, b: impactB }, weeksLeft: 1, week: 1, playoffWeeks: [], playoffWeighted: false,
    marketWeight: 0, hasMarket: false, hasCustomBoard: true,
    analysis: {
      a: tradeSideAnalysis({ teamName: a.teamName, receives: b.players, gives: a.players, impact: impactA, verdict, winsValue: favors === "a", playoffWeighted: false }),
      b: tradeSideAnalysis({ teamName: b.teamName, receives: a.players, gives: b.players, impact: impactB, verdict, winsValue: favors === "b", playoffWeighted: false }),
      summary: tradeOverallAnalysis({ teamA: a.teamName, teamB: b.teamName, sentByA: a.players, sentByB: b.players, impactA, impactB, verdict, favors, valueShare: tradeValueShare(a.blended, b.blended) }),
    },
  };
}

