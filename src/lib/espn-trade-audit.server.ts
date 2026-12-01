/**
 * ESPN trade check — I/O. Reads ESPN's activity log, transaction log and
 * weekly rosters for one season (with the league's saved cookies when there
 * are any), compares them with the trades the app has, and adds the missing
 * ones: the current season into league_trades (Trade history, grades, lore),
 * earlier seasons into league_history_trades. Hand-entered trades go the same
 * way. Every write clears the lore cache.
 */
import { pagedQuery } from "@/lib/paged-read";
import { activityFilter, auditTrades, mergeTrades, pairsOf, parseActivity, parseTransactions, rosterTrades, TRANSACTION_FILTER, type AppTrade, type EspnTrade, type Move } from "./espn-trade-audit";
import { historyJson, historySource } from "./espn-history.server";
import { historyUrl, type HistorySource } from "./espn-history";
import { effectiveWeekFor, espnPlayerMap } from "./trade-history.server";
import { mapEspnTeams } from "./espn-import.server";
import { all } from "./league-lore.server";

type Db = any;

async function cookieFor(a: Db, leagueId: string) {
  const { data: cred } = await a.from("league_espn_credentials").select("swid,espn_s2").eq("league_id", leagueId).maybeSingle();
  return cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null;
}

async function espnGet(url: string, cookie: string | null, filter?: string) {
  const res = await fetch(url, { headers: { accept: "application/json", "User-Agent": "Mozilla/5.0", ...(cookie ? { cookie } : {}), ...(filter ? { "x-fantasy-filter": filter } : {}) }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`ESPN returned ${res.status}`);
  return res.json() as Promise<any>;
}

/** The season's league page, then the three trade sources (each may fail on its own). */
async function espnTrades(source: HistorySource, season: number, cookie: string | null, a: Db, leagueId: string, isCurrent: boolean) {
  const base = await historyJson(source, season, "view=mSettings&view=mTeam", cookie);
  const last = isCurrent ? Number(base.status?.latestScoringPeriod ?? 1) : Number(base.status?.finalScoringPeriod ?? 17) || 17;
  const teamNames = new Map<number, string>((base.teams ?? []).map((t: any) => [Number(t.id), String(t.name ?? [t.location, t.nickname].filter(Boolean).join(" ") ?? `Team ${t.id}`)]));
  const notes: { source: string; found: number; error?: string }[] = [];

  // 1) Activity log
  let activity: EspnTrade[] = [];
  try {
    const url = historyUrl(source, season, "view=kona_league_communication").replace(/\?/, "/communication/?");
    const topics: unknown[] = [];
    for (let offset = 0; offset < 1000; offset += 50) {
      const d = await espnGet(url, cookie, activityFilter(offset));
      const page = (d?.topics ?? []) as unknown[];
      topics.push(...page);
      if (page.length < 50) break;
    }
    activity = parseActivity(topics, (at) => Math.max(1, Math.min(last, effectiveWeekFor(season, new Date(at)))));
    notes.push({ source: "ESPN activity log", found: activity.length });
  } catch (e) { notes.push({ source: "ESPN activity log", found: 0, error: (e as Error).message }); }

  // 2) Transaction log
  let transactions: EspnTrade[] = [];
  try {
    const pages: { week: number; data: unknown }[] = [];
    const weeks = Array.from({ length: last + 1 }, (_, i) => i + 1);
    for (let i = 0; i < weeks.length; i += 6) {
      const chunk = await Promise.all(weeks.slice(i, i + 6).map((w) => espnGet(historyUrl(source, season, `view=mTransactions2&scoringPeriodId=${w}`), cookie, TRANSACTION_FILTER).then((data) => ({ week: w, data })).catch(() => ({ week: w, data: null }))));
      pages.push(...chunk);
    }
    transactions = parseTransactions(pages);
    notes.push({ source: "ESPN transaction log", found: transactions.length });
  } catch (e) { notes.push({ source: "ESPN transaction log", found: 0, error: (e as Error).message }); }

  // 3) Roster snapshots: imported weekly rosters when we have them, else ESPN's.
  let rosters: EspnTrade[] = [];
  try {
    const saved = await all(() => a.from("league_history_rosters").select("week, espn_team_id, player_espn_id").eq("league_id", leagueId).eq("season", season).order("id"));
    const byWeek = new Map<number, Map<string, number>>();
    for (const r of saved) (byWeek.get(r.week) ?? (byWeek.set(r.week, new Map()), byWeek.get(r.week)!)).set(String(r.player_espn_id), Number(r.espn_team_id));
    if (byWeek.size < Math.min(3, last)) {
      byWeek.clear();
      for (let w = 1; w <= Math.max(2, last); w++) {
        const d = await espnGet(historyUrl(source, season, `view=mRoster&scoringPeriodId=${w}`), cookie).catch(() => null);
        const m = new Map<string, number>();
        for (const t of (d?.teams ?? []) as any[]) for (const e of t.roster?.entries ?? []) m.set(String(e.playerId), Number(t.id));
        if (m.size) byWeek.set(w, m);
      }
    }
    rosters = rosterTrades([...byWeek.entries()].map(([week, owners]) => ({ week, owners })));
    notes.push({ source: "Weekly rosters", found: rosters.length });
  } catch (e) { notes.push({ source: "Weekly rosters", found: 0, error: (e as Error).message }); }

  return { trades: mergeTrades([transactions, activity, rosters]), teamNames, notes, last };
}

/** The trades the app already has for this season, in ESPN ids. */
async function appTrades(a: Db, leagueId: string, season: number, isCurrent: boolean): Promise<AppTrade[]> {
  if (!isCurrent) {
    const { data } = await a.from("league_history_trades").select("id, week, team_a, team_b, a_gets, b_gets").eq("league_id", leagueId).eq("season", season);
    return (data ?? []).map((t: any) => ({ id: t.id, week: t.week, source: "history", moves: [...(t.a_gets ?? []).map((g: any) => ({ player: String(g.id), from: t.team_b, to: t.team_a })), ...(t.b_gets ?? []).map((g: any) => ({ player: String(g.id), from: t.team_a, to: t.team_b }))] }));
  }
  const { map } = await mapEspnTeams(leagueId);
  const toEspn = new Map([...map.entries()].map(([espn, app]) => [app, espn]));
  const { data } = await a.from("league_trades").select("id, effective_week, source, league_trade_items(from_team_id, to_team_id, nfl_players(espn_id))").eq("league_id", leagueId).in("status", ["executed", "accepted"]);
  return (data ?? []).map((t: any) => ({
    id: t.id, week: t.effective_week ?? 0, source: t.source ?? "app",
    moves: (t.league_trade_items ?? []).map((i: any) => ({ player: String(i.nfl_players?.espn_id ?? ""), from: toEspn.get(i.from_team_id) ?? 0, to: toEspn.get(i.to_team_id) ?? 0 })).filter((m: Move) => m.player && m.from && m.to),
  }));
}

/** Names for the players in a list of moves (imported rosters first, then our player table). */
async function playerNames(a: Db, leagueId: string, ids: string[]) {
  const out = new Map<string, { name: string; pos: string }>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 150) {
    const part = uniq.slice(i, i + 150);
    const { data } = await a.from("nfl_players").select("espn_id, full_name, position").in("espn_id", part);
    for (const p of data ?? []) out.set(String(p.espn_id), { name: p.full_name, pos: p.position ?? "" });
    const missing = part.filter((id) => !out.has(id));
    if (missing.length) {
      const { data: h } = await pagedQuery(a.from("league_history_rosters").select("player_espn_id, player_name, position").eq("league_id", leagueId).in("player_espn_id", missing), 2000);
      for (const r of h ?? []) if (!out.has(String(r.player_espn_id))) out.set(String(r.player_espn_id), { name: r.player_name || `Player ${r.player_espn_id}`, pos: r.position ?? "" });
    }
  }
  return out;
}

