/**
 * Roster transactions for our own engine: add, drop, trade.
 * Everything here is league-scoped and writes an entry to league_transactions
 * so the league can see exactly what happened and when.
 */
import { getLeagueSettings } from "./engine.server";
import { currentWeek, leagueNow } from "./lineup.server";
import { isDailySport, type DailySport } from "./fantasy-sports";
import { allAccepted, validateMultiTrade, waitingOn, type MultiItem } from "./trade-multi";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}


export interface PlayerLite {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
}

async function leagueSport(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  return (isDailySport(data?.sport) ? data!.sport : "nfl") as "nfl" | DailySport;
}

async function playersByIds(ids: string[], sport: "nfl" | DailySport = "nfl"): Promise<Map<string, PlayerLite>> {
  if (ids.length === 0) return new Map();
  const db = await admin();
  if (isDailySport(sport)) {
    const { data } = await db.from("fantasy_players").select("id, full_name, positions, team_code").eq("sport", sport).in("id", ids);
    return new Map((data ?? []).map((p) => [p.id, { id: p.id, name: p.full_name, position: p.positions?.[0] ?? "UTIL", nflTeam: p.team_code ?? "" }]));
  }
  const { data } = await db.from("nfl_players").select("id, full_name, position, nfl_team").in("id", ids);
  return new Map(
    (data ?? []).map((p) => [p.id, { id: p.id, name: p.full_name, position: p.position, nflTeam: p.nfl_team }]),
  );
}

async function log(entry: {
  leagueId: string;
  kind: string;
  teamId?: string | null;
  otherTeamId?: string | null;
  summary: string;
  detail?: Record<string, string | number | boolean | null>;
  userId: string | null;

}) {
  const db = await admin();
  await db.from("league_transactions").insert({
    league_id: entry.leagueId,
    kind: entry.kind,
    team_id: entry.teamId ?? null,
    other_team_id: entry.otherTeamId ?? null,
    summary: entry.summary,
    detail: (entry.detail ?? {}) as Record<string, string | number | boolean | null>,
    created_by: entry.userId,
  });
}

/** Records that a commissioner changed someone's lineup after the lock. */
export async function logLineupOverride(opts: {
  leagueId: string;
  teamId: string;
  teamName: string;
  week: number;
  userId: string;
  moved: number;
}) {
  await log({
    leagueId: opts.leagueId,
    kind: "commish_lineup",
    teamId: opts.teamId,
    summary: `Commissioner edited ${opts.teamName}'s Week ${opts.week} lineup`,
    detail: { week: opts.week, moved: opts.moved },
    userId: opts.userId,
  });
}

async function rosterLimit(leagueId: string) {
  const settings = await getLeagueSettings(leagueId);
  return settings.slots.reduce((sum, s) => sum + s.count, 0);
}

async function teamInLeague(leagueId: string, teamId: string) {
  const db = await admin();
  const { data } = await db
    .from("teams_v2")
    .select("id, name, abbr, league_id, owner_user_id")
    .eq("id", teamId)
    .maybeSingle();
  if (!data || data.league_id !== leagueId) throw new Error("That team is not in this league.");
  return data;
}

/** Free agents only: a player already rostered in this league cannot be added. */
async function assertFreeAgent(leagueId: string, playerId: string) {
  const db = await admin();
  const { data } = await db
    .from("roster_spots")
    .select("id")
    .eq("league_id", leagueId)
    .eq("player_id", playerId)
    .maybeSingle();
  if (data) throw new Error("That player is already on a roster in this league.");
}

/**
 * Adds a team has left this week, or null when the league sets no limit.
 * Waiver awards count the same as free-agent adds, like ESPN and Yahoo.
 */
export async function acquisitionsLeft(leagueId: string, teamId: string, week: number) {
  const settings = await getLeagueSettings(leagueId);
  const max = settings.waivers.max_acquisitions_per_week;
  if (!max || max <= 0) return null;
  const db = await admin();
  const { count } = await db
    .from("league_transactions")
    .select("id", { count: "exact", head: true })
    .eq("league_id", leagueId)
    .eq("team_id", teamId)
    .in("kind", ["add", "add_drop"])
    .eq("detail->>week", String(week));
  return Math.max(0, max - (count ?? 0));
}


/**
 * Every check a football add has to pass (shared by addDropPlayer and bundled moves).
 * A waiver award or a waiver-claim preview (viaWaiver) skips the "on waivers" and game-lock checks.
 */
export async function assertCanAdd(opts: { leagueId: string; teamId: string; playerId: string; week: number; byCommish?: boolean | undefined; viaWaiver?: boolean | undefined; /** Players leaving the team in the same move (for the healthy-IR lock and the cap). */ leaving?: (string | null | undefined)[] | undefined; /** Winning waiver bid: the new player's salary in contract leagues. */ bid?: number | null | undefined }) {
  const add = opts.playerId;
  const [w, eng, dyn] = await Promise.all([import("./waivers.server"), import("./engine.server"), import("./dynasty.server")]);
  const fa = opts.viaWaiver || opts.byCommish;
  const checks: Promise<unknown>[] = [
    assertFreeAgent(opts.leagueId, add),
    import("./playoff-league.server").then((m) => m.assertPlayoffAddable(opts.leagueId, add)),
    eng.assertPositionStartable(opts.leagueId, add),
  ];
  if (!opts.byCommish) {
    checks.push(
      import("./knockout.server").then((m) => m.assertNotEliminated(opts.leagueId, opts.teamId)),
      acquisitionsLeft(opts.leagueId, opts.teamId, opts.week).then((left) => {
        if (left !== null && left <= 0) throw new Error("You have used all of your adds for this week.");
      }),
      dyn.assertNotLockedRookie(opts.leagueId, add),
      import("./ir-rules.server").then((m) => m.assertIrClear(opts.leagueId, opts.teamId, opts.leaving ?? [])),
      // Hard salary cap (contracts.server): a claim costs its bid, a free agent the minimum.
      import("./contracts.server").then((m) => m.assertAddFits(opts.leagueId, opts.teamId, opts.viaWaiver ? opts.bid ?? null : null, opts.leaving ?? [])),
    );
  }
  if (!fa) {
    checks.push(
      w.isOnWaivers(opts.leagueId, add).then((on) => { if (on) throw new Error("That player is on waivers — put in a claim instead."); }),
      w.gameLockedUntil("nfl", add, opts.leagueId).then((locked) => { if (locked) throw new Error("His game has already started — he can't be added until next week."); }),
    );
  }
  await Promise.all(checks);
}

/** Drop a player, then add a free agent. Either half can be skipped. */
export async function addDropPlayer(opts: {
  leagueId: string;
  teamId: string;
  userId: string;
  addPlayerId?: string | null;
  dropPlayerId?: string | null;
  byCommish?: boolean;
  /** Set when this add is the result of a settled waiver claim. */
  viaWaiver?: boolean;
  /** The winning bid of that claim (his salary in contract leagues). */
  bid?: number | null;
}) {
  const db = await admin();
  const add = opts.addPlayerId ?? null;
  const drop = opts.dropPlayerId ?? null;
  if (add && add === drop) throw new Error("Pick a different player to add.");
  const [w, lu, dyn] = await Promise.all([import("./waivers.server"), import("./lineup.server"), import("./dynasty.server")]);

  // Every check runs (side by side) before anything changes, so a failed add never costs the dropped player.
  // Each read used to be its own trip in a row; on a phone that was most of the wait.
  const [team, names, { week }, dropRes, settings, mineRes, taxi] = await Promise.all([
    teamInLeague(opts.leagueId, opts.teamId),
    playersByIds([add, drop].filter(Boolean) as string[]),
    leagueNow(opts.leagueId),
    drop
      ? db.from("roster_spots").select("*").eq("league_id", opts.leagueId).eq("team_id", opts.teamId).eq("player_id", drop).maybeSingle()
      : Promise.resolve({ data: null }),
    getLeagueSettings(opts.leagueId),
    add ? db.from("roster_spots").select("player_id").eq("league_id", opts.leagueId).eq("team_id", opts.teamId) : Promise.resolve({ data: [] as { player_id: string }[] }),
    add ? lu.taxiPlayerIds(opts.leagueId).catch(() => new Set<string>()) : Promise.resolve(new Set<string>()),
  ]);
  const dropRow = (dropRes.data as ({ id: string } & Record<string, unknown>) | null) ?? null;
  if (drop && !dropRow) throw new Error("That player is no longer on your roster.");

  if (add) {
    await assertCanAdd({ leagueId: opts.leagueId, teamId: opts.teamId, playerId: add, week, byCommish: opts.byCommish, viaWaiver: opts.viaWaiver, leaving: [drop], bid: opts.bid ?? null });
    const limit = settings.slots.reduce((sum, sl) => sum + sl.count, 0);
    // Taxi-squad players don't use a roster spot.
    const active = (mineRes.data ?? []).filter((r) => !taxi.has(r.player_id) && r.player_id !== drop).length;
    if (active >= limit) throw new Error("Roster is full — drop someone first.");
  }

  if (drop && dropRow) {
    const { error } = await db.from("roster_spots").delete().eq("id", dropRow.id);
    if (error) throw new Error("Could not drop that player.");
  }

  if (add) {
    const { error } = await db.from("roster_spots").insert({
      league_id: opts.leagueId,
      team_id: opts.teamId,
      player_id: add,
      acquisition: opts.byCommish ? "commissioner" : opts.viaWaiver ? "waiver" : "free_agent",
    });
    if (error) {
      // Someone else got him first: put the dropped player back.
      if (dropRow) await db.from("roster_spots").insert(dropRow as never);
      throw new Error("Could not add that player — he may have just been picked up.");
    }
  }

  const added = add ? names.get(add)?.name : null;
  const dropped = drop ? names.get(drop)?.name : null;
  const summary = [added ? `added ${added}` : null, dropped ? `dropped ${dropped}` : null].filter(Boolean).join(" and ");

  // Follow-up writes don't depend on each other: run them together.
  await Promise.all([
    add ? db.from("league_waiver_assets").delete().eq("league_id", opts.leagueId).eq("asset_sport", "nfl").eq("player_key", add).then(() => null) : null,
    drop && dropRow
      ? (async () => {
          // Past weeks keep him (box scores); this week he stays only if he already played as a starter.
          await lu.releaseFromLineups(opts.leagueId, [drop]);
          await Promise.all([dyn.clearTaxi(opts.leagueId, [drop]), w.placeOnWaivers(opts.leagueId, drop).catch(() => null)]);
        })()
      : null,
    log({
      leagueId: opts.leagueId,
      kind: add && drop ? "add_drop" : add ? "add" : "drop",
      teamId: opts.teamId,
      summary: `${team.name} ${summary}${opts.byCommish ? " (commissioner)" : ""}`,
      detail: { addPlayerId: add, dropPlayerId: drop, week, via: opts.byCommish ? "commissioner" : opts.viaWaiver ? "waiver" : "free_agent" },
      userId: opts.userId,
    }),
  ]);
  if (add) await lu.seatNewPlayers(opts.leagueId, [opts.teamId]);

  // Everyone else in the league hears about it (in-app; push for those who turned it on).
  const pickup = () =>
    import("./notify.server").then((n) =>
      n.notifyLeaguePickup({ leagueId: opts.leagueId, actorId: opts.userId, teamName: team.name, added: added ?? null, dropped: dropped ?? null, viaWaiver: Boolean(opts.viaWaiver), byCommish: Boolean(opts.byCommish) }),
    ).catch(() => null);
  const { runInBackground } = await import("./background.server");
  if (!runInBackground(pickup)) await pickup();

  return { ok: true as const, added: added ?? null, dropped: dropped ?? null };
}

