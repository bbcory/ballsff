import { computeSuperlatives, computeWeekAwards, type Award, type SuperlativesInput } from "./superlatives";
import { tradeRecord } from "./trade-retro";
import { leagueRules, admin, buildDraftWhatIf, espnJson, espnPlayerMap, ESPN_BASE, buildTradeHistory, chunks, lastFinalWeek, loadFacts, scoringCols } from "./trade-history.server";
import { getLeagueSettings } from "./engine.server";
import { mapEspnTeams } from "./espn-import.server";
import type { TradeHistoryRow } from "./trade-history.server";
import { currentWeek } from "./lineup.server";

export interface LeagueSuperlatives {
  season: number;
  throughWeek: number;
  teams: { id: string; name: string; logo: string | null }[];
  awards: Award[];
  /** Single-week awards, newest finished week first. */
  weekly: { week: number; awards: Award[] }[];
  regularWeeks: number;
}

const cache = new Map<string, { at: number; data: LeagueSuperlatives }>();
const TTL = 15 * 60_000;

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getSuperlatives(leagueId: string): Promise<LeagueSuperlatives> {
  const hit = cache.get(leagueId);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  // The full tally is heavy (trade history, draft what-ifs, every lineup, ESPN's
  // move log). Keep the last copy in the database so a cold server answers at
  // once and rebuilds in the background instead of timing out the screen.
  const { durableFeed } = await import("./lab-cache.server");
  const data = await durableFeed<LeagueSuperlatives>(`superlatives:v1:${leagueId}`, TTL, 7 * 24 * 3600_000, () => buildSuperlatives(leagueId));
  cache.set(leagueId, { at: Date.now(), data });
  return data;
}

async function buildSuperlatives(leagueId: string): Promise<LeagueSuperlatives> {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(lg?.sport)) {
    return dailySuperlatives(leagueId);
  }
  const ctx = await buildSuperlativesInput(leagueId);
  const { input, season, lastFinal, regular, teams } = ctx;
  // Season awards cover the regular season only; playoff weeks still get weekly awards.
  const seasonWeeks = input.weeks.filter((w) => w <= regular);
  const awards = computeSuperlatives({ ...input, weeks: seasonWeeks });
  const weekly = [...input.weeks].reverse().map((w) => ({ week: w, awards: computeWeekAwards(input, w) }));
  return { season, throughWeek: Math.min(lastFinal, regular), teams, awards, weekly, regularWeeks: regular };
}

/**
 * Everything the season engines read, for every finished week (regular season
 * and playoffs). Shared by superlatives, Season Wrapped and Awards Night.
 */
/**
 * `lean` skips everything the awards need but season totals don't (trade history, the draft what-if, pickups and
 * drops, draft results): the rookie order and the race tracker only read scores, lineups and player points, and
 * the full build was slow enough to time out a cold request.
 */
