/**
 * Roster transactions for our own engine: add, drop, trade.
 * Everything here is league-scoped and writes an entry to league_transactions
 * so the league can see exactly what happened and when.
 */
import { getLeagueSettings } from "./engine.server";
import { currentWeek } from "./lineup.server";
import { isDailySport, type DailySport } from "./fantasy-sports";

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
}) {
  const db = await admin();
  const team = await teamInLeague(opts.leagueId, opts.teamId);
  const names = await playersByIds([opts.addPlayerId, opts.dropPlayerId].filter(Boolean) as string[]);
  const { week } = await currentWeek();

  if (opts.addPlayerId && !opts.byCommish) {
    const left = await acquisitionsLeft(opts.leagueId, opts.teamId, week);
    if (left !== null && left <= 0) {
      throw new Error("You have used all of your adds for this week.");
    }
  }


  if (opts.dropPlayerId) {
    const { error } = await db
      .from("roster_spots")
      .delete()
      .eq("league_id", opts.leagueId)
      .eq("team_id", opts.teamId)
      .eq("player_id", opts.dropPlayerId);
    if (error) throw new Error("Could not drop that player.");
    await db
      .from("lineup_slots")
      .update({ player_id: null })
      .eq("league_id", opts.leagueId)
      .eq("player_id", opts.dropPlayerId);
    const w = await import("./waivers.server");
    await w.placeOnWaivers(opts.leagueId, opts.dropPlayerId).catch(() => null);
  }

  if (opts.addPlayerId) {
    await assertFreeAgent(opts.leagueId, opts.addPlayerId);
    if (!opts.viaWaiver && !opts.byCommish) {
      const w = await import("./waivers.server");
      if (await w.isOnWaivers(opts.leagueId, opts.addPlayerId)) {
        throw new Error("That player is on waivers — put in a claim instead.");
      }
      if (await w.gameLockedUntil("nfl", opts.addPlayerId)) {
        throw new Error("His game has already started — he can't be added until next week.");
      }
    }
    const limit = await rosterLimit(opts.leagueId);
    const { count } = await db
      .from("roster_spots")
      .select("id", { count: "exact", head: true })
      .eq("league_id", opts.leagueId)
      .eq("team_id", opts.teamId);
    if ((count ?? 0) >= limit) throw new Error("Roster is full — drop someone first.");
    const { error } = await db.from("roster_spots").insert({
      league_id: opts.leagueId,
      team_id: opts.teamId,
      player_id: opts.addPlayerId,
      acquisition: opts.byCommish ? "commissioner" : opts.viaWaiver ? "waiver" : "free_agent",
    });
    if (error) throw new Error("Could not add that player.");
    await db
      .from("league_waiver_assets")
      .delete()
      .eq("league_id", opts.leagueId)
      .eq("asset_sport", "nfl")
      .eq("player_key", opts.addPlayerId);
  }

  if (opts.addPlayerId) {
    const { seatNewPlayers } = await import("./lineup.server");
    await seatNewPlayers(opts.leagueId, [opts.teamId]);
  }


  const added = opts.addPlayerId ? names.get(opts.addPlayerId)?.name : null;
  const dropped = opts.dropPlayerId ? names.get(opts.dropPlayerId)?.name : null;
  const summary = [added ? `added ${added}` : null, dropped ? `dropped ${dropped}` : null]
    .filter(Boolean)
    .join(" and ");

  await log({
    leagueId: opts.leagueId,
    kind: opts.addPlayerId && opts.dropPlayerId ? "add_drop" : opts.addPlayerId ? "add" : "drop",
    teamId: opts.teamId,
    summary: `${team.name} ${summary}${opts.byCommish ? " (commissioner)" : ""}`,
    detail: { addPlayerId: opts.addPlayerId ?? null, dropPlayerId: opts.dropPlayerId ?? null, week },
    userId: opts.userId,
  });

  return { ok: true as const };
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
    await db
      .from("lineup_slots")
      .update({ player_id: null })
      .eq("league_id", opts.leagueId)
      .eq("player_id", opts.playerId);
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
async function assertOwnsPicks(leagueId: string, teamId: string, pickIds: string[]) {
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
      pick_id: sport === "nfl" ? pickId : null,
      from_team_id: a.teamId,
      to_team_id: b.teamId,
    })),
  ];
  return [...side(from, to), ...side(to, from)];
}

/** Trades stop at the league's deadline week. */
export async function tradeWindow(leagueId: string) {
  const settings = await getLeagueSettings(leagueId);
  const { week } = await currentWeek();
  const deadline = Math.floor(settings.trades.deadline_week ?? 0);
  return {
    week,
    deadlineWeek: deadline > 0 ? deadline : null,
    open: deadline <= 0 || week <= deadline,
    review: settings.trades.review,
    reviewHours: settings.trades.review_hours,
    votesToVeto: settings.trades.votes_to_veto,
  };
}