/**
 * Commissioner undo of a free-agent add / drop (football): as if it never happened.
 * The added player leaves the team (a free agent again, no waiver period from the
 * undo), the dropped player comes back to the same team (his waiver entry from the
 * drop is removed), lineups re-seat, and the move is deleted from the league wire,
 * so it doesn't count toward the team's weekly adds. A short commissioner note is
 * logged so the league can see the commissioner stepped in.
 */
export async function undoAddDrop(opts: { leagueId: string; transactionId: string; userId: string }) {
  const db = await admin();
  if (isDailySport(await leagueSport(opts.leagueId))) throw new Error("Undo is football only for now.");
  const { data: row } = await db.from("league_transactions").select("id, kind, team_id, summary, detail, created_at").eq("id", opts.transactionId).eq("league_id", opts.leagueId).maybeSingle();
  if (!row) throw new Error("That move is gone already.");
  if (!["add", "drop", "add_drop"].includes(row.kind)) throw new Error("Only adds and drops can be undone.");
  const d = (row.detail ?? {}) as { addPlayerId?: string | null; dropPlayerId?: string | null; via?: string; bundle?: boolean };
  if (d.bundle) throw new Error("That was a bundled move (IR / taxi / several drops), so it can't be undone in one tap. Move players by hand instead.");
  const teamId = row.team_id as string | null;
  if (!teamId) throw new Error("That move has no team.");
  const add = d.addPlayerId ?? null, drop = d.dropPlayerId ?? null;
  const ids = [add, drop].filter(Boolean) as string[];
  const { data: spots } = ids.length ? await db.from("roster_spots").select("id, team_id, player_id").eq("league_id", opts.leagueId).in("player_id", ids) : { data: [] as { id: string; team_id: string; player_id: string }[] };
  const addSpot = add ? (spots ?? []).find((r) => r.player_id === add) : null;
  const dropSpot = drop ? (spots ?? []).find((r) => r.player_id === drop) : null;
  if (add && (!addSpot || addSpot.team_id !== teamId)) throw new Error("The added player isn't on that team anymore, so this can't be undone. Move players by hand instead.");
  if (drop && dropSpot) throw new Error("The dropped player is on a team again, so this can't be undone. Move players by hand instead.");
  const [lu, dyn, team, names] = await Promise.all([import("./lineup.server"), import("./dynasty.server"), teamInLeague(opts.leagueId, teamId), playersByIds(ids)]);

  if (addSpot) {
    const { error } = await db.from("roster_spots").delete().eq("id", addSpot.id);
    if (error) throw new Error("Couldn't remove the added player.");
    await lu.releaseFromLineups(opts.leagueId, [add!]);
    await dyn.clearTaxi(opts.leagueId, [add!]).catch(() => null);
  }
  if (drop) {
    const { error } = await db.from("roster_spots").insert({ league_id: opts.leagueId, team_id: teamId, player_id: drop, acquisition: "commissioner" });
    if (error) {
      if (addSpot) await db.from("roster_spots").insert({ league_id: opts.leagueId, team_id: teamId, player_id: add!, acquisition: "free_agent" }).then(() => null, () => null);
      throw new Error("Couldn't put the dropped player back.");
    }
    await db.from("league_waiver_assets").delete().eq("league_id", opts.leagueId).eq("asset_sport", "nfl").eq("player_key", drop);
  }
  await lu.seatNewPlayers(opts.leagueId, [teamId]);
  await db.from("league_transactions").delete().eq("id", row.id);
  const parts = [add ? `${names.get(add)?.name ?? "the added player"} back to free agency` : null, drop ? `${names.get(drop)?.name ?? "the dropped player"} back to ${team.name}` : null].filter(Boolean).join(", ");
  await log({ leagueId: opts.leagueId, kind: "commish_move", teamId, summary: `Commissioner undid a ${team.name} move: ${parts}`, detail: { undo: true, addPlayerId: add, dropPlayerId: drop }, userId: opts.userId });
  return { ok: true as const, team: team.name, added: add ? names.get(add)?.name ?? null : null, dropped: drop ? names.get(drop)?.name ?? null : null };
}

/** The manager's roster for the "drop someone to add him" sheet: who's on it, the limit, and how many spots are used. */
export async function dropChoices(leagueId: string, teamId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const settings = await getLeagueSettings(leagueId);
  const limit = settings.slots.reduce((sum, sl) => sum + sl.count, 0);
  if (isDailySport(sport)) {
    const { data } = await db.from("fantasy_rosters").select("player_id, fantasy_players(full_name, positions, team_code, injury_status, headshot_url, avg_season)").eq("league_id", leagueId).eq("team_id", teamId);
    const players = (data ?? []).map((r) => {
      const p = r.fantasy_players as unknown as { full_name: string; positions: string[] | null; team_code: string | null; injury_status: string | null; headshot_url: string | null; avg_season: number | null } | null;
      return { id: r.player_id as string, name: p?.full_name ?? "Player", position: p?.positions?.[0] ?? "UTIL", team: p?.team_code ?? "", injury: p?.injury_status ?? null, headshot: p?.headshot_url ?? null, slot: null as string | null, value: p?.avg_season != null ? Math.round(Number(p.avg_season) * 10) / 10 : null, valueLabel: "avg" };
    });
    return { sport, limit, used: players.length, players };
  }
  const lu = await import("./lineup.server");
  const [{ data }, taxi, { week }] = await Promise.all([
    db.from("roster_spots").select("player_id, nfl_players(full_name, position, nfl_team, injury_status, headshot_url, proj_ppr)").eq("league_id", leagueId).eq("team_id", teamId),
    lu.taxiPlayerIds(leagueId).catch(() => new Set<string>()),
    leagueNow(leagueId),
  ]);
  // This week's lineup slots, so starters and bench are labelled.
  const { data: lineup } = await db.from("lineups").select("id").eq("league_id", leagueId).eq("team_id", teamId).eq("week", week).maybeSingle();
  const { data: slots } = lineup ? await db.from("lineup_slots").select("player_id, slot_type").eq("lineup_id", lineup.id) : { data: [] as { player_id: string | null; slot_type: string }[] };
  const slotOf = new Map((slots ?? []).filter((x) => x.player_id).map((x) => [x.player_id as string, x.slot_type]));
  const players = (data ?? [])
    .filter((r) => !taxi.has(r.player_id))
    .map((r) => {
      const p = r.nfl_players as unknown as { full_name: string; position: string; nfl_team: string | null; injury_status: string | null; headshot_url: string | null; proj_ppr: number | null } | null;
      return { id: r.player_id as string, name: p?.full_name ?? "Player", position: p?.position ?? "", team: p?.nfl_team ?? "", injury: p?.injury_status ?? null, headshot: p?.headshot_url ?? null, slot: slotOf.get(r.player_id) ?? null, value: p?.proj_ppr != null ? Math.round(Number(p.proj_ppr)) : null, valueLabel: "season proj" };
    });
  return { sport, limit, used: players.length, players };
}

/** Commissioner/site-admin move: hand a player straight to another team. */
export async function forceMovePlayer(opts: {
  leagueId: string;
  playerId: string;
  toTeamId: string;
  userId: string;
}) {
  const db = await admin();
  const to = await teamInLeague(opts.leagueId, opts.toTeamId);
  const names = await playersByIds([opts.playerId]);

  const { data: existing } = await db
    .from("roster_spots")
    .select("id, team_id")
    .eq("league_id", opts.leagueId)
    .eq("player_id", opts.playerId)
    .maybeSingle();

  if (existing) {
    await db.from("roster_spots").update({ team_id: opts.toTeamId, acquisition: "commissioner" }).eq("id", existing.id);
    await (await import("./lineup.server")).releaseFromLineups(opts.leagueId, [opts.playerId]);
    await (await import("./dynasty.server")).clearTaxi(opts.leagueId, [opts.playerId]);
  } else {
    await db.from("roster_spots").insert({
      league_id: opts.leagueId,
      team_id: opts.toTeamId,
      player_id: opts.playerId,
      acquisition: "commissioner",
    });
  }

  {
    const { seatNewPlayers } = await import("./lineup.server");
    await seatNewPlayers(opts.leagueId, [opts.toTeamId, existing?.team_id ?? ""].filter(Boolean));
  }


  await log({
    leagueId: opts.leagueId,
    kind: "commish_move",
    teamId: opts.toTeamId,
    otherTeamId: existing?.team_id ?? null,
    summary: `Commissioner moved ${names.get(opts.playerId)?.name ?? "a player"} to ${to.name}`,
    detail: { playerId: opts.playerId },
    userId: opts.userId,
  });

  return { ok: true as const };
}