export async function auditSeason(a: Db, leagueId: string, season: number | null) {
  const source = await historySource(a, leagueId);
  if (source.sport !== "nfl") throw new Error("The trade check is for football leagues linked to ESPN.");
  const s = season ?? source.season;
  const isCurrent = s === source.season;
  const cookie = await cookieFor(a, leagueId);
  const [{ trades, teamNames, notes }, app] = await Promise.all([espnTrades(source, s, cookie, a, leagueId, isCurrent), appTrades(a, leagueId, s, isCurrent)]);
  const { rows, extra } = auditTrades(trades, app);
  const names = await playerNames(a, leagueId, [...rows.flatMap((r) => r.moves.map((m) => m.player)), ...extra.flatMap((e) => e.moves.map((m) => m.player))]);
  const nameOf = (id: string) => names.get(id) ?? { name: `Player ${id}`, pos: "" };
  const shape = (moves: Move[]) => moves.map((m) => ({ ...m, ...nameOf(m.player) }));
  return {
    season: s, isCurrent, cookie: Boolean(cookie), notes,
    teams: [...teamNames.entries()].map(([id, name]) => ({ id, name })),
    rows: rows.map((r) => ({ ...r, moves: shape(r.moves) })),
    extra: extra.map((e) => ({ ...e, moves: shape(e.moves) })),
  };
}

