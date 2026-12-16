/**
 * Season rollover for leagues that run fully on BB (football).
 *
 * The live tables (schedule, weekly scores, lineups) hold one season and are
 * keyed by week only, so a second season can't start on top of the first.
 * startOffseason saves the finished season into the same History tables ESPN
 * imports use (league_history_*: franchises, matchups, weekly lineups with
 * points, the draft, trades) — so History, box scores, GOAT Ladder and
 * rivalries keep working — then clears the live tables and moves the league
 * to the next year. Nothing is cleared unless the save succeeded.
 * startSeason opens the new year: roster-limit check, schedule, waivers reset.
 */
import { rookieOrderBasis } from "./dynasty";
import { archiveSlot, archiveTeamNumbers, overLimitTeams } from "./dynasty-season";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

async function all(q: () => any) {
  const out: any[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await q().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

function chunks<T>(list: T[], n = 150) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

async function insertAll(db: any, table: string, rows: any[], onConflict?: string) {
  for (const part of chunks(rows, 500)) {
    const { error } = onConflict ? await db.from(table).upsert(part, { onConflict }) : await db.from(table).insert(part);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

/** Each team's number in the History tables for a season (stable: oldest team first). */
async function teamNumbers(leagueId: string) {
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id, name, owner_user_id, created_at").eq("league_id", leagueId);
  const list = (teams ?? []) as { id: string; name: string; owner_user_id: string | null; created_at: string }[];
  return { teams: list, number: archiveTeamNumbers(list) };
}

async function playerInfo(ids: string[]) {
  const db = await admin();
  const out = new Map<string, { name: string; pos: string; key: string }>();
  for (const part of chunks([...new Set(ids)])) {
    const { data } = await db.from("nfl_players").select("id, full_name, position, espn_id").in("id", part);
    // History rows use ESPN ids when we have them, the same as native trades in lore.
    for (const p of data ?? []) out.set(p.id, { name: p.full_name, pos: p.position ?? "", key: p.espn_id ? String(p.espn_id) : p.id });
  }
  return out;
}

/**
 * Save the league's current draft (startup or rookie) to league_history_drafts
 * under a season, and stamp the draft row with that season. Safe to repeat.
 */
export async function archiveDraft(leagueId: string, season: number) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("id, season, status").eq("league_id", leagueId).maybeSingle();
  if (!draft) return { picks: 0 };
  const { data: picks } = await db.from("draft_picks_v2").select("overall_pick, round, team_id, player_id").eq("draft_id", draft.id).not("player_id", "is", null).order("overall_pick");
  if (!picks?.length) return { picks: 0 };
  const { number } = await teamNumbers(leagueId);
  await saveFranchises(leagueId, season);
  const info = await playerInfo(picks.map((p: any) => p.player_id));
  const { data: have } = await db.from("league_history_drafts").select("overall_pick").eq("league_id", leagueId).eq("season", season).limit(1);
  // A season already holding a draft (the startup) keeps it; a second draft in the same year is not stacked on top.
  if (have?.length) return { picks: 0 };
  const rows = picks.flatMap((p: any) => {
    const n = number.get(p.team_id);
    const i = info.get(p.player_id);
    return n && i ? [{ league_id: leagueId, season, overall_pick: p.overall_pick, round: p.round, espn_team_id: n, player_espn_id: i.key, player_name: i.name, position: i.pos, keeper: false }] : [];
  });
  await insertAll(db, "league_history_drafts", rows, "league_id,season,overall_pick");
  if (draft.season == null) await db.from("drafts").update({ season }).eq("id", draft.id);
  return { picks: rows.length };
}

async function saveFranchises(leagueId: string, season: number) {
  const db = await admin();
  const { teams, number } = await teamNumbers(leagueId);
  const owners = [...new Set(teams.map((t) => t.owner_user_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  for (const part of chunks(owners)) {
    const { data } = await db.from("profiles").select("id, display_name").in("id", part);
    for (const p of data ?? []) names.set(p.id, p.display_name ?? "");
  }
  const rows = teams.map((t) => ({
    league_id: leagueId, season, espn_team_id: number.get(t.id)!, team_name: t.name,
    owner_name: (t.owner_user_id && names.get(t.owner_user_id)) || "", owner_ids: [], team_id: t.id, updated_at: new Date().toISOString(),
  }));
  await insertAll(db, "league_history_franchises", rows, "league_id,season,espn_team_id");
}

/**
 * Copy a finished season out of the live tables into History. Returns counts.
 * If History already has games for this season (an ESPN import) nothing is
 * written over it.
 */
export async function archiveSeason(leagueId: string, season: number, opts: { sinceIso?: string | null } = {}) {
  const db = await admin();
  const { data: have } = await db.from("league_history_matchups").select("id").eq("league_id", leagueId).eq("season", season).limit(1);
  if (have?.length) return { skipped: true as const, games: 0, lineups: 0, trades: 0 };
  const { teams, number } = await teamNumbers(leagueId);
  if (teams.length < 2) throw new Error("This league has no teams to save.");
  await saveFranchises(leagueId, season);

  // Games: every scheduled matchup both teams have a saved score for.
  const [{ data: sched }, { data: scores }] = await Promise.all([
    db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff, round_name").eq("league_id", leagueId),
    db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId),
  ]);
  const pts = new Map<string, number>((scores ?? []).map((s: any) => [`${s.team_id}:${s.week}`, Number(s.actual ?? 0)]));
  const games = (sched ?? []).flatMap((g: any) => {
    const h = pts.get(`${g.home_team_id}:${g.week}`), a = pts.get(`${g.away_team_id}:${g.week}`);
    const hn = number.get(g.home_team_id), an = number.get(g.away_team_id);
    if (h === undefined || a === undefined || !hn || !an || (h === 0 && a === 0)) return [];
    // Consolation games don't go into league history as playoff games.
    if (/^consolation/i.test(String(g.round_name ?? ""))) return [];
    return [{ league_id: leagueId, season, week: g.week, home_espn_id: hn, away_espn_id: an, home_pts: h, away_pts: a, is_playoff: Boolean(g.is_playoff) }];
  });
  const scoredWeeks = new Set<number>((scores ?? []).map((s: any) => Number(s.week)));

  // Weekly lineups with each player's points in this league's scoring.
  const lineups = await all(() => db.from("lineups").select("id, team_id, week").eq("league_id", leagueId).order("id"));
  const kept = lineups.filter((l) => scoredWeeks.has(l.week));
  const lineupOf = new Map(kept.map((l) => [l.id, l]));
  const slots: { lineup_id: string; slot_type: string; player_id: string }[] = [];
  // 25 lineups a read stays under the 1,000-row response cap.
  for (const part of chunks(kept.map((l) => l.id), 25)) {
    const { data, error } = await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", part).not("player_id", "is", null);
    if (error) throw new Error(error.message);
    slots.push(...(data ?? []));
  }
  const info = await playerInfo(slots.map((s) => s.player_id));
  const th = await import("./trade-history.server");
  const facts = slots.length ? await th.loadFacts([...new Set(slots.map((s) => s.player_id))], season, await th.scoringCols(leagueId), await th.leagueRules(leagueId), { leagueId }) : new Map();
  const seen = new Set<string>();
  const rosterRows = slots.flatMap((s) => {
    const l = lineupOf.get(s.lineup_id);
    const n = l ? number.get(l.team_id) : undefined;
    const i = info.get(s.player_id);
    if (!l || !n || !i) return [];
    const key = `${l.week}:${n}:${i.key}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ league_id: leagueId, season, week: l.week, espn_team_id: n, player_espn_id: i.key, player_name: i.name, position: i.pos, slot: archiveSlot(s.slot_type), points: Number(facts.get(s.player_id)?.pts?.[l.week] ?? 0) }];
  });

  // Trades made during the season.
  let tq = db.from("league_trades").select("id, from_team_id, to_team_id, effective_week, resolved_at, created_at, league_trade_items(player_id, to_team_id)").eq("league_id", leagueId).in("status", ["executed", "accepted"]);
  if (opts.sinceIso) tq = tq.gte("created_at", opts.sinceIso);
  const { data: trades } = await tq;
  const tInfo = await playerInfo((trades ?? []).flatMap((t: any) => (t.league_trade_items ?? []).map((i: any) => i.player_id).filter(Boolean)));
  const tradeRows = (trades ?? []).flatMap((t: any) => {
    const a = number.get(t.from_team_id), b = number.get(t.to_team_id);
    const gets = (team: string) => (t.league_trade_items ?? []).filter((i: any) => i.player_id && i.to_team_id === team && tInfo.has(i.player_id)).map((i: any) => ({ id: tInfo.get(i.player_id)!.key, name: tInfo.get(i.player_id)!.name, pos: tInfo.get(i.player_id)!.pos }));
    const ag = gets(t.from_team_id), bg = gets(t.to_team_id);
    if (!a || !b || (!ag.length && !bg.length)) return [];
    return [{ league_id: leagueId, season, week: Number(t.effective_week ?? 1) || 1, team_a: a, team_b: b, a_gets: ag, b_gets: bg }];
  });

  // Games last: they are the marker that this season is saved, so a failure
  // part-way leaves the season "not saved" and the next try starts clean.
  await db.from("league_history_rosters").delete().eq("league_id", leagueId).eq("season", season);
  await insertAll(db, "league_history_rosters", rosterRows, "league_id,season,week,espn_team_id,player_espn_id");
  await db.from("league_history_trades").delete().eq("league_id", leagueId).eq("season", season);
  await insertAll(db, "league_history_trades", tradeRows);
  await archiveDraft(leagueId, season);
  await insertAll(db, "league_history_matchups", games, "league_id,season,week,home_espn_id");
  return { skipped: false as const, games: games.length, lineups: rosterRows.length, trades: tradeRows.length };
}

/**
 * Close the season and open the offseason. Order matters: freeze the finale,
 * work out the rookie order from the final results, save the season to
 * History, and only then clear the live tables and move to the next year.
 */
export async function startOffseason(leagueId: string, opts?: { force?: boolean }) {
  const db = await admin();
  const d = await import("./dynasty.server");
  const { rules, season, league } = await d.assertDynasty(leagueId);
  if (league?.league_format !== "dynasty") throw new Error("Only dynasty leagues carry over this way.");
  if ((await d.getSeasonStage(leagueId)) !== "in_season") throw new Error("The offseason is already open.");
  const { data: sportRow } = await db.from("leagues").select("sport, is_test_league").eq("id", leagueId).maybeSingle();
  if ((sportRow?.sport ?? "nfl") !== "nfl") throw new Error("Season rollover here is for football leagues.");
  const force = Boolean(opts?.force) && Boolean(sportRow?.is_test_league);

  // The season has to be over: the frozen finale row is the proof.
  const finale = await import("./season-finale.server");
  await finale.finalizeSeasonIfDone(leagueId).catch(() => null);
  const { data: final } = await db.from("league_seasons").select("champion_team_id, runner_up_team_id, league_wrap").eq("league_id", leagueId).eq("season", season).maybeSingle();
  if (!final && !force) throw new Error("The season isn't finished yet. The offseason opens after the championship week is final.");

  // Final order for the rookie draft, taken before anything is cleared.
  const [{ getStandings }, { playoffConfig }] = await Promise.all([import("./lineup.server"), import("./playoffs.server")]);
  const [{ standings }, cfg, { data: seeds }] = await Promise.all([
    getStandings(leagueId),
    playoffConfig(leagueId),
    db.from("playoff_seeds").select("team_id, bracket").eq("league_id", leagueId).eq("season", season),
  ]);
  const ids = (standings as { id: string }[]).map((t) => t.id);
  const seeded = ((seeds ?? []) as { team_id: string; bracket: string }[]).filter((s) => s.bracket === "championship").map((s) => s.team_id);
  const playoffIds = seeded.length ? seeded : ids.slice(0, cfg.teams);
  const { data: poScores } = cfg.weeks.length
    ? await db.from("team_week_scores").select("team_id, actual").eq("league_id", leagueId).in("week", cfg.weeks)
    : { data: [] };
  const consolation: Record<string, number> = {};
  for (const r of poScores ?? []) if (!playoffIds.includes(r.team_id)) consolation[r.team_id] = (consolation[r.team_id] ?? 0) + Number(r.actual ?? 0);
  const basisIn = { standings: ids, playoffTeamIds: playoffIds, championId: final?.champion_team_id ?? null, runnerUpId: final?.runner_up_team_id ?? null };
  const basis = rookieOrderBasis(basisIn);
  const consolationBasis = rookieOrderBasis({ ...basisIn, consolation });
  // Every rookie-order rule's order (max potential points, total points with the full-lineup rule,
  // toilet bowl), from weeks after the startup draft; saved now because the scores are cleared below.
  const bases = await (await import("./rookie-order.server")).computeRookieBases(leagueId, { championId: final?.champion_team_id ?? null, runnerUpId: final?.runner_up_team_id ?? null }).catch(() => null);

  // Save, then clear. A failed save throws before anything is removed.
  const prior = await d.seasonMeta(leagueId, season);
  const saved = await archiveSeason(leagueId, season, { sinceIso: prior.rolledAt ?? null });

  await db.from("lineup_slots").delete().eq("league_id", leagueId);
  await db.from("lineups").delete().eq("league_id", leagueId);
  await db.from("team_week_scores").delete().eq("league_id", leagueId);
  await db.from("schedule_matchups").delete().eq("league_id", leagueId);
  for (const table of ["game_of_week", "matchup_alert_state", "matchup_win_history"]) {
    await db.from(table).delete().eq("league_id", leagueId).then(() => null, () => null);
  }
  await db.from("league_waiver_claims").update({ status: "cancelled" }).eq("league_id", leagueId).eq("status", "pending").then(() => null, () => null);

  // Settle contracts against this season's rosters first, so any dead money lands on the season it belongs to.
  if (rules.contractsEnabled) await (await import("./contracts.server")).syncContracts(leagueId).catch(() => null);
  const rolledAt = new Date().toISOString();
  await db.from("leagues").update({ season_year: season + 1, status: "complete" }).eq("id", leagueId);
  await db.from("dynasty_seasons").upsert(
    { league_id: leagueId, season: season + 1, stage: "rollover", lottery_json: { basis: bases?.standingsBasis ?? basis, consolationBasis, maxPfBasis: bases?.maxPfBasis ?? null, pointsBasis: bases?.pointsBasis ?? null, toiletBasis: bases?.toiletBasis ?? null, playoffIds, rolledAt }, order_json: null, updated_at: rolledAt },
    { onConflict: "league_id,season" },
  );

  if (rules.contractsEnabled) {
    const { data: contracts } = await db.from("player_contracts").select("id, years_remaining").eq("league_id", leagueId).eq("status", "active");
    for (const c of contracts ?? []) {
      const years = Math.max(0, c.years_remaining - 1);
      await db.from("player_contracts").update({ years_remaining: years, status: years === 0 ? "expiring" : "active" }).eq("id", c.id);
    }
    // Tell each manager what's expiring (re-sign, tag or let go before the rookie draft).
    await (await import("./contracts.server")).notifyExpiring(leagueId).catch(() => null);
  }
  // A new year of picks, and waivers start over: worst team gets first priority, FAAB refills.
  await d.ensurePickAssets(leagueId);
  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const budget = settings.waivers.type === "faab" ? settings.waivers.faab_budget : 0;
  // Consolation ladder bonus (league setting, Dec 15, 2026): extra FAAB for its champion and runner-up.
  const cons = ((final?.league_wrap ?? null) as { consolation?: { championId?: string; runnerUpId?: string | null } | null } | null)?.consolation ?? null;
  const bonus = new Map<string, number>();
  if (settings.waivers.type === "faab" && cons && settings.waivers.consolation_faab) {
    if (cons.championId) bonus.set(cons.championId, settings.waivers.consolation_faab.winner || 0);
    if (cons.runnerUpId) bonus.set(cons.runnerUpId, settings.waivers.consolation_faab.runner_up || 0);
  }
  for (const [i, teamId] of basis.entries()) {
    await db.from("teams_v2").update({ waiver_priority: i + 1, faab_balance: budget + (bonus.get(teamId) ?? 0) }).eq("id", teamId);
  }
  if ([...bonus.values()].some((v) => v > 0)) {
    const { data: tn } = await db.from("teams_v2").select("id, name").in("id", [...bonus.keys()]);
    const nm = new Map(((tn ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
    const parts = [...bonus.entries()].filter(([, v]) => v > 0).map(([id, v]) => `${nm.get(id) ?? "A team"} +$${v}`);
    await db.from("league_transactions").insert({
      league_id: leagueId, kind: "commissioner", summary: `Consolation ladder FAAB bonus for ${season + 1}: ${parts.join(", ")}.`, detail: { season, consolation: cons },
    }).then(() => null, () => null);
  }
  await db.from("lab_cache").delete().like("key", `lore:%:${leagueId}`).then(() => null, () => null);
  await db.from("league_transactions").insert({
    league_id: leagueId, kind: "commissioner", summary: `The ${season} season is closed and saved to History. The ${season + 1} offseason is open.`,
    detail: { season, saved },
  }).then(() => null, () => null);
  return { season: season + 1, saved };
}

/** Open the new season: every team at or under the roster limit, a fresh schedule, the league back in season. */
export async function startSeason(leagueId: string) {
  const db = await admin();
  const d = await import("./dynasty.server");
  await d.assertDynasty(leagueId);
  if ((await d.getSeasonStage(leagueId)) !== "preseason") throw new Error("The league isn't in the preseason.");
  const [{ getLeagueSettings }, lineup] = await Promise.all([import("./engine.server"), import("./lineup.server")]);
  const settings = await getLeagueSettings(leagueId);
  const limit = settings.slots.reduce((n, s) => n + s.count, 0);
  const [{ data: teams }, { data: roster }, taxi] = await Promise.all([
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
    lineup.taxiPlayerIds(leagueId),
  ]);
  const over = overLimitTeams((teams ?? []) as { id: string; name: string }[], (roster ?? []) as { team_id: string; player_id: string }[], taxi, limit);
  if (over.length) throw new Error(`These teams are over the ${limit}-player roster limit: ${over.map((t) => `${t.name} (${t.count})`).join(", ")}. They need to drop or stash players first.`);

  await lineup.generateSchedule(leagueId);
  await db.from("leagues").update({ status: "in_season" }).eq("id", leagueId);
  await d.setSeasonStage(leagueId, "in_season");
  await d.ensurePickAssets(leagueId);
  const { week } = await lineup.currentWeek();
  await lineup.fillStartersAfterDraft(leagueId, (teams ?? []).map((t: any) => t.id as string), week).catch(() => null);
  return { ok: true };
}

/** Rookie-draft picks in the daily pick log are numbered 10,000 × (season − 2025) + pick. */
export function dailyDraftClass(overall: number, startupSeason: number) {
  return overall < 10_000 ? startupSeason : 2025 + Math.floor(overall / 10_000) + 1;
}

/**
 * Daily sports (basketball, hockey, baseball, college): save a finished season to
 * History before the next one wipes the live schedule — games (with playoffs), team
 * names and managers, that season's draft and its trades. Same tables and team
 * numbers as football, so History, GOAT Ladder and rivalries read it unchanged.
 * Safe to repeat: a season that already has games in History is left alone.
 */
export async function archiveDailySeason(leagueId: string, season: number) {
  const db = await admin();
  const { data: have } = await db.from("league_history_matchups").select("id").eq("league_id", leagueId).eq("season", season).limit(1);
  if (have?.length) return { skipped: true as const, games: 0, picks: 0, trades: 0 };
  const { teams, number } = await teamNumbers(leagueId);
  if (teams.length < 2) throw new Error("This league has no teams to save.");
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const sport = String(lg?.sport ?? "nba");
  const { hoopsLoreGames } = await import("./hoops.server");
  const lore = await hoopsLoreGames(leagueId);
  if (lore.season !== season) throw new Error(`The live schedule is season ${lore.season}, not ${season}.`);
  await saveFranchises(leagueId, season);

  const games = lore.games.flatMap((g) => {
    const hn = number.get(g.home), an = number.get(g.away);
    if (!hn || !an || (g.homePts === 0 && g.awayPts === 0)) return [];
    return [{ league_id: leagueId, season, week: g.week, home_espn_id: hn, away_espn_id: an, home_pts: g.homePts, away_pts: g.awayPts, is_playoff: g.playoff }];
  });

  const players = async (ids: string[]) => {
    const out = new Map<string, { name: string; pos: string }>();
    for (const part of chunks([...new Set(ids)])) {
      const { data } = await db.from("fantasy_players").select("id, full_name, positions").eq("sport", sport).in("id", part);
      for (const p of data ?? []) out.set(String(p.id), { name: p.full_name, pos: Array.isArray(p.positions) ? p.positions.join("/") : "" });
    }
    return out;
  };

  // The draft this season was played with: the startup in the first season, a rookie class after that.
  let pickRows: any[] = [];
  const { data: priorDrafts } = await db.from("league_history_drafts").select("season").eq("league_id", leagueId).limit(1);
  const { data: log } = await db.from("hoops_picks").select("overall, team_id, player_id").eq("league_id", leagueId).order("overall");
  const startupSeason = priorDrafts?.length ? -1 : season;
  const mine = ((log ?? []) as { overall: number; team_id: string; player_id: string }[]).filter((p) => dailyDraftClass(p.overall, startupSeason) === season);
  if (mine.length) {
    const info = await players(mine.map((p) => p.player_id));
    const perRound = Math.max(1, teams.length);
    pickRows = mine.flatMap((p, i) => {
      const n = number.get(p.team_id), x = info.get(p.player_id);
      return n && x ? [{ league_id: leagueId, season, overall_pick: i + 1, round: Math.floor(i / perRound) + 1, espn_team_id: n, player_espn_id: p.player_id, player_name: x.name, position: x.pos, keeper: false }] : [];
    });
  }

  // Trades this season (daily-sport trades live in league_trades too).
  // Only trades since this season's draft (the live table holds every season).
  const { data: hl } = await db.from("hoops_leagues").select("season_start").eq("league_id", leagueId).maybeSingle();
  let tq = db.from("league_trades").select("id, from_team_id, to_team_id, effective_week, created_at, league_trade_items(player_id, to_team_id)").eq("league_id", leagueId).in("status", ["executed", "accepted"]);
  const { data: prevSeason } = await db.from("league_history_matchups").select("season").eq("league_id", leagueId).lt("season", season).limit(1);
  if (prevSeason?.length && hl?.season_start) tq = tq.gte("created_at", new Date(Date.parse(`${hl.season_start}T00:00:00Z`) - 60 * 86400_000).toISOString());
  const { data: trades } = await tq;
  const tInfo = await players((trades ?? []).flatMap((t: any) => (t.league_trade_items ?? []).map((i: any) => i.player_id).filter(Boolean)));
  const tradeRows = (trades ?? []).flatMap((t: any) => {
    const a = number.get(t.from_team_id), b = number.get(t.to_team_id);
    const gets = (team: string) => (t.league_trade_items ?? []).filter((i: any) => i.player_id && i.to_team_id === team && tInfo.has(String(i.player_id))).map((i: any) => ({ id: String(i.player_id), name: tInfo.get(String(i.player_id))!.name, pos: tInfo.get(String(i.player_id))!.pos }));
    const ag = gets(t.from_team_id), bg = gets(t.to_team_id);
    if (!a || !b || (!ag.length && !bg.length)) return [];
    return [{ league_id: leagueId, season, week: Number(t.effective_week ?? 1) || 1, team_a: a, team_b: b, a_gets: ag, b_gets: bg }];
  });

  // Games last: they mark the season as saved.
  if (pickRows.length) {
    const { data: hasDraft } = await db.from("league_history_drafts").select("overall_pick").eq("league_id", leagueId).eq("season", season).limit(1);
    if (!hasDraft?.length) await insertAll(db, "league_history_drafts", pickRows, "league_id,season,overall_pick");
  }
  await db.from("league_history_trades").delete().eq("league_id", leagueId).eq("season", season);
  await insertAll(db, "league_history_trades", tradeRows);
  await insertAll(db, "league_history_matchups", games, "league_id,season,week,home_espn_id");
  return { skipped: false as const, games: games.length, picks: pickRows.length, trades: tradeRows.length };
}