export interface TradeSide {
  teamId: string;
  playerIds: string[];
  /** Dynasty rookie picks going the other way. Empty in redraft leagues. */
  pickIds?: string[];
}

/** Every pick in a dynasty trade must still belong to the team sending it. */
async function assertOwnsPicks(leagueId: string, teamId: string, allPickIds: string[]) {
  if (allPickIds.length === 0) return;
  const { isStartupPick } = await import("./startup-picks");
  const startup = allPickIds.filter(isStartupPick);
  if (startup.length) await (await import("./startup-picks.server")).assertOwnsStartupPicks(leagueId, teamId, startup);
  const pickIds = allPickIds.filter((id) => !isStartupPick(id));
  if (pickIds.length === 0) return;
  const db = await admin();
  if (isDailySport(await leagueSport(leagueId))) {
    const { data } = await db.from("hoops_draft_picks").select("id").eq("league_id", leagueId).eq("owner_team", teamId).eq("used", false).in("id", pickIds);
    if ((data ?? []).length !== pickIds.length) throw new Error("One of those picks is no longer available to trade.");
    return;
  }
  const { data } = await db
    .from("dynasty_pick_assets")
    .select("id")
    .eq("league_id", leagueId)
    .eq("current_team_id", teamId)
    .eq("voided", false)
    .is("used_player_id", null)
    .in("id", pickIds);
  if ((data ?? []).length !== pickIds.length) throw new Error("One of those picks is no longer available to trade.");
}

/** A two-team offer as a list of moves, for the startup balance rule. */
function sideMoves(from: TradeSide, to: TradeSide) {
  const one = (a: TradeSide, b: TradeSide) => [
    ...a.playerIds.map((id) => ({ kind: "player" as const, id, from: a.teamId, to: b.teamId })),
    ...(a.pickIds ?? []).map((id) => ({ kind: "pick" as const, id, from: a.teamId, to: b.teamId })),
  ];
  return [...one(from, to), ...one(to, from)];
}

function tradeItemRows(tradeId: string, leagueId: string, from: TradeSide, to: TradeSide, sport: "nfl" | DailySport) {
  const side = (a: TradeSide, b: TradeSide) => [
    ...a.playerIds.map((playerId) => ({
      trade_id: tradeId,
      league_id: leagueId,
      player_key: playerId,
      pick_key: null as string | null,
      asset_sport: sport,
      player_id: sport === "nfl" ? playerId : null,
      pick_id: null as string | null,
      from_team_id: a.teamId,
      to_team_id: b.teamId,
    })),
    ...(a.pickIds ?? []).map((pickId) => ({
      trade_id: tradeId,
      league_id: leagueId,
      player_key: null as string | null,
      pick_key: pickId,
      asset_sport: sport,
      player_id: null as string | null,
      // Startup picks aren't rows in dynasty_pick_assets; they live in pick_key only.
      pick_id: sport === "nfl" && !pickId.startsWith("su:") ? pickId : null,
      from_team_id: a.teamId,
      to_team_id: b.teamId,
    })),
  ];
  return [...side(from, to), ...side(to, from)];
}

/**
 * Trades stop at the league's deadline week: open through that week, shut when the next one
 * starts. The week is the league's own: the NFL week for football, the league's week for
 * daily sports (they used to be judged on the NFL week, which shut a basketball league's
 * trading in November). `closesAt` is the moment it shuts, for the countdown and reminders.
 */
export async function tradeWindow(leagueId: string) {
  const [settings, sport] = await Promise.all([getLeagueSettings(leagueId), leagueSport(leagueId)]);
  const deadline = Math.floor(settings.trades.deadline_week ?? 0);
  let week: number;
  let closesAt: string | null = null;
  if (isDailySport(sport)) {
    const [{ getHoopsWeekInfo }, db] = await Promise.all([import("./hoops.server"), admin()]);
    const [info, { data: hl }] = await Promise.all([getHoopsWeekInfo(leagueId), db.from("hoops_leagues").select("season_start").eq("league_id", leagueId).maybeSingle()]);
    week = info.week;
    const start = typeof hl?.season_start === "string" ? hl.season_start.slice(0, 10) : null;
    if (deadline > 0 && start) {
      const { seasonAnchor } = await import("./season-week");
      const first = new Date(`${start}T00:00:00Z`);
      first.setUTCDate(first.getUTCDate() + deadline * 7);
      closesAt = seasonAnchor(first.getUTCFullYear(), first.toISOString().slice(0, 10)).toISOString();
    }
  } else {
    const now = await currentWeek();
    week = now.week;
    if (deadline > 0) closesAt = (await import("./season-week")).weekStart(now.season, deadline + 1).toISOString();
  }
  // The deadline only applies while a season is being played: before and
  // during a startup draft, and through a dynasty offseason, trades stay open.
  let offseason = false;
  if (deadline > 0 && week > deadline) {
    const [{ startupWindow }, { getSeasonStage }] = await Promise.all([import("./startup-picks.server"), import("./dynasty.server")]);
    // Any league before or during its first draft (pick swaps), and dynasty offseasons.
    offseason = (await startupWindow(leagueId)).open || (settings.format === "dynasty" && (await getSeasonStage(leagueId).catch(() => "in_season")) !== "in_season");
    if (!offseason && settings.format === "dynasty") {
      const db = await admin();
      const { data: lg } = await db.from("leagues").select("status").eq("id", leagueId).maybeSingle();
      offseason = lg?.status === "complete";
    }
  }
  const open = deadline <= 0 || week <= deadline || offseason;
  // Dynasty setting: after the regular season, teams that are out can trade with each other (assertTradesOpen
  // checks every team in the deal). Football only: "out" comes from the playoff bracket.
  let eliminatedOpen = false;
  if (!open && settings.format === "dynasty" && settings.trades.eliminated_trading === true && !isDailySport(sport)) {
    const regular = await (await import("./lineup.server")).leagueWeeks(leagueId).catch(() => 99);
    eliminatedOpen = week > regular;
  }
  return {
    week,
    deadlineWeek: deadline > 0 ? deadline : null,
    open,
    eliminatedOpen,
    closesAt,
    review: settings.trades.review,
    reviewHours: settings.trades.review_hours,
    votesToVeto: settings.trades.votes_to_veto,
    offerHours: settings.trades.offer_hours ?? 48,
  };
}

/**
 * Deadline reminders for every league whose deadline is near (three days, one day, three
 * hours): one alert to every member, once per league per mark per deadline. Runs from the
 * reminders job; leagues with no deadline or one further out cost one settings read.
 */
export async function tradeDeadlineReminders() {
  const db = await admin();
  // Only leagues with a season under way; two reads cover every league before any per-league work.
  const { data: live } = await db.from("leagues").select("id, name, league_format").in("status", ["in_season", "active"]).limit(1000);
  const leagues = new Map(((live ?? []) as { id: string; name: string | null; league_format: string | null }[]).filter((l) => l.league_format !== "playoff").map((l) => [l.id, l]));
  if (!leagues.size) return { sent: 0 };
  const { data } = await db.from("league_settings").select("league_id, trade_json").in("league_id", [...leagues.keys()]);
  const { deadlineClock, reminderDue, reminderText } = await import("./trade-deadline");
  let sent = 0;
  for (const row of (data ?? []) as { league_id: string; trade_json: { deadline_week?: number } | null }[]) {
    // Unset means the default deadline, so only an explicit 0 can be skipped without a look.
    if (row.trade_json && Number(row.trade_json.deadline_week) === 0) continue;
    try {
      const lg = leagues.get(row.league_id);
      if (!lg) continue;
      const w = await tradeWindow(row.league_id);
      const clock = deadlineClock(w, Date.now());
      const due = clock.state === "none" || clock.state === "closed" ? null : reminderDue(clock.msLeft);
      if (!due) continue;
      const n = await import("./notify.server");
      if (!(await n.once(`trade-deadline:${row.league_id}:${w.closesAt}:${due}`))) continue;
      const { data: members } = await db.from("league_members").select("user_id").eq("league_id", row.league_id).eq("status", "active").eq("hidden", false);
      const ids = [...new Set(((members ?? []) as { user_id: string | null }[]).map((m) => m.user_id).filter((id): id is string => Boolean(id)))];
      if (!ids.length) continue;
      await n.notify(ids, "trades", { ...reminderText(due, clock.msLeft, clock.when, String(lg.name ?? "Your league")), path: "/trades?tab=deals" });
      sent++;
    } catch {
      /* one league's failure never stops the rest */
    }
  }
  return { sent };
}

/** When an offer sent now closes on its own, from the league's "Offers expire after" setting. */
async function offerExpiresAt(leagueId: string) {
  const { offerExpiry } = await import("./trade-deadline");
  return offerExpiry((await getLeagueSettings(leagueId)).trades.offer_hours ?? 48, Date.now());
}

