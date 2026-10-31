/**
 * Trade grading engine (server-only).
 *
 * Shared by the trade calculator and by the automatic trade-alert news post,
 * so a headline grade can never disagree with the calculator.
 */
import { getLeagueSettings } from "./engine.server";
import {
  blendBoardOrder,
  fixedStarters,
  marketFlag,
  qbTradeMultiplier,
  replacementLevels,
  rosterCapacity,
  scoreTeamRooms,
  startingTotals,
  type PlayerRole,
  type ValuedPlayer,
} from "./player-value";
import { loadPlayerValues, marketValuesByPlayer, normalizeGroup } from "./player-value.server";
import {
  blendValue,
  depthCredit,
  tradeValueShare,
  verdictFor,
  type LineupImpact,
  type TradeGrade,
  type TradePlayerValue,
  type TradeSideTotals,
} from "./trade-value";
import { tradeOverallAnalysis, tradeSideAnalysis } from "./fantasy-narrative";
import { buildValuation, type ValuationPlayer } from "./trade-value-legacy";
import { anchoredValue } from "./trade-lab";
import { injuryPhase, insuranceValue, rosterSpotCost, toTradePoints, weeklyTradeValue } from "./trade-scale";
import { isDailySport, type DailySport } from "./fantasy-sports";

type DepthRow = { id: string; position: string | null; nfl_team: string | null; injury_status: string | null };

