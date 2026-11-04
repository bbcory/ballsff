/**
 * Dynasty engine — pick assets, offseason rollover, rookie class, taxi squads,
 * contracts and the dynasty value model. Redraft leagues never touch any of it.
 */
import {
  STAGE_ORDER,
  ageFactor,
  clampDynasty,
  normalizeDynasty,
  normalizeFormat,
  isDynastyFormat,
  pickRange,
  pickValue,
  teamWindow,
  type DynastyRules,
  type LeagueFormat,
  type OffseasonStage,
} from "./dynasty";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function leagueMeta(leagueId: string) {
  const db = await admin();
  const [{ data: league }, { data: settings }] = await Promise.all([
    db.from("leagues").select("id, name, season_year, league_format, status").eq("id", leagueId).maybeSingle(),
    db.from("league_settings").select("dynasty_json, roster_slots_json").eq("league_id", leagueId).maybeSingle(),
  ]);
  const format = normalizeFormat(settings?.dynasty_json, league?.league_format ?? null) as LeagueFormat;
  const rules = clampDynasty(normalizeDynasty(settings?.dynasty_json));
  return { league, format, rules, season: league?.season_year ?? new Date().getFullYear() };
}

export async function assertDynasty(leagueId: string) {
  const meta = await leagueMeta(leagueId);
  if (!isDynastyFormat(meta.format)) throw new Error("This is a redraft league.");
  return meta;
}

/* ---------------- Pick assets ---------------- */

/**
 * Make sure every team owns its own pick in every round for the next
 * `pickYears` seasons. Safe to call repeatedly — existing picks are untouched,
 * so trades already made survive.
 */
export async function ensurePickAssets(leagueId: string) {
  const db = await admin();
  const { rules, season } = await leagueMeta(leagueId);
  const [{ data: teams }, { data: existing }] = await Promise.all([
    db.from("teams_v2").select("id").eq("league_id", leagueId),
    db.from("dynasty_pick_assets").select("season, round, original_team_id").eq("league_id", leagueId),
  ]);
  const have = new Set((existing ?? []).map((p) => `${p.season}:${p.round}:${p.original_team_id}`));

  const rows: {
    league_id: string;
    season: number;
    round: number;
    original_team_id: string;
    current_team_id: string;
  }[] = [];
  for (let y = 0; y < rules.pickYears + 1; y++) {
    const year = season + y;
    for (let round = 1; round <= rules.rookieRounds; round++) {
      for (const team of teams ?? []) {
        if (have.has(`${year}:${round}:${team.id}`)) continue;
        rows.push({
          league_id: leagueId,
          season: year,
          round,
          original_team_id: team.id,
          current_team_id: team.id,
        });
      }
    }
  }
  for (let i = 0; i < rows.length; i += 500) {
    await db.from("dynasty_pick_assets").insert(rows.slice(i, i + 500));
  }
  return { created: rows.length };
}

export interface PickAsset {
  id: string;
  season: number;
  round: number;
  slot: number | null;
  overallPick: number | null;
  originalTeamId: string;
  currentTeamId: string;
  used: boolean;
  traded: boolean;
  value: number;
  low: number;
  high: number;
}

export async function listPickAssets(leagueId: string): Promise<PickAsset[]> {
  const db = await admin();
  const { season } = await leagueMeta(leagueId);
  const { data } = await db
    .from("dynasty_pick_assets")
    .select("id, season, round, slot, overall_pick, original_team_id, current_team_id, used_player_id, voided")
    .eq("league_id", leagueId)
    .eq("voided", false)
    .order("season")
    .order("round")
    .order("slot", { nullsFirst: false });

  const { data: teams } = await db.from("teams_v2").select("id").eq("league_id", leagueId);
  const teamCount = Math.max(1, (teams ?? []).length);

  return (data ?? []).map((p) => {
    const slotPct = p.slot ? (p.slot - 1) / Math.max(1, teamCount - 1) : null;
    const out = Math.max(0, p.season - season);
    const range = pickRange(p.round, slotPct, out);
    return {
      id: p.id,
      season: p.season,
      round: p.round,
      slot: p.slot,
      overallPick: p.overall_pick,
      originalTeamId: p.original_team_id,
      currentTeamId: p.current_team_id,
      used: Boolean(p.used_player_id),
      traded: p.original_team_id !== p.current_team_id,
      value: range.mid,
      low: range.low,
      high: range.high,
    };
  });
}

