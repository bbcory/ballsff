import type { RowGame } from "./player-game";
import { canonicalTeamCode } from "./nfl-team-codes";
import { isUnsigned } from "./projection-selection";
import { FANTASY_SPORTS, isFantasySport, type FantasySport, type ScoringFormat } from "./fantasy-sports";
/**
 * League engine — our database is the only source of truth.
 * Sleeper supplies players/stats only; it never owns league state.
 */
import { clampDynasty, isDynastyFormat } from "./dynasty";
import { autopickChoice, clockForRound, draftCaps, forcedPick, pickDeadline, positionDraftable, requiredPositions, softCaps, starterNeeds } from "./draft-rules";
import { collegeSlots, normalizeCollegeRules } from "./college-fantasy";
import { syncNflPlayers, syncNflState, syncSeasonRanks } from "./sleeper.server";
import {
  DEFAULT_SLOTS,
  SLOT_ORDER,
  minDraftRounds,
  normalizeSettings,
  settingsToRow,
  type LeagueSettings,
} from "./league-settings";
import { cleanDraftTime } from "./draft-schedule";
import { newLeagueYear } from "./season-turn";

export const DEFAULT_ROUNDS = 15;
export const DEFAULT_SECONDS_PER_PICK = 90;

/** Roster caps used to keep autopick and manual picks legal. */
export const POSITION_CAPS: Record<string, number> = { QB: 4, RB: 8, WR: 8, TE: 3, K: 2, DEF: 2 };
export const REQUIRED_POSITIONS = ["K", "DEF"] as const;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function code() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

type DraftRow = import("@/integrations/supabase/types").Database["public"]["Tables"]["drafts"]["Row"];

/** Extra seconds on pick 1 so loading the room never eats into the first clock. */
export const FIRST_PICK_GRACE_S = 10;

/**
 * Build the draft room's player lists now (both are cached for everyone), so the first
 * phone into the room doesn't wait on them. Safe to call any time; never throws.
 */
export async function warmDraftBoards(leagueId: string) {
  await Promise.all([
    import("./draft-ranking.server").then((m) => m.rankedNflDraftPool(leagueId)).catch(() => null),
    import("./draft-board.server").then((m) => m.getRoomBoard(leagueId, 400)).catch(() => null),
  ]);
}

/** Run a write up to 3 times until it reports no error (dropped requests happen mid-draft). */
async function retryWrite(write: () => PromiseLike<{ error: { message: string } | null }>): Promise<void> {
  let last: { message: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await write();
    if (!error) return;
    last = error;
  }
  throw new Error(last?.message ?? "Could not save.");
}

/** Snake order: team index for a given overall pick. */
export function snakeSlot(overall: number, teamCount: number) {
  const round = Math.floor((overall - 1) / teamCount) + 1;
  const inRound = ((overall - 1) % teamCount) + 1;
  const slot = round % 2 === 1 ? inRound : teamCount - inRound + 1;
  return { round, inRound, slot };
}

/**
 * Create a brand-new league owned by the signed-in user. No leagues are ever
 * auto-created — users create one here or join with an invite code.
 * Every rule the owner picked in the wizard is stored with the league.
 */
