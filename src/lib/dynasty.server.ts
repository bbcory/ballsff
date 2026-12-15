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
  lotteryWeights,
  nextDraftClass,
  openPickSeasons,
  pickValue,
  rookieOrderBasis,
  teamWindow,
  windowPlans,
  type DynastyRules,
  type LeagueFormat,
  type OffseasonStage,
  type PlanMove,
  type PlanPlayer,
  type Window,
} from "./dynasty";
import { taxiGrade, type TaxiGrade } from "./taxi-grade";
import { buildClassCurve, curveNote, curveRange, curveValue, parseMarketPick, type ClassCurve, type MarketPick } from "./pick-values";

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
 * Make sure every team owns its own pick in every round of every open rookie
 * draft (openPickSeasons: the next class to be drafted plus the years after
 * it). Safe to call repeatedly — existing picks are untouched, so trades
 * already made survive.
 */
export async function ensurePickAssets(leagueId: string) {
  const db = await admin();
  const { rules, season } = await leagueMeta(leagueId);
  const stage = await getSeasonStage(leagueId);
  const [{ data: teams }, { data: found }] = await Promise.all([
    db.from("teams_v2").select("id").eq("league_id", leagueId),
    db.from("dynasty_pick_assets").select("id, season, round, original_team_id, current_team_id, used_player_id").eq("league_id", leagueId),
  ]);
  let existing = found ?? [];
  const seasons = openPickSeasons(season, stage, rules.pickYears);

  // Leagues made before picks were labelled by rookie class: while a season
  // runs, picks dated with the league's own year are really next spring's
  // draft. Relabel every pick one year later, once (newest year first).
  if (stage === "in_season" && existing.length && existing.every((p) => !p.used_player_id) && Math.min(...existing.map((p) => p.season)) === season) {
    for (const yr of [...new Set(existing.map((p) => p.season))].sort((x, y) => y - x)) {
      await db.from("dynasty_pick_assets").update({ season: yr + 1 }).eq("league_id", leagueId).eq("season", yr);
    }
    existing = existing.map((p) => ({ ...p, season: p.season + 1 }));
    // The old layout kept one extra year; drop it when nobody has traded any of it.
    const extra = existing.filter((p) => p.season > seasons[seasons.length - 1]!);
    if (extra.length && extra.every((p) => p.original_team_id === p.current_team_id)) {
      await db.from("dynasty_pick_assets").delete().in("id", extra.map((p) => p.id));
      existing = existing.filter((p) => !extra.includes(p));
    }
  }
  const have = new Set(existing.map((p) => `${p.season}:${p.round}:${p.original_team_id}`));

  const rows: {
    league_id: string;
    season: number;
    round: number;
    original_team_id: string;
    current_team_id: string;
  }[] = [];
  for (const year of seasons) {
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
  /** Next rookie draft, slot not set yet: likely slot from the original team's standing. */
  projectedSlot?: number | null;
}

/**
 * Likely slot (0–1) for each team's pick in the next rookie draft: last
 * season's saved finish in the offseason, today's standings while a season runs.
 */
// Live projected slots are worked out at most every 10 minutes per league (finished values only).
type SlotGuess = { pct: number; raw: number };
const slotMemo = new Map<string, { at: number; v: Map<string, SlotGuess> }>();

/**
 * Where each team's next-class pick is likely to land (0 = first pick … 1 = last), in season:
 * the league's own rookie-order rule (max potential points, points, record…) on the games
 * played since the league started, trusted more as the season goes; before a single game,
 * a light lean on roster strength (weakest lineup picks earliest). Offseason: the saved order.
 */
async function projectedSlots(leagueId: string, stage: OffseasonStage): Promise<Map<string, SlotGuess>> {
  const out = new Map<string, SlotGuess>();
  if (stage === "preseason" || stage === "rookie_draft") return out;
  if (stage !== "in_season") {
    const basis = (await seasonMeta(leagueId)).basis ?? [];
    basis.forEach((id, i) => { const r = basis.length > 1 ? i / (basis.length - 1) : 0.5; out.set(id, { pct: r, raw: r }); });
    return out;
  }
  const hit = slotMemo.get(leagueId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return new Map(hit.v);
  const { rules } = await leagueMeta(leagueId);
  const [{ getStandings }, { getLeagueSettings }, { regularWeeks }] = await Promise.all([import("./lineup.server"), import("./engine.server"), import("./league-settings")]);
  const [{ standings }, settings] = await Promise.all([getStandings(leagueId), getLeagueSettings(leagueId)]);
  const list = standings as { id: string; wins: number; losses: number; ties: number }[];
  const played = Math.max(0, ...list.map((t) => t.wins + t.losses + t.ties));
  // Weeks this league actually plays (a mid-season startup plays first_week…regular_season_weeks).
  const weeks = Math.max(1, regularWeeks(settings.schedule).length || settings.schedule.regular_season_weeks);
  let worstFirst: string[] = [];
  let sure = 0;
  if (played > 0) {
    const live = await (await import("./rookie-order.server")).computeRookieBases(leagueId).catch(() => null);
    const byRule = live
      ? rules.orderRule === "max_pf" ? live.maxPfBasis
        : rules.orderRule === "points" ? live.pointsBasis
          : rules.orderRule === "toilet_bowl" ? live.toiletBasis
            : live.standingsBasis
      : null;
    worstFirst = byRule?.length ? byRule : [...list].reverse().map((t) => t.id);
    sure = Math.min(1, played / weeks);
  } else {
    const strength = await import("./team-strength.server").then((m) => m.leagueStrength(leagueId)).catch(() => null);
    if (strength?.teams.length) worstFirst = [...strength.teams].sort((a, b) => a.starters - b.starters).map((t) => t.team_id);
    sure = 0.25;
  }
  const n = worstFirst.length;
  worstFirst.forEach((id, i) => {
    if (n < 2) return;
    const raw = i / (n - 1);
    // Value leans on the projection as the season firms up; the shown order is the projection itself.
    out.set(id, { pct: Math.round((0.5 + (raw - 0.5) * sure) * 1000) / 1000, raw });
  });
  slotMemo.set(leagueId, { at: Date.now(), v: new Map(out) });
  return out;
}

/* ---------------- Pick values: market per class, shaped by the class ---------------- */

export const PICK_MARKET_KEY = "pick-market:v1";
const curveMemo = new Map<string, { at: number; v: { curves: Map<number, ClassCurve>; nextClass: number } }>();
let marketAskedAt = 0;

/**
 * A curve for every class a league holds picks in (pick-values.ts). Market pick prices are
 * saved by refreshDynastyValues; the next class is shaped by the newest stored weekly mock's
 * rookie order in the league's format. Football only: daily sports price picks their own way.
 * Never waits on a feed or a mock build; with nothing saved yet it uses the old chart and
 * asks for the market in the background.
 */
export async function pickCurves(leagueId: string, seasons: number[], nextClass: number, teamCount: number) {
  const key = `${leagueId}:${nextClass}:${teamCount}:${[...new Set(seasons)].sort().join(",")}`;
  const hit = curveMemo.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.v;
  const db = await admin();
  const { rules } = await leagueMeta(leagueId);
  const [{ data: lg }, superflex, { data: saved }] = await Promise.all([
    db.from("leagues").select("sport").eq("id", leagueId).maybeSingle(),
    usesSuperflex(leagueId).catch(() => false),
    db.from("lab_cache").select("payload").eq("key", PICK_MARKET_KEY).maybeSingle(),
  ]);
  const football = !lg?.sport || lg.sport === "nfl";
  const market = football ? (((saved?.payload as { picks?: MarketPick[] } | null)?.picks ?? []) as MarketPick[]) : [];
  if (football && !market.length && Date.now() - marketAskedAt > 10 * 60_000) {
    marketAskedAt = Date.now();
    const { runInBackground } = await import("./background.server");
    runInBackground(() => refreshDynastyValues().then(() => undefined, () => undefined));
  }
  let classScores: number[] | null = null;
  if (football && market.length) {
    const edition = await import("./scouting.server").then((m) => m.latestStoredEdition("nfl")).catch(() => null);
    if (edition && edition.year === nextClass) classScores = edition.rookies.map((r) => (superflex ? r.scoreSf : r.score)).filter((x) => x > 0).sort((a, b) => b - a);
  }
  const curves = new Map<number, ClassCurve>();
  for (const season of new Set(seasons)) {
    curves.set(season, buildClassCurve({ season, nextClass, teams: teamCount, rounds: Math.max(1, rules.rookieRounds), superflex, market, classScores: season === nextClass ? classScores : null }));
  }
  const v = { curves, nextClass };
  curveMemo.set(key, { at: Date.now(), v });
  return v;
}

export async function listPickAssets(leagueId: string): Promise<PickAsset[]> {
  const db = await admin();
  const { season } = await leagueMeta(leagueId);
  const stage = await getSeasonStage(leagueId);
  const nextClass = nextDraftClass(season, stage);
  const projected = await projectedSlots(leagueId, stage).catch(() => new Map<string, SlotGuess>());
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
  const { curves } = await pickCurves(leagueId, (data ?? []).map((p) => p.season), nextClass, teamCount);

  return (data ?? []).map((p) => {
    const g = !p.slot && p.season === nextClass ? projected.get(p.original_team_id) ?? null : null;
    const guess = g?.pct ?? null;
    const slotPct = p.slot ? (p.slot - 1) / Math.max(1, teamCount - 1) : null;
    const curve = curves.get(p.season)!;
    const range = curveRange(curve, p.round, slotPct);
    // A projected slot moves the middle of the range, never its ends.
    const mid = guess !== null ? curveValue(curve, p.round, guess) : range.mid;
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
      value: mid,
      low: range.low,
      high: range.high,
      projectedSlot: g ? Math.round(g.raw * (teamCount - 1)) + 1 : null,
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

/** What the offseason start saved about last season, for the rookie order. */
export interface SeasonMeta {
  /** Last season's final order for the draft, first pick first (before any lottery). */
  basis?: string[];
  /** Same, under the consolation rule (older seasons: most playoff-week points). */
  consolationBasis?: string[];
  /** rookie-order.ts orders saved at rollover, first pick first. */
  maxPfBasis?: string[];
  pointsBasis?: string[];
  toiletBasis?: string[];
  /** Teams that made last season's playoffs. */
  playoffIds?: string[];
  /** When the league rolled into this season (ISO) — trades before it belong to the season before. */
  rolledAt?: string;
  entered?: { teamId: string; weight: number }[];
  result?: string[];
  drawnAt?: string;
}

export async function seasonMeta(leagueId: string, season?: number): Promise<SeasonMeta> {
  const db = await admin();
  const yr = season ?? (await leagueMeta(leagueId)).season;
  const { data } = await db.from("dynasty_seasons").select("lottery_json").eq("league_id", leagueId).eq("season", yr).maybeSingle();
  return (data?.lottery_json && typeof data.lottery_json === "object" ? data.lottery_json : {}) as unknown as SeasonMeta;
}

/**
 * Work out the rookie draft order for the class being drafted next and bind
 * every pick of that class to a real slot. In the offseason the order comes
 * from last season's final results (saved when the offseason started, since
 * the standings are cleared); a lottery only reshuffles the teams that missed
 * the playoffs.
 */
export async function setRookieOrder(leagueId: string, opts?: { manualOrder?: string[] }) {
  const db = await admin();
  const { rules, season } = await assertDynasty(leagueId);
  const stage = await getSeasonStage(leagueId);
  const classSeason = nextDraftClass(season, stage);
  const meta = await seasonMeta(leagueId);
  const { data: settingsRow } = await db
    .from("league_settings")
    .select("schedule_json")
    .eq("league_id", leagueId)
    .maybeSingle();
  const playoffTeams = Number((settingsRow?.schedule_json as { playoff_teams?: number } | null)?.playoff_teams ?? 6);

  // Offseason: last season's saved finish. Mid-season (a commissioner peeking
  // ahead): today's standings, worst record first.
  const pick = (m: { maxPfBasis?: string[]; pointsBasis?: string[]; toiletBasis?: string[]; consolationBasis?: string[]; basis?: string[] }) =>
    rules.orderRule === "max_pf" ? m.maxPfBasis
      : rules.orderRule === "points" ? m.pointsBasis
        : rules.orderRule === "toilet_bowl" ? (m.toiletBasis?.length ? m.toiletBasis : m.consolationBasis)
          : m.basis;
  let base = pick(meta)?.length ? pick(meta) : meta.basis;
  let playoffIds = meta.playoffIds ?? [];
  if (!base?.length) {
    // Mid-season look ahead: today's numbers under the league's rule.
    const live = await (await import("./rookie-order.server")).computeRookieBases(leagueId).catch(() => null);
    if (live) {
      playoffIds = live.playoffIds;
      base = pick({ maxPfBasis: live.maxPfBasis, pointsBasis: live.pointsBasis, toiletBasis: live.toiletBasis, basis: live.standingsBasis });
    }
    if (!base?.length) {
      const { getStandings } = await import("./lineup.server");
      const { standings } = await getStandings(leagueId);
      const ids = standings.map((t) => t.id);
      playoffIds = ids.slice(0, playoffTeams);
      base = rookieOrderBasis({ standings: ids, playoffTeamIds: playoffIds });
    }
  }
  const { data: teamRows } = await db.from("teams_v2").select("id").eq("league_id", leagueId);
  const teamIds = new Set((teamRows ?? []).map((t) => t.id));
  base = base.filter((id) => teamIds.has(id));
  // Teams with no finish on record (added since) pick after the non-playoff teams.
  const unranked = [...teamIds].filter((id) => !base!.includes(id));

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
    [...base.filter((id) => !expansionIds.includes(id)), ...unranked.filter((id) => !expansionIds.includes(id))],
    expansionIds,
    playoffTeams,
    (expansion?.rookie_entry as "lottery" | "reverse") ?? "lottery",
  );
  let order = worstFirst;
  let lottery: { entered: { teamId: string; weight: number }[]; result: string[]; drawnAt: string } | null = null;
  if (stage === "rookie_draft") throw new Error("The rookie draft has already started.");
  // Mid-season this is only a look ahead from today's standings — no lottery is drawn.
  const preview = stage === "in_season" || stage === "preseason";

  if (rules.orderRule === "manual" && opts?.manualOrder?.length) {
    const manual = opts.manualOrder.filter((id) => teamIds.has(id));
    order = [...manual, ...worstFirst.filter((id) => !manual.includes(id))];
  } else if (rules.orderRule === "lottery" && !preview) {
    const made = worstFirst.filter((id) => playoffIds.includes(id));
    const missed = worstFirst.filter((id) => !playoffIds.includes(id));
    const others = missed.filter((id) => !expansionIds.includes(id));
    const weights = new Map(lotteryWeights(others, rules.lotteryWeight).map((w) => [w.teamId, w.weight]));
    // Expansion teams share the worst team's top odds.
    const weighted = missed.map((teamId) => ({ teamId, weight: weights.get(teamId) ?? rules.lotteryWeight }));
    const drawn = shuffleWeighted(weighted);
    order = [...drawn, ...made];
    lottery = { entered: weighted, result: drawn, drawnAt: new Date().toISOString() };
  }

  const teamCount = order.length;
  for (let round = 1; round <= rules.rookieRounds; round++) {
    for (let i = 0; i < teamCount; i++) {
      const originalTeamId = order[i]!;
      await db
        .from("dynasty_pick_assets")
        .update({ slot: i + 1, overall_pick: (round - 1) * teamCount + i + 1 })
        .eq("league_id", leagueId)
        .eq("season", classSeason)
        .eq("round", round)
        .eq("original_team_id", originalTeamId)
        .is("used_player_id", null);
    }
  }

  // Keep what the offseason start saved (final order, rollover time) next to the draw.
  const { entered: _e, result: _r, drawnAt: _d, ...kept } = meta;
  await db.from("dynasty_seasons").upsert(
    {
      league_id: leagueId,
      season,
      // Setting the order mid-season is only a preview; the stage moves in the offseason.
      stage: preview ? stage : "order_set",
      lottery_json: { ...kept, ...(lottery ?? {}) } as never,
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
 * every traded pick lands with whoever owns it now. Rosters are untouched, and
 * the draft it replaces (the startup or last year's rookie draft) is saved to
 * History first.
 */
export async function startRookieDraft(leagueId: string, secondsPerPick?: number) {
  const db = await admin();
  const { rules, season } = await assertDynasty(leagueId);
  const stage = await getSeasonStage(leagueId);
  if (stage === "in_season") throw new Error("Finish the season and start the offseason first.");
  if (stage === "preseason") throw new Error("This year's rookie draft is already done.");
  const { data: running } = await db.from("drafts").select("id, kind, season, status").eq("league_id", leagueId).maybeSingle();
  if (running && running.kind === "rookie" && running.season === season && running.status !== "complete") return running as { id: string };

  // Contracts: any expiring player nobody re-signed, tagged or let go walks now (contracts.server).
  await (await import("./contracts.server")).expireUndecided(leagueId).catch(() => null);
  const cls = await refreshRookieClass(season);
  const open = (await listPickAssets(leagueId)).filter((p) => p.season === season && !p.used);
  const picks = open.filter((p) => p.slot !== null);
  if (picks.length === 0) throw new Error("Set the rookie draft order before starting.");
  // Every pick needs its slot: a pick without one used to be left out of the draft without a word.
  if (picks.length < open.length) throw new Error(`${open.length - picks.length} of this draft's ${open.length} picks have no slot yet. Set the rookie draft order again, then start.`);
  // Two picks on one slot would collide when the pick is burned.
  const seen = new Set<string>();
  for (const p of picks) { const k = `${p.round}.${p.slot}`; if (seen.has(k)) throw new Error(`Two picks share slot ${p.round}.${String(p.slot).padStart(2, "0")}. Set the rookie draft order again, then start.`); seen.add(k); }
  if (cls.saved < picks.length) {
    throw new Error(`Only ${cls.saved} rookies are in the player pool so far and the draft has ${picks.length} picks. The class fills in after the NFL draft in late April — try again then.`);
  }
  picks.sort((a, b) => a.round - b.round || (a.slot ?? 0) - (b.slot ?? 0));

  // The draft table holds one draft per league: save the old one before it goes.
  if (running) await (await import("./dynasty-season.server")).archiveDraft(leagueId, running.season ?? season - 1);
  await db.from("drafts").delete().eq("league_id", leagueId);
  const seconds = secondsPerPick ?? rules.rookieSecondsPerPick;
  const { pickDeadline } = await import("./draft-rules");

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
      pick_expires_at: new Date(pickDeadline(Date.now(), seconds)).toISOString(),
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
  const n = await import("./notify.server");
  await n.notifyDraftState({ leagueId, state: "live" }).catch(() => null);
  return draft;
}

/* ---------------- Offseason ---------------- */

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
 *   season → offseason: save the season to History, clear it, move to the new
 *     year (dynasty-season.server startOffseason)
 *   → order set: work out the rookie order
 *   → rookie draft: start it
 *   → preseason: once the rookie draft is over
 *   → season: check roster limits, make the schedule, open the season
 * `force` (test leagues only) skips the "season must be finished" check so an
 * offseason can be rehearsed.
 */
export async function advanceOffseason(leagueId: string, opts?: { force?: boolean }) {
  const db = await admin();
  await assertDynasty(leagueId);
  const current = await getSeasonStage(leagueId);
  const season = await import("./dynasty-season.server");

  if (current === "in_season") {
    await season.startOffseason(leagueId, opts);
    return { stage: "rollover" as OffseasonStage };
  }
  if (current === "rollover") return setSeasonStage(leagueId, "cut_resign");
  if (current === "cut_resign") {
    await setRookieOrder(leagueId);
    return { stage: "order_set" as OffseasonStage };
  }
  if (current === "order_set") {
    await startRookieDraft(leagueId);
    return { stage: "rookie_draft" as OffseasonStage };
  }
  if (current === "rookie_draft") {
    const { data: draft } = await db.from("drafts").select("status, kind").eq("league_id", leagueId).maybeSingle();
    if (draft?.kind === "rookie" && draft.status !== "complete") throw new Error("The rookie draft is still running. It moves to preseason on its own when the last pick is in.");
    await db.from("leagues").update({ status: "complete" }).eq("id", leagueId);
    return setSeasonStage(leagueId, "preseason");
  }
  await season.startSeason(leagueId);
  return { stage: "in_season" as OffseasonStage };
}

/** Step the league back one stage when the commissioner moved too early. */
export async function rewindOffseason(leagueId: string) {
  const current = await getSeasonStage(leagueId);
  if (current === "in_season") throw new Error("The season is running — there's nothing to step back to.");
  if (current === "rollover") throw new Error("Starting the offseason can't be undone: last season is already saved and cleared.");
  if (current === "rookie_draft") {
    const db = await admin();
    const { data: draft } = await db.from("drafts").select("status, kind").eq("league_id", leagueId).maybeSingle();
    if (draft?.kind === "rookie") throw new Error("The rookie draft has started. Pause it from the draft room instead.");
  }
  if (current === "preseason") throw new Error("The rookie draft is done. Start the season when everyone is ready.");
  const prev = STAGE_ORDER[Math.max(0, STAGE_ORDER.indexOf(current) - 1)]!;
  return setSeasonStage(leagueId, prev);
}

/**
 * In a dynasty league the incoming rookie class belongs to the rookie draft.
 * From the end of the season until that draft is over, first-year players
 * can't be picked up off the wire.
 */
export async function assertNotLockedRookie(leagueId: string, playerId: string) {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("league_format, status").eq("id", leagueId).maybeSingle();
  if (league?.league_format !== "dynasty") return;
  const stage = await getSeasonStage(leagueId);
  const offseason = stage === "rollover" || stage === "cut_resign" || stage === "order_set" || stage === "rookie_draft" || (stage === "in_season" && league.status === "complete");
  if (!offseason) return;
  const { data: p } = await db.from("nfl_players").select("years_exp").eq("id", playerId).maybeSingle();
  if (p && (p.years_exp ?? 1) === 0) throw new Error("Rookies can't be added until the rookie draft is over.");
}

/* ---------------- Rookie class ---------------- */

/**
 * Pull this year's real NFL rookies from our cached player table, ranked by
 * the dynasty trade market where it has a value for them (superflex and 1-QB
 * averaged) and by the player feed's own order otherwise.
 */
export async function refreshRookieClass(season?: number) {
  const db = await admin();
  const year = season ?? new Date().getFullYear();
  // "First-year player" in the feed means this NFL season's rookies. Asking for
  // a later class before the feed has moved to that season would relabel this
  // year's rookies as next year's, so nothing is saved until it has.
  const { currentWeek } = await import("./lineup.server");
  const feedSeason = (await currentWeek().catch(() => null))?.season ?? year;
  // The feed's season label can lag the calendar through the spring. Once the NFL draft has
  // happened (rookieClassOpen), build the class anyway; the filters below keep last year's
  // rookies out of it either way.
  const { rookieClassOpen, newRookies } = await import("./rookie-class");
  if (feedSeason < year && !rookieClassOpen(year, new Date())) return { saved: 0, season: year };
  const [{ data: players }, market] = await Promise.all([
    db
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, years_exp, search_rank, adp_ppr, proj_ppr")
      .eq("is_fantasy", true)
      .eq("years_exp", 0)
      .limit(500),
    dynastyValueMap().catch(() => new Map<string, { value: number; sf: number }>()),
  ]);
  // Not a new rookie: anyone in last year's saved class, and anyone with a game in an earlier season.
  const candidates = ((players ?? []) as { id: string; position: string | null }[]).filter((p) => ["QB", "RB", "WR", "TE"].includes(p.position ?? "")).map((p) => p.id);
  const { data: lastClass } = await db.from("rookie_class").select("player_id").eq("season", year - 1).limit(1000);
  const played = new Set<string>();
  for (let i = 0; i < candidates.length; i += 25) {
    const { data: rows } = await db.from("player_stats").select("player_id").eq("season", year - 1).in("player_id", candidates.slice(i, i + 25)).limit(1000);
    for (const r of rows ?? []) played.add(String(r.player_id));
  }
  const fresh = new Set(newRookies(candidates, new Set((lastClass ?? []).map((r) => String(r.player_id))), played));
  const worth = (id: string) => { const m = market.get(id); return m ? (Number(m.value) + Number(m.sf)) / 2 : 0; };

  const ranked = (players ?? [])
    .filter((p) => ["QB", "RB", "WR", "TE"].includes(p.position ?? "") && fresh.has(p.id))
    .sort((a, b) => worth(b.id) - worth(a.id) || (a.search_rank ?? 9999) - (b.search_rank ?? 9999));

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

export interface ScoutRow {
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  age: number | null;
  headshot: string | null;
  injury: string;
  classRank: number;
  /** "RB2" — rank within his position in this class. */
  posRank: string;
  tier: string;
  /** Dynasty trade-market value (superflex value in superflex leagues). */
  market: number | null;
  /** Projected fantasy points per game this season (feed), 0 when none. */
  ppg: number;
  /** Team that has him in this league, null when available. */
  ownerTeamId: string | null;
}

/**
 * Rookie scouting board for a league: the class with market value, age,
 * landing spot, rank within his position and who already has him.
 */
export async function rookieScouting(leagueId: string, season: number): Promise<ScoutRow[]> {
  const db = await admin();
  const [rows, { data: roster }, market, superflex] = await Promise.all([
    getRookieClass(season),
    db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId),
    dynastyValueMap().catch(() => new Map<string, { value: number; sf: number }>()),
    usesSuperflex(leagueId).catch(() => false),
  ]);
  const ids = rows.map((r) => r.player_id);
  const extra = new Map<string, { age: number | null; headshot_url: string | null; injury_status: string | null; proj_ppr: number | null }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("nfl_players").select("id, age, headshot_url, injury_status, proj_ppr").in("id", ids.slice(i, i + 200));
    for (const p of data ?? []) extra.set(p.id, p);
  }
  const owner = new Map((roster ?? []).map((r) => [r.player_id, r.team_id]));
  const seen = new Map<string, number>();
  return rows.map((r, i) => {
    const pos = r.position ?? "";
    seen.set(pos, (seen.get(pos) ?? 0) + 1);
    const m = market.get(r.player_id);
    const x = extra.get(r.player_id);
    return {
      playerId: r.player_id, name: r.name ?? "Rookie", position: pos, nflTeam: r.nfl_team ?? "FA",
      age: x?.age ?? null, headshot: x?.headshot_url ?? null, injury: x?.injury_status ?? "",
      classRank: r.class_rank ?? i + 1, posRank: `${pos}${seen.get(pos)}`, tier: r.tier ?? "",
      market: m ? Math.round(superflex ? m.sf : m.value) : null,
      ppg: Math.round((Number(x?.proj_ppr ?? 0) / 17) * 10) / 10,
      ownerTeamId: owner.get(r.player_id) ?? null,
    };
  });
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
    // The same feed prices rookie picks by class and by early / mid / late: keep them for pick values.
    const sfByName = new Map(sf.filter((r) => r.player?.name).map((r) => [r.player!.name!, Number(r.value ?? 0)]));
    const picks = base
      .filter((r) => r.player?.position === "PICK" && r.player?.name)
      .map((r) => parseMarketPick(r.player!.name!, Number(r.value ?? 0), sfByName.get(r.player!.name!) ?? 0))
      .filter((p): p is MarketPick => p !== null);
    if (picks.length >= 3) {
      await db.from("lab_cache").upsert({ key: PICK_MARKET_KEY, payload: { at: new Date().toISOString(), picks } as never, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
      curveMemo.clear();
    }
    // Daily copy for the weekly dynasty report's risers and fallers (0259; skipped until it exists).
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const hist = rows.map((r) => ({ day, player_id: r.player_id, value: r.value, sf_value: r.sf_value }));
    for (let i = 0; i < hist.length; i += 500) {
      const { error } = await db.from("dynasty_value_history" as never).upsert(hist.slice(i, i + 500) as never, { onConflict: "day,player_id" });
      if (error) break;
    }
    return { saved: rows.length };
  } catch (err) {
    return { saved: 0, error: err instanceof Error ? err.message : "value fetch failed" };
  }
}

export async function dynastyValueMap() {
  const db = await admin();
  // Read in pages: the database returns at most 1,000 rows per request whatever limit is asked for,
  // and there are more valued players than that. One read silently dropped the rest.
  const data: Array<{ player_id: string; value: number; sf_value: number; age: number | null; position: string | null; name: string | null }> = [];
  for (let from = 0; from < 6000; from += 1000) {
    const { data: page } = await db.from("dynasty_values").select("player_id, value, sf_value, age, position, name").order("player_id").range(from, from + 999);
    data.push(...((page ?? []) as typeof data));
    if ((page ?? []).length < 1000) break;
  }
  const out = new Map<string, { value: number; sf: number; age: number | null; position: string | null; name: string | null }>();
  for (const r of data) {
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
  /** Buy / sell plan for the team's window (windowPlans). */
  advice: string;
  sell: PlanMove[];
  buy: PlanMove[];
  /** No manager: up for adoption. */
  open: boolean;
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
    db.from("teams_v2").select("id, name, abbr, logo_url, owner_user_id").eq("league_id", leagueId).order("draft_slot"),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
    listPickAssets(leagueId),
    dynastyValueMap(),
  ]);

  const out: TeamAssets[] = [];
  const planPlayers = new Map<string, PlanPlayer[]>();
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
      advice: "",
      sell: [],
      buy: [],
      open: !team.owner_user_id,
    });
    planPlayers.set(team.id, mine.flatMap((spot) => {
      const v = values.get(spot.player_id);
      return v ? [{ id: spot.player_id, name: v.name ?? "Player", position: v.position ?? "", age: v.age, value: superflex ? v.sf : v.value }] : [];
    }));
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
  const plans = windowPlans(out.map((t) => ({ teamId: t.teamId, window: t.window as Window, players: planPlayers.get(t.teamId) ?? [] })));
  for (const t of out) {
    const plan = plans.get(t.teamId);
    if (plan) Object.assign(t, plan);
  }
  void rules;
  return out.sort((a, b) => b.totalValue - a.totalValue);
}

async function usesSuperflex(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("league_settings").select("roster_slots_json").eq("league_id", leagueId).maybeSingle();
  const slots = Array.isArray(data?.roster_slots_json) ? (data!.roster_slots_json as { slot: string; count: number }[]) : [];
  const { isSuperflexSlots } = await import("./league-settings");
  return isSuperflexSlots(slots);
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

/** Remove players from every taxi squad in the league (they were dropped, traded or moved). */
export async function clearTaxi(leagueId: string, playerIds: string[]) {
  const ids = playerIds.filter(Boolean);
  if (!ids.length) return;
  const db = await admin();
  await db.from("taxi_spots").delete().eq("league_id", leagueId).in("player_id", ids);
  (await import("./lineup.server")).forgetTaxi(leagueId);
}

/**
 * Stash a young player on the taxi squad or promote him back. A stashed player
 * doesn't use a roster spot and can't be in a lineup, so stashing takes him out
 * of this week's lineup (not allowed once he has played as a starter this
 * week), and promoting needs an open roster spot.
 */
export async function setTaxi(leagueId: string, teamId: string, playerId: string, on: boolean, opts: { replacing?: string | undefined } = {}) {
  const db = await admin();
  const { rules, league: lgRow, season: lgSeason } = await assertDynasty(leagueId);
  if (!rules.taxiEnabled) throw new Error("Taxi squads are off in this league.");
  const inSeasonNow = lgRow?.status === "in_season";
  if (rules.taxiLocksInSeason && inSeasonNow) throw new Error("Taxi squads are locked during the season.");
  // The move limit and the no-return rule (taxi-moves.ts): checked before anything changes, saved after it goes through.
  const moves = await import("./taxi-moves.server");
  const asMove = (stash: string[], promote: string[]) => ({ season: lgSeason, teamId, inSeason: inSeasonNow, stash, promote });
  const lineup = await import("./lineup.server");
  const [{ data: roster }, { data: taxiRows }] = await Promise.all([
    db.from("roster_spots").select("player_id").eq("league_id", leagueId).eq("team_id", teamId),
    db.from("taxi_spots").select("id, player_id").eq("league_id", leagueId).eq("team_id", teamId),
  ]);
  const owned = new Set((roster ?? []).map((r) => r.player_id));
  // Rows for players who left the team some other way are dead; clear them so they don't use a taxi spot.
  const dead = (taxiRows ?? []).filter((t) => !owned.has(t.player_id));
  if (dead.length) await db.from("taxi_spots").delete().in("id", dead.map((t) => t.id));
  const taxi = (taxiRows ?? []).filter((t) => owned.has(t.player_id));
  if (!owned.has(playerId)) throw new Error("That player is not on your roster.");

  if (!on) {
    if (taxi.some((t) => t.player_id === playerId)) {
      const { getLeagueSettings } = await import("./engine.server");
      const settings = await getLeagueSettings(leagueId);
      const limit = settings.slots.reduce((sum, s) => sum + s.count, 0);
      const active = owned.size - taxi.length;
      if (active >= limit) throw new Error("Your roster is full — drop or trade someone before promoting him.");
    }
    const promoting = taxi.some((t) => t.player_id === playerId);
    if (promoting) await moves.taxiGate(leagueId, rules, asMove([], [playerId]));
    await db.from("taxi_spots").delete().eq("league_id", leagueId).eq("player_id", playerId);
    lineup.forgetTaxi(leagueId);
    if (promoting) await moves.taxiRecord(leagueId, rules, asMove([], [playerId]));
    await lineup.seatNewPlayers(leagueId, [teamId]).catch(() => null);
    return { on: false };
  }
  if (taxi.some((t) => t.player_id === playerId)) return { on: true };
  // A swap frees the spot of the player being promoted.
  const swapping = Boolean(opts.replacing && taxi.some((t) => t.player_id === opts.replacing));
  if (taxi.length - (swapping ? 1 : 0) >= rules.taxiSize) throw new Error(`Your taxi squad is full (${rules.taxiSize}).`);
  if (rules.taxiDeadlineWeek > 0 && (await getSeasonStage(leagueId)) === "in_season") {
    const { data: lg } = await db.from("leagues").select("status").eq("id", leagueId).maybeSingle();
    const { week: nowWeek } = await lineup.currentWeek();
    if (lg?.status === "in_season" && nowWeek > rules.taxiDeadlineWeek) {
      throw new Error(`The taxi squad deadline was Week ${rules.taxiDeadlineWeek}. You can still promote players, but new ones can't be stashed until the offseason.`);
    }
  }

  const { data: player } = await db.from("nfl_players").select("years_exp").eq("id", playerId).maybeSingle();
  if ((player?.years_exp ?? 99) >= rules.taxiMaxYears + 1) {
    throw new Error(`Only players in their first ${rules.taxiMaxYears} season(s) can sit on the taxi squad.`);
  }
  // He can't be stashed after playing in the starting lineup this week.
  const { season, week } = await lineup.currentWeek();
  const { data: lineups } = await db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("week", week);
  if (lineups?.length) {
    const { data: seat } = await db.from("lineup_slots").select("slot_type").in("lineup_id", lineups.map((l) => l.id)).eq("player_id", playerId).maybeSingle();
    if (seat && seat.slot_type !== "BN" && seat.slot_type !== "IR") {
      const row = (await lineup.rosterWithPoints(leagueId, [teamId], season, week)).get(teamId)?.find((p) => p.id === playerId);
      if (row && (row.gameStatus === "in" || row.gameStatus === "post")) throw new Error("He already played in your lineup this week — stash him after the week ends.");
    }
  }

  const thisMove = asMove([playerId], swapping ? [opts.replacing!] : []);
  await moves.taxiGate(leagueId, rules, thisMove);
  await db.from("taxi_spots").insert({ league_id: leagueId, team_id: teamId, player_id: playerId });
  if (swapping) await db.from("taxi_spots").delete().eq("league_id", leagueId).eq("team_id", teamId).eq("player_id", opts.replacing!);
  lineup.forgetTaxi(leagueId);
  await moves.taxiRecord(leagueId, rules, thisMove);
  await lineup.releaseFromLineups(leagueId, [playerId], teamId);
  // The promoted player takes the freed roster spot on the bench.
  if (swapping) await lineup.seatNewPlayers(leagueId, [teamId]).catch(() => null);
  return { on: true };
}

/**
 * One move: promote a taxi player and stash a rostered player in his place. The roster
 * count doesn't change, so it works with a full roster and a full taxi squad. All the
 * stash rules (experience, deadline, already played this week) still apply.
 */
export async function swapTaxi(leagueId: string, teamId: string, promoteId: string, stashId: string) {
  if (promoteId === stashId) throw new Error("Pick two different players.");
  const db = await admin();
  const { data: row } = await db.from("taxi_spots").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("player_id", promoteId).maybeSingle();
  if (!row) throw new Error("That player isn't on your taxi squad.");
  await setTaxi(leagueId, teamId, stashId, true, { replacing: promoteId });
  return { promoted: promoteId, stashed: stashId };
}

export async function listTaxi(leagueId: string) {
  const db = await admin();
  const [{ data: all }, { data: roster }] = await Promise.all([
    db.from("taxi_spots").select("id, team_id, player_id").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const on = new Set((roster ?? []).map((r) => `${r.team_id}:${r.player_id}`));
  const data = (all ?? []).filter((t) => on.has(`${t.team_id}:${t.player_id}`));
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

/* ---------------- Race to the first pick ---------------- */

/** Everything about the race that only changes when a week finishes. Cached; the live week is added on every read. */
async function raceSettled(leagueId: string, allWeeks: boolean) {
  const { rules } = await leagueMeta(leagueId);
  const [{ computeRookieBases }, { getStandings }] = await Promise.all([import("./rookie-order.server"), import("./lineup.server")]);
  const [bases, { standings }] = await Promise.all([computeRookieBases(leagueId, { statAllWeeks: allWeeks }), getStandings(leagueId)]);
  const byRule = rules.orderRule === "max_pf" ? bases.maxPfBasis : rules.orderRule === "points" ? bases.pointsBasis : rules.orderRule === "toilet_bowl" ? bases.toiletBasis : bases.standingsBasis;
  return {
    rule: rules.orderRule,
    lotteryWeight: rules.lotteryWeight,
    teams: (standings as { id: string; name: string; logo_url: string | null; wins: number; losses: number; ties: number; pointsFor: number }[]).map((t) => ({ id: t.id, name: t.name, logo: t.logo_url ?? null, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor })),
    totals: bases.totals,
    playoffIds: bases.playoffIds,
    order: byRule,
    lastFinal: bases.lastFinal,
    regular: bases.regular,
    playoffWeeks: bases.playoffWeeks,
    seeded: bases.seeded,
    fromWeek: bases.fromWeek,
    // Per team, each finished week's best possible lineup (the breakdown sheet reads these).
    weeks: bases.weeks,
    players: bases.players,
    replacement: bases.replacement,
  };
}

// v6 (Dec 13, 2026): league scoring for best lineups and the "recorded a stat" rule.
/** `all`: the "recorded a stat" rule on every week (race-rule.server.ts), saved apart from the official build. */
const raceKey = (leagueId: string, season: number, week: number, all = false) => `pickrace:v8:${leagueId}:${season}:${week}${all ? ":all" : ""}`;
/** Which build this viewer sees: the official one, or the all-weeks rule (site admin first, then everyone). */
async function raceAll(opts?: { viewerAdmin?: boolean }) {
  const { viewerAllWeeks } = await import("./race-rule.server");
  return viewerAllWeeks(Boolean(opts?.viewerAdmin)).catch(() => false);
}

/**
 * One team's max potential points, week by week (Nov 30, 2026, Cory: "tap something and see
 * their best possible lineup and where the points came from"). Finished weeks come from the
 * saved race build (the same numbers the race uses); the week in progress is this team's best
 * lineup so far from its saved lineup (starters + bench; IR and taxi never count).
 */
export async function pickRaceTeam(leagueId: string, teamId: string, opts?: { viewerAdmin?: boolean }) {
  const all = await raceAll(opts);
  const lineup = await import("./lineup.server");
  const { week, season } = await lineup.leagueNow(leagueId);
  const db = await admin();
  let { data: saved } = await db.from("lab_cache").select("payload").eq("key", raceKey(leagueId, season, week, all)).maybeSingle();
  // Just after the week rolls over, the new build may not be saved yet: use last week's (pickRace does the same).
  if (!saved && week > 1) ({ data: saved } = await db.from("lab_cache").select("payload").eq("key", raceKey(leagueId, season, week - 1, all)).maybeSingle());
  const exact = (saved?.payload ?? null) as (Awaited<ReturnType<typeof raceSettled>> & { weeks?: Record<string, import("./rookie-order").WeekBreakdown[]>; players?: Record<string, { name: string; position: string; team: string }> }) | null;
  const team = exact?.teams.find((t) => t.id === teamId) ?? null;
  const weeks = (exact?.weeks?.[teamId] ?? []).filter((w) => w.week <= (exact?.regular ?? 18));
  const players: Record<string, { name: string; position: string; team: string; headshot?: string | null }> = { ...(exact?.players ?? {}) };

  let current: { week: number; actual: number; best: number; picks: import("./rookie-order").BestPick[]; started: string[]; live: true } | null = null;
  if (exact && week > exact.lastFinal && week <= exact.regular && week >= exact.fromWeek) {
    try {
      const [tw, slots, { bestLineupDetail }] = await Promise.all([lineup.getTeamWeek(leagueId, teamId, week), lineup.leagueSlotDefs(leagueId), import("./rookie-order")]);
      const seats = (tw.slots as Array<{ slot: string; player: { id: string; name: string; position: string; nflTeam: string; headshot?: string | null; points: number; gameStatus: string; stats?: Record<string, number> } | null }>).filter((x) => x.player && x.slot !== "IR" && x.slot !== "TAXI");
      for (const x of seats) players[x.player!.id] = { name: x.player!.name, position: x.player!.position, team: x.player!.nflTeam, headshot: x.player!.headshot ?? null };
      // Nothing to show until a game in the week has started.
      if (!seats.some((x) => x.player!.gameStatus === "in" || x.player!.gameStatus === "post")) throw new Error("not started");
      // Who can't fill a spot is decided exactly as the race decides it (rookie-order cantFill): on bye,
      // ruled out (IR, Out), or game over with no stat. A spot only such players could take gets the
      // week's locked waiver level, the same number the race adds at week's end.
      const { recordedStat, statRuleApplies, cantFill } = await import("./rookie-order");
      const statRule = statRuleApplies(season, week);
      const replacement = await import("./rookie-order.server").then((m) => m.lockedReplacement(leagueId, season, week)).catch(() => undefined);
      const r = bestLineupDetail(seats.map((x) => {
        const p = x.player! as typeof x.player & { projected?: number; injury?: string };
        const seat = { id: p.id, position: p.position.split("/")[0] ?? "", points: Number(p.points) || 0, projected: Number(p.projected) || 0, gameStatus: p.gameStatus, recorded: statRule ? recordedStat(p.stats) : undefined, injury: String(p.injury ?? "") };
        return { id: seat.id, position: seat.position, pts: cantFill(seat) ? undefined : seat.points };
      }), slots, replacement ?? undefined);
      const started = seats.filter((x) => x.slot !== "BN").map((x) => x.player!.id);
      const actual = seats.filter((x) => x.slot !== "BN").reduce((t, x) => t + x.player!.points, 0);
      current = { week, actual: Math.round(actual * 10) / 10, best: Math.max(r.total, Math.round(actual * 10) / 10), picks: r.picks, started, live: true };
    } catch {
      current = null;
    }
  }
  return {
    building: !exact,
    rule: exact?.rule ?? null,
    team: team ? { id: team.id, name: team.name, logo: team.logo } : null,
    totals: exact?.totals?.[teamId] ?? null,
    weeks: [...weeks].sort((a, b) => b.week - a.week),
    current,
    players,
  };
}

/** Builds of the exact numbers under way on this server (key → when it started), so one screen can't start ten. */
const raceBuilds = new Map<string, number>();

/**
 * The race from numbers that are cheap to read: the standings and points scored in finished weeks. Shown only
 * until the exact build exists. Records are exact; max potential points is stood in for by points scored.
 */
async function raceQuick(leagueId: string, rules: DynastyRules, week: number): Promise<Awaited<ReturnType<typeof raceSettled>>> {
  const [{ getStandings, leagueWeeks }, playoffs] = await Promise.all([import("./lineup.server"), import("./playoffs.server")]);
  const [{ standings }, cfg, regular] = await Promise.all([getStandings(leagueId), playoffs.playoffConfig(leagueId), leagueWeeks(leagueId)]);
  const teams = (standings as { id: string; name: string; logo_url: string | null; wins: number; losses: number; ties: number; pointsFor: number }[]).map((t) => ({ id: t.id, name: t.name, logo: t.logo_url ?? null, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor }));
  const ids = teams.map((t) => t.id);
  const playoffIds = ids.slice(0, cfg.teams);
  return {
    rule: rules.orderRule,
    lotteryWeight: rules.lotteryWeight,
    teams,
    totals: Object.fromEntries(teams.map((t) => [t.id, { pf: t.pointsFor, maxPf: t.pointsFor, adjustedPf: t.pointsFor }])),
    playoffIds,
    order: rookieOrderBasis({ standings: ids, playoffTeamIds: playoffIds }),
    lastFinal: Math.max(0, week - 1),
    regular,
    playoffWeeks: cfg.weeks,
    seeded: false,
    fromWeek: 1,
    weeks: {},
    players: {},
    replacement: null,
  };
}

/**
 * Race to the first pick (pick-race.ts) for a football dynasty league: season numbers from finished weeks plus
 * what every roster has done so far this week, so the order is right as of the game on now.
 */
export async function pickRace(leagueId: string, opts?: { viewerAdmin?: boolean }) {
  const all = await raceAll(opts);
  const meta = await leagueMeta(leagueId);
  if (!isDynastyFormat(meta.format)) return { enabled: false as const };
  // Nothing to race for between seasons: the order is already set from last season's finish.
  if ((await getSeasonStage(leagueId).catch(() => "in_season")) !== "in_season") return { enabled: false as const };
  const lineup = await import("./lineup.server");
  const [{ week: nowWeek, season }, { buildPickRace }, raceSettings] = await Promise.all([lineup.leagueNow(leagueId), import("./pick-race"), import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null)]);
  // League median and points wildcards, so the race's live record and playoff field match the standings.
  const standingsRules = { median: Boolean(raceSettings?.schedule.median_game), wildcards: Number(raceSettings?.schedule.points_wildcards ?? 0) || 0 };

  // The exact season numbers (best possible lineup for every team, every week) take a while to add up the first
  // time, so they are never built while someone waits. A saved build is used as is; when there is none (or it is
  // old) it builds after the reply, and until it lands the screen gets the quick version below.
  let week = nowWeek;
  const key = raceKey(leagueId, season, week, all);
  const db0 = await admin();
  const { data: saved } = await db0.from("lab_cache").select("payload, built_at").eq("key", key).maybeSingle();
  const age = saved?.built_at ? Date.now() - new Date(saved.built_at).getTime() : Infinity;
  const exact = (saved?.payload ?? null) as Awaited<ReturnType<typeof raceSettled>> | null;
  if (!exact || age > 3 * 3_600_000) {
    const startedAt = raceBuilds.get(key) ?? 0;
    if (Date.now() - startedAt > 90_000) {
      raceBuilds.set(key, Date.now());
      const work = async () => {
        const built = await raceSettled(leagueId, all);
        await db0.from("lab_cache").upsert({ key, payload: built as never, built_at: new Date().toISOString() }, { onConflict: "key" });
      };
      const { runInBackground } = await import("./background.server");
      if (!runInBackground(() => work().catch(() => raceBuilds.delete(key)))) void work().catch(() => raceBuilds.delete(key));
    }
  }
  // Right after the week rolls over (Tue 12 AM ET) this week's build doesn't exist yet. Rather than the quick
  // points-scored stand-in (which put the wrong team on top for a minute when the season ended), keep showing
  // last week's build with last week as the live week: every game in it is final, so its numbers, waiver-level
  // points included, are exactly what the new build will write (Dec 14, 2026).
  let prior: Awaited<ReturnType<typeof raceSettled>> | null = null;
  if (!exact && week > 1) {
    const { data: prev } = await db0.from("lab_cache").select("payload").eq("key", raceKey(leagueId, season, week - 1, all)).maybeSingle();
    prior = (prev?.payload ?? null) as Awaited<ReturnType<typeof raceSettled>> | null;
    if (prior) week = week - 1;
  }
  const building = !exact && !prior;
  const settled = exact ?? prior ?? (await raceQuick(leagueId, meta.rules, week));

  // Once the regular season is over the order comes from the finished results. A seeded bracket alone
  // does not end it: the last regular-season week must be final too (playoff-timing.ts, Dec 14, 2026).
  const { raceDecided } = await import("./playoff-timing");
  const decided = raceDecided({ week, regular: settled.regular, playoffWeeks: settled.playoffWeeks, seeded: settled.seeded, lastFinal: settled.lastFinal });
  const weekOpen = !decided && week > settled.lastFinal && week >= settled.fromWeek;
  let live: Record<string, { pf: number; best: number; projPf?: number; projBest?: number; left?: number; fill?: number }> | null = null;
  // What each roster is projected at this week before anything is played: today's roster, injuries included.
  const pre: Record<string, { pf: number; best: number }> = {};
  let liveGames: { home: string; away: string }[] = [];
  let liveNow = false;
  let syncedAt: string | null = null;
  if (weekOpen && settled.teams.length) try {
    // The week in progress comes from the league scoreboard's saved copy: the same numbers Scores shows, already
    // kept current by the copy system, and one cheap read here. (Pricing every roster inside this request, on
    // top of the season build, was too much for one call.)
    const [{ sharedCopy }, { boardCopy }] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server")]);
    const board = (await sharedCopy(await boardCopy(leagueId, week))) as unknown as {
      live?: boolean; liveSyncedAt?: string | null;
      teamTotals?: { id: string; actual?: number; best?: number; liveProjected?: number; projected?: number; bestLive?: number; bestPre?: number; yetToPlay?: number; inPlay?: number }[];
      games?: { isPlayoff?: boolean | null; home: { id: string }; away: { id: string } }[];
    };
    liveNow = Boolean(board.live);
    syncedAt = board.liveSyncedAt ?? null;
    live = {};
    for (const t of board.teamTotals ?? []) {
      const pf = Number(t.actual ?? 0);
      const best = Math.max(pf, Number(t.best ?? pf));
      const projPf = Math.max(pf, Number(t.liveProjected ?? pf));
      live[t.id] = { pf, best, projPf, projBest: Math.max(best, projPf, Number(t.bestLive ?? projPf)), left: Number(t.yetToPlay ?? 0) + Number(t.inPlay ?? 0) };
      const prePf = Number(t.projected ?? 0);
      if (prePf > 0) pre[t.id] = { pf: prePf, best: Math.max(prePf, Number(t.bestPre ?? prePf)) };
    }
    liveGames = (board.games ?? []).filter((g) => !g.isPlayoff).map((g) => ({ home: g.home.id, away: g.away.id }));
    // Max potential points: waiver-level points still due this week for spots nobody can fill, for the
    // teams in the race (not the playoff field). Counted by the odds and shown on the row (Dec 14, 2026).
    if (settled.rule === "max_pf") {
      const field = new Set(settled.playoffIds);
      const racers = settled.teams.map((t) => t.id).filter((id) => !field.has(id)).slice(0, 8);
      const fills = await weekFills(leagueId, season, week, racers).catch(() => ({} as Record<string, number>));
      for (const [id, f] of Object.entries(fills)) if (live[id] && f > 0) live[id].fill = f;
    }
  } catch {
    // The live read failed: show the race through the last finished week rather than nothing.
    live = null;
    liveGames = [];
    liveNow = false;
  }

  // Odds: play the rest of the regular season out. Skipped once the order is decided.
  let sim: Record<string, { first: number; top3: number; miss: number; avgPick: number }> | null = null;
  if (!decided && settled.teams.length) try {
    const { simulatePickRace, seedFrom } = await import("./pick-race");
    const db = await admin();
    const { data: ahead } = await db.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", leagueId).gt("week", live ? week : week - 1).lte("week", settled.regular);
    const byWeek = new Map<number, { home: string; away: string }[]>();
    for (const g of ahead ?? []) {
      if (g.is_playoff || settled.playoffWeeks.includes(g.week)) continue;
      (byWeek.get(g.week) ?? byWeek.set(g.week, []).get(g.week)!).push({ home: g.home_team_id, away: g.away_team_id });
    }
    // A roster's expected week from here on: half what it has averaged this season, half what today's roster is
    // projected at (so a team that just lost its quarterback, or just got one back, is judged on who it has now).
    const played = Math.max(1, settled.lastFinal - Math.max(1, settled.fromWeek) + 1);
    const mu: Record<string, { pf: number; best: number }> = {};
    for (const t of settled.teams) {
      const tot = settled.totals[t.id] ?? { pf: t.pointsFor, maxPf: t.pointsFor, adjustedPf: t.pointsFor };
      const avg = { pf: tot.pf / played, best: Math.max(tot.maxPf, tot.pf) / played };
      const now = pre[t.id];
      mu[t.id] = now && avg.pf > 0 ? { pf: (avg.pf + now.pf) / 2, best: (avg.best + now.best) / 2 } : now ?? (avg.pf > 0 ? avg : { pf: 100, best: 115 });
    }
    sim = simulatePickRace({
      rule: settled.rule,
      teams: settled.teams,
      playoffTeams: settled.playoffIds.length,
      totals: settled.totals,
      live,
      liveGames,
      futureWeeks: [...byWeek.keys()].sort((a, b) => a - b).map((w) => byWeek.get(w)!),
      mu,
      lotteryWeight: settled.lotteryWeight,
      playoffRounds: settled.playoffWeeks.length,
      seed: seedFrom(`${leagueId}:${season}:${week}`),
      ...standingsRules,
    });
  } catch {
    sim = null;
  }

  const race = buildPickRace({
    rule: settled.rule,
    teams: settled.teams,
    playoffTeams: settled.playoffIds.length,
    totals: settled.totals,
    live,
    liveGames,
    lotteryWeight: settled.lotteryWeight,
    fixedOrder: decided ? settled.order : null,
    fixedPlayoffIds: decided ? settled.playoffIds : null,
    sim,
    ...standingsRules,
  });
  const { statRuleApplies, startingPositions } = await import("./rookie-order");
  // Only positions the league starts (no kicker or defense list in a league that doesn't play them).
  const positions = startingPositions(await lineup.leagueSlotDefs(leagueId).catch(() => []));
  const rawRep = (settled as { replacement?: Record<string, number> | null }).replacement ?? null;
  const replacement = rawRep && positions.length ? Object.fromEntries(Object.entries(rawRep).filter(([p]) => positions.includes(p))) : rawRep;
  return {
    enabled: true as const, ...race, week, decided, liveNow, syncedAt, building, allWeeks: all, classSeason: nextDraftClass(season, "in_season"),
    // For "How it's decided": waiver-level points per position, and whether the one-stat rule is in force.
    replacement,
    statRule: statRuleApplies(season, week),
    lastFinal: settled.lastFinal,
    fromWeek: settled.fromWeek,
    playoffTeams: settled.playoffIds.length,
  };
}

export interface TaxiBoardPlayer {
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  age: number | null;
  yearsExp: number | null;
  value: number | null;
  grade: TaxiGrade;
  /** This week's game: points, stat line and game state (Nov 29, 2026, Cory). */
  live: { points: number; projected: number; statLine: string; gameStatus: "pre" | "in" | "post" | "bye"; opponent: string; kickoff: string | null; gameLabel: string } | null;
}

/**
 * One team's taxi squad with a Taxi Grade for each player (taxi-grade.ts), and the players on the active roster
 * who could still be stashed, best stash first. Read-only: any league member can look at any team's.
 */
export async function taxiBoard(leagueId: string, teamId: string) {
  const db = await admin();
  const meta = await leagueMeta(leagueId);
  const off = { enabled: false as const, size: 0, maxYears: 0, taxi: [] as TaxiBoardPlayer[], candidates: [] as TaxiBoardPlayer[], closed: null as string | null, movesNote: null as string | null, outOfMoves: false, cantReturn: [] as string[] };
  if (!isDynastyFormat(meta.format) || !meta.rules.taxiEnabled) return off;
  const rules = meta.rules;
  const lineup = await import("./lineup.server");
  const [{ data: roster }, { data: taxiRows }, superflex, now] = await Promise.all([
    db.from("roster_spots").select("player_id, nfl_players(full_name, position, nfl_team, headshot_url, age, years_exp, proj_ppr)").eq("league_id", leagueId).eq("team_id", teamId),
    db.from("taxi_spots").select("player_id").eq("league_id", leagueId).eq("team_id", teamId),
    usesSuperflex(leagueId).catch(() => false),
    lineup.currentWeek().catch(() => ({ week: 0, season: 0 })),
  ]);
  const rows = (roster ?? []).filter((r) => r.nfl_players);
  const ids = rows.map((r) => r.player_id);
  const onTaxi = new Set((taxiRows ?? []).map((t) => t.player_id).filter((id) => ids.includes(id)));

  const [{ data: values }, { data: lineups }, weekRows] = await Promise.all([
    ids.length ? db.from("dynasty_values").select("player_id, value, sf_value").in("player_id", ids) : Promise.resolve({ data: [] as { player_id: string; value: number; sf_value: number }[] }),
    db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("week", now.week),
    // This week's points, stat lines and league projections for the whole roster, taxi included.
    now.week ? lineup.rosterWithPoints(leagueId, [teamId], now.season, now.week).then((m) => m.get(teamId) ?? []).catch(() => []) : Promise.resolve([]),
  ]);
  const weekOf = new Map(weekRows.map((r) => [r.id, r]));
  // Same 0–10,000 scale as rookie picks (dynastyTradeValue), which taxi-grade.ts measures
  // against a mid 1st. Raw market values sit lower on that scale, so every stash graded too
  // low (Nov 29, 2026, Cory: a top-8 rookie WR read as a B-).
  const { toTradePoints } = await import("./trade-scale");
  const market = new Map((values ?? []).map((v) => [v.player_id, toTradePoints(Number(superflex ? v.sf_value : v.value), 10000)]));

  // The bar to start for this team: the weakest current starter in each spot.
  const { data: seats } = lineups?.length ? await db.from("lineup_slots").select("slot_type, player_id").in("lineup_id", lineups.map((l) => l.id)) : { data: [] as { slot_type: string; player_id: string | null }[] };
  // League projection for this week (pre-game, same as My Team); the season-long feed number
  // only when there's none. A starter projected for nothing (out, bye, already cut) is not the
  // bar: every rookie beat a 0 and read "He'd start for you now" (Nov 29, 2026).
  const projOf = new Map(rows.map((r) => [r.player_id, weekOf.get(r.player_id)?.projected ?? Number(r.nfl_players?.proj_ppr ?? 0)]));
  const starters = (seats ?? []).filter((x) => x.player_id && x.slot_type !== "BN" && x.slot_type !== "IR" && x.slot_type !== "TAXI");
  const startBar = (position: string): number | null => {
    const fits = starters
      .filter((x) => lineup.slotAccepts(x.slot_type, position))
      .map((x) => projOf.get(x.player_id as string) ?? 0)
      .filter((v) => v > 1);
    return fits.length ? Math.min(...fits) : null;
  };

  const card = (r: (typeof rows)[number]): TaxiBoardPlayer => {
    const p = r.nfl_players!;
    const value = market.get(r.player_id) ?? null;
    return {
      playerId: r.player_id,
      name: p.full_name ?? "Player",
      position: p.position ?? "",
      nflTeam: p.nfl_team ?? "",
      headshot: p.headshot_url ?? null,
      age: p.age ?? null,
      yearsExp: p.years_exp ?? null,
      value,
      live: (() => {
        const w = weekOf.get(r.player_id);
        if (!w) return null;
        const clock = `${(w.period ?? 1) > 4 ? "OT" : `Q${w.period || 1}`}${w.clock ? ` ${w.clock}` : ""}`;
        const label = w.gameStatus === "bye" ? "Bye" : w.gameStatus === "post" ? `Final${w.gameScore ? ` ${w.gameScore}` : ""}` : w.gameStatus === "in" ? (w.gameScore ? `${w.gameScore} · ${clock}` : clock) : w.opponent ? `${w.opponent}${w.kickoff ? ` · ${new Date(w.kickoff).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}` : ""}` : "";
        return { points: w.points, projected: w.liveProjected ?? w.projected, statLine: w.statLine, gameStatus: w.gameStatus, opponent: w.opponent, kickoff: w.kickoff, gameLabel: label };
      })(),
      grade: taxiGrade({ position: p.position ?? "", age: p.age ?? null, yearsExp: p.years_exp ?? null, value, proj: projOf.get(r.player_id) ?? Number(p.proj_ppr ?? 0), startBar: startBar(p.position ?? ""), taxiMaxYears: rules.taxiMaxYears }),
    };
  };
  const byGrade = (a: TaxiBoardPlayer, b: TaxiBoardPlayer) => b.grade.score - a.grade.score;
  const taxi = rows.filter((r) => onTaxi.has(r.player_id)).map(card).sort(byGrade);
  const candidates = rows
    .filter((r) => !onTaxi.has(r.player_id) && (r.nfl_players?.years_exp ?? 99) <= rules.taxiMaxYears)
    .map(card)
    .sort(byGrade);

  // Why nobody new can be stashed right now (promoting always works). Same rules setTaxi enforces.
  let closed: string | null = null;
  const inSeason = meta.league?.status === "in_season";
  if (rules.taxiLocksInSeason && inSeason) closed = "Taxi squads are locked during the season.";
  else if (rules.taxiDeadlineWeek > 0 && inSeason && now.week > rules.taxiDeadlineWeek && (await getSeasonStage(leagueId).catch(() => "in_season")) === "in_season") {
    closed = `The deadline to stash players was Week ${rules.taxiDeadlineWeek}. You can still promote.`;
  }
  // Move limit and no-return (taxi-moves.ts). Out of moves closes the squad both ways (the
  // screen also turns Promote off); players who already came off this team's taxi are listed
  // so the screens can say why they can't go back.
  const status = await (await import("./taxi-moves.server")).taxiMoveStatus(leagueId, rules, meta.season, teamId, inSeason).catch(() => ({ line: null as string | null, left: null as number | null, blocked: [] as string[] }));
  const outOfMoves = !closed && status.left === 0;
  return {
    enabled: true as const, size: rules.taxiSize, maxYears: rules.taxiMaxYears, taxi, candidates,
    closed: outOfMoves ? status.line : closed,
    /** "2 of 3 taxi moves left this season", or null when there is no limit or the squad is closed. */
    movesNote: closed || outOfMoves ? null : status.line,
    /** True when the team has no in-season taxi moves left: nothing can go on or come off. */
    outOfMoves,
    /** Player ids that came off this team's taxi and can't go back (no-return rule). */
    cantReturn: status.blocked,
  };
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

/**
 * Dynasty HQ's main read. The league-wide part comes from a saved copy (league-copy.server)
 * that is only rebuilt when the league's data changed or it is a few hours old; the signed-in
 * manager's team goes on after. `refreshing` = an older copy was served while a new one builds.
 */
export async function dynastyOverview(leagueId: string, userId: string) {
  const { format, rules, season } = await leagueMeta(leagueId);
  if (!isDynastyFormat(format)) return { format, rules, season, enabled: false as const };
  const { leagueCopy } = await import("./league-copy.server");
  const [{ value, refreshing }, myTeam] = await Promise.all([
    leagueCopy({ key: `dyn-overview:v1:${leagueId}`, leagueId, build: () => dynastyOverviewShared(leagueId) }),
    import("./team-access.server").then((m) => m.myTeamInLeague<{ id: string; name: string }>(leagueId, userId, "id, name")).catch(() => null),
  ]);
  if (!value.enabled) return value;
  return { ...value, myTeamId: myTeam?.id ?? null, refreshing };
}

async function dynastyOverviewShared(leagueId: string) {
  const db = await admin();
  const { format, rules, season } = await leagueMeta(leagueId);
  if (!isDynastyFormat(format)) return { format, rules, season, enabled: false as const };
  // Older leagues may have no future picks yet; create any missing ones.
  await ensurePickAssets(leagueId).catch(() => null);

  const [stage, picks, profiles, taxi, contracts] = await Promise.all([
    getSeasonStage(leagueId),
    listPickAssets(leagueId),
    teamAssetProfiles(leagueId),
    listTaxi(leagueId),
    rules.contractsEnabled ? listContracts(leagueId) : Promise.resolve([]),
  ]);

  const { data: lg } = await db.from("leagues").select("is_test_league, invite_code, name").eq("id", leagueId).maybeSingle();
  // One line per class on how its picks are priced (the memo makes this a second read of the same curves).
  const teamCount = new Set(picks.map((p) => p.originalTeamId)).size || 1;
  const priced = await pickCurves(leagueId, picks.map((p) => p.season), nextDraftClass(season, stage), teamCount).catch(() => null);
  const pickNotes: Record<number, string> = {};
  for (const [year, curve] of priced?.curves ?? []) pickNotes[year] = curveNote(curve);
  return {
    enabled: true as const,
    format,
    rules,
    season,
    /** The rookie class drafted next — the first year of picks on the board. */
    nextClass: nextDraftClass(season, stage),
    isTest: Boolean(lg?.is_test_league),
    inviteCode: (lg?.invite_code as string | null) ?? null,
    leagueName: (lg?.name as string | null) ?? "",
    stage,
    myTeamId: null as string | null,
    picks,
    pickNotes,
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

/**
 * A rookie pick changed hands while this year's rookie draft is running: the draft's own row
 * for that pick follows it, and so does the clock if that pick is up. Without this the old
 * owner kept making the pick. Does nothing when no rookie draft is live or the pick is made.
 */
export async function followTradedPick(leagueId: string, pickId: string, toTeamId: string) {
  const db = await admin();
  const [{ data: asset }, { data: draft }] = await Promise.all([
    db.from("dynasty_pick_assets").select("season, round, slot, used_player_id").eq("id", pickId).maybeSingle(),
    db.from("drafts").select("id, kind, season, status, current_overall_pick").eq("league_id", leagueId).maybeSingle(),
  ]);
  if (!asset || !draft || draft.kind !== "rookie" || draft.status === "complete" || asset.used_player_id || asset.slot == null || asset.season !== draft.season) return;
  const { data: rows } = await db.from("draft_picks_v2").update({ team_id: toTeamId }).eq("draft_id", draft.id).eq("round", asset.round).eq("pick_in_round", asset.slot).is("player_id", null).select("overall_pick");
  if ((rows ?? []).some((r) => r.overall_pick === draft.current_overall_pick)) await db.from("drafts").update({ current_team_id: toTeamId }).eq("id", draft.id);
}


/** Waiver-level points due this week per team (liveWeekEstimate fill), shared for a minute per league. */
const fillMemo = new Map<string, { at: number; value: Promise<Record<string, number>> }>();
function weekFills(leagueId: string, season: number, week: number, teamIds: string[]): Promise<Record<string, number>> {
  const key = `${leagueId}:${season}:${week}:${[...teamIds].sort().join(",")}`;
  const hit = fillMemo.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const value = (async () => {
    const est = await pickRaceDuelTeams(leagueId, season, week, teamIds);
    return Object.fromEntries(Object.entries(est).map(([id, e]) => [id, e.fill]));
  })();
  fillMemo.set(key, { at: Date.now(), value });
  value.catch(() => fillMemo.delete(key));
  return value;
}

/**
 * "Race for the 1.01" card on a matchup: where each team's max-potential week should land,
 * including the waiver-level points that are only added to the season total when the week is
 * final (rookie-order liveWeekEstimate). Read live; nothing is saved.
 */
/** Each team's week estimate (best lineup now, where it lands, waiver-level points due). */
async function pickRaceDuelTeams(leagueId: string, season: number, week: number, teamIds: string[]) {
  const lineup = await import("./lineup.server");
  const [slots, { liveWeekEstimate }, replacement] = await Promise.all([
    lineup.leagueSlotDefs(leagueId),
    import("./rookie-order"),
    // This week's locked waiver-level set, the same one the race counts this week with.
    import("./rookie-order.server").then((m) => m.lockedReplacement(leagueId, season, week)).catch(() => undefined),
  ]);
  const teams: Record<string, import("./rookie-order").LiveWeekEstimate> = {};
  const { recordedStat, statRuleApplies } = await import("./rookie-order");
  const statRule = statRuleApplies(season, week);
  await Promise.all(teamIds.map(async (teamId) => {
    const tw = await lineup.getTeamWeek(leagueId, teamId, week);
    const seats = (tw.slots as Array<{ slot: string; player: { id: string; position: string; points: number; projected: number; gameStatus: string; injury?: string; stats?: Record<string, number> } | null }>).filter((x) => x.player && x.slot !== "IR" && x.slot !== "TAXI");
    teams[teamId] = liveWeekEstimate(seats.map((x) => ({ id: x.player!.id, position: x.player!.position.split("/")[0] ?? "", points: Number(x.player!.points) || 0, projected: Number(x.player!.projected) || 0, gameStatus: x.player!.gameStatus, recorded: statRule ? recordedStat(x.player!.stats) : undefined, injury: String(x.player!.injury ?? "") })), slots, replacement);
  }));
  return teams;
}

export async function pickRaceDuel(leagueId: string, teamIds: string[]) {
  const lineup = await import("./lineup.server");
  const { week, season } = await lineup.leagueNow(leagueId);
  const [teams, replacement] = await Promise.all([
    pickRaceDuelTeams(leagueId, season, week, teamIds.slice(0, 2)),
    import("./rookie-order.server").then((m) => m.lockedReplacement(leagueId, season, week)).catch(() => undefined),
  ]);
  return { week, teams, replacement: replacement ?? null };
}