async function assertTradesOpen(leagueId: string) {
  const w = await tradeWindow(leagueId);
  if (!w.open) throw new Error(`The trade deadline passed in Week ${w.deadlineWeek}.`);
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
  await assertTradesOpen(opts.leagueId);

  await teamInLeague(opts.leagueId, opts.from.teamId);
  await teamInLeague(opts.leagueId, opts.to.teamId);
  await assertOwnsAll(opts.leagueId, opts.from.teamId, opts.from.playerIds);
  await assertOwnsAll(opts.leagueId, opts.to.teamId, opts.to.playerIds);
  await assertOwnsPicks(opts.leagueId, opts.from.teamId, opts.from.pickIds ?? []);
  await assertOwnsPicks(opts.leagueId, opts.to.teamId, opts.to.pickIds ?? []);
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
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Could not save that trade.");

  await db.from("league_trade_items").insert(tradeItemRows(trade.id, opts.leagueId, opts.from, opts.to, sport));

  return { tradeId: trade.id };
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
    })
    .select("id")
    .single();
  if (error || !trade) throw new Error("Could not save that trade.");

  await db.from("league_trade_items").insert(tradeItemRows(trade.id, opts.leagueId, opts.from, opts.to, sport));

  await executeTrade(opts.leagueId, trade.id, opts.userId);
  return { tradeId: trade.id, status: "executed" as const };
}