export async function createLeague(
  userId: string,
  name: string,
  settings: LeagueSettings,
  options?: { teamName?: string; sport?: FantasySport; scoringFormat?: ScoringFormat },
) {
  const db = await admin();
  const requestedSport = options?.sport ?? "nfl";
  if (!isFantasySport(requestedSport) || !FANTASY_SPORTS[requestedSport].available) throw new Error("This fantasy sport is not available yet.");
  const sport: FantasySport = requestedSport;
  // Roto is season-long category standings, so it needs a daily sport like categories does (not college, which scores points).
  const asked = options?.scoringFormat ?? "points";
  const scoringFormat: ScoringFormat = sport !== "nfl" && sport !== "ncaaf" && (asked === "categories" || asked === "roto") ? asked : "points";
  const clean = name.trim().slice(0, 60);
  if (clean.length < 2) throw new Error("Give the league a name.");
  {
    const { hasBlockedName, BLOCKED_NAME_MESSAGE } = await import("./word-filter");
    if (hasBlockedName(clean) || hasBlockedName(options?.teamName ?? "")) throw new Error(BLOCKED_NAME_MESSAGE);
  }
  const safe = sanitizeSettingsForSport(settings, sport);
  const count = safe.teamCount;

  const { data: league, error } = await db
    .from("leagues")
    .insert({
      name: clean,
      slug: `${slug(clean)}-${code().toLowerCase()}`,
      season_year: newLeagueYear(sport),
      status: "setup",
      invite_code: code(),
      created_by: userId,
      is_test_league: false,
      sport,
      scoring_format: scoringFormat,
      league_format: safe.format,
    })
    .select("id")
    .single();
  if (error || !league) throw new Error("Could not create the league.");

  await db.from("league_members").insert({ league_id: league.id, user_id: userId, role: "commissioner", status: "active" });
  const row = settingsToRow(safe);
  if (sport !== "nfl") {
    const def = FANTASY_SPORTS[sport];
    Object.assign(row, {
      roster_slots_json: safe.slots.some((slot) => slot.slot !== "BN" && slot.slot !== "IR" && slot.slot in def.slotEligibility) && safe.slots.every((slot) => slot.slot in def.slotEligibility) ? safe.slots : def.defaultSlots,
      scoring_json: Object.keys(def.defaultPoints).some((k) => k in (safe.scoring as unknown as Record<string, number>)) ? safe.scoring : def.defaultPoints,
      categories_json: scoringFormat !== "points" ? (safe.categories.length ? safe.categories : def.defaultCategories) : [],
    });
  }
  await db.from("league_settings").insert({ league_id: league.id, ...row } as never);

  const ownTeam = options?.teamName?.trim().slice(0, 40);
  const teamRows = Array.from({ length: count }, (_, i) => ({
    league_id: league.id,
    name: i === 0 && ownTeam ? ownTeam : `Team ${i + 1}`,
    abbr: String(i + 1),
    draft_slot: i + 1,
    waiver_priority: i + 1,
    faab_balance: safe.waivers.type === "faab" ? safe.waivers.faab_budget : 0,
    owner_user_id: i === 0 ? userId : null,
  }));
  await db.from("teams_v2").insert(teamRows);
  // Dynasty leagues own future picks from day one so they can be traded.
  if (isDynastyFormat(safe.format)) {
    const { ensurePickAssets } = await import("./dynasty.server");
    await ensurePickAssets(league.id).catch(() => null);
  }
  await db.from("user_preferences").upsert(
    { user_id: userId, last_active_league_id: league.id, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  return { leagueId: league.id };
}

/** Knockout: any size 4–18 (18 is the classic), FAAB waivers, trades only if allowed. */
function applyKnockoutShape(s: LeagueSettings) {
  s.teamCount = Math.min(18, Math.max(4, Math.floor(s.teamCount) || 12));
  s.waivers.type = "faab";
  if (!s.knockout.tradesAllowed) s.trades.deadline_week = 0;
  s.schedule.regular_season_weeks = Math.min(18, Math.max(4, s.knockout.finalWeek));
  s.schedule.playoff_teams = 2;
}

/** Clamp anything a client could send into a legal league configuration. */
export function sanitizeSettings(input: LeagueSettings): LeagueSettings {
  input = { ...input, dynasty: clampDynasty(input.dynasty) };
  const s = normalizeSettings({
    team_count: input.teamCount,
    roster_slots_json: input.slots,
    scoring_json: input.scoring,
    draft_json: input.draft,
    waiver_json: input.waivers,
    trade_json: input.trades,
    schedule_json: input.schedule,
    lock_lineups_at: input.lockLineupsAt,
    week_lock_time: input.weekLockTime,
    projection_source: input.projectionSource,
    categories_json: input.categories,
    dynasty_json: { ...input.dynasty, format: input.format, knockout: input.knockout },
  });
  if (s.format === "knockout") applyKnockoutShape(s);
  else if (s.format === "playoff") s.teamCount = Math.min(10, Math.max(4, Math.floor(s.teamCount) || 8));
  else {
    s.teamCount = Math.min(16, Math.max(4, Math.floor(s.teamCount) || 10));
    if (s.teamCount % 2 === 1) s.teamCount += 1;
  }
  s.slots = s.slots
    .filter((x) => SLOT_ORDER.includes(x.slot))
    .map((x) => ({ slot: x.slot, count: Math.min(12, Math.max(0, Math.floor(x.count) || 0)) }))
    .filter((x) => x.count > 0);
  if (!s.slots.length) s.slots = DEFAULT_SLOTS;
  // Enough rounds to fill every starter and bench spot (IR and taxi don't count).
  s.draft.rounds = Math.min(40, Math.max(minDraftRounds(s.slots), Math.floor(s.draft.rounds) || 15));
  s.draft.seconds_per_pick = Math.min(86_400, Math.max(10, Math.floor(s.draft.seconds_per_pick) || 90));
  s.draft.scheduled_at = cleanDraftTime(s.draft.scheduled_at);
  s.draft.auto_start = Boolean(s.draft.auto_start && s.draft.scheduled_at);
  s.waivers.faab_budget = Math.min(1000, Math.max(0, Math.floor(s.waivers.faab_budget) || 0));
  if (s.waivers.consolation_faab) {
    const c = (v: unknown) => Math.min(1000, Math.max(0, Math.floor(Number(v)) || 0));
    s.waivers.consolation_faab = { winner: c(s.waivers.consolation_faab.winner), runner_up: c(s.waivers.consolation_faab.runner_up) };
  }
  s.trades.review_hours = Math.min(168, Math.max(0, Math.floor(s.trades.review_hours) || 0));
  s.trades.offer_hours = Math.min(336, Math.max(0, Math.floor(Number(s.trades.offer_hours ?? 48)) || 0));
  s.trades.eliminated_trading = s.trades.eliminated_trading === true;
  s.schedule.regular_season_weeks = Math.min(17, Math.max(4, Math.floor(s.schedule.regular_season_weeks) || 14));
  if (s.schedule.first_week != null) s.schedule.first_week = Math.min(s.schedule.regular_season_weeks, Math.max(1, Math.floor(Number(s.schedule.first_week)) || 1));
  s.schedule.playoff_teams = Math.min(s.teamCount, Math.max(2, Math.floor(s.schedule.playoff_teams) || 6));
  s.schedule.rivalry.week = Math.min(s.schedule.regular_season_weeks, Math.max(1, Math.floor(s.schedule.rivalry.week) || 1));
  s.schedule.rivalry.name = s.schedule.rivalry.name.trim().slice(0, 32) || "Rivalry Week";
  if (s.format === "knockout") applyKnockoutShape(s);
  if (s.format === "playoff") applyPlayoffShape(s);
  return s;
}

/** Playoff League (playoff-league.ts): 4–10 teams (odd is fine, top seeds get byes), the bracket over weeks 19–22, no trades. */
function applyPlayoffShape(s: LeagueSettings) {
  s.teamCount = Math.min(10, Math.max(4, Math.floor(s.teamCount) || 8));
  s.schedule.playoff_teams = s.teamCount;
  s.schedule.playoff_weeks = [19, 20, 21, 22];
  s.trades.deadline_week = 0;
}

function sanitizeSettingsForSport(input: LeagueSettings, sport: FantasySport): LeagueSettings {
  if (sport === "nfl") return sanitizeSettings(input);
  // Knockout runs on football and the pro daily sports (college stays redraft/dynasty).
  if (input.format === "knockout" && sport === "ncaaf") input = { ...input, format: "redraft" };
  const def = FANTASY_SPORTS[sport];
  const s = normalizeSettings({
    team_count: input.teamCount,
    roster_slots_json: input.slots,
    scoring_json: input.scoring,
    categories_json: input.categories,
    draft_json: input.draft,
    waiver_json: input.waivers,
    trade_json: input.trades,
    schedule_json: input.schedule,
    lock_lineups_at: input.lockLineupsAt,
    week_lock_time: input.weekLockTime,
    projection_source: input.projectionSource,
    dynasty_json: { ...clampDynasty(input.dynasty), format: input.format, knockout: input.knockout },
    college_json: input.college,
  });
  if (s.format === "knockout") {
    // Knockout: any size 4–18, FAAB waivers, trades only if allowed. The final is the season's last week.
    s.teamCount = Math.min(18, Math.max(4, Math.floor(s.teamCount) || 12));
    s.waivers.type = "faab";
    if (!s.knockout.tradesAllowed) s.trades.deadline_week = 0;
  } else {
    s.teamCount = Math.min(16, Math.max(4, Math.floor(s.teamCount) || 10));
    if (s.teamCount % 2 === 1) s.teamCount += 1;
  }
  s.slots = s.slots
    .filter((x) => x.slot in def.slotEligibility)
    .map((x) => ({ slot: x.slot, count: Math.min(12, Math.max(0, Math.floor(x.count) || 0)) }))
    .filter((x) => x.count > 0);
  if (!s.slots.some((x) => x.slot !== "BN" && x.slot !== "IR")) s.slots = def.defaultSlots;
  if (sport === "ncaaf") {
    // College rosters cap at sixteen; optional starters consume bench spots.
    try { s.slots = collegeSlots(s.slots); } catch { s.slots = def.defaultSlots; }
  }
  s.categories = s.categories.filter((key) => def.categories.some((category) => category.key === key));
  if (!s.categories.length) s.categories = def.defaultCategories;
  s.draft.rounds = Math.min(40, Math.max(minDraftRounds(s.slots), Math.floor(s.draft.rounds) || 12));
  s.draft.seconds_per_pick = Math.min(86_400, Math.max(10, Math.floor(s.draft.seconds_per_pick) || 90));
  s.draft.scheduled_at = cleanDraftTime(s.draft.scheduled_at);
  s.draft.auto_start = false;
  s.trades.review_hours = Math.min(168, Math.max(0, Math.floor(s.trades.review_hours) || 0));
  s.trades.offer_hours = Math.min(336, Math.max(0, Math.floor(Number(s.trades.offer_hours ?? 48)) || 0));
  s.trades.eliminated_trading = s.trades.eliminated_trading === true;
  s.schedule.regular_season_weeks = Math.min(24, Math.max(4, Math.floor(s.schedule.regular_season_weeks) || 19));
  s.schedule.playoff_teams = Math.min(s.teamCount, Math.max(2, Math.floor(s.schedule.playoff_teams) || 6));
  s.schedule.rivalry.week = Math.min(s.schedule.regular_season_weeks, Math.max(1, Math.floor(s.schedule.rivalry.week) || 1));
  s.schedule.rivalry.name = s.schedule.rivalry.name.trim().slice(0, 32) || "Rivalry Week";
  if (sport === "ncaaf") {
    s.slots = collegeSlots(s.slots);
    s.college = normalizeCollegeRules(input.college);
    s.categories = [];
    s.draft.type = "snake";
    s.draft.rounds = s.slots.reduce((n, slot) => n + slot.count, 0);
    s.lockLineupsAt = "nfl_game_start";
    s.weekLockTime = null;
    s.scoring.pass_2pt = 0;
  }
  return s;
}

/** Read the league's full rule set. */
// One draft pick reads league settings several times (rules, board, clock); keep the finished
// answer for a couple of seconds. Only plain finished values are kept, never a lookup still in
// progress: requests never wait on each other's database calls.
const settingsMemo = new Map<string, { at: number; v: LeagueSettings }>();
const SETTINGS_MEMO_MS = 3000;
export function forgetLeagueSettings(leagueId: string) { settingsMemo.delete(leagueId); }

export async function getLeagueSettings(leagueId: string): Promise<LeagueSettings> {
  const hit = settingsMemo.get(leagueId);
  if (hit && Date.now() - hit.at < SETTINGS_MEMO_MS) return structuredClone(hit.v);
  const v = await loadLeagueSettings(leagueId);
  settingsMemo.set(leagueId, { at: Date.now(), v });
  if (settingsMemo.size > 500) settingsMemo.delete(settingsMemo.keys().next().value!);
  return structuredClone(v);
}

async function loadLeagueSettings(leagueId: string) {
  const db = await admin();
  const [{ data }, { data: league }] = await Promise.all([
    db.from("league_settings").select("*").eq("league_id", leagueId).maybeSingle(),
    db.from("leagues").select("sport, scoring_format, league_format").eq("id", leagueId).maybeSingle(),
  ]);
  const settings = normalizeSettings({ ...data, league_format: league?.league_format ?? null });
  const sport = (league?.sport ?? "nfl") as FantasySport;
  if (sport !== "nfl") {
    const def = FANTASY_SPORTS[sport];
    settings.categories = settings.categories.length ? settings.categories : def.defaultCategories;
  }
  return settings;
}

/** Commissioner save. Team count changes add or remove unclaimed teams only. */
export async function saveLeagueSettings(leagueId: string, input: LeagueSettings) {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const sport = (league?.sport ?? "nfl") as FantasySport;
  const safe = sanitizeSettingsForSport(input, sport);
  const before = await getLeagueSettings(leagueId).catch(() => null);
  await db
    .from("league_settings")
    .upsert({ league_id: leagueId, ...settingsToRow(safe), updated_at: new Date().toISOString() }, { onConflict: "league_id" });

  // A new or moved draft time goes out to everyone right away.
  const prevAt = before?.draft.scheduled_at ?? null;
  if ((safe.draft.scheduled_at ?? null) !== prevAt) {
    const n = await import("./notify.server");
    await n.notifyDraftScheduled({ leagueId, at: safe.draft.scheduled_at ?? null, previous: prevAt, autoStart: safe.draft.auto_start }).catch(() => null);
  }

  // Keep the league row's format in step, and open dynasty's pick assets.
  await db.from("leagues").update({ league_format: safe.format }).eq("id", leagueId);
  if (isDynastyFormat(safe.format)) {
    const { ensurePickAssets } = await import("./dynasty.server");
    await ensurePickAssets(leagueId).catch(() => null);
  }

  const { data: teams } = await db
    .from("teams_v2")
    .select("id, owner_user_id, draft_slot")
    .eq("league_id", leagueId)
    .order("draft_slot");
  const current = teams ?? [];
  if (current.length < safe.teamCount) {
    const rows = Array.from({ length: safe.teamCount - current.length }, (_, i) => ({
      league_id: leagueId,
      name: `Team ${current.length + i + 1}`,
      abbr: String(current.length + i + 1),
      draft_slot: current.length + i + 1,
      waiver_priority: current.length + i + 1,
      faab_balance: safe.waivers.type === "faab" ? safe.waivers.faab_budget : 0,
    }));
    await db.from("teams_v2").insert(rows);
  } else if (current.length > safe.teamCount) {
    const removable = current.slice(safe.teamCount).filter((t) => !t.owner_user_id);
    if (removable.length) await db.from("teams_v2").delete().in("id", removable.map((t) => t.id));
  }
  return { settings: safe };
}

/** Join an existing league with its invite code and claim the first open team. */
export async function joinLeagueByCode(userId: string, inviteCode: string) {
  const db = await admin();
  const clean = inviteCode.trim().toUpperCase();
  if (clean.length < 4) throw new Error("Enter the league's invite code.");

  const { data: league } = await db
    .from("leagues")
    .select("id, name")
    .eq("invite_code", clean)
    .maybeSingle();
  if (!league) throw new Error("No league matches that code.");

  const { data: existing } = await db
    .from("league_members")
    .select("id")
    .eq("league_id", league.id)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (existing) return { leagueId: league.id, leagueName: league.name, already: true, openTeams: await openTeamCount(db, league.id) };

  // Someone the commissioner removed needs to be let back in first.
  const { data: removed, error: removedErr } = await (db as any)
    .from("league_removed_members")
    .select("user_id")
    .eq("league_id", league.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!removedErr && removed) throw new Error("The commissioner removed you from this league. Ask them to let you back in.");

  // Clear any old inactive row so the insert below can't silently collide with it.
  await db.from("league_members").delete().eq("league_id", league.id).eq("user_id", userId).neq("status", "active");
  const { error: joinErr } = await db.from("league_members").insert({ league_id: league.id, user_id: userId, role: "member", status: "active" });
  if (joinErr) throw new Error("Couldn't join that league. Try again.");

  // No auto-claim here: the app opens a "Pick your team" step right after joining.
  const openTeams = await openTeamCount(db, league.id);


  await db.from("user_preferences").upsert(
    { user_id: userId, last_active_league_id: league.id, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );

  try {
    const { data: profile } = await db
      .from("profiles")
      .select("display_name")
      .eq("user_id", userId)
      .maybeSingle();
    const n = await import("./notify.server");
    await n
      .notifyMemberJoined({
        leagueId: league.id,
        newUserId: userId,
        newUserName: (profile?.display_name as string) || "A new manager",
      })
      .catch(() => null);
  } catch {
    // Joining never fails because of a notification.
  }

  return { leagueId: league.id, leagueName: league.name, already: false, openTeams };
}

async function openTeamCount(db: Awaited<ReturnType<typeof admin>>, leagueId: string) {
  const { count } = await db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId).is("owner_user_id", null);
  return count ?? 0;
}

/** Site-admin overview of every league on the platform. */
export async function listAllLeaguesAdmin() {
  const db = await admin();
  const [{ data: leagues }, { data: members }, { data: teams }, { data: drafts }] = await Promise.all([
    db.from("leagues").select("id, name, slug, season_year, status, is_test_league, invite_code, created_at").order("created_at"),
    db.from("league_members").select("league_id, role, status").eq("status", "active"),
    db.from("teams_v2").select("league_id"),
    db.from("drafts").select("league_id, status"),
  ]);
  return (leagues ?? []).map((l) => ({
    id: l.id,
    name: l.name,
    season: l.season_year,
    status: l.status,
    isTest: l.is_test_league,
    inviteCode: l.invite_code,
    createdAt: l.created_at,
    memberCount: (members ?? []).filter((m) => m.league_id === l.id).length,
    commishCount: (members ?? []).filter((m) => m.league_id === l.id && m.role !== "member").length,
    teamCount: (teams ?? []).filter((t) => t.league_id === l.id).length,
    draftStatus: (drafts ?? []).find((d) => d.league_id === l.id)?.status ?? null,
  }));
}

/** Read-only detail for one league (site admin). */
export async function getAdminLeagueDetail(leagueId: string) {
  const db = await admin();
  const [{ data: league }, { data: settings }, { data: teams }, { data: members }, { data: draft }, { count: picksMade }] =
    await Promise.all([
      db.from("leagues").select("*").eq("id", leagueId).maybeSingle(),
      db.from("league_settings").select("*").eq("league_id", leagueId).maybeSingle(),
      db.from("teams_v2").select("id, name, abbr, draft_slot, owner_user_id, waiver_priority, faab_balance").eq("league_id", leagueId).order("draft_slot"),
      db.from("league_members").select("user_id, role, status, created_at").eq("league_id", leagueId),
      db.from("drafts").select("id, status, rounds, current_overall_pick, started_at, completed_at").eq("league_id", leagueId).maybeSingle(),
      db.from("draft_picks_v2").select("id", { count: "exact", head: true }).eq("league_id", leagueId).not("player_id", "is", null),
    ]);
  if (!league) throw new Error("League not found.");
  return {
    league,
    settings,
    teams: teams ?? [],
    members: members ?? [],
    draft,
    picksMade: picksMade ?? 0,
  };
}

/** Edit-mode league updates (site admin). Server re-checks the admin role before calling this. */
export async function adminUpdateLeague(leagueId: string, updates: { name?: string; status?: string; is_test_league?: boolean }) {
  const db = await admin();
  const patch: { name?: string; status?: string; is_test_league?: boolean } = {};
  if (updates.name !== undefined) {
    const clean = updates.name.trim().slice(0, 60);
    if (clean.length < 2) throw new Error("Give the league a name.");
    patch.name = clean;
  }
  if (updates.status !== undefined) {
    if (!["setup", "drafting", "in_season", "complete"].includes(updates.status)) throw new Error("Unknown status.");
    patch.status = updates.status;
  }
  if (updates.is_test_league !== undefined) patch.is_test_league = Boolean(updates.is_test_league);
  if (Object.keys(patch).length === 0) return { ok: true };
  const { error } = await db.from("leagues").update(patch).eq("id", leagueId);
  if (error) throw new Error("Could not update the league.");
  return { ok: true };
}

/** Everything a league screen needs in one read. */
export async function getLeagueBundle(leagueId: string, userId: string) {
  const db = await admin();
  const [{ data: league }, { data: settings }, { data: teams }, { data: members }, { data: draft }] = await Promise.all([
    db.from("leagues").select("*").eq("id", leagueId).maybeSingle(),
    db.from("league_settings").select("*").eq("league_id", leagueId).maybeSingle(),
    db.from("teams_v2").select("*").eq("league_id", leagueId).order("draft_slot"),
    db.from("league_members").select("user_id, role, status").eq("league_id", leagueId),
    db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle(),
  ]);

  const me = members?.find((m) => m.user_id === userId);
  const coManaged = await (await import("./team-access.server")).coManagedTeamIds(userId, leagueId);
  return {
    league,
    settings,
    teams: teams ?? [],
    draft,
    role: me?.role ?? null,
    myTeamId: teams?.find((t) => t.owner_user_id === userId)?.id ?? coManaged[0] ?? null,
  };
}

export async function listUserLeagues(userId: string) {
  const db = await admin();
  const { data } = await db
    .from("league_members")
    .select("role, leagues(id, name, slug, is_test_league, status, season_year, invite_code, sport, scoring_format, league_format)")
    .eq("user_id", userId)
    .eq("status", "active");

  const leagueIds = (data ?? []).filter((r) => r.leagues).map((r) => r.leagues!.id);
  const { data: myTeams } = leagueIds.length
    ? await db.from("teams_v2").select("id, name, league_id").in("league_id", leagueIds).in("id", await (await import("./team-access.server")).managedTeamIds(userId))
    : { data: [] as { id: string; name: string; league_id: string }[] };

  return (data ?? [])
    .filter((r) => r.leagues)
    .map((r) => {
      const mine = (myTeams ?? []).find((t) => t.league_id === r.leagues!.id) ?? null;
      return {
        id: r.leagues!.id,
        name: r.leagues!.name,
        isTest: r.leagues!.is_test_league,
        status: r.leagues!.status,
        season: r.leagues!.season_year,
        role: r.role,
        inviteCode: r.leagues!.invite_code,
        sport: (r.leagues!.sport ?? "nfl") as FantasySport,
        scoringFormat: (r.leagues!.scoring_format ?? "points") as ScoringFormat,
        isDynasty: r.leagues!.league_format === "dynasty" || r.leagues!.league_format === "keeper",
        isKnockout: r.leagues!.league_format === "knockout",
        isPlayoff: r.leagues!.league_format === "playoff",
        myTeamId: mine?.id ?? null,
        myTeamName: mine?.name ?? null,
      };
    });
}

/** Every team in a league with its owner, for the commissioner's assignment screen. */
export async function listTeamOwners(leagueId: string) {
  const db = await admin();
  const [{ data: teams }, { data: members }] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, draft_slot, owner_user_id, logo_url, slogan").eq("league_id", leagueId).order("draft_slot"),
    db.from("league_members").select("user_id, role").eq("league_id", leagueId).eq("status", "active").eq("hidden", false),
  ]);
  const userIds = Array.from(
    new Set([...(members ?? []).map((m) => m.user_id), ...(teams ?? []).map((t) => t.owner_user_id).filter(Boolean) as string[]]),
  );
  const { data: profiles } = userIds.length
    ? await db.from("profiles").select("user_id, username, display_name").in("user_id", userIds)
    : { data: [] as { user_id: string; username: string; display_name: string }[] };
  const nameOf = (id: string | null) => {
    if (!id) return null;
    const p = (profiles ?? []).find((x) => x.user_id === id);
    return p?.display_name || p?.username || "Unknown member";
  };
  const usernameOf = (id: string | null) => (id ? (profiles ?? []).find((x) => x.user_id === id)?.username || null : null);

  return {
    teams: (teams ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      abbr: t.abbr,
      slot: t.draft_slot,
      logo_url: t.logo_url,
      slogan: t.slogan,
      ownerId: t.owner_user_id,
      ownerName: nameOf(t.owner_user_id),
      ownerUsername: usernameOf(t.owner_user_id),
    })),
    members: (members ?? []).map((m) => ({
      userId: m.user_id,
      role: m.role,
      name: nameOf(m.user_id) ?? "Member",
    })),
  };
}

