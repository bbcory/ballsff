/**
 * League engine — our database is the only source of truth.
 * Sleeper supplies players/stats only; it never owns league state.
 */
import { syncNflPlayers, syncNflState, syncSeasonRanks } from "./sleeper.server";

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

/** Snake order: team index for a given overall pick. */
export function snakeSlot(overall: number, teamCount: number) {
  const round = Math.floor((overall - 1) / teamCount) + 1;
  const inRound = ((overall - 1) % teamCount) + 1;
  const slot = round % 2 === 1 ? inRound : teamCount - inRound + 1;
  return { round, inRound, slot };
}

/**
 * Make sure the signed-in user has their leagues. Creates Big Balls (real) and
 * a hidden Test League the first time, seeding team names from the existing
 * league roster when available.
 */
export async function ensureUserLeagues(userId: string, displayName: string) {
  const db = await admin();
  const { data: memberships } = await db
    .from("league_members")
    .select("league_id, role, leagues(id, name, slug, is_test_league, status, season_year)")
    .eq("user_id", userId)
    .eq("status", "active");

  if ((memberships?.length ?? 0) > 0) return;

  const { data: legacyTeams } = await db.from("teams").select("name, owner_name, sort_order").order("sort_order");
  const names = (legacyTeams ?? []).map((t) => t.name).filter(Boolean);

  for (const spec of [
    { name: "Big Balls", test: false },
    { name: "Test League", test: true },
  ]) {
    const { data: league } = await db
      .from("leagues")
      .insert({
        name: spec.name,
        slug: `${slug(spec.name)}-${code().toLowerCase()}`,
        season_year: new Date().getFullYear(),
        status: "setup",
        invite_code: code(),
        created_by: userId,
        is_test_league: spec.test,
      })
      .select("id")
      .single();
    if (!league) continue;

    await db.from("league_members").insert({ league_id: league.id, user_id: userId, role: "commissioner", status: "active" });
    await db.from("league_settings").insert({ league_id: league.id, team_count: 10 });

    const teamRows = Array.from({ length: 10 }, (_, i) => ({
      league_id: league.id,
      name: spec.test ? `Test Team ${i + 1}` : (names[i] ?? `Team ${i + 1}`),
      abbr: String(i + 1),
      draft_slot: i + 1,
      waiver_priority: i + 1,
      owner_user_id: i === 0 ? userId : null,
    }));
    await db.from("teams_v2").insert(teamRows);
  }

  await db.from("user_preferences").upsert({ user_id: userId, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  void displayName;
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
  return {
    league,
    settings,
    teams: teams ?? [],
    draft,
    role: me?.role ?? null,
    myTeamId: teams?.find((t) => t.owner_user_id === userId)?.id ?? null,
  };
}

export async function listUserLeagues(userId: string) {
  const db = await admin();
  const { data } = await db
    .from("league_members")
    .select("role, leagues(id, name, slug, is_test_league, status, season_year)")
    .eq("user_id", userId)
    .eq("status", "active");

  return (data ?? [])
    .filter((r) => r.leagues)
    .map((r) => ({
      id: r.leagues!.id,
      name: r.leagues!.name,
      isTest: r.leagues!.is_test_league,
      status: r.leagues!.status,
      season: r.leagues!.season_year,
      role: r.role,
    }));
}

/** Player pool with league availability folded in. */
export async function getPlayerPool(leagueId: string, opts: { position?: string; search?: string; limit?: number }) {
  const db = await admin();
  const state = await syncNflState().catch(() => null);
  const sync = await syncNflPlayers(false);
  await syncSeasonRanks(state?.season ?? new Date().getFullYear()).catch(() => null);

  let q = db
    .from("nfl_players")
    .select("id, full_name, position, nfl_team, injury_status, status, headshot_url, ppr_rank, years_exp")
    .eq("is_fantasy", true)
    .eq("is_active", true)
    .order("ppr_rank", { ascending: true, nullsFirst: false })
    .limit(opts.limit ?? 300);

  if (opts.position && opts.position !== "ALL") q = q.eq("position", opts.position);
  if (opts.search?.trim()) q = q.ilike("search_name", `%${opts.search.trim().toLowerCase()}%`);

  const [{ data: players }, { data: taken }] = await Promise.all([
    q,
    db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId),
  ]);

  const ownerByPlayer = new Map((taken ?? []).map((r) => [r.player_id, r.team_id]));

  return {
    week: state?.week ?? 1,
    season: state?.season ?? new Date().getFullYear(),
    feedUpdatedAt: sync.lastUpdated,
    feedError: sync.error ?? null,
    players: (players ?? []).map((p, i) => ({
      id: p.id,
      name: p.full_name,
      position: p.position,
      nflTeam: p.nfl_team,
      injury: p.injury_status || (p.status && p.status !== "Active" ? p.status : ""),
      headshot: p.headshot_url,
      rank: p.ppr_rank ?? 9999,
      order: i + 1,
      ownedByTeamId: ownerByPlayer.get(p.id) ?? null,
    })),
  };
}

/** Ranked, still-available board for the draft room. */
export async function getAvailableBoard(leagueId: string, limit = 400) {
  const db = await admin();
  const [{ data: players }, { data: taken }] = await Promise.all([
    db
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .not("ppr_rank", "is", null)
      .order("ppr_rank", { ascending: true })
      .limit(limit + 300),
    db.from("roster_spots").select("player_id").eq("league_id", leagueId),
  ]);

  const gone = new Set((taken ?? []).map((r) => r.player_id));
  return (players ?? [])
    .filter((p) => !gone.has(p.id))
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      name: p.full_name,
      position: p.position,
      nflTeam: p.nfl_team,
      injury: p.injury_status ?? "",
      headshot: p.headshot_url,
      rank: p.ppr_rank ?? 9999,
    }));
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
  await syncNflPlayers(false);

  const { data: teams } = await db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId).order("draft_slot");
  const list = (teams ?? []).filter((t) => t.draft_slot !== null);
  if (list.length < 2) throw new Error("The league needs teams with draft slots before drafting.");

  await db.from("drafts").delete().eq("league_id", leagueId);
  await db.from("roster_spots").delete().eq("league_id", leagueId).eq("acquisition", "draft");

  const { data: draft } = await db
    .from("drafts")
    .insert({
      league_id: leagueId,
      type: "snake",
      status: "live",
      rounds,
      seconds_per_pick: secondsPerPick,
      current_overall_pick: 1,
      current_team_id: list[0]!.id,
      pick_expires_at: new Date(Date.now() + secondsPerPick * 1000).toISOString(),
      started_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (!draft) throw new Error("Could not start the draft.");

  const bySlot = new Map(list.map((t) => [t.draft_slot as number, t.id]));
  const rows = [];
  for (let overall = 1; overall <= rounds * list.length; overall++) {
    const { round, inRound, slot } = snakeSlot(overall, list.length);
    rows.push({
      draft_id: draft.id,
      league_id: leagueId,
      round,
      pick_in_round: inRound,
      overall_pick: overall,
      team_id: bySlot.get(slot)!,
    });
  }
  for (let i = 0; i < rows.length; i += 500) await db.from("draft_picks_v2").insert(rows.slice(i, i + 500));

  await db.from("leagues").update({ status: "drafting" }).eq("id", leagueId);
  return draft;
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
export function forcedPosition(counts: Record<string, number>, picksLeftForTeam: number) {
  const missing = REQUIRED_POSITIONS.filter((p) => (counts[p] ?? 0) === 0);
  return missing.length >= picksLeftForTeam && missing.length > 0 ? missing[0]! : null;
}

export async function makePick(opts: {
  leagueId: string;
  teamId: string;
  playerId: string;
  isAutopick?: boolean;
  byCommissioner?: boolean;
}) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", opts.leagueId).maybeSingle();
  if (!draft || draft.status !== "live") throw new Error("The draft is not running.");
  if (draft.current_team_id !== opts.teamId && !opts.byCommissioner) throw new Error("It is not your pick.");

  const { data: slot } = await db
    .from("draft_picks_v2")
    .select("*")
    .eq("draft_id", draft.id)
    .eq("overall_pick", draft.current_overall_pick)
    .maybeSingle();
  if (!slot) throw new Error("That pick no longer exists.");

  const { data: already } = await db
    .from("roster_spots")
    .select("id")
    .eq("league_id", opts.leagueId)
    .eq("player_id", opts.playerId)
    .maybeSingle();
  if (already) throw new Error("That player is already rostered.");

  const { data: player } = await db.from("nfl_players").select("position").eq("id", opts.playerId).maybeSingle();
  if (!player) throw new Error("Unknown player.");

  const counts = await rosterCounts(opts.leagueId, slot.team_id);
  const cap = POSITION_CAPS[player.position] ?? 99;
  if ((counts[player.position] ?? 0) >= cap) throw new Error(`Roster limit reached at ${player.position}.`);

  const { count: teamPicksLeft } = await db
    .from("draft_picks_v2")
    .select("id", { count: "exact", head: true })
    .eq("draft_id", draft.id)
    .eq("team_id", slot.team_id)
    .is("player_id", null);
  const forced = forcedPosition(counts, teamPicksLeft ?? 0);
  if (forced && player.position !== forced && !opts.byCommissioner) {
    throw new Error(`You still need a ${forced === "DEF" ? "defense" : "kicker"} — take one now.`);
  }

  await db
    .from("draft_picks_v2")
    .update({
      player_id: opts.playerId,
      picked_at: new Date().toISOString(),
      is_autopick: opts.isAutopick ?? false,
      forced_by_commissioner: opts.byCommissioner ?? false,
    })
    .eq("id", slot.id);

  await db.from("roster_spots").insert({
    league_id: opts.leagueId,
    team_id: slot.team_id,
    player_id: opts.playerId,
    acquisition: "draft",
  });

  return advanceDraft(opts.leagueId);
}

/** Move the clock to the next unmade pick, or complete the draft. */
export async function advanceDraft(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (!draft) return null;

  const { data: next } = await db
    .from("draft_picks_v2")
    .select("overall_pick, team_id")
    .eq("draft_id", draft.id)
    .is("player_id", null)
    .order("overall_pick")
    .limit(1)
    .maybeSingle();

  if (!next) {
    await db
      .from("drafts")
      .update({ status: "complete", completed_at: new Date().toISOString(), pick_expires_at: null })
      .eq("id", draft.id);
    await db.from("leagues").update({ status: "in_season" }).eq("id", leagueId);
    return null;
  }

  await db
    .from("drafts")
    .update({
      current_overall_pick: next.overall_pick,
      current_team_id: next.team_id,
      pick_expires_at: new Date(Date.now() + draft.seconds_per_pick * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", draft.id);

  return next;
}

/** Best available for a team, honouring the queue, needs and caps. */
export async function autopickFor(leagueId: string, teamId: string) {
  const db = await admin();
  const board = await getAvailableBoard(leagueId, 250);
  const counts = await rosterCounts(leagueId, teamId);

  const { data: draft } = await db.from("drafts").select("id").eq("league_id", leagueId).maybeSingle();
  const { count: picksLeft } = await db
    .from("draft_picks_v2")
    .select("id", { count: "exact", head: true })
    .eq("draft_id", draft?.id ?? "")
    .eq("team_id", teamId)
    .is("player_id", null);

  const forced = forcedPosition(counts, picksLeft ?? 0);
  const { data: queued } = await db
    .from("draft_queues")
    .select("player_id, rank")
    .eq("team_id", teamId)
    .order("rank");

  const legal = (pos: string) => (counts[pos] ?? 0) < (POSITION_CAPS[pos] ?? 99) && (!forced || pos === forced);
  const byId = new Map(board.map((p) => [p.id, p]));

  for (const q of queued ?? []) {
    const p = byId.get(q.player_id);
    if (p && legal(p.position)) return makePick({ leagueId, teamId, playerId: p.id, isAutopick: true });
  }

  // Late rounds: stop stockpiling one position.
  const pick =
    board.find((p) => legal(p.position) && (counts[p.position] ?? 0) < softCap(p.position)) ??
    board.find((p) => legal(p.position));
  if (!pick) throw new Error("No legal player left to autopick.");
  return makePick({ leagueId, teamId, playerId: pick.id, isAutopick: true });
}

function softCap(pos: string) {
  return { QB: 2, TE: 2, K: 1, DEF: 1, RB: 6, WR: 6 }[pos] ?? 99;
}

/** Called by the client tick: if the clock expired, autopick for whoever is up. */
export async function sweepExpiredPick(leagueId: string) {
  const db = await admin();
  const { data: draft } = await db.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (!draft || draft.status !== "live" || !draft.pick_expires_at || !draft.current_team_id) return { autopicked: false };
  if (new Date(draft.pick_expires_at).getTime() > Date.now()) return { autopicked: false };
  await autopickFor(leagueId, draft.current_team_id);
  return { autopicked: true };
}