/** Commissioner override — hand a pick to another team. */
export async function assignPick(leagueId: string, pickId: string, toTeamId: string) {
  const db = await admin();
  const { data: pick } = await db
    .from("dynasty_pick_assets")
    .select("id, current_team_id, lineage")
    .eq("league_id", leagueId)
    .eq("id", pickId)
    .maybeSingle();
  if (!pick) throw new Error("That pick no longer exists.");
  const lineage = Array.isArray(pick.lineage) ? pick.lineage : [];
  await db
    .from("dynasty_pick_assets")
    .update({
      current_team_id: toTeamId,
      lineage: [...lineage, { from: pick.current_team_id, to: toTeamId, at: new Date().toISOString() }] as never,
    })
    .eq("id", pickId);
  return { ok: true };
}

/* ---------------- Rookie draft order ---------------- */

function shuffleWeighted(entries: { teamId: string; weight: number }[]) {
  const pool = [...entries];
  const out: string[] = [];
  while (pool.length) {
    const total = pool.reduce((n, e) => n + e.weight, 0);
    let roll = Math.random() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i]!.weight;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    out.push(pool.splice(idx, 1)[0]!.teamId);
  }
  return out;
}

/**
 * Work out the rookie draft order for a season and bind every pick asset to a
 * real slot. Order rules come from league settings; a lottery only reshuffles
 * the teams that missed the playoffs.
 */