/**
 * Closes offers nobody answered in time (status "expired") and tells the teams in them.
 * One league (the Trades screen calls it on load) or every league (the scheduled job).
 * Offers from before offers had a clock are given one here first, never under a day.
 * Only pending offers are touched: an accepted trade in review keeps its own clock.
 */
export async function expireStaleOffers(leagueId?: string) {
  const db = await admin();
  const now = Date.now();
  let open = db.from("league_trades").select("id, league_id, from_team_id, to_team_id, created_at, review_until").eq("status", "pending").limit(500);
  if (leagueId) open = open.eq("league_id", leagueId);
  const { data } = await open;
  const { backfillExpiry } = await import("./trade-deadline");
  let expired = 0;
  for (const t of (data ?? []) as { id: string; league_id: string; from_team_id: string; to_team_id: string; created_at: string; review_until: string | null }[]) {
    try {
      if (!t.review_until) {
        const at = backfillExpiry(t.created_at, (await getLeagueSettings(t.league_id)).trades.offer_hours ?? 48, now);
        if (at) await db.from("league_trades").update({ review_until: at }).eq("id", t.id).eq("status", "pending").is("review_until", null);
        continue;
      }
      if (Date.parse(t.review_until) > now) continue;
      // The league may have switched expiry off since the offer was sent: then it stands.
      if (!((await getLeagueSettings(t.league_id)).trades.offer_hours > 0)) {
        await db.from("league_trades").update({ review_until: null }).eq("id", t.id).eq("status", "pending");
        continue;
      }
      const { data: rows } = await db.from("league_trades").update({ status: "expired", resolved_at: new Date().toISOString() }).eq("id", t.id).eq("status", "pending").select("id");
      if (!rows?.length) continue;
      expired++;
      const parties = await tradeParties(t.id, t).catch(() => []);
      const teams = [...new Set([t.from_team_id, t.to_team_id, ...parties.map((p) => p.teamId)])];
      await (await import("./notify.server")).notifyTradeExpired({ tradeId: t.id, fromTeamId: t.from_team_id, teamIds: teams }).catch(() => null);
    } catch {
      /* one offer's failure never stops the rest */
    }
  }
  return { expired };
}

async function assertTradesOpen(leagueId: string, teamIds: string[]) {
  const w = await tradeWindow(leagueId);
  if (w.open) return;
  if (w.eliminatedOpen && teamIds.length > 0) {
    const { teamsOut } = await import("./season-finale.server");
    const ids = [...new Set(teamIds)];
    const out = await teamsOut(leagueId, ids).catch(() => new Set<string>());
    if (ids.every((t) => out.has(t))) return;
    throw new Error(`The trade deadline passed in Week ${w.deadlineWeek}. Only teams whose season is over can still trade, and only with each other.`);
  }
  throw new Error(`The trade deadline passed in Week ${w.deadlineWeek}.`);
}

/**
 * Who can be in a trade right now: null = every team (deadline open), [] = nobody, otherwise only these
 * teams, with each other (after the deadline, teams that are out when the league allows it). The trade
 * builder locks to this list (Dec 18, 2026, Cory: you shouldn't even be able to pick a team you can't trade with).
 */
export async function tradeableTeams(leagueId: string, teamIds: string[]): Promise<string[] | null> {
  const w = await tradeWindow(leagueId);
  if (w.open) return null;
  if (!w.eliminatedOpen) return [];
  const { teamsOut } = await import("./season-finale.server");
  const out = await teamsOut(leagueId, teamIds).catch(() => new Set<string>());
  return teamIds.filter((t) => out.has(t));
}

/** Can this team trade right now (deadline open, or it's out and the league lets eliminated teams trade)? */
export async function teamCanTrade(leagueId: string, teamId: string | null) {
  const w = await tradeWindow(leagueId);
  if (w.open) return { open: true, onlyOut: false };
  if (!w.eliminatedOpen || !teamId) return { open: false, onlyOut: false };
  const { teamIsOut } = await import("./season-finale.server");
  const out = await teamIsOut(leagueId, teamId).catch(() => false);
  return { open: out, onlyOut: out };
}


async function assertOwnsAll(leagueId: string, teamId: string, playerIds: string[]) {
  if (playerIds.length === 0) return;
  const db = await admin();
  const table = isDailySport(await leagueSport(leagueId)) ? "fantasy_rosters" : "roster_spots";
  const { data } = await db
    .from(table)
    .select("player_id")
    .eq("league_id", leagueId)
    .eq("team_id", teamId)
    .in("player_id", playerIds);
  if ((data ?? []).length !== playerIds.length) throw new Error("One of those players is no longer on that roster.");
}