/**
 * Put someone in a league and on a team in one step (site admin "Add to
 * league", commissioner "Add back"). Clears an earlier removal, makes the
 * membership active and visible, then gives them the team asked for, or the
 * first open team by draft slot. Someone who already owns a team keeps it.
 */
export async function addMemberToTeam(leagueId: string, userId: string, teamId: string | null = null) {
  const db = await admin();
  const anyDb = db as unknown as import("@supabase/supabase-js").SupabaseClient;
  const { data: league } = await db.from("leagues").select("id, name").eq("id", leagueId).maybeSingle();
  if (!league) throw new Error("That league was not found.");
  await anyDb.from("league_removed_members").delete().eq("league_id", leagueId).eq("user_id", userId);
  const { data: existing } = await db.from("league_members").select("id, role, status").eq("league_id", leagueId).eq("user_id", userId).maybeSingle();
  if (existing) {
    const { error } = await anyDb.from("league_members").update({ status: "active", hidden: false }).eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await db.from("league_members").insert({ league_id: leagueId, user_id: userId, role: "member", status: "active" });
    if (error) throw new Error(error.message);
  }
  const { data: teams } = await db.from("teams_v2").select("id, name, owner_user_id, draft_slot").eq("league_id", leagueId).order("draft_slot");
  const list = (teams ?? []) as Array<{ id: string; name: string; owner_user_id: string | null; draft_slot: number | null }>;
  const owned = list.find((t) => t.owner_user_id === userId);
  if (owned && (!teamId || teamId === owned.id)) return { ok: true, leagueName: league.name, teamName: owned.name, teamId: owned.id, already: true };
  const target = teamId ? list.find((t) => t.id === teamId) : list.find((t) => !t.owner_user_id);
  if (teamId && !target) throw new Error("That team is not in this league.");
  if (target?.owner_user_id && target.owner_user_id !== userId) throw new Error(`${target.name} already has an owner. Pick an open team.`);
  if (!target) return { ok: true, leagueName: league.name, teamName: null, teamId: null, already: false };
  await setTeamOwner(leagueId, target.id, userId);
  await db.from("user_preferences").upsert({ user_id: userId, last_active_league_id: leagueId, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return { ok: true, leagueName: league.name, teamName: target.name, teamId: target.id, already: false };
}

/**
 * Write a league's draft order. teams_v2 has a unique (league_id, draft_slot)
 * index, so writing slots one by one collided with the team already holding
 * that slot and silently left the old order in place. Clear the league's slots
 * first, then write the new ones, and fail loudly if anything is refused.
 */
export async function writeDraftOrder(leagueId: string, teamIds: string[]) {
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id").eq("league_id", leagueId);
  const inLeague = new Set((teams ?? []).map((t) => t.id as string));
  const order = teamIds.filter((id, i) => inLeague.has(id) && teamIds.indexOf(id) === i);
  if (order.length !== inLeague.size) throw new Error("The order has to list every team in the league once.");
  const { error: clearErr } = await db.from("teams_v2").update({ draft_slot: null }).eq("league_id", leagueId);
  if (clearErr) throw new Error(`Couldn't save the order: ${clearErr.message}`);
  for (const [i, id] of order.entries()) {
    const { error } = await db.from("teams_v2").update({ draft_slot: i + 1 }).eq("id", id).eq("league_id", leagueId);
    if (error) throw new Error(`Couldn't save the order: ${error.message}`);
  }
  return { ok: true };
}

/** Commissioner/site-admin: attach, swap or clear a team's owner. */
export async function setTeamOwner(leagueId: string, teamId: string, userId: string | null) {
  const db = await admin();
  const { data: team } = await db.from("teams_v2").select("id, league_id, name").eq("id", teamId).maybeSingle();
  if (!team || team.league_id !== leagueId) throw new Error("That team is not in this league.");

  if (userId) {
    const { data: member } = await db
      .from("league_members")
      .select("id")
      .eq("league_id", leagueId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
    if (!member) throw new Error("That person is not a member of this league yet.");
    // One team per person: release whatever else they hold here.
    await db.from("teams_v2").update({ owner_user_id: null }).eq("league_id", leagueId).eq("owner_user_id", userId);
  }

  await db.from("teams_v2").update({ owner_user_id: userId }).eq("id", teamId);
  await db.from("league_transactions").insert({
    league_id: leagueId,
    kind: "commissioner",
    team_id: teamId,
    summary: userId ? `${team.name} assigned to a new owner` : `${team.name} owner cleared`,
    detail: { teamId, userId },
  });
  return { ok: true };
}

/** Player pool with league availability folded in. */
/**
 * Ten managers opening Players at once used to rebuild the same league-scored
 * board ten times. Keep each answer for 60 s per server instance.
 */
const poolMemo = new Map<string, { at: number; value: Promise<Awaited<ReturnType<typeof buildPlayerPool>>> }>();
const POOL_TTL_MS = 60_000;

export async function getPlayerPool(leagueId: string, opts: { position?: string; search?: string; limit?: number }) {
  const key = `${leagueId}|${opts.position ?? "ALL"}|${opts.search?.trim().toLowerCase() ?? ""}|${opts.limit ?? 500}`;
  const hit = poolMemo.get(key);
  if (hit && Date.now() - hit.at < POOL_TTL_MS) return hit.value;
  const value = buildPlayerPool(leagueId, opts);
  poolMemo.set(key, { at: Date.now(), value });
  value.catch(() => poolMemo.delete(key));
  if (poolMemo.size > 200) {
    for (const [k, v] of poolMemo) if (Date.now() - v.at >= POOL_TTL_MS) poolMemo.delete(k);
  }
  return value;
}

/** Drop a league's cached pickup boards (after adds, drops and claims). */
export function forgetPlayerPool(leagueId: string) {
  for (const k of poolMemo.keys()) if (k.startsWith(`${leagueId}|`)) poolMemo.delete(k);
}

async function buildPlayerPool(leagueId: string, opts: { position?: string; search?: string; limit?: number }) {
  const db = await admin();
  // Keeping the NFL feed fresh never holds up the list: wait at most a moment, then let it
  // finish in the background (a stale feed used to make this screen wait on a full download).
  const { runInBackground } = await import("./background.server");
  const freshen = (async () => {
    const st = await syncNflState().catch(() => null);
    const sy = await syncNflPlayers(false);
    await syncSeasonRanks(st?.season ?? new Date().getFullYear()).catch(() => null);
    return { state: st, sync: sy };
  })();
  runInBackground(() => freshen);
  const quick = await Promise.race([
    freshen.catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 1200)),
  ]);
  const state = quick?.state ?? null;
  const sync = quick?.sync ?? { lastUpdated: null as string | null, error: null as string | null };

  let q = db
    .from("nfl_players")
    .select("id, full_name, position, nfl_team, injury_status, status, headshot_url, ppr_rank, proj_ppr, years_exp")
    .eq("is_fantasy", true)
    .eq("is_active", true)
    .order("proj_ppr", { ascending: false, nullsFirst: false })
    .limit(opts.limit ?? 500);

  if (opts.position && opts.position !== "ALL") q = q.eq("position", opts.position);
  if (opts.search?.trim()) q = q.ilike("search_name", `%${opts.search.trim().toLowerCase()}%`);

  const wr = await import("./weekly-rankings.server");
  // Everything that doesn't depend on the player list, at once.
  const [{ data: players }, { data: taken }, waiverInfo, alive, target, settings, mods] = await Promise.all([
    q,
    db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId),
    import("./waivers.server").then(async (w) => {
      // Dropped players on waivers, plus free agents whose team has played this week
      // (locked until the league's clear day), so they show the waiver mark and open a claim.
      const st = await getLeagueSettings(leagueId).catch(() => null);
      const [map, locks] = await Promise.all([
        w.waiverUntilMap(leagueId, "nfl"),
        w.nflGameLocks(new Date(), st?.waivers.clear_day ?? "wed").catch(() => null),
      ]);
      return { map, locks: st?.waivers.type === "none" ? null : locks };
    }).catch(() => ({ map: new Map<string, string>(), locks: null })),
    import("./playoff-league.server").then((m) => m.playoffAliveTeams(leagueId)).catch(() => null),
    wr.upcomingNflWeek().catch(() => null),
    getLeagueSettings(leagueId).catch(() => null),
    Promise.all([import("./scoring"), import("./league-settings"), import("./nfl-live.server"), import("./draft-rules")]),
  ]);
  const [{ scoreStatLine }, { DEFAULT_SCORING }, { gameStateByTeam }, { positionDraftable }] = mods;
  const owned = new Set((taken ?? []).map((r) => r.player_id as string));
  const waiverUntil = {
    get(id: string, team: string | null | undefined): string | null {
      const own = waiverInfo.map.get(id) ?? null;
      const t = canonicalTeamCode(String(team ?? "")) ?? String(team ?? "");
      const lock = waiverInfo.locks && t && waiverInfo.locks.teams.has(t) ? waiverInfo.locks.until : null;
      // The later of his own waiver time and his team's game lock.
      return own && lock ? (own > lock ? own : lock) : own ?? lock;
    },
  };
  const slots = settings?.slots ?? [];
  const list = (players ?? []).filter((p) =>
    // No kickers / defenses in leagues that don't start them.
    (owned.has(p.id) || positionDraftable(String(p.position ?? ""), slots)) &&
    // Playoff Leagues: free agents only from NFL playoff teams still alive (rostered players stay listed).
    (!alive || owned.has(p.id) || alive.has(canonicalTeamCode(String(p.nfl_team ?? "")))),
  );
  const ownerByPlayer = new Map((taken ?? []).map((r) => [r.player_id, r.team_id]));
  const sidelined = /^(out|o|ir|injured|pup|nfi|sus|doubt|d$|inactive)/i;

  // Next-game projection with this league's scoring, points already scored this week
  // (played players keep their projection sort but show what they put up), and who has
  // already played so a started game can no longer be picked up: together.
  const season = target?.season ?? state?.season ?? new Date().getFullYear();
  const week = target?.week ?? state?.week ?? 1;
  const ids = list.map((p) => p.id);
  const [weekly, { data: weekStats }, games] = await Promise.all([
    target
      ? wr.leagueProjectionMap(target.season, target.week, ids, leagueId).catch(() => new Map<string, number>())
      : Promise.resolve(new Map<string, number>()),
    // In chunks: 800 ids in one filter overflows the request URL, and the failed read left every
    // finished player showing his projection instead of his points (Nov 30, 2026).
    (async () => {
      const rows: { player_id: string; stats_json: unknown }[] = [];
      const parts = await Promise.all(
        Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) =>
          db.from("player_stats").select("player_id, stats_json").eq("season", season).eq("week", week).in("player_id", ids.slice(i * 200, i * 200 + 200))),
      );
      for (const part of parts) rows.push(...((part.data ?? []) as { player_id: string; stats_json: unknown }[]));
      return { data: rows };
    })(),
    gameStateByTeam(season, week).catch(() => new Map()),
  ]);
  const scoring = { ...DEFAULT_SCORING, ...((settings?.scoring ?? {}) as object) };
  const positionById = new Map(list.map((p) => [p.id, p.position ?? ""]));
  const scoredByPlayer = new Map(
    (weekStats ?? []).map((r) => {
      const pos = positionById.get(r.player_id) ?? "";
      return [r.player_id, Math.round(scoreStatLine(r.stats_json as Record<string, number>, pos, scoring) * 10) / 10] as const;
    }),
  );
  const playedTeam = new Map(
    [...games.entries()].map(([team, g]) => [team, g.status === "in" || g.status === "post"] as const),
  );

  // This week's game for the row's matchup tag (null = bye or no team).
  const gameOf = (team: string | null | undefined): RowGame | null => {
    const g = team ? games.get(team) : null;
    if (!g || !g.opponent) return null;
    return { opp: g.opponent, home: Boolean(g.isHome), status: g.status, kickoff: g.kickoff ?? null, period: g.period ?? null, clock: g.clock ?? null, teamScore: Number(g.teamScore ?? 0), oppScore: Number(g.oppScore ?? 0) };
  };

  return {
    week,
    season,
    feedUpdatedAt: sync.lastUpdated,
    feedError: sync.error ?? null,
    players: list.map((p, i) => ({
      id: p.id,
      name: p.full_name,
      position: p.position,
      nflTeam: p.nfl_team,
      injury: p.injury_status || (p.status && p.status !== "Active" ? p.status : ""),
      headshot: p.headshot_url,
      // Ruled out, or released and unsigned (no NFL team): 0 until he's back / signs somewhere.
      projected: sidelined.test((p.injury_status || "").trim()) || isUnsigned(p.nfl_team)
        ? 0
        : Math.round(Number(weekly.get(p.id) ?? 0) * 10) / 10,
      scored: scoredByPlayer.get(p.id) ?? null,
      played: playedTeam.get(p.nfl_team) ?? false,
      game: gameOf(p.nfl_team),
      rank: p.ppr_rank ?? 9999,
      order: i + 1,
      ownedByTeamId: ownerByPlayer.get(p.id) ?? null,
      waiverUntil: ownerByPlayer.has(p.id) ? null : waiverUntil.get(p.id, p.nfl_team),
      yearsExp: typeof p.years_exp === "number" ? p.years_exp : null,
    })),
  };
}