export async function setRookieOrder(leagueId: string, opts?: { manualOrder?: string[] }) {
  const db = await admin();
  const { rules, season } = await assertDynasty(leagueId);
  const { getStandings } = await import("./lineup.server");
  const { standings } = await getStandings(leagueId);
  const { data: settingsRow } = await db
    .from("league_settings")
    .select("schedule_json")
    .eq("league_id", leagueId)
    .maybeSingle();
  const playoffTeams = Number((settingsRow?.schedule_json as { playoff_teams?: number } | null)?.playoff_teams ?? 6);

  // Worst record picks first.
  const { data: expansion } = await db
    .from("league_expansions")
    .select("new_team_ids, rookie_entry")
    .eq("league_id", leagueId)
    .eq("season", season)
    .eq("status", "complete")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const expansionIds: string[] = expansion?.new_team_ids ?? [];
  const { insertExpansionTeams } = await import("./expansion");
  const worstFirst = insertExpansionTeams(
    [...standings].reverse().map((t) => t.id),
    expansionIds,
    playoffTeams,
    (expansion?.rookie_entry as "lottery" | "reverse") ?? "lottery",
  );
  let order = worstFirst;
  let lottery: unknown = null;

  if (rules.orderRule === "manual" && opts?.manualOrder?.length) {
    order = opts.manualOrder;
  } else if (rules.orderRule === "lottery") {
    const missed = worstFirst.slice(0, Math.max(0, worstFirst.length - playoffTeams));
    const made = worstFirst.slice(missed.length);
    const others = missed.filter((id) => !expansionIds.includes(id));
    const weighted = missed.map((teamId) => {
      // Expansion teams share the worst team's top odds.
      const i = expansionIds.includes(teamId) ? 0 : others.indexOf(teamId);
      return { teamId, weight: 1 + (others.length - 1 - i) * ((rules.lotteryWeight - 1) / Math.max(1, others.length - 1)) };
    });
    const drawn = shuffleWeighted(weighted);
    order = [...drawn, ...made];
    lottery = { entered: weighted, result: drawn, drawnAt: new Date().toISOString() };
  } else if (rules.orderRule === "toilet_bowl") {
    // Consolation result: same as reverse standings until a bracket exists.
    order = worstFirst;
  }

  const teamCount = order.length;
  for (let round = 1; round <= rules.rookieRounds; round++) {
    for (let i = 0; i < teamCount; i++) {
      const originalTeamId = order[i]!;
      await db
        .from("dynasty_pick_assets")
        .update({ slot: i + 1, overall_pick: (round - 1) * teamCount + i + 1 })
        .eq("league_id", leagueId)
        .eq("season", season)
        .eq("round", round)
        .eq("original_team_id", originalTeamId);
    }
  }

  await db.from("dynasty_seasons").upsert(
    {
      league_id: leagueId,
      season,
      stage: "order_set",
      lottery_json: lottery as never,
      order_json: order as never,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,season" },
  );

  return { order, lottery };
}

/* ---------------- Rookie draft ---------------- */

/** Only unrostered players from this year's rookie class are draftable. */
export async function rookieBoard(leagueId: string, season: number, limit = 400) {
  const db = await admin();
  const [{ data: rookies }, { data: taken }] = await Promise.all([
    db.from("rookie_class").select("player_id, name, position, nfl_team, class_rank, tier").eq("season", season).order("class_rank"),
    db.from("roster_spots").select("player_id").eq("league_id", leagueId),
  ]);
  const gone = new Set((taken ?? []).map((r) => r.player_id));
  const open = (rookies ?? []).filter((r) => !gone.has(r.player_id)).slice(0, limit);

  const { data: players } = open.length
    ? await db.from("nfl_players").select("id, injury_status, headshot_url").in("id", open.map((r) => r.player_id))
    : { data: [] as { id: string; injury_status: string | null; headshot_url: string | null }[] };
  const extra = new Map((players ?? []).map((p) => [p.id, p]));

  return open.map((r) => ({
    id: r.player_id,
    name: r.name ?? "Rookie",
    position: r.position ?? "",
    nflTeam: r.nfl_team ?? "",
    injury: extra.get(r.player_id)?.injury_status ?? "",
    headshot: extra.get(r.player_id)?.headshot_url ?? null,
    rank: r.class_rank ?? 9999,
    tier: r.tier ?? "",
  }));
}

/**
 * Start the yearly rookie draft. Order comes straight from the pick assets, so
 * every traded pick lands with whoever owns it now. Rosters are untouched.
 */
export async function startRookieDraft(leagueId: string, secondsPerPick?: number) {
  const db = await admin();
  const { rules, season } = await assertDynasty(leagueId);
  const stage = await getSeasonStage(leagueId);
  if (stage === "in_season") throw new Error("Finish the season and roll the league over first.");

  await refreshRookieClass(season);
  const picks = (await listPickAssets(leagueId)).filter((p) => p.season === season && !p.used && p.slot !== null);
  if (picks.length === 0) throw new Error("Set the rookie draft order before starting.");
  picks.sort((a, b) => a.round - b.round || (a.slot ?? 0) - (b.slot ?? 0));

  await db.from("drafts").delete().eq("league_id", leagueId);
  const seconds = secondsPerPick ?? rules.rookieSecondsPerPick;

  const { data: draft } = await db
    .from("drafts")
    .insert({
      league_id: leagueId,
      type: "linear",
      kind: "rookie",
      season,
      status: "live",
      rounds: rules.rookieRounds,
      seconds_per_pick: seconds,
      current_overall_pick: 1,
      current_team_id: picks[0]!.currentTeamId,
      pick_expires_at: new Date(Date.now() + seconds * 1000).toISOString(),
      started_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (!draft) throw new Error("Could not start the rookie draft.");

  const rows = picks.map((p, i) => ({
    draft_id: draft.id,
    league_id: leagueId,
    round: p.round,
    pick_in_round: p.slot!,
    overall_pick: i + 1,
    team_id: p.currentTeamId,
  }));
  for (let i = 0; i < rows.length; i += 500) await db.from("draft_picks_v2").insert(rows.slice(i, i + 500));

  await db.from("leagues").update({ status: "drafting" }).eq("id", leagueId);
  await setSeasonStage(leagueId, "rookie_draft");
  return draft;
}

/* ---------------- Offseason rollover ---------------- */

export async function getSeasonStage(leagueId: string): Promise<OffseasonStage> {
  const db = await admin();
  const { season } = await leagueMeta(leagueId);
  const { data } = await db
    .from("dynasty_seasons")
    .select("stage")
    .eq("league_id", leagueId)
    .eq("season", season)
    .maybeSingle();
  return (data?.stage as OffseasonStage) ?? "in_season";
}

export async function setSeasonStage(leagueId: string, stage: OffseasonStage) {
  const db = await admin();
  const { season } = await leagueMeta(leagueId);
  await db.from("dynasty_seasons").upsert(
    { league_id: leagueId, season, stage, updated_at: new Date().toISOString() },
    { onConflict: "league_id,season" },
  );
  return { stage };
}

/**
 * Move the league to the next offseason stage, doing that stage's work:
 * rollover ticks contracts and tops up pick assets, order_set runs the order,
 * preseason opens waivers again.
 */
export async function advanceOffseason(leagueId: string) {
  const db = await admin();
  const { rules, season } = await assertDynasty(leagueId);
  const current = await getSeasonStage(leagueId);
  const next = STAGE_ORDER[Math.min(STAGE_ORDER.length - 1, STAGE_ORDER.indexOf(current) + 1)]!;

  if (next === "rollover") {
    // Rosters already persist; tick contracts down and refresh the pick window.
    if (rules.contractsEnabled) {
      const { data: contracts } = await db
        .from("player_contracts")
        .select("id, years_remaining")
        .eq("league_id", leagueId)
        .eq("status", "active");
      for (const c of contracts ?? []) {
        const years = Math.max(0, c.years_remaining - 1);
        await db
          .from("player_contracts")
          .update({ years_remaining: years, status: years === 0 ? "expiring" : "active" })
          .eq("id", c.id);
      }
    }
    await ensurePickAssets(leagueId);
  }

  if (next === "order_set") await setRookieOrder(leagueId);

  if (next === "preseason") {
    await db.from("leagues").update({ season_year: season + 1, status: "in_season" }).eq("id", leagueId);
    await ensurePickAssets(leagueId);
  }

  await setSeasonStage(leagueId, next);
  return { stage: next };
}

/** Step the league back one stage when the commissioner moved too early. */
export async function rewindOffseason(leagueId: string) {
  const current = await getSeasonStage(leagueId);
  const prev = STAGE_ORDER[Math.max(0, STAGE_ORDER.indexOf(current) - 1)]!;
  return setSeasonStage(leagueId, prev);
}

/* ---------------- Rookie class ---------------- */

/** Pull this year's real NFL rookies from our cached player table. */
export async function refreshRookieClass(season?: number) {
  const db = await admin();
  const year = season ?? new Date().getFullYear();
  const { data: players } = await db
    .from("nfl_players")
    .select("id, full_name, position, nfl_team, years_exp, search_rank, adp_ppr, proj_ppr")
    .eq("is_fantasy", true)
    .eq("years_exp", 0)
    .limit(500);

  const ranked = (players ?? [])
    .filter((p) => ["QB", "RB", "WR", "TE"].includes(p.position ?? ""))
    .sort((a, b) => (a.search_rank ?? 9999) - (b.search_rank ?? 9999));

  const rows = ranked.map((p, i) => ({
    season: year,
    player_id: p.id,
    name: p.full_name,
    position: p.position,
    nfl_team: p.nfl_team,
    class_rank: i + 1,
    tier: i < 4 ? "Elite" : i < 12 ? "Round 1" : i < 24 ? "Round 2" : i < 40 ? "Round 3" : "Depth",
    source: "auto",
    updated_at: new Date().toISOString(),
  }));

  for (let i = 0; i < rows.length; i += 200) {
    await db.from("rookie_class").upsert(rows.slice(i, i + 200), { onConflict: "season,player_id" });
  }
  return { saved: rows.length, season: year };
}

export async function getRookieClass(season: number) {
  const db = await admin();
  const { data } = await db
    .from("rookie_class")
    .select("player_id, name, position, nfl_team, class_rank, tier, notes")
    .eq("season", season)
    .order("class_rank");
  return data ?? [];
}

/* ---------------- Dynasty values ---------------- */

const DYNASTY_URL = (sf: boolean) =>
  `https://api.fantasycalc.com/values/current?isDynasty=true&numQbs=${sf ? 2 : 1}&numTeams=12&ppr=1`;

export async function refreshDynastyValues() {
  const db = await admin();
  const { matchKey } = await import("./player-value.server");
  try {
    const [oneQb, superflex] = await Promise.all([
      fetch(DYNASTY_URL(false), { headers: { accept: "application/json" } }),
      fetch(DYNASTY_URL(true), { headers: { accept: "application/json" } }),
    ]);
    if (!oneQb.ok) return { saved: 0, error: `value feed responded ${oneQb.status}` };

    type Row = { value?: number; player?: { name?: string; position?: string; sleeperId?: string } };
    const base = (await oneQb.json()) as Row[];
    const sf = superflex.ok ? ((await superflex.json()) as Row[]) : [];
    const sfByKey = new Map(
      sf.filter((r) => r.player?.name).map((r) => [matchKey(r.player!.name!, r.player!.position ?? ""), Number(r.value ?? 0)]),
    );

    // The data API returns at most 1,000 rows per call, so page through.
    const known: { id: string; full_name: string; position: string | null; age: number | null; external_id: string | null }[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data: page } = await db
        .from("nfl_players")
        .select("id, full_name, position, age, external_id")
        .eq("is_fantasy", true)
        .in("position", ["QB", "RB", "WR", "TE"])
        .range(from, from + 999);
      known.push(...((page ?? []) as typeof known));
      if (!page || page.length < 1000) break;
    }
    const byKey = new Map(
      known.map((p) => [matchKey(p.full_name, p.position ?? ""), p]),
    );

    const bySleeper = new Map(known.filter((p) => p.external_id).map((p) => [String(p.external_id), p]));
    const rows = base
      .filter((r) => r.player?.name)
      .map((r) => {
        const key = matchKey(r.player!.name!, r.player!.position ?? "");
        const player = (r.player!.sleeperId && bySleeper.get(String(r.player!.sleeperId))) || byKey.get(key);
        if (!player) return null;
        return {
          player_id: player.id,
          value: Number(r.value ?? 0),
          sf_value: sfByKey.get(key) ?? Number(r.value ?? 0),
          age: player.age ?? null,
          position: player.position,
          name: player.full_name,
          updated_at: new Date().toISOString(),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    for (let i = 0; i < rows.length; i += 500) {
      await db.from("dynasty_values").upsert(rows.slice(i, i + 500), { onConflict: "player_id" });
    }
    return { saved: rows.length };
  } catch (err) {
    return { saved: 0, error: err instanceof Error ? err.message : "value fetch failed" };
  }
}

export async function dynastyValueMap() {
  const db = await admin();
  const { data } = await db.from("dynasty_values").select("player_id, value, sf_value, age, position, name").limit(3000);
  const out = new Map<string, { value: number; sf: number; age: number | null; position: string | null; name: string | null }>();
  for (const r of data ?? []) {
    out.set(r.player_id, { value: Number(r.value), sf: Number(r.sf_value), age: r.age, position: r.position, name: r.name });
  }
  return out;
}

/* ---------------- Team asset profiles ---------------- */

export interface TeamAssets {
  teamId: string;
  name: string;
  abbr: string;
  logoUrl: string | null;
  playerValue: number;
  pickValue: number;
  totalValue: number;
  avgAge: number | null;
  youngValuePct: number;
  window: string;
  windowScore: number;
  pickCount: number;
  firsts: number;
}

/**
 * The heart of every dynasty screen: what each team owns right now, how old it
 * is, and whether it should be buying or selling.
 */
export async function teamAssetProfiles(leagueId: string): Promise<TeamAssets[]> {
  const db = await admin();
  const { rules } = await leagueMeta(leagueId);
  const superflex = await usesSuperflex(leagueId);

  const [{ data: teams }, { data: roster }, picks, values] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, logo_url").eq("league_id", leagueId).order("draft_slot"),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
    listPickAssets(leagueId),
    dynastyValueMap(),
  ]);

  const out: TeamAssets[] = [];
  for (const team of teams ?? []) {
    const mine = (roster ?? []).filter((r) => r.team_id === team.id);
    let playerValue = 0;
    let ageWeight = 0;
    let ageTotal = 0;
    let youngValue = 0;
    for (const spot of mine) {
      const v = values.get(spot.player_id);
      if (!v) continue;
      const value = superflex ? v.sf : v.value;
      playerValue += value;
      if (v.age) {
        ageTotal += v.age * value;
        ageWeight += value;
      }
      youngValue += value * ageFactor(v.position ?? "WR", v.age);
    }
    const myPicks = picks.filter((p) => p.currentTeamId === team.id && !p.used);
    const pickTotal = myPicks.reduce((n, p) => n + p.value, 0);
    out.push({
      teamId: team.id,
      name: team.name,
      abbr: team.abbr,
      logoUrl: team.logo_url,
      playerValue: Math.round(playerValue),
      pickValue: Math.round(pickTotal),
      totalValue: Math.round(playerValue + pickTotal),
      avgAge: ageWeight > 0 ? Math.round((ageTotal / ageWeight) * 10) / 10 : null,
      youngValuePct: playerValue > 0 ? Math.round((youngValue / playerValue) * 100) : 0,
      window: "compete",
      windowScore: 0,
      pickCount: myPicks.length,
      firsts: myPicks.filter((p) => p.round === 1).length,
    });
  }

  // Scale each input against the league before reading a window.
  const maxPlayer = Math.max(1, ...out.map((t) => t.playerValue));
  const maxPick = Math.max(1, ...out.map((t) => t.pickValue));
  for (const t of out) {
    const strength = t.playerValue / maxPlayer;
    const youth = t.youngValuePct / 100;
    const capital = t.pickValue / maxPick;
    const read = teamWindow(strength, youth, capital);
    t.window = read.window;
    t.windowScore = read.score;
  }
  void rules;
  return out.sort((a, b) => b.totalValue - a.totalValue);
}

async function usesSuperflex(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("league_settings").select("roster_slots_json").eq("league_id", leagueId).maybeSingle();
  const slots = Array.isArray(data?.roster_slots_json) ? (data!.roster_slots_json as { slot: string; count: number }[]) : [];
  return slots.some((s) => s.slot === "SUPERFLEX" && s.count > 0);
}

/* ---------------- Taxi squad & contracts ---------------- */

async function playerNames(ids: string[]) {
  const out = new Map<string, { name: string; position: string; nflTeam: string }>();
  if (ids.length === 0) return out;
  const db = await admin();
  const { data } = await db.from("nfl_players").select("id, full_name, position, nfl_team").in("id", ids);
  for (const p of data ?? []) {
    out.set(p.id, { name: p.full_name, position: p.position ?? "", nflTeam: p.nfl_team ?? "" });
  }
  return out;
}

export async function setTaxi(leagueId: string, teamId: string, playerId: string, on: boolean) {
  const db = await admin();
  const { rules } = await assertDynasty(leagueId);
  if (!rules.taxiEnabled) throw new Error("Taxi squads are off in this league.");
  if (rules.taxiLocksInSeason) {
    const { data: lg } = await db.from("leagues").select("status").eq("id", leagueId).maybeSingle();
    if (lg?.status === "in_season") throw new Error("Taxi squads are locked during the season.");
  }
  if (!on) {
    await db.from("taxi_spots").delete().eq("league_id", leagueId).eq("player_id", playerId);
    return { on: false };
  }
  const { count } = await db
    .from("taxi_spots")
    .select("id", { count: "exact", head: true })
    .eq("league_id", leagueId)
    .eq("team_id", teamId);
  if ((count ?? 0) >= rules.taxiSize) throw new Error(`Your taxi squad is full (${rules.taxiSize}).`);

  const [{ data: owned }, { data: player }] = await Promise.all([
    db.from("roster_spots").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("player_id", playerId).maybeSingle(),
    db.from("nfl_players").select("years_exp").eq("id", playerId).maybeSingle(),
  ]);
  if (!owned) throw new Error("That player is not on your roster.");
  if ((player?.years_exp ?? 99) >= rules.taxiMaxYears + 1) {
    throw new Error(`Only players in their first ${rules.taxiMaxYears} season(s) can sit on the taxi squad.`);
  }

  await db.from("taxi_spots").insert({ league_id: leagueId, team_id: teamId, player_id: playerId });
  return { on: true };
}

export async function listTaxi(leagueId: string) {
  const db = await admin();
  const { data } = await db
    .from("taxi_spots")
    .select("id, team_id, player_id")
    .eq("league_id", leagueId);
  const names = await playerNames((data ?? []).map((t) => t.player_id));
  return (data ?? []).map((t) => {
    const p = names.get(t.player_id);
    return {
      id: t.id,
      teamId: t.team_id,
      playerId: t.player_id,
      name: p?.name ?? "Player",
      position: p?.position ?? "",
      nflTeam: p?.nflTeam ?? "",
    };
  });
}

export async function saveContract(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  years: number;
  salary: number;
}) {
  const db = await admin();
  const { rules, season } = await assertDynasty(opts.leagueId);
  if (!rules.contractsEnabled) throw new Error("Contracts are off in this league.");
  const years = Math.min(rules.maxContractYears, Math.max(1, Math.floor(opts.years) || 1));
  const salary = Math.max(0, Math.round(Number(opts.salary) || 0));

  const { data: used } = await db
    .from("player_contracts")
    .select("salary, player_id")
    .eq("league_id", opts.leagueId)
    .eq("team_id", opts.teamId)
    .eq("status", "active");
  const spend = (used ?? [])
    .filter((c) => c.player_id !== opts.playerId)
    .reduce((n, c) => n + Number(c.salary), 0);
  if (rules.capTotal > 0 && spend + salary > rules.capTotal) {
    throw new Error(`That puts you ${spend + salary - rules.capTotal} over the cap.`);
  }

  await db.from("player_contracts").upsert(
    {
      league_id: opts.leagueId,
      team_id: opts.teamId,
      player_id: opts.playerId,
      years_remaining: years,
      salary,
      signed_season: season,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "league_id,player_id" },
  );
  return { ok: true };
}

export async function releaseContract(leagueId: string, playerId: string) {
  const db = await admin();
  const { rules } = await assertDynasty(leagueId);
  const { data: contract } = await db
    .from("player_contracts")
    .select("id, salary, years_remaining")
    .eq("league_id", leagueId)
    .eq("player_id", playerId)
    .maybeSingle();
  if (!contract) return { dead: 0 };
  const dead = Math.round((Number(contract.salary) * contract.years_remaining * rules.deadCapPct) / 100);
  await db.from("player_contracts").update({ status: "released", dead_cap: dead, years_remaining: 0 }).eq("id", contract.id);
  return { dead };
}

export async function listContracts(leagueId: string) {
  const db = await admin();
  const { data } = await db
    .from("player_contracts")
    .select("id, team_id, player_id, years_remaining, salary, dead_cap, status")
    .eq("league_id", leagueId);
  const names = await playerNames((data ?? []).map((c) => c.player_id));
  return (data ?? []).map((c) => {
    const p = names.get(c.player_id);
    return {
      id: c.id,
      teamId: c.team_id,
      playerId: c.player_id,
      years: c.years_remaining,
      salary: Number(c.salary),
      deadCap: Number(c.dead_cap),
      status: c.status,
      name: p?.name ?? "Player",
      position: p?.position ?? "",
    };
  });
}

/* ---------------- Overview for the hub ---------------- */

export async function dynastyOverview(leagueId: string, userId: string) {
  const db = await admin();
  const { format, rules, season } = await leagueMeta(leagueId);
  if (!isDynastyFormat(format)) return { format, rules, season, enabled: false as const };
  // Older leagues may have no future picks yet; create any missing ones.
  await ensurePickAssets(leagueId).catch(() => null);

  const [{ data: myTeam }, stage, picks, profiles, taxi, contracts] = await Promise.all([
    (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name").then((t) => ({ data: t })),
    getSeasonStage(leagueId),
    listPickAssets(leagueId),
    teamAssetProfiles(leagueId),
    listTaxi(leagueId),
    rules.contractsEnabled ? listContracts(leagueId) : Promise.resolve([]),
  ]);

  return {
    enabled: true as const,
    format,
    rules,
    season,
    stage,
    myTeamId: myTeam?.id ?? null,
    picks,
    profiles,
    taxi,
    contracts,
  };
}

/** Pick value chart used on the assets screen. */
export function pickChart(rounds: number, teamCount: number, seasonsOut: number) {
  const out: { round: number; slot: number; value: number }[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (let slot = 1; slot <= teamCount; slot++) {
      out.push({ round, slot, value: pickValue(round, (slot - 1) / Math.max(1, teamCount - 1), seasonsOut) });
    }
  }
  return out;
}

export type { DynastyRules, LeagueFormat };