/** Every active fantasy player's team, position and injury, for handcuff depth charts. */
async function allNflDepth(client: any): Promise<DepthRow[]> {
  const out: DepthRow[] = [];
  for (let page = 0; page < 10; page += 1) {
    const { data } = await client
      .from("nfl_players")
      .select("id, position, nfl_team, injury_status")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .range(page * 1000, page * 1000 + 999);
    const rows = (data ?? []) as DepthRow[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export interface GradeInput {
  leagueId: string;
  teamAId: string;
  teamBId: string;
  sendA: string[];
  sendB: string[];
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
  const grade = await computePlayerGrade(data);
  const pickIds = [...(data.picksA ?? []), ...(data.picksB ?? [])];
  if (pickIds.length === 0) return grade;
  return addPickValue(grade, data);
}

/** Fold dynasty draft picks into a grade on the same trade-point scale. */
async function addPickValue(grade: TradeGrade, data: GradeInput): Promise<TradeGrade> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { pickValue } = await import("./dynasty");
  const ids = [...(data.picksA ?? []), ...(data.picksB ?? [])];
  const [{ data: picks }, { data: league }] = await Promise.all([
    supabaseAdmin.from("dynasty_pick_assets").select("id, season, round, slot, current_team_id").eq("league_id", data.leagueId).in("id", ids),
    supabaseAdmin.from("leagues").select("season_year").eq("id", data.leagueId).maybeSingle(),
  ]);
  const { count } = await supabaseAdmin.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", data.leagueId);
  const teams = Math.max(1, count ?? 12);
  const season = league?.season_year ?? new Date().getFullYear();
  const worth = (id: string) => {
    const p = (picks ?? []).find((row: any) => row.id === id) as any;
    if (!p) return 0;
    const slotPct = p.slot ? (p.slot - 1) / Math.max(1, teams - 1) : null;
    // Elite dynasty players sit near 10,000 on the pick curve's scale.
    return toTradePoints(pickValue(p.round, slotPct, Math.max(0, p.season - season)), 10000);
  };
  const bump = (side: TradeSideTotals, ids: string[]): TradeSideTotals => {
    const add = round1(ids.reduce((sum, id) => sum + worth(id), 0));
    return { ...side, league: round1(side.league + add), market: round1(side.market + add), legacy: round1(side.legacy + add), blended: round1(side.blended + add) };
  };
  const a = bump(grade.a, data.picksA ?? []);
  const b = bump(grade.b, data.picksB ?? []);
  const max = Math.max(a.blended, b.blended);
  const gap = max > 0 ? Math.abs(a.blended - b.blended) / max : 0;
  const favors = gap <= 0.05 || a.blended === b.blended ? null : a.blended > b.blended ? "b" : "a";
  return { ...grade, a, b, gap, verdict: verdictFor(gap), favors, valueShare: tradeValueShare(a.blended, b.blended) };
}

async function computePlayerGrade(data: GradeInput): Promise<TradeGrade> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: league } = await supabaseAdmin.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
  if (isDailySport(league?.sport)) return computeNbaTradeGrade(data, supabaseAdmin, league!.sport as DailySport);

const settings = await getLeagueSettings(data.leagueId);
const playoffWeighted = Boolean(data.playoffWeighted);
const marketWeight = Math.min(0.6, Math.max(0, data.marketWeight ?? 0.25));

const [{ data: teams }, { data: spots }, boardRes, flat, weighted, market, depthPool] = await Promise.all([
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
  allNflDepth(supabaseAdmin),
]);

const values = weighted ?? flat;
const teamRows = (teams ?? []) as { id: string; name: string }[];
const rosterRows = ((spots ?? []) as unknown as RosterRow[]).map((row) => {
  // Re-grading a completed trade: put the traded players back on the team
  // that sent them so the engine sees the pre-trade rosters.
  if (!data.restoreSenders || !row.nfl_players) return row;
  const id = row.nfl_players.id;
  if (data.sendA.includes(id)) return { ...row, team_id: data.teamAId };
  if (data.sendB.includes(id)) return { ...row, team_id: data.teamBId };
  return row;
});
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

async function computeNbaTradeGrade(data: GradeInput, db: any, sport: DailySport = "nba"): Promise<TradeGrade> {
  const { dynastyScore } = await import("./hoops.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const { loadPool } = await import("./hoops.server");
  const [{ data: teams }, { data: roster }, pool] = await Promise.all([
    db.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
    db.from("fantasy_rosters").select("team_id, player_id").eq("league_id", data.leagueId),
    loadPool(db, FANTASY_SPORTS[sport].defaultPoints, sport),
  ]);
  const poolById = new Map(pool.map((player: any) => [player.id, player]));
  const owner = new Map((roster ?? []).map((row: any) => [row.player_id, row.team_id]));
  const ordered = [...pool].sort((a: any, b: any) => b.value - a.value);
  const replacement = ordered[Math.min(ordered.length - 1, Math.max(0, (teams ?? []).length * 12))]?.value ?? 0;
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
    const phase = injuryPhase(player.injury);
    const avail = phase === "ir" ? 0.55 : phase === "out" ? 0.85 : phase === "doubtful" ? 0.92 : 1;
    return (Math.max(0, player.value - replacement) + depthCredit(player.value, replacement)) * avail;
  };
  const nbaMax = pool.filter((p: any) => owner.has(p.id)).reduce((m: number, p: any) => Math.max(m, rawNba(p)), 0);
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
      ros: round1(player.proj),
      replacement: round1(replacement),
      vor: round1(value),
      market: round1(value),
      marketRaw: 0,
      marketRank: null,
      legacy: round1(value),
      boardRank: player.rank ?? 0,
      role: player.rank <= (teams ?? []).length * 10 ? "starter" : "insurance",
      offMarket: false,
      playoffShare: 0,
    };
  };
  const side = (teamId: string, ids: string[]): TradeSideTotals => {
    const players = ids.map(describe).filter((player): player is TradePlayerValue => Boolean(player));
    const total = round1(players.reduce((sum, player) => sum + player.vor, 0));
    return { teamId, teamName: nameOf(teamId), league: total, market: total, legacy: total, blended: total, players };
  };
  const a = side(data.teamAId, data.sendA);
  const b = side(data.teamBId, data.sendB);
  const max = Math.max(a.blended, b.blended);
  const gap = max > 0 ? Math.abs(a.blended - b.blended) / max : 0;
  const verdict = verdictFor(gap);
  const favors = gap <= 0.05 || a.blended === b.blended ? null : a.blended > b.blended ? "b" : "a";
  const impact = (teamId: string, sent: TradeSideTotals, received: TradeSideTotals): LineupImpact => {
    const before = (roster ?? []).filter((row: any) => row.team_id === teamId).length;
    const delta = round1(received.league - sent.league);
    return { teamId, teamName: nameOf(teamId), beforePerWeek: 0, afterPerWeek: delta, deltaPerWeek: delta, beforeRos: 0, afterRos: delta, groups: [], rosterBefore: before, rosterAfter: before - sent.players.length + received.players.length, rosterLimit: 15, starterGain: delta, depthLoss: round1(sent.league - received.league), warning: "" };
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
const blended = new Map<string, number>();
for (const list of byPosition.values()) {
  for (const [id, value] of blendBoardOrder(list)) blended.set(id, value);
}
const boardRankByPlayer = new Map(boardRows.map((r) => [r.player_id, r.position_rank]));

const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);

