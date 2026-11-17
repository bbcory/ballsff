/**
 * Playoff Leagues — server I/O for the NFL side (rules in playoff-league.ts).
 * The field (7 seeds a conference) comes from ESPN standings' playoffSeed and is
 * locked once Week 18 is final; playoff games are the nfl_games rows for app weeks
 * 19–22 (nfl-live.server syncGames reads them from ESPN seasontype 3). Teams are
 * matched by code, players by id — never names.
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import { PLAYOFF_WEEKS, eliminated, type Conference, type FieldTeam, type NflPlayoffGame, type PlayoffWeek } from "./playoff-league";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STANDINGS = "https://site.api.espn.com/apis/v2/sports/football/nfl/standings";

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface StandingsEntry { team?: { abbreviation?: string }; stats?: Array<{ name?: string; value?: number }> }
interface StandingsChild { abbreviation?: string; name?: string; standings?: { entries?: StandingsEntry[] } }

/** The 14-team field from an ESPN standings payload (pure; exported for tests). */
export function fieldFromStandings(json: unknown): FieldTeam[] {
  const children = ((json as { children?: StandingsChild[] })?.children ?? []);
  const out: FieldTeam[] = [];
  for (const c of children) {
    const label = `${c.abbreviation ?? ""} ${c.name ?? ""}`.toUpperCase();
    const conference: Conference | null = label.includes("AFC") || label.includes("AMERICAN") ? "AFC" : label.includes("NFC") || label.includes("NATIONAL") ? "NFC" : null;
    if (!conference) continue;
    for (const e of c.standings?.entries ?? []) {
      const seed = Number(e.stats?.find((s) => s.name === "playoffSeed")?.value ?? 0);
      const code = e.team?.abbreviation ? canonicalTeamCode(e.team.abbreviation) : "";
      if (code && seed >= 1 && seed <= 7) out.push({ team: code, conference, seed });
    }
  }
  // Exactly one team per seed per conference, or it isn't a usable field.
  const ok = (["AFC", "NFC"] as const).every((cf) => [1, 2, 3, 4, 5, 6, 7].every((sd) => out.filter((t) => t.conference === cf && t.seed === sd).length === 1));
  return ok ? out : [];
}

/**
 * Refresh the field from ESPN. Before Week 18 is final the seeds are the
 * current picture (locked = false); after, they're final and never rewritten.
 */
export async function syncPlayoffField(season: number): Promise<{ teams: number; locked: boolean; skipped?: string }> {
  const db = await admin();
  const { data: existing } = await db.from("nfl_playoff_field").select("team, locked").eq("season", season);
  if ((existing ?? []).length === 14 && (existing ?? []).every((r: any) => r.locked)) return { teams: 14, locked: true, skipped: "locked" };
  const { espnJson } = await import("./espn-http.server");
  const json = await espnJson<unknown>(`${STANDINGS}?season=${season}`, { timeoutMs: 8_000 });
  const field = fieldFromStandings(json);
  if (field.length !== 14) return { teams: 0, locked: false, skipped: "no usable field" };
  // Locked once every Week 18 game is final.
  const { data: w18 } = await db.from("nfl_games").select("status").eq("season", season).eq("week", 18);
  const locked = (w18 ?? []).length > 0 && (w18 ?? []).every((g: any) => g.status === "post");
  const now = new Date().toISOString();
  await db.from("nfl_playoff_field").delete().eq("season", season);
  const { error } = await db.from("nfl_playoff_field").insert(field.map((f) => ({ season, team: f.team, conference: f.conference, seed: f.seed, locked, updated_at: now })));
  if (error) throw new Error(`Couldn't save the playoff field: ${error.message}`);
  return { teams: field.length, locked };
}