async function executeTrade(leagueId: string, tradeId: string, userId: string | null) {
  const db = await admin();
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

  /* Grade the deal while the pre-trade rosters are still intact. */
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
    });
  }

  for (const item of playerItems) {
    if (isDailySport(sport)) {
      await db.from("fantasy_rosters").update({ team_id: item.to_team_id, acquired_via: "trade" }).eq("league_id", leagueId).eq("player_id", item.player_id);
    } else {
      await db.from("roster_spots").update({ team_id: item.to_team_id, acquisition: "trade" }).eq("league_id", leagueId).eq("player_id", item.player_id);
    }
    if (sport === "nfl") await db.from("lineup_slots").update({ player_id: null }).eq("league_id", leagueId).eq("player_id", item.player_id);
  }

  // Seat the arriving players on each team's bench so they show up right away.
  if (sport === "nfl") {
    const { seatNewPlayers } = await import("./lineup.server");
    await seatNewPlayers(leagueId, (items ?? []).flatMap((i) => [i.to_team_id, i.from_team_id]));
  }

  // Dynasty picks change hands, keeping a trail of who owned them before.
  for (const item of pickItems) {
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
  }


  const { data: trade } = await db
    .from("league_trades")
    .select("from_team_id, to_team_id")
    .eq("id", tradeId)
    .maybeSingle();
  const names = await playersByIds(playerItems.map((i) => i.player_id), sport);
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const teamName = (id: string) => teams?.find((t) => t.id === id)?.name ?? "Team";

  await db
    .from("league_trades")
    .update({ status: "executed", resolved_at: new Date().toISOString(), resolved_by: userId })
    .eq("id", tradeId);

  await log({
    leagueId,
    kind: "trade",
    teamId: trade?.from_team_id ?? null,
    otherTeamId: trade?.to_team_id ?? null,
    summary: `Trade completed: ${teamName(trade?.from_team_id ?? "")} ↔ ${teamName(trade?.to_team_id ?? "")} — ${[
      ...playerItems.map((i) => names.get(i.player_id)?.name ?? "player"),
      ...pickItems.map(() => "draft pick"),
    ].join(", ")}`,
    detail: { tradeId },
    userId,
  });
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
    .select("id, league_id, status, from_team_id, to_team_id, proposed_by")
    .eq("id", opts.tradeId)
    .maybeSingle();
  if (!trade || trade.league_id !== opts.leagueId) throw new Error("That trade does not exist.");
  if (trade.status === "executed") throw new Error("That trade is already done.");

  const mine = (id: string) => opts.myTeamIds.includes(id);

  if (opts.action === "cancel") {
    if (!mine(trade.from_team_id) && !opts.isCommish) throw new Error("Only the proposing team can cancel.");
    await db.from("league_trades").update({ status: "cancelled", resolved_at: new Date().toISOString() }).eq("id", trade.id);
    return { status: "cancelled" as const };
  }

  if (opts.action === "reject") {
    if (!mine(trade.to_team_id) && !opts.isCommish) throw new Error("Only the receiving team can reject.");
    await db.from("league_trades").update({ status: "rejected", resolved_at: new Date().toISOString() }).eq("id", trade.id);
    return { status: "rejected" as const };
  }

  if (opts.action === "veto") {
    if (!opts.isCommish) throw new Error("Commissioner only.");
    await db
      .from("league_trades")
      .update({ status: "vetoed", resolved_at: new Date().toISOString(), resolved_by: opts.userId })
      .eq("id", trade.id);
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
    if (!opts.isCommish) throw new Error("Commissioner only.");
    await executeTrade(opts.leagueId, trade.id, opts.userId);
    return { status: "executed" as const };
  }

  // accept
  if (!mine(trade.to_team_id) && !opts.isCommish) throw new Error("Only the receiving team can accept.");
  await assertTradesOpen(opts.leagueId);
  const settings = await getLeagueSettings(opts.leagueId);
  if (settings.trades.review === "none") {
    await executeTrade(opts.leagueId, trade.id, opts.userId);
    return { status: "executed" as const };
  }
  const hours = Math.max(1, Math.floor(settings.trades.review_hours ?? 24));
  const reviewUntil = new Date(Date.now() + hours * 3_600_000).toISOString();
  await db.from("league_trades").update({ status: "in_review", review_until: reviewUntil }).eq("id", trade.id);
  await log({
    leagueId: opts.leagueId,
    kind: "trade_review",
    teamId: trade.from_team_id,
    otherTeamId: trade.to_team_id,
    summary: `Trade accepted and under review until ${new Date(reviewUntil).toLocaleString()}`,
    detail: { tradeId: trade.id, reviewUntil, review: settings.trades.review },
    userId: opts.userId,
  });
  return { status: "in_review" as const, reviewUntil };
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
      .eq("id", opts.tradeId);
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
  if (settings.trades.review === "none") return { settled: 0 };
  const { data: due } = await db
    .from("league_trades")
    .select("id")
    .eq("league_id", leagueId)
    .eq("status", "in_review")
    .not("review_until", "is", null)
    .lte("review_until", new Date().toISOString());

  let settled = 0;
  for (const t of due ?? []) {
    if (settings.trades.review === "league_vote") {
      const { count } = await db
        .from("league_trade_votes")
        .select("id", { count: "exact", head: true })
        .eq("trade_id", t.id)
        .eq("vote", "veto");
      if ((count ?? 0) >= Math.max(1, Math.floor(settings.trades.votes_to_veto ?? 4))) {
        await db.from("league_trades").update({ status: "vetoed", resolved_at: new Date().toISOString() }).eq("id", t.id);
        continue;
      }
      await executeTrade(leagueId, t.id, null);
      settled++;
      continue;
    }
    if (settings.trades.review === "commissioner") continue; // waits on a person
    await executeTrade(leagueId, t.id, null);
    settled++;
  }
  return { settled };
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
  const { data: items } = ids.length
    ? await db
        .from("league_trade_items")
        .select(
          "id, trade_id, player_id, pick_id, player_key, pick_key, asset_sport, from_team_id, to_team_id",
        )
        .in("trade_id", ids)
    : { data: [] };

  const itemPlayerIds = (items ?? []).flatMap((item) => {
    const id = item.player_key ?? item.player_id;
    return id ? [id] : [];
  });
  const playerMap = await playersByIds(itemPlayerIds, sport);
  const itemPickIds = (items ?? []).flatMap((item) => {
    const id = item.pick_key ?? item.pick_id;
    return id ? [id] : [];
  });
  const pickMap = new Map<string, { season: number; round: number; slot?: number | null }>();
  if (itemPickIds.length) {
    const { data: pickRows } = isDailySport(sport)
      ? await db.from("hoops_draft_picks").select("id, season, round").in("id", itemPickIds)
      : await db.from("dynasty_pick_assets").select("id, season, round, slot").in("id", itemPickIds);
    for (const pick of pickRows ?? []) pickMap.set(pick.id, pick);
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
            name: pick
              ? `${pick.season} ${pick.round}${pick.slot ? `.${String(pick.slot).padStart(2, "0")}` : ordinalRound(pick.round)}`
              : (player?.name ?? "Player"),
            position: pick ? "PICK" : (player?.position ?? ""),
            nflTeam: pick ? "" : (player?.nflTeam ?? ""),
          };
        }),
    })),
  };
}

export async function listTransactions(leagueId: string, limit = 50) {
  const db = await admin();
  const { data } = await db
    .from("league_transactions")
    .select("id, kind, team_id, other_team_id, summary, created_at")
    .eq("league_id", leagueId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return {
    rows: (data ?? []).map((r) => ({
      id: r.id,
      kind: r.kind,
      teamId: r.team_id,
      otherTeamId: r.other_team_id,
      summary: r.summary,
      createdAt: r.created_at,
    })),
  };
}