/** Write one trade (from the check or typed by hand). Returns how many records were written. */
export async function addTrade(a: Db, leagueId: string, season: number, week: number, moves: Move[], origin: "espn" | "manual") {
  const source = await historySource(a, leagueId);
  const isCurrent = season === source.season;
  if (!moves.length) throw new Error("No players in that trade.");
  const key = `${origin === "espn" ? "espn-check" : "manual"}:${season}:${week}:${moves.map((m) => `${m.player}>${m.to}`).sort().join(",")}`.slice(0, 500);
  let written = 0;
  if (isCurrent) {
    const { map } = await mapEspnTeams(leagueId);
    const pmap = await espnPlayerMap(moves.map((m) => Number(m.player)));
    const rows = moves.map((m) => ({ player: pmap.get(Number(m.player)), from: map.get(m.from), to: map.get(m.to) }));
    if (rows.some((r) => !r.player || !r.from || !r.to)) throw new Error("A player or team in that trade isn't linked to the app yet (check team links and the player list).");
    const { data: dup } = await a.from("league_trades").select("id").eq("league_id", leagueId).eq("external_key", key).maybeSingle();
    if (dup) return 0;
    const teams = [...new Set(rows.flatMap((r) => [r.from!, r.to!]))];
    const { weekStart } = await import("./season-week");
    const at = new Date(weekStart(season, Math.max(1, week - 1)).getTime() + 2 * 86400_000).toISOString();
    const { data: trade, error } = await a.from("league_trades").insert({ league_id: leagueId, from_team_id: teams[0], to_team_id: teams[1], status: "executed", note: origin === "espn" ? "Added from the ESPN trade check" : "Added by hand", created_at: at, resolved_at: at, source: origin === "espn" ? "espn" : "manual", external_key: key, effective_week: week }).select("id").single();
    if (error || !trade) throw new Error(error?.message ?? "Could not save the trade.");
    const { error: e2 } = await a.from("league_trade_items").insert(rows.map((r) => ({ trade_id: trade.id, league_id: leagueId, player_id: r.player, from_team_id: r.from, to_team_id: r.to, asset_sport: "nfl" })));
    if (e2) { await a.from("league_trades").delete().eq("id", trade.id); throw new Error(e2.message); }
    written = 1;
  } else {
    const names = await playerNames(a, leagueId, moves.map((m) => m.player));
    const it = (id: string) => ({ id, name: names.get(id)?.name ?? `Player ${id}`, pos: names.get(id)?.pos ?? "" });
    const recs = pairsOf(moves).filter((p) => p.aGets.length || p.bGets.length).map((p) => ({ league_id: leagueId, season, week, team_a: p.a, team_b: p.b, a_gets: p.aGets.map(it), b_gets: p.bGets.map(it) }));
    const { error } = await a.from("league_history_trades").insert(recs);
    if (error) throw new Error(error.message);
    written = recs.length;
  }
  await a.from("lab_cache").delete().like("key", `lore:%:${leagueId}`);
  return written;
}

/** Remove a trade added by the check or by hand (or a duplicate). App-made trades can't be removed here. */
export async function removeTrade(a: Db, leagueId: string, season: number, id: string) {
  const source = await historySource(a, leagueId);
  if (season === source.season) {
    const { data: t } = await a.from("league_trades").select("id, source").eq("id", id).eq("league_id", leagueId).maybeSingle();
    if (!t) throw new Error("Trade not found.");
    if (t.source !== "espn" && t.source !== "manual") throw new Error("Trades made in the app can't be removed here.");
    await a.from("league_trade_items").delete().eq("trade_id", id);
    const { error } = await a.from("league_trades").delete().eq("id", id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await a.from("league_history_trades").delete().eq("id", id).eq("league_id", leagueId);
    if (error) throw new Error(error.message);
  }
  await a.from("lab_cache").delete().like("key", `lore:%:${leagueId}`);
}

/** Players for the hand-entry form: that season's imported rosters, or our player table for the current season. */
export async function searchTradePlayers(a: Db, leagueId: string, season: number, q: string) {
  const term = q.trim().replace(/[%_,()]/g, " ").slice(0, 40);
  if (term.length < 2) return [];
  const { data: rows } = await a.from("league_history_rosters").select("player_espn_id, player_name, position").eq("league_id", leagueId).eq("season", season).ilike("player_name", `%${term}%`).limit(200);
  const out = new Map<string, { id: string; name: string; pos: string }>();
  for (const r of rows ?? []) out.set(String(r.player_espn_id), { id: String(r.player_espn_id), name: r.player_name, pos: r.position ?? "" });
  if (out.size < 10) {
    const { data } = await a.from("nfl_players").select("espn_id, full_name, position").ilike("full_name", `%${term}%`).not("espn_id", "is", null).limit(20);
    for (const p of data ?? []) if (!out.has(String(p.espn_id))) out.set(String(p.espn_id), { id: String(p.espn_id), name: p.full_name, pos: p.position ?? "" });
  }
  return [...out.values()].slice(0, 20);
}