export async function loadPlayoffField(season: number): Promise<{ field: FieldTeam[]; locked: boolean }> {
  const db = await admin();
  const { data, error } = await db.from("nfl_playoff_field").select("team, conference, seed, locked").eq("season", season);
  if (error) return { field: [], locked: false }; // 0254 not applied yet
  const rows = (data ?? []) as Array<{ team: string; conference: Conference; seed: number; locked: boolean }>;
  return { field: rows.map((r) => ({ team: r.team, conference: r.conference, seed: r.seed })), locked: rows.length === 14 && rows.every((r) => r.locked) };
}

/** Every playoff game so far (app weeks 19–22), finished ones with scores. */
export async function playoffGames(season: number): Promise<NflPlayoffGame[]> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("week, home_team, away_team, status, home_score, away_score, kickoff")
    .eq("season", season).in("week", [...PLAYOFF_WEEKS]);
  return ((data ?? []) as any[]).map((g) => ({
    week: g.week as PlayoffWeek,
    home: String(g.home_team),
    away: String(g.away_team),
    homeScore: g.status === "post" ? Number(g.home_score ?? 0) : null,
    awayScore: g.status === "post" ? Number(g.away_score ?? 0) : null,
  }));
}

/** The first Wild Card kickoff (the draft must be done by then), or null when not scheduled yet. */
export async function firstWildCardKickoff(season: number): Promise<string | null> {
  const db = await admin();
  const { data } = await db.from("nfl_games").select("kickoff").eq("season", season).eq("week", 19).not("kickoff", "is", null).order("kickoff", { ascending: true }).limit(1).maybeSingle();
  return data?.kickoff ? String(data.kickoff) : null;
}

/** Field + who's out + expected games, for the draft board and rosters. */
export async function playoffPicture(season: number) {
  const [{ field, locked }, games] = await Promise.all([loadPlayoffField(season), playoffGames(season)]);
  const out = eliminated(games);
  const { expectedGames } = await import("./playoff-league");
  const expected = field.length === 14 ? expectedGames(field, new Map(), out) : new Map();
  return { field, locked, out, expected, games };
}

/* ------------------------------------------------- starting and joining */

const SETTINGS_KEY = "playoff_leagues";

/** Site switch: members see Playoff Leagues only once it's on; the site admin always can (to test). */
export async function playoffLeaguesEnabled(): Promise<boolean> {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
  return Boolean((data?.value as { enabled?: boolean } | null)?.enabled);
}