export async function buildSuperlativesInput(leagueId: string, opts?: { lean?: boolean; statAllWeeks?: boolean }) {
  const lean = Boolean(opts?.lean);
  const db = await admin();
  const { season, week } = await currentWeek();
  const { leagueWeeks } = await import("./lineup.server");
  const regular = await leagueWeeks(leagueId);
  const lastFinal = Math.min(await lastFinalWeek(leagueId, week), 18);
  const weeks = Array.from({ length: Math.max(0, lastFinal) }, (_, i) => i + 1);
  const settings = await getLeagueSettings(leagueId);
  const leanTeams = async () => {
    const { data } = await db.from("teams_v2").select("id, name, logo_url").eq("league_id", leagueId);
    return { teams: (data ?? []).map((t) => ({ id: t.id, name: String(t.name ?? "").trim(), logo: (t as { logo_url?: string | null }).logo_url ?? null })), trades: [] } as unknown as Awaited<ReturnType<typeof buildTradeHistory>>;
  };
  const [history, whatIf, { data: games }, { data: scores }, { data: lineups }, { data: picks }] = await Promise.all([
    lean ? leanTeams() : buildTradeHistory(leagueId),
    lean ? Promise.resolve({ results: [] } as unknown as Awaited<ReturnType<typeof buildDraftWhatIf>>) : buildDraftWhatIf(leagueId),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff, round_name").eq("league_id", leagueId),
    db.from("team_week_scores").select("team_id, week, actual, projected").eq("league_id", leagueId),
    db.from("lineups").select("id, team_id, week").eq("league_id", leagueId).lte("week", lastFinal),
    lean ? Promise.resolve({ data: [] as { team_id: string; player_id: string; round: number; overall_pick: number; player_name: string }[] }) : db.from("league_draft_results").select("team_id, player_id, round, overall_pick, player_name").eq("league_id", leagueId).eq("season", season),
  ]);
  const slotRows: { lineup_id: string; player_id: string | null; slot_type: string }[] = [];
  for (const part of chunks((lineups ?? []).map((l) => l.id), 40)) {
    const { data } = await db.from("lineup_slots").select("lineup_id, player_id, slot_type").in("lineup_id", part);
    slotRows.push(...(data ?? []));
  }
  const lu = new Map<string, { starters: string[]; bench: string[]; ir: string[] }>();
  const byId = new Map((lineups ?? []).map((l) => [l.id, `${l.team_id}:${l.week}`]));
  for (const s of slotRows) {
    if (!s.player_id) continue;
    const k = byId.get(s.lineup_id);
    if (!k) continue;
    const e = lu.get(k) ?? { starters: [], bench: [], ir: [] };
    (s.slot_type === "BN" ? e.bench : s.slot_type === "IR" ? e.ir : e.starters).push(s.player_id);
    lu.set(k, e);
  }
  const { acq: acquisitions, drops } = lean ? { acq: [] as Acq[], drops: [] as Drop[] } : await loadAcquisitions(leagueId, lastFinal, history.trades);
  const ids = new Set<string>(slotRows.map((s) => s.player_id).filter((x): x is string => !!x));
  for (const d of drops) ids.add(d.playerId);
  for (const p of picks ?? []) if (p.player_id) ids.add(p.player_id);
  // From Week 14 of 2026 on: the league's own scoring for best possible lineups and the "recorded a stat"
  // rule for who played. Earlier weeks keep the numbers they were counted with (loadFacts requireStat).
  const facts = await loadFacts([...ids], season, await scoringCols(leagueId), await leagueRules(leagueId), { leagueId, requireStat: true, statAllWeeks: Boolean(opts?.statAllWeeks) });
  const sc = new Map((scores ?? []).map((s) => [`${s.team_id}:${s.week}`, { actual: Number(s.actual), projected: Number(s.projected) }]));

  const input: SuperlativesInput = {
    teams: history.teams,
    weeks,
    games: (games ?? []).map((g: any) => ({ week: g.week, home: g.home_team_id, away: g.away_team_id })),
    score: (t, w) => sc.get(`${t}:${w}`) ?? null,
    lineup: (t, w) => lu.get(`${t}:${w}`) ?? null,
    facts,
    slots: settings.slots,
    draft: (picks ?? []).map((p) => ({ teamId: p.team_id, playerId: p.player_id, round: p.round, overall: p.overall_pick, name: p.player_name })),
    trades: history.teams.map((t) => {
      const r = tradeRecord(history.trades, t.id);
      return { teamId: t.id, net: r.net, wins: r.wins, losses: r.losses, count: history.trades.filter((x) => x.sides.some((s) => s.teamId === t.id)).length };
    }),
    acquisitions,
    whatIf: whatIf.results.map((r) => ({ teamId: r.teamId, draftedPf: r.drafted.pf, movesWins: r.movesWins, movesPoints: r.movesPoints })),
    drops,
  };
  return { input, season, lastFinal, regular, teams: history.teams, settings, playoffGames: (games ?? []).filter((g: any) => g.is_playoff && !/^consolation/i.test(String(g.round_name ?? ""))).map((g: any) => ({ week: g.week as number, home: g.home_team_id as string, away: g.away_team_id as string })) };
}

type Drop = { teamId: string; playerId: string; week: number };
type Acq = { teamId: string; playerId: string; week: number; how: "pickup" | "trade" };

/**
 * Every logged move onto a roster: app trades (by effective week), in-app
 * adds, and — for ESPN-linked leagues — ESPN's own WAIVER / FREEAGENT / trade
 * log, since most moves there happen on ESPN. Roster snapshots alone can't
 * tell a pickup from a missed trade, so they are never used for this.
 */
