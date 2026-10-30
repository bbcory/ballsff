import { computeSuperlatives, type Award } from "./superlatives";
import { tradeRecord } from "./trade-retro";
import { admin, buildDraftWhatIf, espnJson, espnPlayerMap, ESPN_BASE, buildTradeHistory, chunks, lastFinalWeek, loadFacts, scoringCols } from "./trade-history.server";
import { getLeagueSettings } from "./engine.server";
import { mapEspnTeams } from "./espn-import.server";
import type { TradeHistoryRow } from "./trade-history.server";
import { currentWeek } from "./lineup.server";

export interface LeagueSuperlatives {
  season: number;
  throughWeek: number;
  teams: { id: string; name: string; logo: string | null }[];
  awards: Award[];
}

const cache = new Map<string, { at: number; data: LeagueSuperlatives }>();
const TTL = 15 * 60_000;

export async function getSuperlatives(leagueId: string): Promise<LeagueSuperlatives> {
  const hit = cache.get(leagueId);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const db = await admin();
  const { season, week } = await currentWeek();
  const lastFinal = await lastFinalWeek(leagueId, week);
  const weeks = Array.from({ length: Math.max(0, lastFinal) }, (_, i) => i + 1);
  const settings = await getLeagueSettings(leagueId);
  const [history, whatIf, { data: games }, { data: scores }, { data: lineups }, { data: picks }] = await Promise.all([
    buildTradeHistory(leagueId),
    buildDraftWhatIf(leagueId),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId).eq("is_playoff", false),
    db.from("team_week_scores").select("team_id, week, actual, projected").eq("league_id", leagueId),
    db.from("lineups").select("id, team_id, week").eq("league_id", leagueId).lte("week", lastFinal),
    db.from("league_draft_results").select("team_id, player_id, round, overall_pick, player_name").eq("league_id", leagueId).eq("season", season),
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
  const ids = new Set<string>(slotRows.map((s) => s.player_id).filter((x): x is string => !!x));
  for (const p of picks ?? []) if (p.player_id) ids.add(p.player_id);
  const facts = await loadFacts([...ids], season, await scoringCols(leagueId));
  const sc = new Map((scores ?? []).map((s) => [`${s.team_id}:${s.week}`, { actual: Number(s.actual), projected: Number(s.projected) }]));

  const acquisitions = await loadAcquisitions(leagueId, lastFinal, history.trades);

  const awards = computeSuperlatives({
    teams: history.teams,
    weeks,
    games: (games ?? []).map((g) => ({ week: g.week, home: g.home_team_id, away: g.away_team_id })),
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
  });
  const data: LeagueSuperlatives = { season, throughWeek: lastFinal, teams: history.teams, awards };
  cache.set(leagueId, { at: Date.now(), data });
  return data;
}

type Acq = { teamId: string; playerId: string; week: number; how: "pickup" | "trade" };

/**
 * Every logged move onto a roster: app trades (by effective week), in-app
 * adds, and — for ESPN-linked leagues — ESPN's own WAIVER / FREEAGENT / trade
 * log, since most moves there happen on ESPN. Roster snapshots alone can't
 * tell a pickup from a missed trade, so they are never used for this.
 */
async function loadAcquisitions(leagueId: string, lastFinal: number, trades: TradeHistoryRow[]): Promise<Acq[]> {
  const db = await admin();
  const out: Acq[] = [];
  for (const t of trades) for (const side of t.sides) for (const p of side.receives) out.push({ teamId: side.teamId, playerId: p.id, week: Math.max(1, t.effectiveWeek), how: "trade" });
  const { data: adds } = await db.from("league_transactions").select("team_id, kind, detail").eq("league_id", leagueId).in("kind", ["add", "commish_move"]);
  for (const a of adds ?? []) {
    const d = (a.detail ?? {}) as { addPlayerId?: string; playerId?: string; week?: number };
    const pid = a.kind === "add" ? d.addPlayerId : d.playerId;
    if (a.team_id && pid) out.push({ teamId: a.team_id, playerId: pid, week: Number(d.week) || 1, how: a.kind === "add" ? "pickup" : "trade" });
  }
  try {
    const { map: teamMap, unmatched } = await mapEspnTeams(leagueId);
    if (unmatched.length || teamMap.size === 0) return out;
    const raw: { espnTeam: number; espnPlayer: number; week: number; how: "pickup" | "trade" }[] = [];
    // ESPN logs waivers that run Wednesday under the next scoring period; scan one past the last final week.
    const pages = await Promise.all(Array.from({ length: lastFinal + 1 }, (_, i) => espnJson(`${ESPN_BASE}?view=mTransactions2&scoringPeriodId=${i + 1}`).catch(() => null)));
    pages.forEach((page, i) => {
      for (const tx of (page?.["transactions"] ?? []) as any[]) {
        if (tx.status !== "EXECUTED") continue;
        const how = tx.type === "WAIVER" || tx.type === "FREEAGENT" ? "pickup" : tx.type === "TRADE_ACCEPT" || tx.type === "TRADE_UPHOLD" ? "trade" : null;
        if (!how) continue;
        for (const it of tx.items ?? []) {
          if (it.type !== "ADD" && it.type !== "TRADE") continue;
          if (!it.toTeamId || !it.playerId) continue;
          raw.push({ espnTeam: it.toTeamId, espnPlayer: it.playerId, week: Number(tx.scoringPeriodId) || i + 1, how });
        }
      }
    });
    const pmap = await espnPlayerMap(raw.map((r) => r.espnPlayer));
    for (const r of raw) {
      const teamId = teamMap.get(r.espnTeam);
      const playerId = pmap.get(r.espnPlayer);
      if (teamId && playerId) out.push({ teamId, playerId, week: r.week, how: r.how });
    }
  } catch {
    /* not ESPN-linked */
  }
  return out;
}