/* Quarterback value is shaped toward the board in one-QB leagues. */
const superflex = settings.slots.some((s) => s.slot === "SUPERFLEX" && s.count > 0);
const qbFallbackRank = new Map<string, number>();
rosterRows
  .filter((r) => r.nfl_players && normalizeGroup(r.nfl_players.position) === "QB")
  .map((r) => ({
    id: r.nfl_players!.id,
    ros: blended.get(r.nfl_players!.id) ?? values.ros.get(r.nfl_players!.id) ?? 0,
  }))
  .sort((x, y) => y.ros - x.ros)
  .forEach((p, i) => qbFallbackRank.set(p.id, i + 1));
const qbRankOf = (id: string) => boardRankByPlayer.get(id) || qbFallbackRank.get(id) || 99;

/* Every rostered player, valued week by week. */
const weeksLeftCtx = Math.max(1, values.context.weeksLeft);
const playoffSet = new Set(settings.schedule.playoff_weeks ?? []);
const playoffFlags = values.weeks.map((w) => playoffSet.has(w));
const starterLineOf: Record<string, number> = {};
for (const [position, list] of Object.entries(values.pool)) {
  const flexShare = ["RB", "WR"].includes(position) ? 0.5 : position === "TE" ? 0.15 : 0;
  const flexCount = settings.slots.filter((s) => ["FLEX", "WRRB", "SUPERFLEX"].includes(s.slot)).reduce((n, s) => n + s.count, 0);
  const idx = Math.max(0, Math.round((fixedStarters(settings.slots, position) + flexCount * flexShare) * settings.teamCount) - 1);
  starterLineOf[position] = (list[Math.min(idx, list.length - 1)] ?? 0) / weeksLeftCtx;
}
const rosFor = (id: string) => blended.get(id) ?? values.ros.get(id) ?? 0;
const weeklyFor = (id: string, position: string, injury: string | null) => {
  const raw = values.ros.get(id) ?? 0;
  const ratio = raw > 0 ? rosFor(id) / raw : 1;
  const map = values.weekly.get(id);
  // Weeks without a projection row use the player's current per-game outlook,
  // not his stale preseason rate — otherwise in-season risers get undervalued.
  const perGame = rosFor(id) / weeksLeftCtx;
  return weeklyTradeValue({
    weekly: values.weeks.map((w) => (map?.has(w) ? map.get(w)! * ratio : perGame > 0.1 ? perGame : null)),
    healthyRate: (values.healthyRate.get(id) ?? 0) * (ratio || 1),
    injury,
    replacement: (levels[position] ?? 0) / weeksLeftCtx,
    starterLine: starterLineOf[position] ?? 0,
    playoff: playoffFlags,
  });
};
/* Handcuffs: depth order on each NFL team at each position. */
const depthOrder = new Map<string, { order: number; leadId: string | null; leadInjury: string | null }>();
{
  const groups = new Map<string, { id: string; injury: string | null; ros: number }[]>();
  for (const p of depthPool) {
    const position = normalizeGroup(p.position);
    if (!["QB", "RB", "WR", "TE"].includes(position) || !p.nfl_team) continue;
    const key = `${p.nfl_team}|${position}`;
    const list = groups.get(key) ?? [];
    list.push({ id: p.id, injury: p.injury_status, // Healthy role, not current projection: an injured backup keeps his spot in line.
    ros: (values.healthyRate.get(p.id) ?? 0) * 17 || rosFor(p.id) });
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    list.sort((x, y) => y.ros - x.ros);
    list.forEach((p, i) => depthOrder.set(p.id, { order: i + 1, leadId: list[0]?.id ?? null, leadInjury: list[0]?.injury ?? null }));
  }
}
const marginalStarterValue = (position: string) => {
  const line = starterLineOf[position] ?? 0;
  const repl = (levels[position] ?? 0) / weeksLeftCtx;
  return Math.max(0, line - repl) * weeksLeftCtx * 0.75;
};
const injuryOf = new Map(depthPool.map((p) => [p.id, p.injury_status] as const));
const rawBreakdown = new Map<string, { week: number; ros: number; insurance: number; expected: number }>();
const byTeam = new Map<string, ValuedPlayer[]>();
const meta = new Map<string, RosterRow["nfl_players"]>();
const teamOf = new Map<string, string>();
for (const row of rosterRows) {
  const p = row.nfl_players;
  if (!p) continue;
  const group = normalizeGroup(p.position);
  const weekly = weeklyFor(p.id, group, p.injury_status);
  const depth = depthOrder.get(p.id);
  let insurance = 0;
  if (depth && depth.leadId && depth.leadId !== p.id) {
    const lead = weeklyFor(depth.leadId, group, injuryOf.get(depth.leadId) ?? null);
    const leadOut = ["out", "ir", "doubtful"].includes(injuryPhase(depth.leadInjury));
    // Handcuff value only counts for the weeks he is healthy enough to step in.
    const healthyShare = values.weeks.length ? Math.max(0, values.weeks.length - weekly.returnIndex) / values.weeks.length : 1;
    insurance = insuranceValue(group, depth.order, lead.total, leadOut, marginalStarterValue(group)) * healthyShare;
  }
  const qbMult = group === "QB" ? qbTradeMultiplier(qbRankOf(p.id), superflex) : 1;
  rawBreakdown.set(p.id, { week: weekly.thisWeek * qbMult, ros: weekly.later * qbMult, insurance: insurance * qbMult, expected: weekly.expectedPoints });
  const list = byTeam.get(row.team_id) ?? [];
  list.push({
    id: p.id,
    name: p.full_name,
    position: group,
    ros: Math.max(rosFor(p.id), weekly.expectedPoints),
    vor: (weekly.total + insurance) * qbMult,
    boardRank: boardRankByPlayer.get(p.id) ?? 0,
  });
  byTeam.set(row.team_id, list);
  meta.set(p.id, p);
  teamOf.set(p.id, row.team_id);
}