async function loadAcquisitions(leagueId: string, lastFinal: number, trades: TradeHistoryRow[]): Promise<{ acq: Acq[]; drops: Drop[] }> {
  const db = await admin();
  const out: Acq[] = [];
  const drops: Drop[] = [];
  for (const t of trades) for (const side of t.sides) for (const p of side.receives) out.push({ teamId: side.teamId, playerId: p.id, week: Math.max(1, t.effectiveWeek), how: "trade" });
  const { data: adds } = await db.from("league_transactions").select("team_id, kind, detail").eq("league_id", leagueId).in("kind", ["add", "drop", "commish_move"]);
  for (const a of adds ?? []) {
    const d = (a.detail ?? {}) as { addPlayerId?: string; dropPlayerId?: string; playerId?: string; week?: number };
    if (a.team_id && d.dropPlayerId) drops.push({ teamId: a.team_id, playerId: d.dropPlayerId, week: Number(d.week) || 1 });
    if (a.kind === "drop") continue;
    const pid = a.kind === "add" ? d.addPlayerId : d.playerId;
    if (a.team_id && pid) out.push({ teamId: a.team_id, playerId: pid, week: Number(d.week) || 1, how: a.kind === "add" ? "pickup" : "trade" });
  }
  try {
    const { map: teamMap, unmatched } = await mapEspnTeams(leagueId);
    if (unmatched.length || teamMap.size === 0) return { acq: out, drops };
    const raw: { espnTeam: number; espnPlayer: number; week: number; how: "pickup" | "trade" }[] = [];
    const rawDrops: { espnTeam: number; espnPlayer: number; week: number }[] = [];
    // ESPN logs waivers that run Wednesday under the next scoring period; scan one past the last final week.
    const pages = await Promise.all(Array.from({ length: lastFinal + 1 }, (_, i) => espnJson(`${ESPN_BASE}?view=mTransactions2&scoringPeriodId=${i + 1}`).catch(() => null)));
    pages.forEach((page, i) => {
      for (const tx of (page?.["transactions"] ?? []) as any[]) {
        if (tx.status !== "EXECUTED") continue;
        const isMove = tx.type === "WAIVER" || tx.type === "FREEAGENT" || tx.type === "ROSTER";
        const how = tx.type === "WAIVER" || tx.type === "FREEAGENT" ? "pickup" : tx.type === "TRADE_ACCEPT" || tx.type === "TRADE_UPHOLD" ? "trade" : null;
        if (!how && !isMove) continue;
        for (const it of tx.items ?? []) {
          if (it.type === "DROP" && it.fromTeamId && it.playerId) rawDrops.push({ espnTeam: it.fromTeamId, espnPlayer: it.playerId, week: Number(tx.scoringPeriodId) || i + 1 });
          if (it.type !== "ADD" && it.type !== "TRADE") continue;
          if (!it.toTeamId || !it.playerId) continue;
          if (how) raw.push({ espnTeam: it.toTeamId, espnPlayer: it.playerId, week: Number(tx.scoringPeriodId) || i + 1, how });
        }
      }
    });
    const pmap = await espnPlayerMap([...raw.map((r) => r.espnPlayer), ...rawDrops.map((r) => r.espnPlayer)]);
    for (const r of rawDrops) {
      const teamId = teamMap.get(r.espnTeam);
      const playerId = pmap.get(r.espnPlayer);
      if (teamId && playerId) drops.push({ teamId, playerId, week: r.week });
    }
    for (const r of raw) {
      const teamId = teamMap.get(r.espnTeam);
      const playerId = pmap.get(r.espnPlayer);
      if (teamId && playerId) out.push({ teamId, playerId, week: r.week, how: r.how });
    }
  } catch {
    /* not ESPN-linked */
  }
  return { acq: out, drops };
}

/* ------------------------------------------------------------ rewards */

const WEEK_POINTS = 25;
const SEASON_POINTS = 150;
const WEEK_BADGE: Record<string, string> = { boom: "sp_boom", high: "sp_high", "best-add": "sp_waiver", "player-week": "sp_player" };
const SEASON_BADGE: Record<string, string> = { tactician: "sp_tactician", clutch: "sp_clutch", juggernaut: "sp_juggernaut", fleece: "sp_fleece" };

/**
 * Records superlative winners and pays BB Points / badges once each.
 * Weekly winners for the latest finished week pay points; earlier weeks are
 * recorded for history only. Season awards are recorded and paid only once
 * the regular season is final. Negative awards are recorded, never paid.
 */
