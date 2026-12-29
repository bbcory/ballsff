/**
 * Every 10 minutes: bring the featured (ESPN-linked) league in line with ESPN.
 *  - Trades made on ESPN are recorded as league trades (source "espn") and graded
 *    with the same Trade Alert story as in-app trades — graded before rosters
 *    change, so the grade sees the pre-trade teams.
 *  - Pickups, drops and the trade's player moves are applied to rosters, with
 *    one transaction line per team for the feed.
 *  - A team's lineup is copied from ESPN only when its ESPN lineup changed since
 *    the last sweep (or its roster changed), so lineup edits made in the app
 *    stand until that manager changes something on ESPN.
 *  - The season itself: scoring rules, every matchup, playoff seeds, the bracket and past weeks' scores
 *    (espn-roster-sync syncEspnSeason → espn-import syncEspnFinalScores).
 * State lives in site_settings `espn_sweep` ({ enabled, week, lineups, last }).
 */
import type { RosterSyncPlan } from "./espn-roster-sync.server";

interface SweepState {
  enabled?: boolean;
  week?: number;
  lineups?: Record<string, string>;
  last?: { at: string; trades: number; moves: number; lineups: number; error?: string };
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function readState(): Promise<SweepState> {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "espn_sweep").maybeSingle();
  return (data?.value ?? {}) as SweepState;
}

async function writeState(state: SweepState) {
  const db = await admin();
  await db.from("site_settings").upsert({ key: "espn_sweep", value: state as never, updated_at: new Date().toISOString() });
}

export async function sweepEspn() {
  const state = await readState();
  if (state.enabled === false) return { skipped: "turned off" };
  const db = await admin();
  const S = await import("./espn-roster-sync.server");
  const { lineupKey } = await import("./espn-sweep");
  const { currentWeek } = await import("./lineup.server");
  const leagueId = await S.featuredLeagueId();
  const { season, week } = await currentWeek();

  let plan: RosterSyncPlan;
  let seasonSync: Awaited<ReturnType<typeof S.syncEspnSeason>> | null = null;
  let seasonError: string | undefined;
  try {
    const league = await (await import("./espn.server")).fetchEspnLeague();
    plan = await S.previewEspnRosters(leagueId, league);
    // Scoring rules, schedule, seeds, bracket and past scores. Its failing never stops the rosters.
    seasonSync = await S.syncEspnSeason(leagueId, league).catch((e) => { seasonError = `season: ${e instanceof Error ? e.message : String(e)}`; console.error("[espn-sweep]", seasonError); return null; });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await writeState({ ...state, last: { at: new Date().toISOString(), trades: 0, moves: 0, lineups: 0, error } });
    throw e;
  }
  await S.syncEspnTeamNames(leagueId, plan).catch(() => []);

  // 1) Trades — recorded and graded while the old rosters are still in place.
  // The first sweep only lines rosters up: old drift between our rosters and ESPN must not read as trades.
  const { found, added: tradesAdded } = state.last ? await recordEspnTrades(leagueId, plan, season, week) : { found: [] as { moves: { player: string }[] }[], added: 0 };

  // 2) Pickups, drops and traded players onto the right rosters.
  const changed = plan.teams.filter((t) => t.adds.length || t.drops.length);
  if (changed.length) {
    await S.writeRosterChanges(leagueId, plan);
    const traded = new Set(found.flatMap((t) => t.moves.map((m) => m.player)));
    const rows = changed.map((t) => {
      const adds = t.adds.filter((a) => !traded.has(a.playerId)), drops = t.drops.filter((d) => !traded.has(d.playerId));
      const parts = [adds.length ? `Added ${adds.map((a) => a.name).join(", ")}` : "", drops.length ? `Dropped ${drops.map((d) => d.name).join(", ")}` : ""].filter(Boolean);
      return parts.length ? { league_id: leagueId, kind: "commissioner", team_id: t.teamId, created_by: null, summary: `${t.teamName}: ${parts.join(" · ")} (on ESPN)`, detail: { source: "espn_sweep", week, adds: adds.map((a) => a.playerId), drops: drops.map((d) => d.playerId) } } : null;
    }).filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length) await db.from("league_transactions").insert(rows as never);
    const { forgetPlayerPool } = await import("./engine.server");
    try { forgetPlayerPool(leagueId); } catch { /* cache only */ }
  }

  // 3) Lineups — only teams whose ESPN lineup (or roster) changed since last sweep, or every team on a new week.
  const newWeek = state.week !== week;
  const prevKeys = newWeek ? {} : (state.lineups ?? {});
  const nextKeys: Record<string, string> = {};
  const toMirror = plan.teams.filter((t) => {
    const key = lineupKey(t.espnSlots);
    nextKeys[t.teamId] = key;
    return prevKeys[t.teamId] !== key || t.adds.length > 0 || t.drops.length > 0;
  });
  let mirrored = 0;
  const failedTeams: string[] = [];
  if (toMirror.length) {
    const res = await S.mirrorEspnLineups(leagueId, { ...plan, teams: toMirror });
    mirrored = res.updated;
    failedTeams.push(...res.failed);
    // A team that failed to copy is retried next sweep.
    for (const t of toMirror) if (res.failed.includes(t.teamName)) delete nextKeys[t.teamId];
  }

  const moves = changed.reduce((n, t) => n + t.adds.length + t.drops.length, 0);
  await writeState({ ...state, week, lineups: nextKeys, last: { at: new Date().toISOString(), trades: tradesAdded, moves, lineups: mirrored, ...(seasonError ? { error: seasonError } : {}) } });
  return { week, trades: tradesAdded, moves, lineups: mirrored, failedTeams, unmatched: plan.unmatched.length, season: seasonSync, seasonError };
}

