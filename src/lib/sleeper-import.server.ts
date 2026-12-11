/**
 * Move a league in from Sleeper: reads the public Sleeper league (no login needed) and builds a
 * new BB Sports league that already has its settings, teams, rosters, taxi squads, FAAB and traded
 * rookie picks. Mapping rules and what is not carried over: sleeper-import.ts.
 *
 * The person importing becomes commissioner and owns the team that matches his Sleeper user (or
 * the first team when no user was given). Everyone else joins with the invite code and claims his
 * team, exactly like any other league. Players are matched by Sleeper id (nfl_players.external_id),
 * defenses by team code: never by name.
 */
import type { SleeperLeague, SleeperRoster, SleeperTradedPick, SleeperUser } from "./sleeper-import";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface SleeperImportResult {
  leagueId: string;
  name: string;
  teams: number;
  players: number;
  unmatched: number;
  taxi: number;
  picksMoved: number;
  /** "in_season" = playing from this week; "after_season" = the regular season is over. */
  state: "in_season" | "after_season";
  notes: string[];
}

export async function importSleeperLeague(userId: string, sleeperLeagueId: string, sleeperUserId: string | null): Promise<SleeperImportResult> {
  const id = String(sleeperLeagueId ?? "").trim();
  if (!/^\d{6,25}$/.test(id)) throw new Error("That doesn't look like a Sleeper league ID.");
  const [lab, map, eng, lineup, dyn, { supabaseAdmin }, { canonicalTeamCode }] = await Promise.all([
    import("./lab.server"), import("./sleeper-import"), import("./engine.server"), import("./lineup.server"), import("./dynasty.server"),
    import("@/integrations/supabase/client.server"), import("./nfl-team-codes"),
  ]);
  const db = supabaseAdmin as unknown as { from: (t: string) => any };
  const [league, rosters, users, traded, ids] = await Promise.all([
    lab.sleeperJson<SleeperLeague & { sport?: string }>(`/league/${id}`),
    lab.sleeperJson<SleeperRoster[]>(`/league/${id}/rosters`),
    lab.sleeperJson<SleeperUser[]>(`/league/${id}/users`),
    lab.sleeperJson<SleeperTradedPick[]>(`/league/${id}/traded_picks`).catch(() => [] as SleeperTradedPick[]),
    lab.idMaps(),
  ]);
  if (league.sport && league.sport !== "nfl") throw new Error("Only football leagues can be moved over from Sleeper right now.");
  if (!rosters.length) throw new Error("That Sleeper league has no teams yet.");

  const { settings, notes } = map.sleeperSettings(league);
  const order = map.sleeperTeams(rosters, users, sleeperUserId).slice(0, settings.teamCount);
  const { hasBlockedName } = await import("./word-filter");
  const safeName = (n: string, i: number) => (n.length >= 2 && !hasBlockedName(n) ? n : `Team ${i + 1}`);
  const leagueName = league.name?.trim().length >= 2 && !hasBlockedName(league.name) ? league.name.trim().slice(0, 60) : "Sleeper league";

  const { leagueId } = await eng.createLeague(userId, leagueName, settings, { teamName: safeName(order[0]!.name, 0), sport: "nfl", scoringFormat: "points" });
  try {
    const { data: teamRows } = await db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId).order("draft_slot");
    const teams = (teamRows ?? []) as { id: string; draft_slot: number }[];
    const teamOf = new Map<number, string>();
    order.forEach((t, i) => { if (teams[i]) teamOf.set(t.rosterId, teams[i]!.id); });
    const rosterBy = new Map(rosters.map((r) => [r.roster_id, r]));
    const faab = settings.waivers.type === "faab";

    // Team names, FAAB left and waiver order.
    for (const [i, t] of order.entries()) {
      const team = teams[i];
      if (!team) continue;
      const r = rosterBy.get(t.rosterId);
      await db.from("teams_v2").update({
        name: safeName(t.name, i),
        ...(faab ? { faab_balance: Math.max(0, settings.waivers.faab_budget - (Number(r?.settings?.waiver_budget_used) || 0)) } : {}),
        ...(r?.settings?.waiver_position ? { waiver_priority: Number(r.settings.waiver_position) } : {}),
      }).eq("id", team.id);
    }

    // Rosters. A player can only be on one team; anything Sleeper lists that the app can't match is counted.
    let unmatched = 0;
    const seen = new Set<string>();
    const match = (sid: string): string | null => {
      const pid = ids.sleeper.get(sid) ?? (/^[A-Z]{2,3}$/.test(sid) ? ids.defense.get(canonicalTeamCode(sid) ?? sid) : undefined);
      if (!pid) { if (sid !== "0") unmatched++; return null; }
      if (seen.has(pid)) return null;
      seen.add(pid);
      return pid;
    };
    const spots: Record<string, unknown>[] = [];
    const taxi: Record<string, unknown>[] = [];
    for (const t of order) {
      const teamId = teamOf.get(t.rosterId);
      const r = rosterBy.get(t.rosterId);
      if (!teamId || !r) continue;
      const taxiIds = new Set(r.taxi ?? []);
      for (const sid of r.players ?? []) {
        const pid = match(sid);
        if (!pid) continue;
        spots.push({ league_id: leagueId, team_id: teamId, player_id: pid, acquisition: "commissioner" });
        if (settings.dynasty.taxiEnabled && taxiIds.has(sid)) taxi.push({ league_id: leagueId, team_id: teamId, player_id: pid });
      }
    }
    for (let i = 0; i < spots.length; i += 300) {
      const { error } = await db.from("roster_spots").insert(spots.slice(i, i + 300));
      if (error) throw new Error("Couldn't copy the rosters over.");
    }
    for (let i = 0; i < taxi.length; i += 300) await db.from("taxi_spots").insert(taxi.slice(i, i + 300));
    lineup.forgetTaxi(leagueId);
    if (unmatched) notes.push(`${unmatched} player${unmatched === 1 ? "" : "s"} on Sleeper rosters couldn't be matched (usually defensive players or very new signings) and were left off.`);

    // Where the season stands: play from this week, or come in after the regular season.
    const { firstWeekAfterStartup } = await import("./league-settings");
    const now = await lineup.currentWeek();
    const first = firstWeekAfterStartup(now.week, settings.schedule.regular_season_weeks);
    await db.from("leagues").update({ status: "in_season" }).eq("id", leagueId);
    let state: SleeperImportResult["state"] = "in_season";
    if (first != null) {
      if (first > 1) await db.from("league_settings").update({ schedule_json: { ...settings.schedule, first_week: first } }).eq("league_id", leagueId);
      await lineup.generateSchedule(leagueId).catch(() => null);
    } else {
      state = "after_season";
      // No games were played here, so there are no standings to order a rookie draft by: the commissioner sets it.
      if (settings.format !== "redraft") await db.from("league_settings").update({ dynasty_json: { ...settings.dynasty, orderRule: "manual" } }).eq("league_id", leagueId);
      notes.push(settings.format === "redraft"
        ? "The regular season is over, so there are no games left to play here this year."
        : "The regular season is over, so no games were played here. The rookie draft order is set to Manual: put it in the order your league earned on Sleeper before you start the offseason.");
    }
    await lineup.fillStartersAfterDraft(leagueId, teams.map((t) => t.id)).catch(() => null);

    // Traded rookie picks.
    let picksMoved = 0;
    if (settings.format !== "redraft") {
      await dyn.ensurePickAssets(leagueId).catch(() => null);
      const { data: picks } = await db.from("dynasty_pick_assets").select("id, season, round, original_team_id").eq("league_id", leagueId).limit(1000);
      const list = (picks ?? []) as { id: string; season: number; round: number; original_team_id: string }[];
      const moves = map.sleeperPickMoves(traded, [...new Set(list.map((p) => p.season))], settings.dynasty.rookieRounds);
      for (const m of moves) {
        const from = teamOf.get(m.from), to = teamOf.get(m.to);
        const pick = from && to ? list.find((p) => p.season === m.season && p.round === m.round && p.original_team_id === from) : null;
        if (!pick || !to) continue;
        await db.from("dynasty_pick_assets").update({ current_team_id: to }).eq("id", pick.id);
        picksMoved++;
      }
    }
    notes.push("Past seasons and this season's finished games didn't come over. Records start from the first week played here.");
    return { leagueId, name: leagueName, teams: order.length, players: spots.length, unmatched, taxi: taxi.length, picksMoved, state, notes };
  } catch (e) {
    // A half-built league is worse than none: take it back down.
    await db.from("leagues").delete().eq("id", leagueId).then(() => null, () => null);
    throw e instanceof Error ? e : new Error("The import didn't finish. Nothing was created.");
  }
}