export async function recordSuperlatives(leagueId: string) {
  const data = await getSuperlatives(leagueId);
  if (!data.throughWeek) return { recorded: 0 };
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").eq("league_id", leagueId);
  const owner = new Map((teams ?? []).map((t: any) => [t.id, t.owner_user_id as string | null]));
  const rows: any[] = [];
  const latest = data.weekly[0]?.week ?? 0;
  for (const wk of data.weekly) for (const a of wk.awards) {
    const top = a.rows[0];
    if (!top) continue;
    const pay = !a.negative && wk.week === latest ? WEEK_POINTS : 0;
    rows.push({ league_id: leagueId, season: data.season, week: wk.week, scope: "week", award_key: a.key, title: a.title, team_id: top.teamId, user_id: owner.get(top.teamId) ?? null, display: top.display, detail: top.detail ?? null, points: pay, _badge: !a.negative ? WEEK_BADGE[a.key] : undefined });
  }
  if (data.throughWeek >= data.regularWeeks) for (const a of data.awards) {
    const top = a.rows[0];
    if (!top) continue;
    rows.push({ league_id: leagueId, season: data.season, week: 0, scope: "season", award_key: a.key, title: a.title, team_id: top.teamId, user_id: owner.get(top.teamId) ?? null, display: top.display, detail: top.detail ?? null, points: a.negative ? 0 : SEASON_POINTS, _badge: !a.negative ? SEASON_BADGE[a.key] : undefined });
  }
  const { data: existing } = await db.from("superlative_wins").select("scope, week, award_key").eq("league_id", leagueId).eq("season", data.season);
  const have = new Set((existing ?? []).map((e: any) => `${e.scope}:${e.week}:${e.award_key}`));
  const fresh = rows.filter((r) => !have.has(`${r.scope}:${r.week}:${r.award_key}`));
  if (!fresh.length) return { recorded: 0 };
  await db.from("superlative_wins").upsert(fresh.map(({ _badge, ...r }) => r), { onConflict: "league_id,season,scope,week,award_key", ignoreDuplicates: true });
  for (const r of fresh) {
    if (!r.user_id) continue;
    if (r.points > 0) {
      const ref = `${leagueId}:${data.season}:${r.scope}:${r.week}:${r.award_key}`;
      const { data: paid } = await db.from("predict_ledger").select("id").eq("user_id", r.user_id).eq("ref_type", "superlative").eq("ref_id", ref).limit(1);
      if (!paid?.length) await db.rpc("predict_award", { _uid: r.user_id, _amount: r.points, _reason: `Superlative: ${r.title}`, _ref_type: "superlative", _ref_id: ref, _capped: false });
    }
    if (r._badge) await db.rpc("grant_badge", { _uid: r.user_id, _slug: r._badge, _detail: `${r.title}${r.week ? ` · Wk ${r.week}` : ""}`, _season: data.season, _league: leagueId });
  }
  return { recorded: fresh.length };
}

/** Recorded superlative wins for a league season (newest first). */
export async function listSuperlativeWins(leagueId: string) {
  const { season } = await currentWeek();
  const db = await admin();
  const { data } = await db.from("superlative_wins").select("scope, week, award_key, title, team_id, display, detail, points, created_at").eq("league_id", leagueId).eq("season", season).order("week", { ascending: false });
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const nm = new Map((teams ?? []).map((t: any) => [t.id, t.name as string]));
  return ((data ?? []) as any[]).map((r) => ({ ...r, team_name: nm.get(r.team_id) ?? "Team" })) as { scope: "week" | "season"; week: number; award_key: string; title: string; team_id: string; team_name: string; display: string; detail: string | null; points: number }[];
}

/** Basketball/hockey/baseball/college: score-based awards from finished head-to-head weeks. */
async function dailySuperlatives(leagueId: string): Promise<LeagueSuperlatives> {
  const db = await admin();
  const { hoopsLoreGames } = await import("./hoops.server");
  const [{ season, games, regularWeeks: dailyRegular }, { data: teams }, settings] = await Promise.all([
    hoopsLoreGames(leagueId),
    db.from("teams_v2").select("id, name, logo_url").eq("league_id", leagueId),
    getLeagueSettings(leagueId),
  ]);
  const reg = games.filter((g) => !g.playoff);
  const sc = new Map<string, { actual: number; projected: number }>();
  for (const g of reg) {
    sc.set(`${g.home}:${g.week}`, { actual: g.homePts, projected: g.homePts });
    sc.set(`${g.away}:${g.week}`, { actual: g.awayPts, projected: g.awayPts });
  }
  const weeks = [...new Set(reg.map((g) => g.week))].sort((a, b) => a - b);
  const t = (teams ?? []).map((x: any) => ({ id: x.id, name: x.name, logo: x.logo_url ?? null }));
  const input: SuperlativesInput = {
    teams: t, weeks,
    games: reg.map((g) => ({ week: g.week, home: g.home, away: g.away })),
    score: (id, w) => sc.get(`${id}:${w}`) ?? null,
    lineup: () => null,
    facts: new Map(), slots: settings.slots, draft: [], trades: [], acquisitions: [], whatIf: [],
  };
  let awards: Award[] = [];
  let weekly: { week: number; awards: Award[] }[] = [];
  try {
    awards = computeSuperlatives(input);
    weekly = [...weeks].reverse().map((w) => ({ week: w, awards: computeWeekAwards(input, w) }));
  } catch (e) { console.error("daily superlatives", e); }
  // regularWeeks is the league's full regular season, so season awards only pay once it's really over.
  return { season, throughWeek: weeks[weeks.length - 1] ?? 0, teams: t, awards, weekly, regularWeeks: dailyRegular || 99 };
}