/** Refuse a kicker / defense pickup in a league that doesn't start one. */
export async function assertPositionStartable(leagueId: string, playerId: string) {
  const db = await admin();
  const [{ data: p }, settings] = await Promise.all([
    db.from("nfl_players").select("position, full_name").eq("id", playerId).maybeSingle(),
    getLeagueSettings(leagueId).catch(() => null),
  ]);
  if (!p || !settings) return;
  const { positionDraftable } = await import("./draft-rules");
  if (!positionDraftable(String(p.position ?? ""), settings.slots)) {
    throw new Error(`This league doesn't start a ${p.position === "DEF" ? "defense" : p.position === "K" ? "kicker" : p.position}, so ${p.full_name ?? "he"} can't be added.`);
  }
}

/** Ranked, still-available board for the draft room. */
export async function getAvailableBoard(leagueId: string, limit = 400) {
  const db = await admin();
  // A rookie draft only offers this year's rookie class.
  const [{ data: draftKind }, settingsForBoard] = await Promise.all([
    db.from("drafts").select("kind, season").eq("league_id", leagueId).maybeSingle(),
    getLeagueSettings(leagueId).catch(() => null),
  ]);
  if (draftKind?.kind === "rookie") {
    const { rookieBoard } = await import("./dynasty.server");
    return rookieBoard(leagueId, draftKind.season ?? new Date().getFullYear(), limit);
  }
  const { rankedNflDraftPool } = await import("./draft-ranking.server");
  const [players, { data: taken }] = await Promise.all([
    rankedNflDraftPool(leagueId),
    db.from("roster_spots").select("player_id").eq("league_id", leagueId),
  ]);

  const gone = new Set((taken ?? []).map((r) => r.player_id));
  const slots = settingsForBoard?.slots ?? [];
  return players
    .filter((p) => !gone.has(p.id) && positionDraftable(p.position, slots))
    .slice(0, limit);
}