export async function setPlayoffLeaguesEnabled(enabled: boolean) {
  const db = await admin();
  const { error } = await db.from("site_settings").upsert({ key: SETTINGS_KEY, value: { enabled }, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  return { enabled };
}

async function membership(db: any, leagueId: string, userId: string) {
  const { data } = await db.from("league_members").select("role, status").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  return data ? { commissioner: data.role === "commissioner" || data.role === "commish" || data.role === "co_commissioner" } : null;
}

async function childOf(db: any, parentId: string) {
  const { data } = await db.from("leagues").select("id, name, status, season_year").eq("parent_league_id", parentId).eq("league_format", "playoff").order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data ?? null;
}

export interface PlayoffLeagueStatus {
  /** "parent" = a regular NFL league (can start/join one) · "child" = this IS a Playoff League · "none". */
  kind: "parent" | "child" | "none";
  visible: boolean;
  enabled: boolean;
  isAdmin: boolean;
  isCommissioner: boolean;
  /** The start window is open (season over, before the first Wild Card kickoff). */
  windowOpen: boolean;
  canStart: boolean;
  field: { teams: number; locked: boolean };
  firstKickoff: string | null;
  parent: { id: string; name: string } | null;
  child: { id: string; name: string; status: string; joined: boolean; members: Array<{ userId: string; name: string }>; draft: string | null } | null;
  /** Members of the regular league who haven't joined yet (names only). */
  waitingOn: string[];
}

/** Everything the Playoff League card needs, for the league you're looking at. */
export async function playoffLeagueStatus(userId: string, leagueId: string, isAdmin: boolean): Promise<PlayoffLeagueStatus> {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("*").eq("id", leagueId).maybeSingle();
  const empty: PlayoffLeagueStatus = { kind: "none", visible: false, enabled: false, isAdmin, isCommissioner: false, windowOpen: false, canStart: false, field: { teams: 0, locked: false }, firstKickoff: null, parent: null, child: null, waitingOn: [] };
  if (!lg || (lg.sport ?? "nfl") !== "nfl") return empty;
  const me = await membership(db, leagueId, userId);
  if (!me) return empty;
  const enabled = await playoffLeaguesEnabled();
  const visible = enabled || isAdmin;
  if (!visible) return { ...empty, enabled };
  const isChild = lg.league_format === "playoff";
  const parentId: string | null = isChild ? lg.parent_league_id ?? null : leagueId;
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const [{ field, locked }, firstKickoff] = await Promise.all([loadPlayoffField(season), firstWildCardKickoff(season)]);

  const { data: parentRow } = parentId ? await db.from("leagues").select("id, name").eq("id", parentId).maybeSingle() : { data: null };
  const child = isChild ? { id: lg.id, name: lg.name, status: lg.status, season_year: lg.season_year } : await childOf(db, leagueId);

  // Who's in the Playoff League, and who from the regular league hasn't joined.
  let members: Array<{ userId: string; name: string }> = [];
  let waitingOn: string[] = [];
  let draft: string | null = null;
  if (child) {
    const [{ data: cm }, { data: dr }] = await Promise.all([
      db.from("league_members").select("user_id").eq("league_id", child.id).eq("status", "active"),
      db.from("drafts").select("status").eq("league_id", child.id).maybeSingle(),
    ]);
    draft = dr?.status ?? null;
    const ids = ((cm ?? []) as any[]).map((r) => String(r.user_id));
    const parentIds: string[] = parentId ? ((await db.from("league_members").select("user_id").eq("league_id", parentId).eq("status", "active")).data ?? []).map((r: any) => String(r.user_id)) : [];
    const all = [...new Set([...ids, ...parentIds])];
    const { data: profiles } = all.length ? await db.from("profiles").select("user_id, display_name, username").in("user_id", all) : { data: [] };
    const nameOf = new Map(((profiles ?? []) as any[]).map((p) => [String(p.user_id), String(p.display_name || p.username || "Manager")]));
    members = ids.map((id) => ({ userId: id, name: nameOf.get(id) ?? "Manager" }));
    waitingOn = parentIds.filter((id) => !ids.includes(id)).map((id) => nameOf.get(id) ?? "Manager");
  }

  // The window: this league's own season is over and the Wild Card hasn't kicked off.
  const { startWindowOpen } = await import("./playoff-league");
  const settings = isChild ? null : await (await import("./engine.server")).getLeagueSettings(leagueId).catch(() => null);
  const lastWeek = settings ? Math.max(settings.schedule.regular_season_weeks, ...(settings.schedule.playoff_weeks ?? [])) : 17;
  const { data: lastGames } = await db.from("nfl_games").select("status, kickoff").eq("season", season).eq("week", Math.min(18, lastWeek));
  const { gameStillPending } = await import("./season-week");
  const regularWeekDone = (lastGames ?? []).length > 0 && !(lastGames ?? []).some((g: any) => g.status !== "post" && (gameStillPending(g) || g.status === "pre"));
  const windowOpen = startWindowOpen({ leagueLastWeek: lastWeek, nflWeek: week, regularWeekDone, firstKickoff, now: new Date() });

  return {
    kind: isChild ? "child" : "parent",
    visible,
    enabled,
    isAdmin,
    isCommissioner: me.commissioner,
    windowOpen,
    canStart: !isChild && !child && me.commissioner && (windowOpen || isAdmin),
    field: { teams: field.length, locked },
    firstKickoff,
    parent: parentRow ? { id: parentRow.id, name: parentRow.name } : null,
    child: child ? { id: child.id, name: child.name, status: child.status, joined: members.some((m) => m.userId === userId), members, draft } : null,
    waitingOn,
  };
}

/** The Playoff League's settings from the regular league: same scoring and waiver type, the playoff roster, no trades. */
async function playoffSettingsFrom(parentId: string) {
  const { getLeagueSettings } = await import("./engine.server");
  const { PLAYOFF_FAAB, PLAYOFF_ROSTER } = await import("./playoff-league");
  const base = await getLeagueSettings(parentId);
  const r = PLAYOFF_ROSTER;
  return {
    ...base,
    format: "playoff" as const,
    teamCount: 4,
    slots: [{ slot: "QB", count: r.QB }, { slot: "RB", count: r.RB }, { slot: "WR", count: r.WR }, { slot: "TE", count: r.TE }, { slot: "FLEX", count: r.FLEX }, { slot: "K", count: r.K }, { slot: "DEF", count: r.DEF }, { slot: "BN", count: r.BENCH }],
    waivers: { ...base.waivers, faab_budget: base.waivers.type === "faab" ? PLAYOFF_FAAB : base.waivers.faab_budget },
    draft: { ...base.draft, rounds: 14, scheduled_at: null, auto_start: false },
  };
}

async function teamNameIn(db: any, leagueId: string, userId: string): Promise<string> {
  const { data } = await db.from("teams_v2").select("name").eq("league_id", leagueId).eq("owner_user_id", userId).limit(1).maybeSingle();
  return String(data?.name ?? "").slice(0, 40);
}

/** Commissioner: start the Playoff League. Safe to call twice (the second returns the first). */
export async function startPlayoffLeague(userId: string, parentId: string, isAdmin: boolean): Promise<{ leagueId: string; already: boolean }> {
  const db = await admin();
  const status = await playoffLeagueStatus(userId, parentId, isAdmin);
  if (status.kind !== "parent") throw new Error("Playoff Leagues start from a regular NFL league.");
  if (status.child) return { leagueId: status.child.id, already: true };
  if (!status.isCommissioner) throw new Error("Only the commissioner can start the Playoff League.");
  if (!status.canStart) throw new Error("The Playoff League opens once your season is over, until Wild Card weekend kicks off.");
  const { data: parent } = await db.from("leagues").select("name, season_year").eq("id", parentId).single();
  const settings = await playoffSettingsFrom(parentId);
  const { createLeague } = await import("./engine.server");
  const name = `${String(parent.name).slice(0, 48)} Playoffs`;
  const { leagueId } = await createLeague(userId, name, settings as never, { teamName: await teamNameIn(db, parentId, userId) });
  // Only the commissioner's team so far: everyone else's is made when they join.
  await db.from("teams_v2").delete().eq("league_id", leagueId).is("owner_user_id", null);
  const { error } = await db.from("leagues").update({ parent_league_id: parentId, season_year: parent.season_year }).eq("id", leagueId);
  if (error) {
    // Someone else started it at the same moment (unique parent+season): keep theirs.
    await db.from("leagues").delete().eq("id", leagueId);
    const again = await childOf(db, parentId);
    if (again) return { leagueId: again.id, already: true };
    throw new Error("Couldn't start the Playoff League. Try again.");
  }
  // Tell the rest of the league.
  try {
    const { data: rows } = await db.from("league_members").select("user_id").eq("league_id", parentId).eq("status", "active");
    const others = ((rows ?? []) as any[]).map((r) => String(r.user_id)).filter((id) => id !== userId);
    const { notify } = await import("./notify.server");
    if (others.length) await notify(others, "league_announcements", { title: `${parent.name}: the Playoff League is starting`, body: "A new draft from the 14 playoff teams, then a bracket to the Super Bowl. Tap to join.", path: `/?league=${parentId}` });
  } catch { /* starting never fails because of an alert */ }
  return { leagueId, already: false };
}

/** A member of the regular league joins its Playoff League (before the draft starts). */
export async function joinPlayoffLeague(userId: string, parentId: string, isAdmin: boolean): Promise<{ leagueId: string; already: boolean }> {
  const db = await admin();
  const status = await playoffLeagueStatus(userId, parentId, isAdmin);
  if (status.kind !== "parent" || !status.child) throw new Error("This league hasn't started a Playoff League yet.");
  const childId = status.child.id;
  if (status.child.joined) return { leagueId: childId, already: true };
  if (status.child.draft && status.child.draft !== "scheduled") throw new Error("The Playoff League draft has already started.");
  const { MAX_TEAMS } = await import("./playoff-league");
  if (status.child.members.length >= MAX_TEAMS) throw new Error(`The Playoff League is full (${MAX_TEAMS} teams).`);
  await db.from("league_members").delete().eq("league_id", childId).eq("user_id", userId).neq("status", "active");
  const { error } = await db.from("league_members").insert({ league_id: childId, user_id: userId, role: "member", status: "active" });
  if (error) throw new Error("Couldn't join. Try again.");
  const { data: count } = await db.from("teams_v2").select("id").eq("league_id", childId);
  const n = (count ?? []).length + 1;
  const { data: st } = await db.from("league_settings").select("waiver_json").eq("league_id", childId).maybeSingle();
  const w = (st?.waiver_json ?? {}) as { type?: string; faab_budget?: number };
  await db.from("teams_v2").insert({
    league_id: childId, name: (await teamNameIn(db, parentId, userId)) || `Team ${n}`, abbr: String(n), draft_slot: n, waiver_priority: n,
    faab_balance: w.type === "faab" ? Number(w.faab_budget ?? 100) : 0, owner_user_id: userId,
  });
  await db.from("league_settings").update({ team_count: n }).eq("league_id", childId);
  return { leagueId: childId, already: false };
}

/**
 * Called by startDraft for a Playoff League: seeds from the regular league's
 * standings (newcomers after), draft order = seeds reversed, seeds saved for the
 * bracket. The field must be set (14 teams) or the draft can't start.
 */
export async function preparePlayoffDraft(leagueId: string) {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("parent_league_id, season_year").eq("id", leagueId).single();
  const { currentWeek, getStandings } = await import("./lineup.server");
  const { season } = await currentWeek();
  const { field } = await loadPlayoffField(season);
  if (field.length !== 14) throw new Error("The NFL playoff field isn't set yet. The draft opens once the 14 playoff teams are known.");
  const { MIN_TEAMS, MAX_TEAMS, seedTeams, playoffDraftOrder } = await import("./playoff-league");
  const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").eq("league_id", leagueId);
  const list = ((teams ?? []) as any[]).filter((t) => t.owner_user_id);
  if (list.length < MIN_TEAMS) throw new Error(`A Playoff League needs at least ${MIN_TEAMS} teams. ${list.length} joined so far.`);
  if (list.length > MAX_TEAMS) throw new Error(`A Playoff League holds at most ${MAX_TEAMS} teams.`);
  // Teams nobody claimed never draft.
  await db.from("teams_v2").delete().eq("league_id", leagueId).is("owner_user_id", null);
  const order = lg.parent_league_id ? ((await getStandings(lg.parent_league_id).catch(() => ({ standings: [] as any[] }))).standings as any[]) : [];
  const ownerOrder = order.map((t) => String(t.owner_user_id ?? "")).filter(Boolean);
  const teamOf = new Map(list.map((t) => [String(t.owner_user_id), String(t.id)]));
  const seededOwners = seedTeams(ownerOrder, list.map((t) => String(t.owner_user_id)), leagueId);
  const seeded = seededOwners.map((o) => teamOf.get(o)!).filter(Boolean);
  const draftOrder = playoffDraftOrder(seeded);
  for (const [i, id] of draftOrder.entries()) await db.from("teams_v2").update({ draft_slot: i + 1, waiver_priority: i + 1 }).eq("id", id);
  await db.from("league_settings").update({ team_count: seeded.length }).eq("league_id", leagueId);
  await db.from("playoff_seeds").delete().eq("league_id", leagueId).eq("season", season);
  await db.from("playoff_seeds").insert(seeded.map((id, i) => ({ league_id: leagueId, season, team_id: id, seed: i + 1, bracket: "championship" })));
  return { teams: seeded.length };
}