/* Dynasty leagues: age and long-term outlook reshape every player's value. */
{
  const { isDynastyLeague, nflDynastyMultipliers } = await import("./dynasty-rank.server");
  if (await isDynastyLeague(data.leagueId)) {
    const mult = await nflDynastyMultipliers(superflex);
    for (const list of byTeam.values()) for (const p of list) p.vor = round1(p.vor * (mult.get(p.id) ?? 1));
  }
}

const rostered = [...byTeam.values()].flat();

/* Onto the 0-10,000 trade-points scale: the league's best asset sets the top. */
const maxRaw = rostered.reduce((m, p) => Math.max(m, p.vor), 0);
const breakdownOf = new Map<string, { week: number; ros: number; insurance: number }>();
for (const p of rostered) {
  const raw = p.vor;
  p.vor = toTradePoints(raw, maxRaw);
  const parts = rawBreakdown.get(p.id);
  const sum = parts ? parts.week + parts.ros + parts.insurance : 0;
  const share = (x: number) => (sum > 0 ? Math.round((p.vor * x) / sum) : 0);
  breakdownOf.set(p.id, parts ? { week: share(parts.week), ros: share(parts.ros), insurance: share(parts.insurance) } : { week: 0, ros: 0, insurance: 0 });
}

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
  const raw = Math.max(0, entry.value - (marketReplacement[position] ?? 0));
  // Keep the market column on the same quarterback scale as league value.
  return position === "QB"
    ? raw * qbTradeMultiplier(entry.positionRank ?? qbRankOf(id), superflex)
    : raw;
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
  // Real-trade market (FantasyCalc) anchors league value; our model nudges ±25%.
  const marketVor = surplus === null || !hasMarket ? null : round1(surplus * marketScale);
  const vor = marketVor === null ? valued.vor : anchoredValue(valued.vor, marketVor, null);
  return {
    id,
    name: valued.name,
    position: valued.position,
    nflTeam: (info?.nfl_team ?? "").toUpperCase(),
    headshot: info?.headshot_url ?? null,
    injury: info?.injury_status ?? "",
    ros: round1(valued.ros),
    replacement: round1(levels[valued.position] ?? 0),
    vor,
    market: surplus === null ? valued.vor : round1(surplus * marketScale),
    marketRaw,
    marketRank: market.get(id)?.positionRank ?? null,
    legacy: round1((legacyValues.get(id)?.finalTV ?? 0) * legacyScale),
    boardRank: valued.boardRank,
    role: roleOf.get(`${owner}:${id}`) ?? "insurance",
    offMarket: marketFlag(valued.boardRank, market.get(id)?.positionRank ?? null),
    breakdown: breakdownOf.get(id) ?? { week: 0, ros: 0, insurance: 0 },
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

/* Bench-spot cost: taking back extra bodies over the limit forces a drop. */
const spotLimit = rosterCapacity(settings.slots);
const spotCostFor = (teamId: string, out: string[], incoming: string[]) => {
  const outSet = new Set(out);
  const keep = (byTeam.get(teamId) ?? []).filter((p) => !outSet.has(p.id)).map((p) => p.vor);
  const added = incoming.map((id) => rostered.find((p) => p.id === id)?.vor ?? 0);
  const before = (byTeam.get(teamId) ?? []).map((p) => p.vor);
  const afterCost = rosterSpotCost([...keep, ...added], spotLimit);
  const beforeCost = rosterSpotCost(before, spotLimit);
  return Math.max(0, afterCost - beforeCost);
};
a.spotCost = spotCostFor(data.teamAId, data.sendA, data.sendB);
b.spotCost = spotCostFor(data.teamBId, data.sendB, data.sendA);
const netSentByA = Math.max(0, a.blended - (b.spotCost ?? 0));
const netSentByB = Math.max(0, b.blended - (a.spotCost ?? 0));

const max = Math.max(netSentByA, netSentByB);
const gap = max > 0 ? Math.abs(netSentByA - netSentByB) / max : 0;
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

const favors = gap <= 0.05 || netSentByA === netSentByB ? null : netSentByA > netSentByB ? "b" : "a";
const impactA = impactFor(data.teamAId, data.sendA, data.sendB);
const impactB = impactFor(data.teamBId, data.sendB, data.sendA);
const valueShare = tradeValueShare(netSentByA, netSentByB);
const analysisA = tradeSideAnalysis({
  teamName: a.teamName,
  receives: b.players,
  gives: a.players,
  impact: impactA,
  verdict,
  winsValue: favors === "a",
  playoffWeighted,
});
const analysisB = tradeSideAnalysis({
  teamName: b.teamName,
  receives: a.players,
  gives: b.players,
  impact: impactB,
  verdict,
  winsValue: favors === "b",
  playoffWeighted,
});

return {
  a,
  b,
  gap: Math.round(gap * 1000) / 1000,
  valueShare,
  verdict,
  favors,
  impact: {
    a: impactA,
    b: impactB,
  },
  weeksLeft,
  week: values.context.week,
  playoffWeeks: settings.schedule.playoff_weeks ?? [],
  playoffWeighted,
  marketWeight,
  hasMarket,
  hasCustomBoard: boardRows.length > 0,
  analysis: {
    a: analysisA,
    b: analysisB,
    summary: tradeOverallAnalysis({ teamA: a.teamName, teamB: b.teamName, sentByA: a.players, sentByB: b.players, impactA, impactB, verdict, favors, valueShare }),
  },
};
}