export async function getDraftState(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (!draft) return { draft: null, picks: [] as DraftPickRow[] };

  const { data: picks } = await db
    .from("draft_picks_v2")
    .select("id, round, pick_in_round, overall_pick, team_id, player_id, picked_at, is_autopick, nfl_players(full_name, position, nfl_team, headshot_url)")
    .eq("draft_id", draft.id)
    .order("overall_pick");

  return {
    draft,
    picks: (picks ?? []).map((p) => ({
      id: p.id,
      round: p.round,
      pickInRound: p.pick_in_round,
      overall: p.overall_pick,
      teamId: p.team_id,
      playerId: p.player_id,
      playerName: p.nfl_players?.full_name ?? null,
      position: p.nfl_players?.position ?? null,
      nflTeam: p.nfl_players?.nfl_team ?? null,
      headshot: p.nfl_players?.headshot_url ?? null,
      isAutopick: p.is_autopick,
      pickedAt: p.picked_at,
    })),
  };
}

export interface DraftPickRow {
  id: string;
  round: number;
  pickInRound: number;
  overall: number;
  teamId: string;
  playerId: string | null;
  playerName: string | null;
  position: string | null;
  nflTeam: string | null;
  headshot: string | null;
  isAutopick: boolean;
  pickedAt: string | null;
}