/** Admin switch + last run, for the ESPN sync screen. */
export async function espnSweepStatus() {
  const s = await readState();
  return { enabled: s.enabled !== false, last: s.last ?? null };
}

export async function setEspnSweep(enabled: boolean) {
  const s = await readState();
  await writeState({ ...s, enabled });
  return { enabled };
}

/**
 * Record trades made on ESPN before rosters are rewritten: players that moved
 * straight between two league teams both ways become a league trade (source
 * "espn"), graded with the Trade Alert story. Used by the sweep and by the
 * manual "Sync now" so a roster sync can never swallow a trade.
 */
export async function recordEspnTrades(leagueId: string, plan: RosterSyncPlan, season: number, week: number) {
  const db = await admin();
  const { detectTrades, tradeKey } = await import("./espn-sweep");
  // Who holds whom, before (our rosters) and after (ESPN).
  const { data: spots } = await db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId);
  const before = new Map((spots ?? []).map((r) => [r.player_id as string, r.team_id as string]));
  const after = new Map<string, string>();
  for (const t of plan.teams) for (const id of Object.keys(t.espnSlots)) after.set(id, t.teamId);

  let tradesAdded = 0;
  const found = detectTrades(before, after);
  if (found.length) {
    const keys = found.map((t) => tradeKey(season, week, t));
    const { data: existing } = await db.from("league_trades").select("external_key").eq("league_id", leagueId).in("external_key", keys);
    const seen = new Set((existing ?? []).map((r) => r.external_key));
    const { publishTradeNews } = await import("./trade-news.server");
    for (const t of found) {
      const key = tradeKey(season, week, t);
      if (seen.has(key)) continue;
      const now = new Date().toISOString();
      const { data: trade, error } = await db
        .from("league_trades")
        .insert({ league_id: leagueId, from_team_id: t.a, to_team_id: t.b, status: "executed", note: "Made on ESPN", created_at: now, resolved_at: now, source: "espn", external_key: key, effective_week: week })
        .select("id")
        .single();
      if (error || !trade) continue;
      await db.from("league_trade_items").insert(t.moves.map((m) => ({ trade_id: trade.id, league_id: leagueId, player_id: m.player, from_team_id: m.from, to_team_id: m.to, asset_sport: "nfl" })));
      await publishTradeNews({
        leagueId,
        tradeId: trade.id,
        teamAId: t.a,
        teamBId: t.b,
        sendA: t.moves.filter((m) => m.from === t.a).map((m) => m.player),
        sendB: t.moves.filter((m) => m.from === t.b).map((m) => m.player),
      }).catch((e) => console.error("[espn-sweep] trade grade", e));
      tradesAdded++;
    }
  }
  return { found, added: tradesAdded };
}