/** Propose a trade between two teams in the same league. */
export async function proposeTrade(opts: {
  leagueId: string;
  userId: string;
  from: TradeSide;
  to: TradeSide;
  note: string;
}) {
  const db = await admin();
  if (opts.from.teamId === opts.to.teamId) throw new Error("Pick two different teams.");
  if (
    opts.from.playerIds.length === 0 &&
    opts.to.playerIds.length === 0 &&
    (opts.from.pickIds ?? []).length === 0 &&
    (opts.to.pickIds ?? []).length === 0
  ) {
    throw new Error("Add at least one player or pick to the trade.");
  }
  await (await import("./knockout.server")).assertKnockoutTrades(opts.leagueId, [opts.from.teamId, opts.to.teamId]);
  if ((await (await import("./lineup.server")).leagueFormatOf(opts.leagueId)) === "playoff") throw new Error("Playoff Leagues don't have trades. Use waivers between rounds.");
  await assertTradesOpen(opts.leagueId, [opts.from.teamId, opts.to.teamId]);

  await teamInLeague(opts.leagueId, opts.from.teamId);
  await teamInLeague(opts.leagueId, opts.to.teamId);
  await assertOwnsAll(opts.leagueId, opts.from.teamId, opts.from.playerIds);
  await assertOwnsAll(opts.leagueId, opts.to.teamId, opts.to.playerIds);
  await assertOwnsPicks(opts.leagueId, opts.from.teamId, opts.from.pickIds ?? []);
  await assertOwnsPicks(opts.leagueId, opts.to.teamId, opts.to.pickIds ?? []);
  await (await import("./startup-picks.server")).assertStartupBalance(opts.leagueId, sideMoves(opts.from, opts.to));
  await (await import("./contracts.server")).assertTradeCap(opts.leagueId, sideMoves(opts.from, opts.to));
  const sport = await leagueSport(opts.leagueId);

  const { data: trade, error } = await db
    .from("league_trades")
    .insert({
      league_id: opts.leagueId,
      from_team_id: opts.from.teamId,
      to_team_id: opts.to.teamId,
      note: opts.note,
      proposed_by: opts.userId,
      status: "pending",
      // While an offer is pending, review_until is when it closes on its own (null = never).
      review_until: await offerExpiresAt(opts.leagueId),
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Could not save that trade.");

  await db.from("league_trade_items").insert(tradeItemRows(trade.id, opts.leagueId, opts.from, opts.to, sport));
  await insertParties(trade.id, opts.leagueId, opts.from.teamId, [opts.to.teamId]);

  return { tradeId: trade.id };
}

async function insertParties(tradeId: string, leagueId: string, proposerTeamId: string, others: string[], allAccepted = false) {
  const db = await admin();
  const now = new Date().toISOString();
  await db.from("league_trade_parties").insert([
    { trade_id: tradeId, league_id: leagueId, team_id: proposerTeamId, is_proposer: true, accepted_at: now },
    ...others.map((team_id) => ({ trade_id: tradeId, league_id: leagueId, team_id, is_proposer: false, accepted_at: allAccepted ? now : null })),
  ]);
}

async function tradeParties(tradeId: string, fallback: { from_team_id: string; to_team_id: string }) {
  const db = await admin();
  const { data } = await db
    .from("league_trade_parties")
    .select("team_id, is_proposer, accepted_at")
    .eq("trade_id", tradeId);
  if (data && data.length >= 2) {
    return data.map((p) => ({ teamId: p.team_id, isProposer: p.is_proposer, acceptedAt: p.accepted_at }));
  }
  return [
    { teamId: fallback.from_team_id, isProposer: true, acceptedAt: new Date().toISOString() },
    { teamId: fallback.to_team_id, isProposer: false, acceptedAt: null as string | null },
  ];
}

/** Every team in a deal, in order: proposer first. */
export async function tradeTeamIds(tradeId: string) {
  const db = await admin();
  const { data: t } = await db.from("league_trades").select("from_team_id, to_team_id").eq("id", tradeId).maybeSingle();
  if (!t) return [];
  const parties = await tradeParties(tradeId, t);
  return [...parties].sort((a, b) => Number(b.isProposer) - Number(a.isProposer)).map((p) => p.teamId);
}

/**
 * Propose a deal between 2–4 teams. Every asset carries its own destination,
 * and every non-proposing team has to accept before review/execution starts.
 */
export async function proposeMultiTrade(opts: {
  leagueId: string;
  userId: string;
  proposerTeamId: string;
  teamIds: string[];
  items: MultiItem[];
  note: string;
}) {
  const teamIds = [opts.proposerTeamId, ...opts.teamIds.filter((t) => t !== opts.proposerTeamId)];
  const errors = validateMultiTrade(teamIds, opts.items);
  if (errors.length) throw new Error(errors[0]);
  await (await import("./knockout.server")).assertKnockoutTrades(opts.leagueId, teamIds);
  if ((await (await import("./lineup.server")).leagueFormatOf(opts.leagueId)) === "playoff") throw new Error("Playoff Leagues don't have trades. Use waivers between rounds.");
  await assertTradesOpen(opts.leagueId, teamIds);
  for (const t of teamIds) {
    await teamInLeague(opts.leagueId, t);
    const players = opts.items.filter((i) => i.from === t && i.kind === "player").map((i) => i.id);
    const picks = opts.items.filter((i) => i.from === t && i.kind === "pick").map((i) => i.id);
    await assertOwnsAll(opts.leagueId, t, players);
    await assertOwnsPicks(opts.leagueId, t, picks);
  }
  await (await import("./startup-picks.server")).assertStartupBalance(opts.leagueId, opts.items.map((i) => ({ kind: i.kind, id: i.id, from: i.from, to: i.to })));
  await (await import("./contracts.server")).assertTradeCap(opts.leagueId, opts.items.map((i) => ({ kind: i.kind, id: i.id, from: i.from, to: i.to })));
  const sport = await leagueSport(opts.leagueId);
  const db = await admin();
  const { data: trade, error } = await db
    .from("league_trades")
    .insert({
      league_id: opts.leagueId,
      from_team_id: teamIds[0]!,
      to_team_id: teamIds[1]!,
      note: opts.note,
      proposed_by: opts.userId,
      status: "pending",
      // While an offer is pending, review_until is when it closes on its own (null = never).
      review_until: await offerExpiresAt(opts.leagueId),
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Could not save that trade.");
  await db.from("league_trade_items").insert(
    opts.items.map((i) => ({
      trade_id: trade.id,
      league_id: opts.leagueId,
      player_key: i.kind === "player" ? i.id : null,
      pick_key: i.kind === "pick" ? i.id : null,
      asset_sport: sport,
      player_id: i.kind === "player" && sport === "nfl" ? i.id : null,
      pick_id: i.kind === "pick" && sport === "nfl" && !i.id.startsWith("su:") ? i.id : null,
      from_team_id: i.from,
      to_team_id: i.to,
    })),
  );
  await insertParties(trade.id, opts.leagueId, teamIds[0]!, teamIds.slice(1));
  return { tradeId: trade.id, teamIds };
}

/**
 * Commissioner records a trade that was already agreed on and pushes it
 * through immediately — no offer, no review window, no deadline check.
 */
export async function commishExecuteTrade(opts: {
  leagueId: string;
  userId: string;
  from: TradeSide;
  to: TradeSide;
  note: string;
}) {
  const db = await admin();
  if (opts.from.teamId === opts.to.teamId) throw new Error("Pick two different teams.");
  if (
    opts.from.playerIds.length === 0 &&
    opts.to.playerIds.length === 0 &&
    (opts.from.pickIds ?? []).length === 0 &&
    (opts.to.pickIds ?? []).length === 0
  ) {
    throw new Error("Add at least one player or pick to the trade.");
  }
  await teamInLeague(opts.leagueId, opts.from.teamId);
  await teamInLeague(opts.leagueId, opts.to.teamId);
  await assertOwnsAll(opts.leagueId, opts.from.teamId, opts.from.playerIds);
  await assertOwnsAll(opts.leagueId, opts.to.teamId, opts.to.playerIds);
  await assertOwnsPicks(opts.leagueId, opts.from.teamId, opts.from.pickIds ?? []);
  await assertOwnsPicks(opts.leagueId, opts.to.teamId, opts.to.pickIds ?? []);
  await (await import("./startup-picks.server")).assertStartupBalance(opts.leagueId, sideMoves(opts.from, opts.to));
  await (await import("./contracts.server")).assertTradeCap(opts.leagueId, sideMoves(opts.from, opts.to));
  const sport = await leagueSport(opts.leagueId);

  const { data: trade, error } = await db
    .from("league_trades")
    .insert({
      league_id: opts.leagueId,
      from_team_id: opts.from.teamId,
      to_team_id: opts.to.teamId,
      note: opts.note,
      proposed_by: opts.userId,
      status: "pending",
      // While an offer is pending, review_until is when it closes on its own (null = never).
      review_until: await offerExpiresAt(opts.leagueId),
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Could not save that trade.");

  await db.from("league_trade_items").insert(tradeItemRows(trade.id, opts.leagueId, opts.from, opts.to, sport));
  await insertParties(trade.id, opts.leagueId, opts.from.teamId, [opts.to.teamId], true);

  await executeOrThrow(opts.leagueId, trade.id, opts.userId, ["pending"]);
  return { tradeId: trade.id, status: "executed" as const };
}

type ExecuteResult = { ok: true } | { ok: false; reason: string };

/** For user actions: run the trade, or surface why it couldn't go through. */
async function executeOrThrow(leagueId: string, tradeId: string, userId: string | null, fromStatuses: string[]) {
  const result = await executeTrade(leagueId, tradeId, userId, fromStatuses);
  if (!result.ok) throw new Error(result.reason);
}

/**
 * Runs a trade exactly once. The trade is claimed first with a single
 * conditional update (only from the expected statuses), so two accepts or
 * approvals landing together can't both move players. Every asset is then
 * re-checked against current rosters: if anything changed hands since the
 * offer, the trade is cancelled instead of pulling a player off a team that
 * isn't in the deal.
 */
async function executeTrade(
  leagueId: string,
  tradeId: string,
  userId: string | null,
  fromStatuses: string[],
): Promise<ExecuteResult> {
  const db = await admin();
  const { data: claimed, error: claimError } = await db
    .from("league_trades")
    // review_until marks when processing started, so a run that dies midway can be recovered.
    .update({ status: "executing", review_until: new Date().toISOString() })
    .eq("id", tradeId)
    .eq("league_id", leagueId)
    .in("status", fromStatuses)
    .select("id");
  if (claimError) throw new Error(claimError.message);
  if (!claimed?.length) return { ok: false, reason: "That trade was already handled." };

  const sport = await leagueSport(leagueId);
  const { data: items } = await db
    .from("league_trade_items")
    .select("player_id, pick_id, player_key, pick_key, asset_sport, from_team_id, to_team_id")
    .eq("trade_id", tradeId);

  const playerItems = (items ?? []).flatMap((i) => {
    const playerId = i.player_key ?? i.player_id;
    return playerId ? [{ ...i, player_id: playerId }] : [];
  });
  const pickItems = (items ?? []).flatMap((i) => {
    const pickId = i.pick_key ?? i.pick_id;
    return pickId ? [{ ...i, pick_id: pickId }] : [];
  });

  /* Re-check that every sending team still owns what it is sending. */
  try {
    const senders = [...new Set((items ?? []).map((i) => i.from_team_id))];
    for (const teamId of senders) {
      await teamInLeague(leagueId, teamId);
      await assertOwnsAll(leagueId, teamId, playerItems.filter((i) => i.from_team_id === teamId).map((i) => i.player_id));
      await assertOwnsPicks(leagueId, teamId, pickItems.filter((i) => i.from_team_id === teamId).map((i) => i.pick_id));
    }
    for (const teamId of new Set((items ?? []).map((i) => i.to_team_id))) await teamInLeague(leagueId, teamId);
  } catch (e) {
    const reason = "This trade was cancelled because a player or pick in it changed teams after the offer.";
    await db
      .from("league_trades")
      .update({ status: "cancelled", resolved_at: new Date().toISOString(), resolved_by: userId })
      .eq("id", tradeId);
    const { data: t } = await db.from("league_trades").select("from_team_id, to_team_id").eq("id", tradeId).maybeSingle();
    await log({
      leagueId,
      kind: "trade_cancelled",
      teamId: t?.from_team_id ?? null,
      otherTeamId: t?.to_team_id ?? null,
      summary: "Trade cancelled: a player or pick in it changed teams before it went through",
      detail: { tradeId, error: e instanceof Error ? e.message : String(e) },
      userId,
    });
    return { ok: false, reason };
  }

  try {
    await (await import("./startup-picks.server")).assertStartupBalance(leagueId, [
      ...playerItems.map((i) => ({ kind: "player" as const, id: i.player_id, from: i.from_team_id, to: i.to_team_id })),
      ...pickItems.map((i) => ({ kind: "pick" as const, id: i.pick_id, from: i.from_team_id, to: i.to_team_id })),
    ]);
    await (await import("./contracts.server")).assertTradeCap(leagueId, [
      ...playerItems.map((i) => ({ kind: "player" as const, id: i.player_id, from: i.from_team_id, to: i.to_team_id })),
      ...pickItems.map((i) => ({ kind: "pick" as const, id: i.pick_id, from: i.from_team_id, to: i.to_team_id })),
    ]);
  } catch (e) {
    await db.from("league_trades").update({ status: "cancelled", resolved_at: new Date().toISOString(), resolved_by: userId }).eq("id", tradeId);
    return { ok: false, reason: e instanceof Error ? e.message : "That trade can't go through." };
  }

  /* Grade the deal while the pre-trade rosters are still intact. Never blocks the trade. */
  const sides = [...new Set((items ?? []).map((i) => i.from_team_id))];
  if (sides.length > 0) {
    const [teamA, teamB] = [sides[0]!, sides[1] ?? sides[0]!];
    const { publishTradeNews } = await import("./trade-news.server");
    await publishTradeNews({
      leagueId,
      tradeId,
      teamAId: teamA,
      teamBId: teamB,
      sendA: playerItems.filter((i) => i.from_team_id === teamA).map((i) => i.player_id),
      sendB: playerItems.filter((i) => i.from_team_id === teamB).map((i) => i.player_id),
      // Picks are part of the price: without them a star-for-picks deal graded as a giveaway.
      picksA: pickItems.filter((i) => i.from_team_id === teamA).map((i) => i.pick_id),
      picksB: pickItems.filter((i) => i.from_team_id === teamB).map((i) => i.pick_id),
    }).catch(() => null);
  }

  for (const item of playerItems) {
    if (isDailySport(sport)) {
      await db.from("fantasy_rosters").update({ team_id: item.to_team_id, acquired_via: "trade" }).eq("league_id", leagueId).eq("player_id", item.player_id);
      // A traded taxi player joins the new team's active roster (no-op before 0263).
      await db.from("fantasy_rosters").update({ taxi: false } as never).eq("league_id", leagueId).eq("player_id", item.player_id).then(() => null, () => null);
    } else {
      await db.from("roster_spots").update({ team_id: item.to_team_id, acquisition: "trade" }).eq("league_id", leagueId).eq("player_id", item.player_id);
    }
  }
  if (sport === "nfl" && playerItems.length) {
    // Past weeks keep their lineups; this week a traded player who already played as a starter still counts for the team he played for.
    const moved = playerItems.map((i) => i.player_id).filter((id): id is string => Boolean(id));
    await (await import("./lineup.server")).releaseFromLineups(leagueId, moved).catch(() => null);
    await (await import("./dynasty.server")).clearTaxi(leagueId, moved).catch(() => null);
  }

  // Seat the arriving players on each team's bench so they show up right away.
  if (sport === "nfl") {
    const { seatNewPlayers } = await import("./lineup.server");
    await seatNewPlayers(leagueId, (items ?? []).flatMap((i) => [i.to_team_id, i.from_team_id])).catch(() => null);
  }

  // Dynasty picks change hands, keeping a trail of who owned them before.
  for (const item of pickItems) {
    if (String(item.pick_id).startsWith("su:")) {
      await (await import("./startup-picks.server")).transferStartupPick(leagueId, item.pick_id, item.from_team_id, item.to_team_id);
      continue;
    }
    if (isDailySport(sport)) {
      await db.from("hoops_draft_picks").update({ owner_team: item.to_team_id }).eq("league_id", leagueId).eq("id", item.pick_id);
      continue;
    }
    const { data: pick } = await db
      .from("dynasty_pick_assets")
      .select("lineage")
      .eq("id", item.pick_id)
      .maybeSingle();
    const lineage = Array.isArray(pick?.lineage) ? pick!.lineage : [];
    await db
      .from("dynasty_pick_assets")
      .update({
        current_team_id: item.to_team_id,
        lineage: [...lineage, { from: item.from_team_id, to: item.to_team_id, tradeId, at: new Date().toISOString() }] as never,
      })
      .eq("id", item.pick_id);
    // If this year's rookie draft is running, the pick's new owner is the one on the clock for it.
    await (await import("./dynasty.server")).followTradedPick(leagueId, item.pick_id, item.to_team_id).catch(() => null);
  }


  await db
    .from("league_trades")
    .update({ status: "executed", resolved_at: new Date().toISOString(), resolved_by: userId })
    .eq("id", tradeId);

  const { data: trade } = await db
    .from("league_trades")
    .select("from_team_id, to_team_id")
    .eq("id", tradeId)
    .maybeSingle();
  const names = await playersByIds(playerItems.map((i) => i.player_id), sport).catch(() => new Map<string, { name: string }>());
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const teamName = (id: string) => teams?.find((t) => t.id === id)?.name ?? "Team";

  await log({
    leagueId,
    kind: "trade",
    teamId: trade?.from_team_id ?? null,
    otherTeamId: trade?.to_team_id ?? null,
    summary: `Trade completed: ${[...new Set((items ?? []).map((i) => i.from_team_id))].map(teamName).join(" ↔ ")} — ${[
      ...playerItems.map((i) => names.get(i.player_id)?.name ?? "player"),
      ...pickItems.map(() => "draft pick"),
    ].join(", ")}`,
    detail: { tradeId },
    userId,
  });
  return { ok: true };
}

/**
 * A commissioner shouldn't approve or veto a deal their own team is in. If the
 * league has another commissioner or co-commissioner, that person has to do it;
 * a league with only one commissioner still lets them act so trades never stall.
 */
async function assertNotOwnTradeReview(leagueId: string, userId: string, partyTeamIds: string[], myTeamIds: string[]) {
  if (!myTeamIds.some((t) => partyTeamIds.includes(t))) return;
  const db = await admin();
  const { count } = await db
    .from("league_members")
    .select("id", { count: "exact", head: true })
    .eq("league_id", leagueId)
    .eq("status", "active")
    .in("role", ["commissioner", "co_commissioner"])
    .neq("user_id", userId);
  if ((count ?? 0) > 0) throw new Error("Another commissioner has to review trades involving your team.");
}

/**
 * Accept, reject or cancel a trade. When league settings require commissioner
 * review, accepting parks the trade in review instead of executing it.
 */
export async function respondToTrade(opts: {
  leagueId: string;
  tradeId: string;
  userId: string;
  action: "accept" | "reject" | "cancel" | "approve" | "veto";
  isCommish: boolean;
  myTeamIds: string[];
}) {
  const db = await admin();
  const { data: trade } = await db
    .from("league_trades")
    .select("id, league_id, status, from_team_id, to_team_id, proposed_by, review_until")
    .eq("id", opts.tradeId)
    .maybeSingle();
  if (!trade || trade.league_id !== opts.leagueId) throw new Error("That trade does not exist.");
  if (trade.status === "executed" || trade.status === "executing") throw new Error("That trade is already done.");
  if (trade.status === "expired") throw new Error("That offer expired. Send a new one to pick it back up.");
  // An offer past its time can't be accepted even if the sweep hasn't reached it yet.
  if (trade.status === "pending" && opts.action === "accept" && trade.review_until && Date.parse(trade.review_until) <= Date.now()) {
    await expireStaleOffers(opts.leagueId).catch(() => null);
    throw new Error("That offer expired. Send a new one to pick it back up.");
  }

  const mine = (id: string) => opts.myTeamIds.includes(id);
  const parties = await tradeParties(trade.id, trade);
  const myParty = parties.find((p) => !p.isProposer && mine(p.teamId));

  /** Moves the trade to a final status only if it is still open, so a resolved trade can't be reopened. */
  const close = async (status: string, from: string[]) => {
    const { data: rows, error } = await db
      .from("league_trades")
      .update({ status, resolved_at: new Date().toISOString(), resolved_by: opts.userId })
      .eq("id", trade.id)
      .in("status", from)
      .select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("That trade was already handled.");
  };

  if (opts.action === "cancel") {
    if (!mine(trade.from_team_id) && !opts.isCommish) throw new Error("Only the proposing team can cancel.");
    await close("cancelled", ["pending", "in_review"]);
    return { status: "cancelled" as const };
  }

  if (opts.action === "reject") {
    if (!myParty && !opts.isCommish) throw new Error("Only a team in the deal can turn it down.");
    await close("rejected", ["pending"]);
    return { status: "rejected" as const };
  }

  if (opts.action === "veto") {
    if (!opts.isCommish) throw new Error("Commissioner only.");
    await assertNotOwnTradeReview(opts.leagueId, opts.userId, parties.map((p) => p.teamId), opts.myTeamIds);
    await close("vetoed", ["pending", "in_review"]);
    await log({
      leagueId: opts.leagueId,
      kind: "trade_veto",
      teamId: trade.from_team_id,
      otherTeamId: trade.to_team_id,
      summary: "Commissioner vetoed a trade",
      detail: { tradeId: trade.id },
      userId: opts.userId,
    });
    return { status: "vetoed" as const };
  }

  if (opts.action === "approve") {
    // "Process now": the commissioner pushes an accepted trade through without waiting out
    // the review time. If a player in it already played this week it still waits for the clear.
    if (!opts.isCommish) throw new Error("Commissioner only.");
    if (trade.status !== "in_review") throw new Error("Only trades that every team accepted can be processed.");
    await assertNotOwnTradeReview(opts.leagueId, opts.userId, parties.map((p) => p.teamId), opts.myTeamIds);
    const when = await tradeProcessAt(opts.leagueId, trade.id, new Date());
    if (when.waitingOnGames) {
      await db.from("league_trades").update({ review_until: when.at.toISOString() }).eq("id", trade.id).eq("status", "in_review");
      return { status: "in_review" as const, reviewUntil: when.at.toISOString(), waitingOnGames: true };
    }
    await executeOrThrow(opts.leagueId, trade.id, opts.userId, ["in_review"]);
    return { status: "executed" as const };
  }

  // accept
  if (!myParty && !opts.isCommish) throw new Error("Only a team in the deal can accept.");
  if (trade.status !== "pending") throw new Error("That trade is not waiting on answers.");
  await assertTradesOpen(opts.leagueId, parties.map((p) => p.teamId));
  const now = new Date().toISOString();
  const accepting = myParty ? [myParty.teamId] : waitingOn(parties); // commish accepts for everyone
  if (accepting.length) {
    await db.from("league_trade_parties").update({ accepted_at: now }).eq("trade_id", trade.id).in("team_id", accepting);
  }
  const after = parties.map((p) => (accepting.includes(p.teamId) ? { ...p, acceptedAt: now } : p));
  if (!allAccepted(after)) {
    return { status: "pending" as const, waitingOn: waitingOn(after) };
  }
  const settings = await getLeagueSettings(opts.leagueId);
  const hours = settings.trades.review === "none" ? 0 : Math.max(1, Math.floor(settings.trades.review_hours ?? 24));
  const when = await tradeProcessAt(opts.leagueId, trade.id, new Date(Date.now() + hours * 3_600_000));
  if (settings.trades.review === "none" && !when.waitingOnGames) {
    await executeOrThrow(opts.leagueId, trade.id, opts.userId, ["pending"]);
    return { status: "executed" as const };
  }
  const reviewUntil = when.at.toISOString();
  const { data: moved } = await db
    .from("league_trades")
    .update({ status: "in_review", review_until: reviewUntil })
    .eq("id", trade.id)
    .eq("status", "pending")
    .select("id");
  if (!moved?.length) return { status: "in_review" as const, reviewUntil };
  await log({
    leagueId: opts.leagueId,
    kind: "trade_review",
    teamId: trade.from_team_id,
    otherTeamId: trade.to_team_id,
    summary: `Trade accepted. Goes through ${new Date(reviewUntil).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" })} ET${when.waitingOnGames ? " (a player in it already played this week)" : ""}`,
    detail: { tradeId: trade.id, reviewUntil, review: settings.trades.review },
    userId: opts.userId,
  });
  return { status: "in_review" as const, reviewUntil, waitingOnGames: when.waitingOnGames };
}

/**
 * When an accepted trade may go through: no earlier than `base`, and never while a player in it
 * has already played in the CURRENT fantasy week (his points would count for both teams). That
 * hold ends when the next fantasy week starts (Tuesday 12 AM ET, after Monday night is final),
 * not at the Wednesday waiver clear: the waiver wait is about free agents, and a finished week's
 * games can't be double-counted. (Dec 1, 2026, Cory: a trade made during MNF was held until
 * Wednesday 6 AM.)
 */
export async function tradeProcessAt(leagueId: string, tradeId: string, base: Date): Promise<{ at: Date; waitingOnGames: boolean }> {
  const sport = await leagueSport(leagueId);
  if (sport !== "nfl") return { at: base, waitingOnGames: false };
  const db = await admin();
  const { data: items } = await db.from("league_trade_items").select("player_id, player_key").eq("trade_id", tradeId);
  const ids = [...new Set((items ?? []).flatMap((i) => (i.player_key ?? i.player_id ? [String(i.player_key ?? i.player_id)] : [])))];
  if (!ids.length) return { at: base, waitingOnGames: false };
  const now = new Date();
  const { season, week } = await currentWeek();
  const [{ data: byClock }, { data: byFeed }, { data: players }, { canonicalTeamCode }, { nextFantasyWeekStart }] = await Promise.all([
    db.from("nfl_games").select("home_team, away_team").eq("season", season).eq("week", week).lte("kickoff", now.toISOString()),
    // A game the feed already shows as on or over counts as played even if its stored kickoff hasn't caught up.
    db.from("nfl_games").select("home_team, away_team").eq("season", season).eq("week", week).in("status", ["in", "post"]),
    db.from("nfl_players").select("id, nfl_team").in("id", ids),
    import("./nfl-team-codes"),
    import("./waiver-rules"),
  ]);
  const playedTeams = new Set<string>();
  for (const g of [...(byClock ?? []), ...(byFeed ?? [])]) for (const t of [g.home_team, g.away_team]) if (t) playedTeams.add(canonicalTeamCode(String(t)) ?? String(t));
  const played = (players ?? []).some((p) => {
    const t = canonicalTeamCode(String(p.nfl_team ?? "")) ?? String(p.nfl_team ?? "");
    return Boolean(t) && playedTeams.has(t);
  });
  if (!played) return { at: base, waitingOnGames: false };
  // The Tuesday that ends THIS fantasy week. Counted from two days back so that, if it's already
  // Tuesday and the week is still held because Monday night isn't marked final yet, the time is
  // in the past and the 15-minute job keeps checking, instead of the trade waiting a whole week.
  const until = nextFantasyWeekStart(new Date(now.getTime() - 2 * 86_400_000));
  return { at: until > base ? until : base, waitingOnGames: true };
}

/** A league member votes to veto a trade that is in review. */
export async function voteOnTrade(opts: {
  leagueId: string;
  tradeId: string;
  userId: string;
  vote: "veto" | "allow";
}) {
  const db = await admin();
  const settings = await getLeagueSettings(opts.leagueId);
  if (settings.trades.review !== "league_vote") throw new Error("This league does not vote on trades.");

  const { data: trade } = await db
    .from("league_trades")
    .select("id, league_id, status, from_team_id, to_team_id")
    .eq("id", opts.tradeId)
    .maybeSingle();
  if (!trade || trade.league_id !== opts.leagueId) throw new Error("That trade does not exist.");
  if (trade.status !== "in_review") throw new Error("That trade is not open for voting.");

  // Teams in the deal don't get a say in vetoing it.
  const parties = await tradeParties(trade.id, trade);
  const owned = await (await import("./team-access.server")).managedTeamIds(opts.userId, opts.leagueId);
  if (owned.some((id) => parties.some((p) => p.teamId === id))) {
    throw new Error("Teams in this trade can't vote on it.");
  }

  await db.from("league_trade_votes").upsert(
    { league_id: opts.leagueId, trade_id: opts.tradeId, user_id: opts.userId, vote: opts.vote },
    { onConflict: "trade_id,user_id" },
  );

  const { count } = await db
    .from("league_trade_votes")
    .select("id", { count: "exact", head: true })
    .eq("trade_id", opts.tradeId)
    .eq("vote", "veto");
  const vetoes = count ?? 0;
  const needed = Math.max(1, Math.floor(settings.trades.votes_to_veto ?? 4));

  if (vetoes >= needed) {
    await db
      .from("league_trades")
      .update({ status: "vetoed", resolved_at: new Date().toISOString() })
      .eq("id", opts.tradeId)
      .eq("status", "in_review");
    await log({
      leagueId: opts.leagueId,
      kind: "trade_veto",
      teamId: trade.from_team_id,
      otherTeamId: trade.to_team_id,
      summary: `League vote overturned a trade (${vetoes} of ${needed} vetoes)`,
      detail: { tradeId: opts.tradeId, vetoes, needed },
      userId: opts.userId,
    });
    return { status: "vetoed" as const, vetoes, needed };
  }
  return { status: "in_review" as const, vetoes, needed };
}

/**
 * Executes any trade whose review window has run out without enough vetoes.
 * Run from the scheduled job and whenever the trades screen loads.
 */
export async function settleDueTrades(leagueId: string) {
  const db = await admin();
  const settings = await getLeagueSettings(leagueId);
  // A run that died midway ("executing" for over 3 minutes): finish it if every player
  // already moved, else put it back so it goes through on the next pass.
  // A live run always stamps review_until with its start time, so a time in the future (or none)
  // means it got stuck before that stamp existed and is safe to recover now.
  const now = Date.now();
  const { data: stuckAll } = await db
    .from("league_trades")
    .select("id, review_until")
    .eq("league_id", leagueId)
    .eq("status", "executing");
  const stuck = (stuckAll ?? []).filter((t) => {
    const at = t.review_until ? Date.parse(t.review_until) : NaN;
    return !Number.isFinite(at) || at <= now - 3 * 60_000 || at > now + 60_000;
  });
  for (const t of stuck ?? []) await recoverTrade(leagueId, t.id).catch(() => null);
  const { data: dueNow } = await db
    .from("league_trades")
    .select("id")
    .eq("league_id", leagueId)
    .eq("status", "in_review")
    .not("review_until", "is", null)
    .lte("review_until", new Date().toISOString());
  // Also a trade held for games whose review time itself is over: once its players' week is done
  // it goes now, instead of waiting out a later time stamped by the old rule (or a past hold).
  const due = [...(dueNow ?? [])];
  {
    const { data: later } = await db
      .from("league_trades")
      .select("id")
      .eq("league_id", leagueId)
      .eq("status", "in_review")
      .gt("review_until", new Date().toISOString());
    if (later?.length) {
      const hours = settings.trades.review === "none" ? 0 : Math.max(1, Math.floor(settings.trades.review_hours ?? 24));
      const { data: parties } = await db.from("league_trade_parties").select("trade_id, accepted_at").in("trade_id", later.map((t) => t.id));
      for (const t of later) {
        const times = (parties ?? []).filter((p) => p.trade_id === t.id).map((p) => (p.accepted_at ? Date.parse(p.accepted_at) : NaN));
        if (!times.length || times.some((x) => !Number.isFinite(x))) continue;
        if (Math.max(...times) + hours * 3_600_000 <= now) due.push(t);
      }
    }
  }

  let settled = 0;
  for (const t of due ?? []) {
    // A player in it played after it was accepted: wait for the weekly clear.
    const when = await tradeProcessAt(leagueId, t.id, new Date()).catch(() => ({ at: new Date(), waitingOnGames: false }));
    if (when.waitingOnGames) {
      await db.from("league_trades").update({ review_until: when.at.toISOString() }).eq("id", t.id).eq("status", "in_review");
      continue;
    }
    if (settings.trades.review === "league_vote") {
      const { count } = await db
        .from("league_trade_votes")
        .select("id", { count: "exact", head: true })
        .eq("trade_id", t.id)
        .eq("vote", "veto");
      if ((count ?? 0) >= Math.max(1, Math.floor(settings.trades.votes_to_veto ?? 4))) {
        await db.from("league_trades").update({ status: "vetoed", resolved_at: new Date().toISOString() }).eq("id", t.id).eq("status", "in_review");
        continue;
      }
      if ((await executeTrade(leagueId, t.id, null, ["in_review"])).ok) settled++;
      continue;
    }
    // Commissioner review is approve-by-default (ESPN-style): it goes through when the review
    // time ends unless the commissioner vetoed it; they can also push it through sooner.
    if ((await executeTrade(leagueId, t.id, null, ["in_review"])).ok) settled++;
  }
  return { settled };
}

/** Finish or reset a trade whose processing run stopped partway. */
async function recoverTrade(leagueId: string, tradeId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const { data: items } = await db.from("league_trade_items").select("player_id, player_key, to_team_id").eq("trade_id", tradeId);
  const players = (items ?? []).flatMap((i) => (i.player_key ?? i.player_id ? [{ id: String(i.player_key ?? i.player_id), to: i.to_team_id }] : []));
  let moved = 0;
  if (players.length) {
    const ids = players.map((p) => p.id);
    const { data: rows } = isDailySport(sport)
      ? await db.from("fantasy_rosters").select("player_id, team_id").eq("league_id", leagueId).in("player_id", ids)
      : await db.from("roster_spots").select("player_id, team_id").eq("league_id", leagueId).in("player_id", ids);
    const at = new Map((rows ?? []).map((r) => [String(r.player_id), r.team_id as string]));
    moved = players.filter((p) => at.get(p.id) === p.to).length;
  }
  if (players.length && moved === players.length) {
    await db.from("league_trades").update({ status: "executed", resolved_at: new Date().toISOString() }).eq("id", tradeId).eq("status", "executing");
    if (sport === "nfl") await (await import("./lineup.server")).seatNewPlayers(leagueId, [...new Set((items ?? []).map((i) => i.to_team_id))]).catch(() => null);
    return;
  }
  if (moved === 0) {
    // Nothing moved: back in line to go through now.
    await db.from("league_trades").update({ status: "in_review", review_until: new Date().toISOString() }).eq("id", tradeId).eq("status", "executing");
    return;
  }
  // Partly moved: finish moving the rest to where the deal sends them.
  for (const p of players) {
    if (isDailySport(sport)) await db.from("fantasy_rosters").update({ team_id: p.to, acquired_via: "trade" }).eq("league_id", leagueId).eq("player_id", p.id);
    else await db.from("roster_spots").update({ team_id: p.to, acquisition: "trade" }).eq("league_id", leagueId).eq("player_id", p.id);
  }
  await db.from("league_trades").update({ status: "executed", resolved_at: new Date().toISOString() }).eq("id", tradeId).eq("status", "executing");
  if (sport === "nfl") await (await import("./lineup.server")).seatNewPlayers(leagueId, [...new Set((items ?? []).map((i) => i.to_team_id))]).catch(() => null);
}

/** 15-minute job: every league with an accepted trade that's due (or a stuck run). */
export async function settleAllDueTrades() {
  const db = await admin();
  const { data } = await db
    .from("league_trades")
    .select("league_id")
    .eq("status", "in_review")
    .lte("review_until", new Date().toISOString())
    .limit(500);
  const { data: stuck } = await db.from("league_trades").select("league_id").eq("status", "executing").limit(200);
  const leagues = [...new Set([...(data ?? []), ...(stuck ?? [])].map((r) => r.league_id as string))];
  let settled = 0;
  for (const id of leagues) settled += (await settleDueTrades(id).catch(() => ({ settled: 0 }))).settled;
  return { leagues: leagues.length, settled };
}


function ordinalRound(round: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = round % 100;
  return s[(v - 20) % 10] ?? s[v] ?? "th";
}

/** Trades plus their items for one league, newest first. */
export async function listTrades(leagueId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const { data: trades } = await db
    .from("league_trades")
    .select("id, from_team_id, to_team_id, status, note, created_at, resolved_at, review_until")
    .eq("league_id", leagueId)
    .order("created_at", { ascending: false });

  const ids = (trades ?? []).map((t) => t.id);
  const [{ data: items }, { data: partyRows }] = ids.length
    ? await Promise.all([
        db.from("league_trade_items").select("id, trade_id, player_id, pick_id, player_key, pick_key, asset_sport, from_team_id, to_team_id").in("trade_id", ids),
        db.from("league_trade_parties").select("trade_id, team_id, is_proposer, accepted_at").in("trade_id", ids),
      ])
    : [{ data: [] as never[] }, { data: [] as never[] }];

  const itemPlayerIds = (items ?? []).flatMap((item) => {
    const id = item.player_key ?? item.player_id;
    return id ? [id] : [];
  });
  const playerMap = await playersByIds(itemPlayerIds, sport);
  const allPickIds = (items ?? []).flatMap((item) => {
    const id = item.pick_key ?? item.pick_id;
    return id ? [id] : [];
  });
  const itemPickIds = allPickIds.filter((id) => !id.startsWith("su:"));
  // Startup picks: "Startup 1.04" while the board exists, else "Startup Rd 1".
  const startupNames = new Map<string, string>();
  if (allPickIds.some((id) => id.startsWith("su:"))) {
    const sp = await import("./startup-picks");
    const live = new Map((await (await import("./startup-picks.server")).listStartupPicks(leagueId).catch(() => [])).map((p) => [p.id, p.label]));
    for (const id of allPickIds) if (sp.isStartupPick(id)) startupNames.set(id, live.get(id) ?? `Startup Rd ${sp.parseStartupPick(id)?.round ?? "?"}`);
  }
  const pickMap = new Map<string, { season: number; round: number; slot?: number | null }>();
  if (itemPickIds.length) {
    const { data: pickRows } = isDailySport(sport)
      ? await db.from("hoops_draft_picks").select("id, season, round").in("id", itemPickIds)
      : await db.from("dynasty_pick_assets").select("id, season, round, slot").in("id", itemPickIds);
    for (const pick of pickRows ?? []) pickMap.set(pick.id, pick);
  }
  // Pick values in the same units as player values (the league value board), so a side's
  // grade counts the picks it got. Picks no longer on the board (used or old) use the
  // standard pick curve.
  const pickValueOf = new Map<string, number>();
  if (itemPickIds.length && !isDailySport(sport)) {
    const board = await (await import("./admin-trade-lab.server")).cachedValueBoard(leagueId).catch(() => null);
    const live = new Map((board?.assets ?? []).filter((a) => a.kind === "pick").map((a) => [a.id.replace(/^pick:/, ""), a.value]));
    const { pickValue } = await import("./dynasty");
    const thisYear = new Date().getFullYear() + (new Date().getMonth() >= 2 ? 1 : 0);
    for (const id of itemPickIds) {
      const pk = pickMap.get(id);
      pickValueOf.set(id, live.get(id) ?? (pk ? pickValue(pk.round, null, Math.max(0, pk.season - thisYear)) : 0));
    }
  }
  return {
    trades: (trades ?? []).map((t) => ({
      id: t.id,
      fromTeamId: t.from_team_id,
      toTeamId: t.to_team_id,
      status: t.status,
      note: t.note,
      createdAt: t.created_at,
      resolvedAt: t.resolved_at,
      reviewUntil: t.review_until,
      /** Set by the trades list for viewers outside a private offer (contents removed). */
      hidden: false as boolean,
      parties: (() => {
        const rows = (partyRows ?? []).filter((p) => p.trade_id === t.id);
        const list = rows.length >= 2
          ? rows.map((p) => ({ teamId: p.team_id, isProposer: p.is_proposer, acceptedAt: p.accepted_at }))
          : [
              { teamId: t.from_team_id, isProposer: true, acceptedAt: t.created_at },
              { teamId: t.to_team_id, isProposer: false, acceptedAt: t.status === "executed" || t.status === "in_review" ? t.created_at : null },
            ];
        return list.sort((a, b) => Number(b.isProposer) - Number(a.isProposer));
      })(),
      items: (items ?? [])
        .filter((i) => i.trade_id === t.id)
        .map((i) => {
          const playerId = i.player_key ?? i.player_id;
          const pickId = i.pick_key ?? i.pick_id;
          const pick = pickId ? pickMap.get(pickId) : null;
          const player = playerId ? playerMap.get(playerId) : null;
          return {
            id: i.id,
            playerId,
            pickId,
            fromTeamId: i.from_team_id,
            toTeamId: i.to_team_id,
            name: pickId && startupNames.has(pickId)
              ? startupNames.get(pickId)!
              : pick
                ? `${pick.season} ${pick.round}${pick.slot ? `.${String(pick.slot).padStart(2, "0")}` : ordinalRound(pick.round)}`
                : (player?.name ?? "Player"),
            position: pick || (pickId && startupNames.has(pickId)) ? "PICK" : (player?.position ?? ""),
            nflTeam: pick ? "" : (player?.nflTeam ?? ""),
            pickValue: pickId ? pickValueOf.get(pickId) ?? null : null,
          };
        }),
    })),
  };
}

export async function listTransactions(leagueId: string, limit = 50) {
  const db = await admin();
  const { data } = await db
    .from("league_transactions")
    .select("id, kind, team_id, other_team_id, summary, created_at, detail")
    .eq("league_id", leagueId)
    .order("created_at", { ascending: false })
    .limit(limit);
  // Pickups carry the players so screens can show who moved (photo, position, team).
  const ids = new Set<string>();
  for (const r of data ?? []) {
    const d = (r.detail ?? {}) as { addPlayerId?: string | null; dropPlayerId?: string | null };
    if (d.addPlayerId) ids.add(d.addPlayerId);
    if (d.dropPlayerId) ids.add(d.dropPlayerId);
  }
  const sport = ids.size ? await leagueSport(leagueId) : "nfl";
  const people = new Map<string, PlayerLite & { headshot: string | null }>();
  if (ids.size) {
    if (isDailySport(sport)) {
      const { data: ps } = await db.from("fantasy_players").select("id, full_name, positions, team_code, headshot_url").in("id", [...ids]);
      for (const p of ps ?? []) people.set(p.id, { id: p.id, name: p.full_name, position: p.positions?.[0] ?? "UTIL", nflTeam: p.team_code ?? "", headshot: p.headshot_url });
    } else {
      const { data: ps } = await db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url").in("id", [...ids]);
      for (const p of ps ?? []) people.set(p.id, { id: p.id, name: p.full_name, position: p.position, nflTeam: p.nfl_team ?? "", headshot: p.headshot_url });
    }
  }
  return {
    rows: (data ?? []).map((r) => {
      const d = (r.detail ?? {}) as { addPlayerId?: string | null; dropPlayerId?: string | null; via?: string | null };
      return {
        id: r.id,
        kind: r.kind,
        teamId: r.team_id,
        otherTeamId: r.other_team_id,
        summary: r.summary,
        createdAt: r.created_at,
        added: d.addPlayerId ? people.get(d.addPlayerId) ?? null : null,
        dropped: d.dropPlayerId ? people.get(d.dropPlayerId) ?? null : null,
        via: d.via ?? null,
      };
    }),
  };
}
