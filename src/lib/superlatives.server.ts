import { computeSuperlatives, type Award } from "./superlatives";
import { tradeRecord } from "./trade-retro";
import { admin, buildDraftWhatIf, buildTradeHistory, chunks, lastFinalWeek, loadFacts, scoringCols } from "./trade-history.server";
import { getLeagueSettings } from "./engine.server";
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

  const tradedIn = new Map<string, Set<string>>();
  for (const t of history.trades) for (const side of t.sides) for (const p of side.receives) {
    (tradedIn.get(side.teamId) ?? tradedIn.set(side.teamId, new Set()).get(side.teamId)!).add(p.id);
  }

  // Also exclude anything a trade log or commissioner move names for that team
  // (older names in the log, ESPN-synced trades the retro rebuild missed).
  const { data: tx } = await db.from("league_transactions").select("kind, team_id, other_team_id, summary, detail").eq("league_id", leagueId).in("kind", ["trade", "commish_move"]);
  const add = (t: string | null, id: string) => { if (t) (tradedIn.get(t) ?? tradedIn.set(t, new Set()).get(t)!).add(id); };
  for (const x of tx ?? []) {
    if (x.kind === "commish_move") {
      const pid = (x.detail as { playerId?: string } | null)?.playerId;
      if (pid) for (const t of history.teams) add(t.id, pid);
      continue;
    }
    for (const [id, f] of facts) if (f.name && x.summary.includes(f.name)) { add(x.team_id, id); add(x.other_team_id, id); }
  }
  for (const p of picks ?? []) {
    if (p.player_id) continue;
    for (const [id, f] of facts) if (f.name === p.player_name) add(p.team_id, id);
  }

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
    tradedIn,
    whatIf: whatIf.results.map((r) => ({ teamId: r.teamId, draftedPf: r.drafted.pf, movesWins: r.movesWins, movesPoints: r.movesPoints })),
  });
  const data: LeagueSuperlatives = { season, throughWeek: lastFinal, teams: history.teams, awards };
  cache.set(leagueId, { at: Date.now(), data });
  return data;
}