/** Create (or reset) the pick board and start the clock. */
export async function startDraft(leagueId: string, rounds: number, secondsPerPick: number) {
  const db = await admin();
  // Settings saved a moment ago (clock, late clock, rounds) must count: read them fresh.
  forgetLeagueSettings(leagueId);
  // Never wipe a draft that's running (Start tapped twice, or a manual start landing on the
  // automatic one): that used to delete the live draft, or leave the league with two drafts
  // so the room couldn't load and picks failed.
  {
    const { data: existing } = await db.from("drafts").select("id, status").eq("league_id", leagueId);
    if ((existing ?? []).some((d) => d.status === "live" || d.status === "paused")) {
      throw new Error("The draft is already running. To start over, cancel it first.");
    }
  }
  await syncNflPlayers(false);
  // Playoff Leagues: only members who joined get a team, seeded by the regular season, drafting in reverse.
  {
    const { data: lgf } = await db.from("leagues").select("league_format").eq("id", leagueId).maybeSingle();
    if (lgf?.league_format === "playoff") await (await import("./playoff-league.server")).preparePlayoffDraft(leagueId);
  }

  const { data: teams } = await db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId).order("draft_slot");
  const list = (teams ?? []).filter((t) => t.draft_slot !== null);
  if (list.length < 2) throw new Error("The league needs teams with draft slots before drafting.");
  // A draft has to fill every starter and bench spot (IR and taxi don't count).
  {
    const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
    if ((lg?.sport ?? "nfl") === "nfl") {
      const need = minDraftRounds((await getLeagueSettings(leagueId)).slots);
      if (rounds < need) throw new Error(`Your roster has ${need} spots (starters + bench), so the draft needs at least ${need} rounds. IR and taxi spots don't count.`);
    }
  }

  // Only finished / never-started drafts are cleared; a draft that just went live is left alone.
  await db.from("drafts").delete().eq("league_id", leagueId).not("status", "in", "(live,paused)");

  const { data: draft, error: draftError } = await db
    .from("drafts")
    .insert({
      league_id: leagueId,
      type: "snake",
      status: "live",
      rounds,
      seconds_per_pick: secondsPerPick,
      current_overall_pick: 1,
      current_team_id: list[0]!.id,
      // Pick 1 gets a short head start while every phone loads the room (FIRST_PICK_GRACE_S).
      pick_expires_at: new Date(pickDeadline(Date.now(), secondsPerPick) + FIRST_PICK_GRACE_S * 1000).toISOString(),
      started_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (!draft) {
    // One draft per league (drafts_one_per_league): another start won the race.
    if (draftError && /duplicate|unique|23505/i.test(`${draftError.message} ${(draftError as { code?: string }).code ?? ""}`)) throw new Error("The draft is already starting.");
    throw new Error("Could not start the draft. Try again.");
  }
  // Belt and braces where the one-per-league rule isn't in the database yet: if another
  // start slipped in at the same moment, the earliest draft wins and this one steps aside.
  {
    const { data: all } = await db.from("drafts").select("id, started_at").eq("league_id", leagueId);
    const rows = (all ?? []) as Array<{ id: string; started_at: string | null }>;
    if (rows.length > 1) {
      const keep = [...rows].sort((a, b) => String(a.started_at ?? "").localeCompare(String(b.started_at ?? "")) || a.id.localeCompare(b.id))[0]!;
      if (keep.id !== draft.id) {
        await db.from("drafts").delete().eq("id", draft.id);
        throw new Error("The draft is already starting.");
      }
    }
  }
  {
    const warm = () => warmDraftBoards(leagueId);
    const { runInBackground } = await import("./background.server");
    runInBackground(warm);
  }
  // Players left on rosters by an earlier (finished or cancelled) draft go back in the pool.
  await db.from("roster_spots").delete().eq("league_id", leagueId).eq("acquisition", "draft");

  const bySlot = new Map(list.map((t) => [t.draft_slot as number, t.id]));
  // Startup picks traded before the draft (dynasty): "round:originalTeamId" → new owner.
  const owners = await (await import("./startup-picks.server")).startupOwners(leagueId).catch(() => ({}) as Record<string, string>);
  const teamIds = new Set(list.map((t) => t.id));
  const rows: Array<{ draft_id: string; league_id: string; round: number; pick_in_round: number; overall_pick: number; team_id: string }> = [];
  for (let overall = 1; overall <= rounds * list.length; overall++) {
    const { round, inRound, slot } = snakeSlot(overall, list.length);
    const original = bySlot.get(slot)!;
    const owner = owners[`${round}:${original}`];
    rows.push({
      draft_id: draft.id,
      league_id: leagueId,
      round,
      pick_in_round: inRound,
      overall_pick: overall,
      team_id: owner && teamIds.has(owner) ? owner : original,
    });
  }
  // Every pick row must exist, or the draft would end early or skip teams: retry, else undo.
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      const { error } = await db.from("draft_picks_v2").insert(chunk);
      if (!error) ok = true;
      else {
        // A retry after a timeout may find the rows already there.
        const { count } = await db.from("draft_picks_v2").select("id", { count: "exact", head: true }).eq("draft_id", draft.id).gte("overall_pick", chunk[0]!.overall_pick).lte("overall_pick", chunk.at(-1)!.overall_pick);
        if ((count ?? 0) === chunk.length) ok = true;
      }
    }
    if (!ok) {
      await db.from("drafts").delete().eq("id", draft.id);
      throw new Error("Could not set up the draft board. Try starting again.");
    }
  }
  // The first pick may have been traded.
  if (rows[0] && rows[0].team_id !== list[0]!.id) await retryWrite(() => db.from("drafts").update({ current_team_id: rows[0]!.team_id }).eq("id", draft.id));

  await db.from("leagues").update({ status: "drafting" }).eq("id", leagueId);

  // Keeper leagues: keepers fill their cost-round picks and everyone else goes back in the pool.
  const settings = await getLeagueSettings(leagueId).catch(() => null);
  if (settings?.format === "keeper") {
    const k = await (await import("./keepers.server")).applyKeepersToDraft(leagueId, draft.id, rounds).catch((e) => { console.error("keepers", e); return { applied: 0 }; });
    if (k.applied > 0) await advanceDraft(leagueId);
  }
  // Tell the league it's live and ping whoever is up first (a manual start used to send neither).
  const n = await import("./notify.server");
  const alerts = async () => {
    await n.notifyDraftState({ leagueId, state: "live", draftId: draft.id as string }).catch(() => null);
    await announceDraftClock(leagueId, draft.id as string, secondsPerPick).catch(() => null);
  };
  const { runInBackground } = await import("./background.server");
  if (!runInBackground(alerts)) await alerts();
  return draft;
}

/**
 * Commissioner: call off a startup/redraft draft that hasn't finished. Removes the draft,
 * its picks and every drafted player from rosters, and puts the league back to pre-draft
 * (settings, draft time, traded startup picks and keepers' settings stay). Start a fresh
 * draft whenever you're ready.
 */
export async function cancelDraft(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("id, status, kind").eq("league_id", leagueId).maybeSingle();
  if (!draft) throw new Error("There's no draft to reset.");
  if (draft.kind === "rookie") throw new Error("Rookie drafts can't be reset here.");
  await db.from("roster_spots").delete().eq("league_id", leagueId).eq("acquisition", "draft");
  await db.from("drafts").delete().eq("id", draft.id as string);
  await db.from("leagues").update({ status: "setup" }).eq("id", leagueId);
  return { ok: true };
}

async function rosterCounts(leagueId: string, teamId: string) {
  const db = await admin();
  const { data } = await db
    .from("roster_spots")
    .select("nfl_players(position)")
    .eq("league_id", leagueId)
    .eq("team_id", teamId);
  const counts: Record<string, number> = {};
  for (const r of data ?? []) {
    const pos = r.nfl_players?.position ?? "";
    counts[pos] = (counts[pos] ?? 0) + 1;
  }
  return counts;
}

/** Which position (if any) a team must take right now to finish a legal roster. */
export function forcedPosition(counts: Record<string, number>, picksLeftForTeam: number, required: readonly string[] = REQUIRED_POSITIONS) {
  return forcedPick(counts, picksLeftForTeam, [...required]);
}

/**
 * Position caps and required positions for this league's draft (draft-rules.ts):
 * deep dynasty startups get bigger caps, rookie drafts have none, and a kicker
 * or defense is only required when the league starts one.
 */
export async function draftRulesFor(leagueId: string, draft: { rounds?: number | null; kind?: string | null }, known?: LeagueSettings | null) {
  const settings = known !== undefined ? known : await getLeagueSettings(leagueId).catch(() => null);
  const slots = settings?.slots ?? [];
  const caps = slots.length ? draftCaps({ rounds: draft.rounds ?? 15, slots, kind: draft.kind ?? null }) : draft.kind === "rookie" ? draftCaps({ rounds: 1, slots: [], kind: "rookie" }) : { ...POSITION_CAPS };
  const required = slots.length ? requiredPositions(slots, draft.kind ?? null) : draft.kind === "rookie" ? [] : [...REQUIRED_POSITIONS];
  return { caps, soft: softCaps(caps), required };
}

export async function makePick(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  isAutopick?: boolean;
  byCommissioner?: boolean;
}, known?: DraftRow | null) {
  const db = await admin();
  // The autopick hands over the draft it just claimed (fresh: its clock lease was taken on it).
  const draft: DraftRow | null = known ?? (await db.from("drafts").select("*").eq("league_id", opts.leagueId).maybeSingle()).data;
  if (!draft || draft.status !== "live") throw new Error("The draft is not running.");
  if (draft.type === "auction") throw new Error("This is an auction draft — nominate or bid instead.");
  if (draft.current_team_id !== opts.teamId && !opts.byCommissioner) throw new Error("It is not your pick.");

  // Every check at once (they don't depend on each other): a pick used to make about ten
  // trips to the database one after another before it was saved.
  const pickTeam = draft.current_team_id as string;
  const [{ data: slot }, { data: already }, { data: player }, countsNow, rules, { count: picksLeftNow }, { data: lgFormat }, { data: pickedBefore }] = await Promise.all([
    db.from("draft_picks_v2").select("*").eq("draft_id", draft.id).eq("overall_pick", draft.current_overall_pick).maybeSingle(),
    db.from("roster_spots").select("id").eq("league_id", opts.leagueId).eq("player_id", opts.playerId).maybeSingle(),
    db.from("nfl_players").select("position, nfl_team").eq("id", opts.playerId).maybeSingle(),
    rosterCounts(opts.leagueId, pickTeam),
    draftRulesFor(opts.leagueId, draft),
    db.from("draft_picks_v2").select("id", { count: "exact", head: true }).eq("draft_id", draft.id).eq("team_id", pickTeam).is("player_id", null),
    db.from("leagues").select("league_format").eq("id", opts.leagueId).maybeSingle(),
    // A pick saved without its roster spot still counts.
    db.from("draft_picks_v2").select("id").eq("draft_id", draft.id).eq("player_id", opts.playerId).limit(1),
  ]);
  if (!slot) throw new Error("That pick no longer exists.");
  // The pick on the clock was already made but the clock never moved on (the step after
  // saving failed): move it on now instead of refusing every pick forever.
  if (slot.player_id) {
    await advanceDraft(opts.leagueId).catch(() => null);
    throw new Error("That pick was just made. Refresh the board.");
  }
  // Playoff Leagues draft only from the 14 playoff teams (never a knocked-out one).
  if (lgFormat?.league_format === "playoff" && player) {
    const { currentWeek } = await import("./lineup.server");
    const { playoffPicture } = await import("./playoff-league.server");
    const { canAddPlayer } = await import("./playoff-league");
    const pic = await playoffPicture((await currentWeek()).season);
    if (pic.field.length === 14 && !canAddPlayer(canonicalTeamCode(String(player.nfl_team ?? "")), pic.field, pic.out)) throw new Error("Only players on NFL playoff teams still alive can be drafted.");
  }
  // The slot's owner is the source of truth; recount for it if the draft row disagreed.
  let counts = countsNow;
  let teamPicksLeft = picksLeftNow;
  if (slot.team_id !== pickTeam) {
    counts = await rosterCounts(opts.leagueId, slot.team_id);
    teamPicksLeft = (await db.from("draft_picks_v2").select("id", { count: "exact", head: true }).eq("draft_id", draft.id).eq("team_id", slot.team_id).is("player_id", null)).count;
  }
  if (already) throw new Error("That player is already rostered.");
  if (!player) throw new Error("Unknown player.");
  // A rookie draft only takes this class's rookies, whatever sent the pick (the board, a queue
  // or the clock). Without this a veteran left in someone's queue could be drafted.
  if (draft.kind === "rookie") {
    const { data: inClass } = await db.from("rookie_class").select("player_id").eq("season", draft.season ?? new Date().getFullYear()).eq("player_id", opts.playerId).maybeSingle();
    if (!inClass) throw new Error("Only this year's rookies can be taken in the rookie draft.");
  }
  if (pickedBefore?.length) throw new Error("That player was already drafted.");
  const cap = rules.caps[player.position] ?? 99;
  if (cap === 0) throw new Error(`This league doesn't start a ${player.position === "DEF" ? "defense" : player.position === "K" ? "kicker" : player.position}, so you can't draft one.`);
  if ((counts[player.position] ?? 0) >= cap && !opts.byCommissioner) throw new Error(`Roster limit reached at ${player.position}.`);
  const forced = forcedPosition(counts, teamPicksLeft ?? 0, rules.required);
  if (forced && player.position !== forced && !opts.byCommissioner) {
    throw new Error(`You still need a ${forced === "DEF" ? "defense" : "kicker"} — take one now.`);
  }

  // Fill the slot only if it is still empty: a manual pick and an autopick
  // landing together must not both count.
  const { data: filled, error: fillError } = await db
    .from("draft_picks_v2")
    .update({
      player_id: opts.playerId,
      picked_at: new Date().toISOString(),
      is_autopick: opts.isAutopick ?? false,
      forced_by_commissioner: opts.byCommissioner ?? false,
    })
    .eq("id", slot.id)
    .is("player_id", null)
    .select("id");
  if (fillError) throw new Error(fillError.message);
  if (!filled?.length) throw new Error("That pick was just made. Refresh the board.");

  // Save the roster spot; a dropped request is retried (a duplicate means someone else has him).
  let rosterError: { message: string; code?: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await db.from("roster_spots").insert({
      league_id: opts.leagueId,
      team_id: slot.team_id,
      player_id: opts.playerId,
      acquisition: "draft",
    });
    rosterError = error;
    if (!error) break;
    const { data: mine } = await db.from("roster_spots").select("team_id").eq("league_id", opts.leagueId).eq("player_id", opts.playerId).maybeSingle();
    if (mine?.team_id === slot.team_id) { rosterError = null; break; } // the earlier try did land
    if (mine) break; // another team has him
  }
  if (rosterError) {
    // The same player was taken in another slot a moment ago: reopen this pick.
    await retryWrite(() => db
      .from("draft_picks_v2")
      .update({ player_id: null, picked_at: null, is_autopick: false, forced_by_commissioner: false })
      .eq("id", slot.id)
      .eq("player_id", opts.playerId));
    throw new Error("That player was just drafted. Pick someone else.");
  }

  // In a rookie draft, burn the pick asset that was just used.
  if (draft.kind === "rookie") {
    await db
      .from("dynasty_pick_assets")
      .update({ used_player_id: opts.playerId })
      .eq("league_id", opts.leagueId)
      .eq("season", draft.season ?? new Date().getFullYear())
      .eq("round", slot.round)
      .eq("slot", slot.pick_in_round);
  }

  return advanceDraft(opts.leagueId, draft);
}

