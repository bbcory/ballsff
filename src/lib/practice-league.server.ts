/**
 * Practice copy of a league (Dec 11, 2026, Cory: "i can't really test [the rookie draft]
 * beforehand"). The commissioner gets a private copy of his league as it stands right now:
 * same settings, teams, rosters, taxi squads, picks, schedule, scores, playoff seeds and
 * contracts. He is its only member, so nobody else sees it or gets a notification, and every
 * other team is empty (empty teams autopick in drafts). In the copy he can end the season, walk
 * the offseason, run the rookie draft and roll over, and see exactly what his real league will do.
 * Nothing done in the copy touches the real league. Marked is_test_league, so weekly league jobs
 * and admin counts skip it. Football dynasty/keeper leagues; one copy at a time per league.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (t: string) => any };
type Row = any;

async function pages(db: Db, table: string, cols: string, leagueId: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data } = await db.from(table).select(cols).eq("league_id", leagueId).range(from, from + 999);
    out.push(...((data ?? []) as Row[]));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}
async function insertAll(db: Db, table: string, rows: Row[]) {
  for (let i = 0; i < rows.length; i += 300) {
    const { error } = await db.from(table).insert(rows.slice(i, i + 300));
    if (error) throw new Error(`Couldn't copy ${table.replace(/_/g, " ")}.`);
  }
}
const practiceName = (name: string) => `Practice: ${name}`.slice(0, 60);

/**
 * `showcase` (showcase.server.ts): the copy used in the app's promo videos. Named that, every team gets a made-up name
 * and no logo, and the account manages the team with the most points. The caller clears its older copies.
 */
export async function makePracticeLeague(leagueId: string, userId: string, opts: { showcase?: string } = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as Db;
  const { data: src } = await db.from("leagues").select("*").eq("id", leagueId).maybeSingle();
  if (!src) throw new Error("That league no longer exists.");
  if (src.is_test_league) throw new Error("This is already a practice league.");
  if ((src.sport ?? "nfl") !== "nfl") throw new Error("Practice copies are for football leagues right now.");
  if (src.league_format !== "dynasty" && src.league_format !== "keeper") throw new Error("Practice copies are for dynasty and keeper leagues: they're for rehearsing the offseason.");

  // One copy at a time: an older copy of this league made by this commissioner is replaced.
  const { data: old } = opts.showcase ? { data: [] } : await db.from("leagues").select("id").eq("created_by", userId).eq("is_test_league", true).eq("name", practiceName(src.name)).limit(5);
  for (const o of (old ?? []) as { id: string }[]) await db.from("leagues").delete().eq("id", o.id);

  const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();
  const { data: made, error } = await db.from("leagues").insert({
    name: opts.showcase ?? practiceName(src.name), slug: `practice-${code().toLowerCase()}-${Date.now().toString(36)}`, season_year: src.season_year, status: src.status,
    invite_code: code() + code(), created_by: userId, is_test_league: true, sport: "nfl", scoring_format: src.scoring_format ?? "points", league_format: src.league_format,
  }).select("id").single();
  if (error || !made) throw new Error("Couldn't make the practice league.");
  const newId = made.id as string;
  try {
    await db.from("league_members").insert({ league_id: newId, user_id: userId, role: "commissioner", status: "active" });
    const { data: settings } = await db.from("league_settings").select("*").eq("league_id", leagueId).maybeSingle();
    if (settings) {
      const { id: _i, league_id: _l, updated_at: _u, created_at: _c, ...rest } = settings as Row;
      await db.from("league_settings").insert({ league_id: newId, ...rest });
    }

    // Teams: same names and order. Only the commissioner's own team has a manager.
    const teams = await pages(db, "teams_v2", "id, name, abbr, logo_url, draft_slot, waiver_priority, faab_balance, owner_user_id", leagueId);
    if (opts.showcase) {
      const points = new Map<string, number>();
      for (const r of await pages(db, "team_week_scores", "team_id, actual", leagueId)) points.set(r.team_id, (points.get(r.team_id) ?? 0) + Number(r.actual ?? 0));
      const mine = teams.reduce((best, t, i) => ((points.get(t.id) ?? 0) > (points.get(teams[best]!.id) ?? 0) ? i : best), 0);
      const { showcaseTeams } = await import("./showcase");
      showcaseTeams(teams.length, mine).forEach((n, i) => Object.assign(teams[i]!, { ...n, logo_url: null, owner_user_id: i === mine ? userId : null }));
    }
    await insertAll(db, "teams_v2", teams.map((t) => ({ league_id: newId, name: t.name, abbr: t.abbr, logo_url: t.logo_url, draft_slot: t.draft_slot, waiver_priority: t.waiver_priority, faab_balance: t.faab_balance, owner_user_id: t.owner_user_id === userId ? userId : null })));
    const fresh = await pages(db, "teams_v2", "id, draft_slot", newId);
    const bySlot = new Map(fresh.map((t) => [t.draft_slot, t.id as string]));
    const team = new Map(teams.map((t) => [t.id as string, bySlot.get(t.draft_slot)!]));
    const T = (id: string | null | undefined) => (id ? team.get(id) ?? null : null);

    const copy = async (table: string, cols: string, shape: (r: Row) => Row | null) => {
      const rows = (await pages(db, table, cols, leagueId)).map(shape).filter(Boolean) as Row[];
      if (rows.length) await insertAll(db, table, rows.map((r) => ({ league_id: newId, ...r })));
      return rows.length;
    };
    const players = await copy("roster_spots", "team_id, player_id, acquisition, trade_block", (r) => (T(r.team_id) ? { team_id: T(r.team_id), player_id: r.player_id, acquisition: r.acquisition, trade_block: r.trade_block } : null));
    await copy("taxi_spots", "team_id, player_id, rookie_season", (r) => (T(r.team_id) ? { team_id: T(r.team_id), player_id: r.player_id, rookie_season: r.rookie_season } : null));
    const picks = await copy("dynasty_pick_assets", "season, round, slot, overall_pick, original_team_id, current_team_id, used_player_id, voided, lineage", (r) => (T(r.original_team_id) && T(r.current_team_id) ? { season: r.season, round: r.round, slot: r.slot, overall_pick: r.overall_pick, original_team_id: T(r.original_team_id), current_team_id: T(r.current_team_id), used_player_id: r.used_player_id, voided: r.voided, lineage: r.lineage ?? [] } : null));
    await copy("schedule_matchups", "week, home_team_id, away_team_id, is_playoff, round_name, home_seed, away_seed", (r) => (T(r.home_team_id) && T(r.away_team_id) ? { week: r.week, home_team_id: T(r.home_team_id), away_team_id: T(r.away_team_id), is_playoff: r.is_playoff, round_name: r.round_name, home_seed: r.home_seed, away_seed: r.away_seed } : null));
    await copy("team_week_scores", "team_id, week, projected, actual, is_final", (r) => (T(r.team_id) ? { team_id: T(r.team_id), week: r.week, projected: r.projected, actual: r.actual, is_final: r.is_final } : null));
    await copy("playoff_seeds", "season, team_id, seed, bracket", (r) => (T(r.team_id) ? { season: r.season, team_id: T(r.team_id), seed: r.seed, bracket: r.bracket } : null));
    await copy("dynasty_seasons", "season, stage, lottery_json, order_json", (r) => ({ season: r.season, stage: r.stage, lottery_json: r.lottery_json, order_json: r.order_json }));
    await copy("player_contracts", "team_id, player_id, salary, years_remaining, status, dead_cap, signed_season", (r) => (T(r.team_id) ? { team_id: T(r.team_id), player_id: r.player_id, salary: r.salary, years_remaining: r.years_remaining, status: r.status, dead_cap: r.dead_cap, signed_season: r.signed_season } : null)).catch(() => 0);

    await db.from("user_preferences").upsert({ user_id: userId, last_active_league_id: newId, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    return { leagueId: newId, name: practiceName(src.name), teams: teams.length, players, picks };
  } catch (e) {
    await db.from("leagues").delete().eq("id", newId).then(() => null, () => null);
    throw e instanceof Error ? e : new Error("The practice copy didn't finish. Nothing was created.");
  }
}