/** Move the clock to the next unmade pick, or complete the draft. */
export async function advanceDraft(leagueId: string, known?: { id: string; kind?: string | null; seconds_per_pick: number } | null) {
  const db = await admin();
  const draft = known ?? (await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle()).data;
  if (!draft) return null;

  // The next open pick and the clock settings, together.
  const [{ data: next }, settingsNow] = await Promise.all([
    db
      .from("draft_picks_v2")
      .select("overall_pick, team_id, round")
      .eq("draft_id", draft.id)
      .is("player_id", null)
      .order("overall_pick")
      .limit(1)
      .maybeSingle(),
    getLeagueSettings(leagueId).catch(() => null),
  ]);

  if (!next) {
    await retryWrite(() => db
      .from("drafts")
      .update({ status: "complete", completed_at: new Date().toISOString(), pick_expires_at: null })
      .eq("id", draft.id));
    if (draft.kind === "rookie") {
      // A rookie draft ends in the preseason: the schedule and lineups wait
      // until the commissioner starts the season (roster limits are checked then).
      await db.from("leagues").update({ status: "complete" }).eq("id", leagueId);
      const { setSeasonStage } = await import("./dynasty.server");
      await setSeasonStage(leagueId, "preseason").catch(() => null);
    } else {
      await db.from("leagues").update({ status: "in_season" }).eq("id", leagueId);
      // Mid-season startup: the season starts this week. Weeks before it never count
      // (they'd be 0-0 ties for everyone), so drop any matchups already made for them.
      const isPlayoffLeague = (await getLeagueSettings(leagueId).catch(() => null))?.format === "playoff";
      if (!isPlayoffLeague) try {
        const lineupMod = await import("./lineup.server");
        const { firstWeekAfterStartup } = await import("./league-settings");
        const now = await lineupMod.currentWeek();
        const st = await getLeagueSettings(leagueId);
        const first = firstWeekAfterStartup(now.week, st.schedule.regular_season_weeks);
        if (first != null && first > 1) {
          await db.from("league_settings").update({ schedule_json: { ...st.schedule, first_week: first } as never }).eq("league_id", leagueId);
          await db.from("schedule_matchups").delete().eq("league_id", leagueId).lt("week", first).not("is_playoff", "is", true);
        }
      } catch { /* never block the draft finishing */ }
      // Draft is done — lay out the regular-season schedule if there isn't one yet.
      const { count: existing } = await db
        .from("schedule_matchups")
        .select("id", { count: "exact", head: true })
        .eq("league_id", leagueId);
      // Playoff Leagues get their bracket from the weekly job instead (playoff-league.ts).
      if (!existing && !isPlayoffLeague) {
        const { generateSchedule } = await import("./lineup.server");
        await generateSchedule(leagueId).catch(() => null);
      }
      // Seat every drafted player so teams open with a full lineup, not an empty one.
      const { data: teams } = await db.from("teams_v2").select("id").eq("league_id", leagueId);
      const { fillStartersAfterDraft } = await import("./lineup.server");
      const ids = (teams ?? []).map((t) => t.id as string);
      await fillStartersAfterDraft(leagueId, ids).catch(() => null);
      // Dynasty startup: every team's future rookie picks exist from day one.
      if (isDynastyFormat((await getLeagueSettings(leagueId).catch(() => null))?.format)) {
        const { ensurePickAssets } = await import("./dynasty.server");
        await ensurePickAssets(leagueId).catch(() => null);
      }
    }
    const n = await import("./notify.server");
    await n.notifyDraftState({ leagueId, state: "complete" }).catch(() => null);
    return null;

  }


  // Leagues can run a different clock in the later rounds (startup/redraft drafts only;
  // rookie drafts keep their own single clock).
  const late = draft.kind === "rookie" ? null : settingsNow?.draft.late_clock;
  const seconds = clockForRound(draft.seconds_per_pick, Number(next.round ?? 1), late);

  // Moving the clock must land, or the draft freezes on a pick that's already made.
  await retryWrite(() => db
    .from("drafts")
    .update({
      current_overall_pick: next.overall_pick,
      current_team_id: next.team_id,
      pick_expires_at: new Date(pickDeadline(Date.now(), seconds)).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", draft.id)
    .eq("status", "live"));

  // Alerts go out after the response when the worker allows it, so a pick never waits on them.
  const announce = () => announceDraftClock(leagueId, draft.id, seconds).catch(() => null);
  const { runInBackground } = await import("./background.server");
  if (!runInBackground(announce)) await announce();

  return next;
}

/** Ping whoever is on the clock, and give the next team a heads-up. */
async function announceDraftClock(leagueId: string, draftId: string, secondsPerPick: number) {
  const db = await admin();
  const { data: upcoming } = await db
    .from("draft_picks_v2")
    .select("overall_pick, round, pick_in_round, team_id")
    .eq("draft_id", draftId)
    .is("player_id", null)
    .order("overall_pick")
    .limit(2);
  if (!upcoming?.length) return;

  const n = await import("./notify.server");
  for (const [index, slot] of upcoming.entries()) {
    const { data: queued } = await db
      .from("draft_queues")
      .select("player_id")
      .eq("league_id", leagueId)
      .eq("team_id", slot.team_id as string)
      .order("rank")
      .limit(1)
      .maybeSingle();
    let topQueuedName: string | null = null;
    if (queued?.player_id) {
      const { data: p } = await db
        .from("nfl_players")
        .select("full_name")
        .eq("id", queued.player_id as string)
        .maybeSingle();
      topQueuedName = (p?.full_name as string) ?? null;
    }
    await n
      .notifyDraftTurn({
        leagueId,
        teamId: slot.team_id as string,
        onTheClock: index === 0,
        round: slot.round as number,
        pickInRound: slot.pick_in_round as number,
        overallPick: slot.overall_pick as number,
        secondsPerPick,
        topQueuedName,
        draftId,
      })
      .catch(() => null);
  }
}

/** Best available for a team, honouring the queue, needs and caps. */
export async function autopickFor(leagueId: string, teamId: string, knownDraft?: DraftRow | null) {
  const db = await admin();
  // Everything the choice needs, at once (it used to be about eight trips one after another,
  // which is most of why an autopick took seconds after the clock ran out).
  const openPicks = (draftId: string) => db
    .from("draft_picks_v2")
    .select("id", { count: "exact", head: true })
    .eq("draft_id", draftId)
    .eq("team_id", teamId)
    .is("player_id", null);
  const [board, counts, draftRow, settings, { data: queued }, knownLeft] = await Promise.all([
    getAvailableBoard(leagueId, 250),
    rosterCounts(leagueId, teamId),
    knownDraft ? Promise.resolve({ data: knownDraft }) : db.from("drafts").select("id, type, rounds, kind").eq("league_id", leagueId).maybeSingle(),
    getLeagueSettings(leagueId).catch(() => null),
    db.from("draft_queues").select("player_id, rank").eq("team_id", teamId).order("rank"),
    knownDraft ? openPicks(knownDraft.id) : Promise.resolve(null),
  ]);
  const draft = draftRow.data;
  if (draft?.type === "auction") throw new Error("Auction drafts don't use autopick — the server nominates for idle teams.");
  const rules = await draftRulesFor(leagueId, draft ?? {}, settings);
  const picksLeft = knownLeft ? knownLeft.count : (await openPicks(draft?.id ?? "")).count;

  const forced = forcedPosition(counts, picksLeft ?? 0, rules.required);

  const legal = (pos: string) => (counts[pos] ?? 0) < (rules.caps[pos] ?? 99) && (!forced || pos === forced);
  const byId = new Map(board.map((p) => [p.id, p]));

  for (const q of queued ?? []) {
    const p = byId.get(q.player_id);
    if (p && legal(p.position)) return makePick({ leagueId, teamId, playerId: p.id, isAutopick: true }, knownDraft);
  }

  // Best player available, nudged a little toward open starting spots (never a big reach);
  // kickers/defenses wait for the end; a stocked position drops back. Rookie drafts: pure BPA.
  const slots = draft?.kind === "rookie" ? [] : settings?.slots ?? [];
  const pick = autopickChoice(board as { id: string; position: string }[], { counts, starters: starterNeeds(slots), picksLeft: picksLeft ?? 0, legal, soft: rules.soft });
  if (!pick) throw new Error("No legal player left to autopick.");
  return makePick({ leagueId, teamId, playerId: pick.id, isAutopick: true }, knownDraft);
}


/**
 * If the clock expired, autopick for whoever is up. Called by every open draft
 * room and by the scheduled draft-clock job, so the expired clock is claimed
 * first: only one caller gets to make the autopick.
 */
export async function sweepExpiredPick(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (draft?.type === "auction") return (await import("./auction.server")).sweepAuction(leagueId);
  if (!draft || draft.status !== "live" || !draft.current_team_id) return { autopicked: false };
  if (draft.pick_expires_at && new Date(draft.pick_expires_at).getTime() > Date.now()) return { autopicked: false };

  // Claim the expired clock with a short lease (not by clearing it): if this autopick
  // dies halfway, the lease runs out and the next check picks again. Clearing it used to
  // leave a live draft with no clock — stuck at 0 with nobody able to autopick.
  // A live draft with no clock at all (left by that old bug) is recovered the same way.
  const lease = new Date(Date.now() + 20_000).toISOString();
  let claim = db
    .from("drafts")
    .update({ pick_expires_at: lease })
    .eq("id", draft.id)
    .eq("status", "live")
    .eq("current_overall_pick", draft.current_overall_pick);
  claim = draft.pick_expires_at ? claim.eq("pick_expires_at", draft.pick_expires_at) : claim.is("pick_expires_at", null);
  const [{ data: claimed }, { data: cur }] = await Promise.all([
    claim.select("id"),
    // The pick on the clock may already be made (the clock move after it failed).
    db.from("draft_picks_v2").select("player_id").eq("draft_id", draft.id).eq("overall_pick", draft.current_overall_pick).maybeSingle(),
  ]);
  if (!claimed?.length) return { autopicked: false };
  if (cur?.player_id) { await advanceDraft(leagueId, draft); return { autopicked: false, advanced: true }; }

  try {
    await autopickFor(leagueId, draft.current_team_id, draft);
    return { autopicked: true };
  } catch (error) {
    // Retry soon instead of waiting out the lease.
    await db
      .from("drafts")
      .update({ pick_expires_at: new Date(Date.now() + 2_000).toISOString() })
      .eq("id", draft.id)
      .eq("current_overall_pick", draft.current_overall_pick)
      .eq("pick_expires_at", lease);
    console.error("draft autopick failed", leagueId, error);
    return { autopicked: false };
  }
}

/** Every live draft whose clock has run out, for the scheduled draft-clock job. */
export async function expiredDraftLeagues(): Promise<string[]> {
  const db = await admin();
  const { data } = await db
    .from("drafts")
    .select("league_id")
    .eq("status", "live")
    // Expired clocks, plus live drafts left with no clock at all (recovered by the sweep).
    .or(`pick_expires_at.is.null,pick_expires_at.lte.${new Date().toISOString()}`)
    .limit(50);
  return (data ?? []).map((d) => d.league_id as string);
}

/** A member's personal auto-draft queue (used first when their clock expires). */
export async function getDraftQueue(leagueId: string, teamId: string) {
  const db = await admin();
  const { data } = await db
    .from("draft_queues")
    .select("player_id, rank")
    .eq("league_id", leagueId)
    .eq("team_id", teamId)
    .order("rank");
  return (data ?? []).map((r) => r.player_id);
}

export async function setDraftQueue(leagueId: string, teamId: string, playerIds: string[]) {
  const db = await admin();
  await db.from("draft_queues").delete().eq("league_id", leagueId).eq("team_id", teamId);
  const rows = playerIds.slice(0, 100).map((player_id, i) => ({ league_id: leagueId, team_id: teamId, player_id, rank: i + 1 }));
  if (rows.length > 0) {
    const { error } = await db.from("draft_queues").insert(rows);
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

/**
 * Site-admin test helper: make every remaining pick in one go (queue ignored,
 * best available by rank, honouring caps and the K/DEF requirement), then let
 * the normal completion path lay out the schedule and seat lineups.
 */
export async function simulateRestOfDraft(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (!draft || (draft.status !== "live" && draft.status !== "paused")) throw new Error("No draft is running.");
  const board = await getAvailableBoard(leagueId, 900);
  const rules = await draftRulesFor(leagueId, draft);
  const { data: open } = await db
    .from("draft_picks_v2")
    .select("id, team_id, round, pick_in_round")
    .eq("draft_id", draft.id)
    .is("player_id", null)
    .order("overall_pick");
  const slots = open ?? [];
  const { data: spots } = await db.from("roster_spots").select("team_id, nfl_players(position)").eq("league_id", leagueId);
  const counts = new Map<string, Record<string, number>>();
  for (const s of spots ?? []) {
    const c = counts.get(s.team_id) ?? counts.set(s.team_id, {}).get(s.team_id)!;
    const pos = s.nfl_players?.position ?? "";
    c[pos] = (c[pos] ?? 0) + 1;
  }
  const left = new Map<string, number>();
  for (const s of slots) left.set(s.team_id, (left.get(s.team_id) ?? 0) + 1);
  const used = new Set<string>();
  const now = new Date().toISOString();
  const pickRows: { id: string; player_id: string }[] = [];
  const spotRows: { league_id: string; team_id: string; player_id: string; acquisition: string }[] = [];
  for (const s of slots) {
    const c = counts.get(s.team_id) ?? counts.set(s.team_id, {}).get(s.team_id)!;
    const forced = forcedPosition(c, left.get(s.team_id) ?? 0, rules.required);
    const legal = (pos: string) => (c[pos] ?? 0) < (rules.caps[pos] ?? 99) && (!forced || pos === forced);
    const p =
      board.find((x) => !used.has(x.id) && legal(x.position) && (c[x.position] ?? 0) < (rules.soft[x.position] ?? 99)) ??
      board.find((x) => !used.has(x.id) && legal(x.position));
    left.set(s.team_id, (left.get(s.team_id) ?? 1) - 1);
    if (!p) continue;
    used.add(p.id);
    c[p.position] = (c[p.position] ?? 0) + 1;
    pickRows.push({ id: s.id, player_id: p.id });
    spotRows.push({ league_id: leagueId, team_id: s.team_id, player_id: p.id, acquisition: "draft" });
  }
  // Pick updates are per-row; run them in parallel batches.
  for (let i = 0; i < pickRows.length; i += 25) {
    await Promise.all(
      pickRows.slice(i, i + 25).map((r) =>
        db.from("draft_picks_v2").update({ player_id: r.player_id, picked_at: now, is_autopick: true }).eq("id", r.id),
      ),
    );
  }
  for (let i = 0; i < spotRows.length; i += 500) await db.from("roster_spots").insert(spotRows.slice(i, i + 500));
  if (draft.status === "paused") await db.from("drafts").update({ status: "live" }).eq("id", draft.id);
  await advanceDraft(leagueId);
  return { picks: pickRows.length };
}

/** Site-admin test helper: a fresh, fully drafted test league in one tap. */
export async function createQuickTestLeague(
  userId: string,
  opts: { sport: FantasySport; format: "redraft" | "dynasty"; scoringFormat: ScoringFormat; teams: number },
) {
  const { DEFAULT_SETTINGS } = await import("./league-settings");
  const stamp = new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const label = `${FANTASY_SPORTS[opts.sport].label} test · ${stamp}`;
  const settings = { ...DEFAULT_SETTINGS, format: opts.format, teamCount: opts.teams };
  const { leagueId } = await createLeague(userId, label, settings as LeagueSettings, {
    teamName: "My Test Team",
    sport: opts.sport,
    scoringFormat: opts.scoringFormat,
  });
  const db = await admin();
  await db.from("leagues").update({ is_test_league: true }).eq("id", leagueId);
  if (opts.sport === "nba" || opts.sport === "nhl" || opts.sport === "mlb") {
    const { quickDraftHoops } = await import("./hoops.server");
    await quickDraftHoops(leagueId, userId);
  } else {
    await startDraft(leagueId, Math.max(minDraftRounds(settings.slots), settings.draft.rounds ?? 15), 90);
    await simulateRestOfDraft(leagueId);
  }
  return { leagueId };
}
