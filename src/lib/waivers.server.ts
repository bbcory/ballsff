/**
 * ESPN-style waivers, league-scoped.
 *
 * - Dropped players sit on waivers for the league's waiver period.
 * - While on waivers, teams place claims instead of adding instantly.
 * - Claims are settled by rolling priority (lowest number wins, winner moves
 *   to the back) or by FAAB bid, depending on league settings.
 * - Players nobody claims become instant-add free agents.
 */
import { getLeagueSettings } from "./engine.server";
import { addDropPlayer } from "./transactions.server";
import { isDailySport, type DailySport } from "./fantasy-sports";
import { byTeamRank, dropClearAt, gameLockClearAt, isProcessDue, orderClaims, rotatePriority, validBid, waiverRound } from "./waiver-rules";

type WaiverSport = "nfl" | DailySport;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** When a player dropped right now would clear waivers. */
async function leagueSport(leagueId: string): Promise<WaiverSport> {
  const db = await admin();
  const { data } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  return isDailySport(data?.sport) ? data!.sport as DailySport : "nfl";
}

export async function waiverClearTime(leagueId: string) {
  const settings = await getLeagueSettings(leagueId);
  return {
    iso: dropClearAt(new Date(), settings.waivers.waiver_days ?? 1, settings.waivers.process_time ?? "06:00").toISOString(),
    type: settings.waivers.type,
  };
}

/**
 * ESPN-style game lock: once an NFL player's game for this week has kicked off,
 * he can only be claimed, and waivers on him clear on the league's clear day
 * (Wednesday by default, or Tuesday) at 6:00 AM New York.
 * Returns the clear time, or null when his game hasn't started.
 */
/** The league's game-lock clear day (football). */
export async function leagueClearDay(leagueId: string | null | undefined): Promise<"tue" | "wed"> {
  if (!leagueId) return "wed";
  return getLeagueSettings(leagueId).then((s) => s.waivers.clear_day).catch(() => "wed" as const);
}

export async function gameLockedUntil(sport: WaiverSport, playerId: string, leagueId?: string | null) {
  if (sport !== "nfl") return dailyGameLock(sport, playerId);
  const db = await admin();
  const day = await leagueClearDay(leagueId);
  const { data: p } = await db.from("nfl_players").select("nfl_team").eq("id", playerId).maybeSingle();
  if (!p?.nfl_team) return null;
  const now = new Date();
  const clear = gameLockClearAt(now, day);
  const weekStart = new Date(clear.getTime() - 7 * 86_400_000).toISOString();
  const mine = () => db.from("nfl_games").select("id").or(`home_team.eq.${p.nfl_team},away_team.eq.${p.nfl_team}`).gte("kickoff", weekStart);
  // Started = past its scheduled kickoff, or the live feed says it's on or over (a kickoff time the feed
  // hadn't updated yet must not leave a game that's being played open for pickups).
  const [{ data: byClock }, { data: byFeed }] = await Promise.all([
    mine().lte("kickoff", now.toISOString()).limit(1),
    mine().in("status", ["in", "post"]).limit(1),
  ]);
  return byClock?.length || byFeed?.length ? clear.toISOString() : null;
}

/**
 * NFL teams whose game has kicked off since the last clear (6 AM ET on the league's
 * clear day), and when their players clear (the next one). The same rule `gameLockedUntil` applies to one
 * player, for a whole list at once, so the pickup screens can mark those free agents
 * as on waivers before anyone taps Add. Team codes canonical.
 */
export async function nflGameLocks(now = new Date(), day: "tue" | "wed" = "wed"): Promise<{ teams: Set<string>; until: string }> {
  const db = await admin();
  const clear = gameLockClearAt(now, day);
  const weekStart = new Date(clear.getTime() - 7 * 86_400_000).toISOString();
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  // Same rule as gameLockedUntil: past kickoff, or live/final by the feed.
  const [{ data }, { data: live }] = await Promise.all([
    db.from("nfl_games").select("home_team, away_team").gte("kickoff", weekStart).lte("kickoff", now.toISOString()).limit(40),
    db.from("nfl_games").select("home_team, away_team").gte("kickoff", weekStart).in("status", ["in", "post"]).limit(40),
  ]);
  const teams = new Set<string>();
  for (const g of [...(data ?? []), ...(live ?? [])]) for (const t of [g.home_team, g.away_team]) if (t) teams.add(canonicalTeamCode(String(t)) ?? String(t));
  return { teams, until: clear.toISOString() };
}

/** Put a dropped player on waivers unless the league runs without waivers. */
export async function placeOnWaivers(leagueId: string, playerId: string) {
  const { iso: dropIso, type } = await waiverClearTime(leagueId);
  if (type === "none") return;
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const lock = await gameLockedUntil(sport, playerId, leagueId);
  const iso = lock && lock > dropIso ? lock : dropIso;
  if (new Date(iso).getTime() <= Date.now()) return;
  await db
    .from("league_waiver_assets")
    .upsert({ league_id: leagueId, asset_sport: sport, player_key: playerId, waiver_until: iso }, { onConflict: "league_id,asset_sport,player_key" });
}

/** True while the player is still locked behind the waiver period. */
/** Every player currently on waivers in a league → when he clears (ISO). One read for the pickup board. */
export async function waiverUntilMap(leagueId: string, sport: string): Promise<Map<string, string>> {
  const db = await admin();
  const { data } = await db
    .from("league_waiver_assets")
    .select("player_key, waiver_until")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .gt("waiver_until", new Date().toISOString());
  return new Map((data ?? []).map((r) => [String(r.player_key), String(r.waiver_until)]));
}

export async function isOnWaivers(leagueId: string, playerId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const { data } = await db
    .from("league_waiver_assets")
    .select("waiver_until")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .eq("player_key", playerId)
    .maybeSingle();
  if (data && new Date(data.waiver_until).getTime() > Date.now()) return true;
  const lock = await gameLockedUntil(sport, playerId, leagueId);
  if (!lock) return false;
  // Record the lock so the waivers screen lists him and the run on the clear day settles claims.
  await db.from("league_waiver_assets").upsert({ league_id: leagueId, asset_sport: sport, player_key: playerId, waiver_until: lock }, { onConflict: "league_id,asset_sport,player_key" });
  return true;
}

async function myTeam(leagueId: string, userId: string) {
  const data = await (await import("./team-access.server")).myTeamInLeague<{ id: string; name: string; waiver_priority: number | null; faab_balance: number | null }>(
    leagueId, userId, "id, name, waiver_priority, faab_balance",
  );
  if (!data) throw new Error("You do not have a team in this league.");
  return data;
}

export async function placeClaim(opts: {
  leagueId: string;
  userId: string;
  playerId: string;
  dropPlayerId?: string | null;
  bid?: number;
  /** Bundled moves that run with the claim if it wins (football only). */
  moves?: unknown;
}) {
  const db = await admin();
  const team = await myTeam(opts.leagueId, opts.userId);
  const settings = await getLeagueSettings(opts.leagueId);
  const sport = await leagueSport(opts.leagueId);
  if (settings.waivers.type === "none") throw new Error("This league does not use waivers.");
  const ko = await import("./knockout.server");
  await ko.assertNotEliminated(opts.leagueId, team.id);
  await (await import("./playoff-league.server")).assertPlayoffAddable(opts.leagueId, opts.playerId);
  await (await import("./engine.server")).assertPositionStartable(opts.leagueId, opts.playerId);
  // Healthy-IR lock (ir-rules.ts), football only. The player dropped by this claim, or by its bundled moves, counts as leaving.
  if (sport === "nfl") {
    const bundled = (opts.moves && typeof opts.moves === "object" ? (opts.moves as { drop?: unknown }).drop : null);
    await (await import("./ir-rules.server")).assertIrClear(opts.leagueId, team.id, [opts.dropPlayerId, ...(Array.isArray(bundled) ? bundled.map(String) : [])]);
    // Hard salary cap (contracts.server): the bid becomes his salary. Checked again when claims run.
    await (await import("./contracts.server")).assertAddFits(opts.leagueId, team.id, settings.waivers.type === "faab" ? Math.round(opts.bid ?? 0) : null, [opts.dropPlayerId, ...(Array.isArray(bundled) ? bundled.map(String) : [])]);
  }
  if (settings.format === "knockout" && settings.waivers.type === "faab" && !settings.knockout.zeroBids && Math.round(opts.bid ?? 0) < 1) {
    throw new Error("This knockout league doesn't allow $0 bids.");
  }

  const bid = settings.waivers.type === "faab" ? Math.round(opts.bid ?? 0) : 0;
  if (settings.waivers.type === "faab" && !validBid(bid, Number(team.faab_balance ?? 0))) {
    throw new Error(bid < 0 ? "Bids can't be negative." : "That bid is more than your remaining budget.");
  }
  // Make sure game-locked players are recorded so the claim waits for the right run.
  await isOnWaivers(opts.leagueId, opts.playerId);

  const { data: existing } = await db
    .from("league_waiver_claims")
    .select("id")
    .eq("league_id", opts.leagueId)
    .eq("team_id", team.id)
    .eq("asset_sport", sport)
    .eq("player_key", opts.playerId)
    .eq("status", "pending")
    .maybeSingle();
  if (existing) throw new Error("You already have a claim in for that player.");

  // Bundled moves (IR / taxi / several drops / add to taxi): check them now against the roster as it is.
  const rb = await import("./roster-bundle.server");
  const moves = isDailySport(sport) ? null : rb.cleanClaimMoves(opts.moves);
  if (moves && opts.dropPlayerId && !moves.drop.includes(opts.dropPlayerId)) moves.drop.unshift(opts.dropPlayerId);
  const bundled = rb.needsBundle(moves);
  if (bundled && moves) {
    await rb.checkRosterBundle({ leagueId: opts.leagueId, teamId: team.id, userId: opts.userId, addPlayerId: opts.playerId, addTo: moves.addTo, drop: moves.drop, toIr: moves.toIr, toTaxi: moves.toTaxi });
  }

  const { data: inserted, error } = await db
    .from("league_waiver_claims")
    .insert({
      league_id: opts.leagueId,
      team_id: team.id,
      asset_sport: sport,
      player_key: opts.playerId,
      drop_player_key: (bundled && moves ? moves.drop[0] : opts.dropPlayerId) ?? null,
      bid,
      created_by: opts.userId,
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error("Could not place that claim.");

  // New claims go to the bottom of this team's ranking.
  const untyped = db as unknown as import("@supabase/supabase-js").SupabaseClient;
  const { data: mine } = await untyped
    .from("league_waiver_claims")
    .select("rank")
    .eq("league_id", opts.leagueId)
    .eq("team_id", team.id)
    .eq("status", "pending");
  const maxRank = Math.max(0, ...((mine ?? []) as { rank: number | null }[]).map((r) => r.rank ?? 0));
  await untyped.from("league_waiver_claims").update({ rank: maxRank + 1 }).eq("id", inserted.id);
  if (bundled && moves) {
    const { error: movesError } = await untyped.from("league_waiver_claims").update({ moves }).eq("id", inserted.id);
    if (movesError) {
      // Before 0280 is applied the moves can't be saved: don't leave a claim that would run without them.
      await db.from("league_waiver_claims").delete().eq("id", inserted.id);
      throw new Error("Bundled claims aren't switched on yet — try a plain claim for now.");
    }
  }
  return { ok: true as const };
}

/** Set the order a team wants its pending claims processed in (first = wanted most). */
export async function reorderClaims(leagueId: string, userId: string, claimIds: string[]) {
  const db = await admin();
  const team = await myTeam(leagueId, userId);
  const { data: pending } = await db
    .from("league_waiver_claims")
    .select("id")
    .eq("league_id", leagueId)
    .eq("team_id", team.id)
    .eq("status", "pending");
  const mine = new Set((pending ?? []).map((c) => c.id));
  const ordered = [...new Set(claimIds)].filter((id) => mine.has(id));
  // Any pending claim left out keeps its place after the ones listed.
  for (const id of mine) if (!ordered.includes(id)) ordered.push(id);
  const untyped = db as unknown as import("@supabase/supabase-js").SupabaseClient;
  for (const [i, id] of ordered.entries()) {
    const { error } = await untyped.from("league_waiver_claims").update({ rank: i + 1 }).eq("id", id).eq("team_id", team.id).eq("status", "pending");
    if (error) throw new Error("Could not save that order.");
  }
  return { ok: true as const };
}

export async function cancelClaim(claimId: string, userId: string) {
  const db = await admin();
  const { data: claim } = await db
    .from("league_waiver_claims")
    .select("id, league_id, team_id, status")
    .eq("id", claimId)
    .maybeSingle();
  if (!claim || claim.status !== "pending") throw new Error("That claim is no longer pending.");
  const team = await myTeam(claim.league_id, userId);
  if (team.id !== claim.team_id) throw new Error("That is not your claim.");
  await db.from("league_waiver_claims").update({ status: "cancelled", processed_at: new Date().toISOString() }).eq("id", claimId);
  return { ok: true as const };
}

async function playerMeta(sport: WaiverSport, ids: string[]) {
  const db = await admin();
  if (!ids.length) return new Map<string, { name: string; position: string; team: string; headshot: string | null }>();
  if (isDailySport(sport)) {
    const { data } = await db.from("fantasy_players").select("id, full_name, positions, team_code, headshot_url").eq("sport", sport).in("id", ids);
    return new Map((data ?? []).map((p) => [p.id, { name: p.full_name, position: (p.positions ?? []).join("/"), team: p.team_code ?? "", headshot: p.headshot_url }]));
  }
  const { data } = await db.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url").in("id", ids);
  return new Map((data ?? []).map((p) => [p.id, { name: p.full_name, position: p.position, team: p.nfl_team, headshot: p.headshot_url }]));
}

export async function listClaims(leagueId: string, userId: string) {
  const db = await admin();
  const sport = await leagueSport(leagueId);
  const team = await myTeam(leagueId, userId).catch(() => null);
  const [{ data: claims }, { data: waiverPlayers }] = await Promise.all([
    db
      .from("league_waiver_claims")
      .select("id, team_id, player_key, drop_player_key, bid, status, result_note, created_at, processed_at, teams_v2(name)")
      .eq("league_id", leagueId)
      .eq("asset_sport", sport)
      .or(`status.neq.pending,created_by.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(60),
    db
      .from("league_waiver_assets")
      .select("player_key, waiver_until")
      .eq("league_id", leagueId)
      .eq("asset_sport", sport)
      .gt("waiver_until", new Date().toISOString())
      .order("waiver_until"),
  ]);
  // Bundled moves on this team's own claims (0280; missing column = none).
  const movesById = new Map<string, import("./roster-bundle.server").ClaimMoves>();
  const mineIds = (claims ?? []).filter((c) => team && c.team_id === team.id).map((c) => c.id);
  if (mineIds.length && !isDailySport(sport)) {
    const rb = await import("./roster-bundle.server");
    const { data: mv, error: mvErr } = await (db as unknown as import("@supabase/supabase-js").SupabaseClient).from("league_waiver_claims").select("id, moves").in("id", mineIds);
    if (!mvErr) for (const r of (mv ?? []) as { id: string; moves: unknown }[]) {
      const m = rb.cleanClaimMoves(r.moves);
      if (m && rb.needsBundle(m)) movesById.set(r.id, m);
    }
  }
  const moveIds = [...movesById.values()].flatMap((m) => [...m.drop, ...m.toIr, ...m.toTaxi]);
  const ids = [...new Set([...(claims ?? []).flatMap((c) => [c.player_key, c.drop_player_key].filter(Boolean)), ...(waiverPlayers ?? []).map((w) => w.player_key), ...moveIds])] as string[];
  const meta = await playerMeta(sport, ids);
  const movesNote = (id: string) => {
    const m = movesById.get(id);
    if (!m) return null;
    const nm = (pid: string) => (meta.get(pid)?.name ?? "Player").split(" ").slice(-1)[0];
    return [
      m.addTo === "taxi" ? "to taxi" : null,
      m.toIr.length ? `${m.toIr.map(nm).join(", ")} to IR` : null,
      m.toTaxi.length ? `${m.toTaxi.map(nm).join(", ")} to taxi` : null,
      m.drop.length ? `drop ${m.drop.map(nm).join(", ")}` : null,
    ].filter(Boolean).join(" · ");
  };

  // The team's own ranking for pending claims (rank is newer than the generated types).
  const rankById = new Map<string, number | null>();
  const pendingIds = (claims ?? []).filter((c) => c.status === "pending").map((c) => c.id);
  if (pendingIds.length) {
    const { data: ranks } = await (db as unknown as import("@supabase/supabase-js").SupabaseClient)
      .from("league_waiver_claims")
      .select("id, rank")
      .in("id", pendingIds);
    for (const r of (ranks ?? []) as { id: string; rank: number | null }[]) rankById.set(r.id, r.rank);
  }
  const pendingFirst = [...(claims ?? [])].sort((a, b) => {
    const ap = a.status === "pending" ? 0 : 1;
    const bp = b.status === "pending" ? 0 : 1;
    if (ap !== bp) return ap - bp;
    if (ap === 0) {
      return byTeamRank(
        { id: a.id, team_id: a.team_id, player_key: a.player_key, bid: a.bid, created_at: a.created_at, rank: rankById.get(a.id) ?? null },
        { id: b.id, team_id: b.team_id, player_key: b.player_key, bid: b.bid, created_at: b.created_at, rank: rankById.get(b.id) ?? null },
      );
    }
    return String(b.created_at).localeCompare(String(a.created_at));
  });

  return {
    claims: pendingFirst.map((c) => ({
      rank: c.status === "pending" ? rankById.get(c.id) ?? null : null,
      id: c.id,
      teamId: c.team_id,
      teamName: c.teams_v2?.name ?? "",
      playerId: c.player_key,
      playerName: meta.get(c.player_key)?.name ?? "",
      position: meta.get(c.player_key)?.position ?? "",
      nflTeam: meta.get(c.player_key)?.team ?? "",
      headshot: meta.get(c.player_key)?.headshot ?? null,
      dropPlayerId: c.drop_player_key,
      dropPlayerName: c.drop_player_key ? meta.get(c.drop_player_key)?.name ?? null : null,
      movesNote: movesNote(c.id),
      bid: Number(c.bid ?? 0),
      status: c.status,
      note: c.result_note,
      createdAt: c.created_at,
      processedAt: c.processed_at,
    })),
    onWaivers: (waiverPlayers ?? []).map((w) => ({
      playerId: w.player_key,
      clearsAt: w.waiver_until,
      name: meta.get(w.player_key)?.name ?? "",
      position: meta.get(w.player_key)?.position ?? "",
      nflTeam: meta.get(w.player_key)?.team ?? "",
      headshot: meta.get(w.player_key)?.headshot ?? null,
    })),
    myTeam: team ? { id: team.id, priority: team.waiver_priority, faab: Number(team.faab_balance ?? 0) } : null,
    type: (await getLeagueSettings(leagueId)).waivers.type,
  };
}

/**
 * Settle every claim whose player has cleared the waiver period.
 * Safe to run repeatedly; it only touches due players.
 */
export async function processWaivers(leagueId: string, opts: { force?: boolean } = {}) {
  const db = await admin();
  const settings = await getLeagueSettings(leagueId);
  const sport = await leagueSport(leagueId);
  if (settings.waivers.type === "none") return { processed: 0, awarded: 0 };

  const now = new Date();
  const nowIso = now.toISOString();
  if (!opts.force) {
    const { data: ls } = await db.from("league_settings").select("waivers_processed_at").eq("league_id", leagueId).maybeSingle();
    if (!isProcessDue(now, settings.waivers.process_time ?? "06:00", ls?.waivers_processed_at ?? null)) return { processed: 0, awarded: 0 };
  }

  const { data: assets } = await db
    .from("league_waiver_assets")
    .select("player_key, waiver_until")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport);
  const stillLocked = new Set((assets ?? []).filter((a) => new Date(a.waiver_until).getTime() > now.getTime()).map((a) => a.player_key));
  if (sport === "nfl") {
    // Football game locks follow the league's clear day as it is now (a row saved under the
    // old Tuesday rule, or before the commissioner changed the day, still waits for it).
    const keys = [...new Set((assets ?? []).map((a) => a.player_key))].filter((k) => !stillLocked.has(k));
    if (keys.length) {
      const [locks, { canonicalTeamCode }] = await Promise.all([nflGameLocks(now, settings.waivers.clear_day), import("./nfl-team-codes")]);
      if (locks.teams.size) {
        const { data: ps } = await db.from("nfl_players").select("id, nfl_team").in("id", keys.slice(0, 500));
        const extend: string[] = [];
        for (const p of ps ?? []) {
          const t = canonicalTeamCode(String(p.nfl_team ?? "")) ?? String(p.nfl_team ?? "");
          if (t && locks.teams.has(t)) { stillLocked.add(p.id); extend.push(p.id); }
        }
        if (extend.length) await db.from("league_waiver_assets").update({ waiver_until: locks.until }).eq("league_id", leagueId).eq("asset_sport", "nfl").in("player_key", extend);
      }
    }
  }
  const duePlayers = (assets ?? []).filter((a) => !stillLocked.has(a.player_key)).map((a) => a.player_key);

  const { data: pending } = await db
    .from("league_waiver_claims")
    .select("id, team_id, player_key, drop_player_key, bid, created_at, created_by")
    .eq("league_id", leagueId)
    .eq("asset_sport", sport)
    .eq("status", "pending")
    .order("created_at");

  // Only players whose own waiver time has passed are settled; locked ones wait for their run.
  const claimable = (pending ?? []).filter((c) => !stillLocked.has(c.player_key));
  const targets = [...new Set([...claimable.map((c) => c.player_key), ...duePlayers])];

  const { data: teams } = await db
    .from("teams_v2")
    .select("id, name, waiver_priority, faab_balance")
    .eq("league_id", leagueId);
  let priority = new Map((teams ?? []).map((t, i) => [t.id, t.waiver_priority ?? i + 1]));
  const budget = new Map((teams ?? []).map((t) => [t.id, Number(t.faab_balance ?? 0)]));
  const isFaab = settings.waivers.type === "faab";

  let awarded = 0;
  const outcomes: { teamId: string; playerId: string; won: boolean; bid?: number | null; dropPlayerId?: string | null }[] = [];
  const usedDrops = new Set<string>();

  // Each team's own claim ranking (1 = wanted most). The rank column is newer than the
  // generated types; if it can't be read, claims fall back to the order they were placed.
  const rankById = new Map<string, number | null>();
  if (claimable.length) {
    const { data: ranks } = await (db as unknown as import("@supabase/supabase-js").SupabaseClient)
      .from("league_waiver_claims")
      .select("id, rank")
      .in("id", claimable.map((c) => c.id));
    for (const r of (ranks ?? []) as { id: string; rank: number | null }[]) rankById.set(r.id, r.rank);
  }
  // Bundled moves saved with claims (0280). Missing column = no bundles yet.
  const movesById = new Map<string, import("./roster-bundle.server").ClaimMoves>();
  if (claimable.length && !isDailySport(sport)) {
    const rb = await import("./roster-bundle.server");
    const { data: mv, error: mvErr } = await (db as unknown as import("@supabase/supabase-js").SupabaseClient)
      .from("league_waiver_claims")
      .select("id, moves")
      .in("id", claimable.map((c) => c.id));
    if (!mvErr) for (const r of (mv ?? []) as { id: string; moves: unknown }[]) {
      const m = rb.cleanClaimMoves(r.moves);
      if (m && rb.needsBundle(m)) movesById.set(r.id, m);
    }
  }

  // Rounds: every team's top open claim competes; winners move on to their next claim.
  let open = claimable.map((c) => ({ ...c, rank: rankById.get(c.id) ?? null }));
  const resolved = (id: string) => {
    open = open.filter((c) => c.id !== id);
  };
  while (open.length) {
    for (const [playerId, contenders] of waiverRound(open)) {
      const sorted = orderClaims(contenders, settings.waivers.type, priority);
      let winner: (typeof sorted)[number] | null = null;
      for (const claim of sorted) {
        if (winner) break;
        resolved(claim.id);
        const bid = Number(claim.bid ?? 0);
        const fail = async (note: string) => {
          await db.from("league_waiver_claims").update({ status: "failed", result_note: note, processed_at: nowIso }).eq("id", claim.id);
          outcomes.push({ teamId: claim.team_id, playerId, won: false });
        };
        if (isFaab && bid > (budget.get(claim.team_id) ?? 0)) { await fail("Bid was more than the remaining budget."); continue; }
        const bundle = movesById.get(claim.id) ?? null;
        const claimDrops = bundle ? bundle.drop : claim.drop_player_key ? [claim.drop_player_key] : [];
        if (claimDrops.some((d) => usedDrops.has(`${claim.team_id}:${d}`))) { await fail("The drop player was already used by a higher-ranked claim."); continue; }
        try {
          if (bundle) {
            const { runRosterBundle } = await import("./roster-bundle.server");
            await runRosterBundle({ leagueId, teamId: claim.team_id, userId: claim.created_by, addPlayerId: claim.player_key, addTo: bundle.addTo, drop: bundle.drop, toIr: bundle.toIr, toTaxi: bundle.toTaxi, viaWaiver: true, bid: Number(claim.bid ?? 0) });
          } else if (isDailySport(sport)) {
            const { hoopsAddDrop } = await import("./hoops.server");
            await hoopsAddDrop(leagueId, claim.created_by, claim.team_id, claim.player_key, claim.drop_player_key, true);
          } else {
            await addDropPlayer({ leagueId, teamId: claim.team_id, userId: claim.created_by, addPlayerId: claim.player_key, dropPlayerId: claim.drop_player_key, viaWaiver: true, bid: Number(claim.bid ?? 0) });
          }
          winner = claim;
          for (const d of claimDrops) usedDrops.add(`${claim.team_id}:${d}`);
          awarded += 1;
          outcomes.push({ teamId: claim.team_id, playerId, won: true, bid: isFaab ? bid : null, dropPlayerId: claim.drop_player_key ?? null });
          await db.from("league_waiver_claims").update({ status: "won", result_note: isFaab ? `Won for $${bid}.` : "Claim awarded.", processed_at: nowIso }).eq("id", claim.id);
          if (isFaab) {
            const left = Math.max(0, (budget.get(claim.team_id) ?? 0) - bid);
            budget.set(claim.team_id, left);
            await db.from("teams_v2").update({ faab_balance: left }).eq("id", claim.team_id);
          } else {
            priority = rotatePriority(priority, claim.team_id);
            for (const [id, p] of priority) await db.from("teams_v2").update({ waiver_priority: p }).eq("id", id);
          }
        } catch (err) {
          await fail(err instanceof Error ? err.message : "Claim could not be processed.");
        }
      }
      if (winner) {
        // The player is gone: every other open claim on him loses, whatever its rank.
        const winBid = Number(winner.bid ?? 0);
        const winName = teams?.find((t) => t.id === winner!.team_id)?.name ?? "another team";
        const losers = open.filter((c) => c.player_key === playerId);
        for (const claim of [...sorted.filter((c) => c.id !== winner!.id), ...losers]) {
          resolved(claim.id);
          const { data: cur } = await db.from("league_waiver_claims").select("status").eq("id", claim.id).maybeSingle();
          if (cur?.status !== "pending") continue;
          await db.from("league_waiver_claims").update({
            status: "lost",
            result_note: isFaab ? `Your $${Number(claim.bid ?? 0)} bid lost to ${winName} ($${winBid}).` : `${winName} had higher waiver priority.`,
            processed_at: nowIso,
          }).eq("id", claim.id);
          outcomes.push({ teamId: claim.team_id, playerId, won: false });
        }
      }
    }
  }

  for (const playerId of targets) {
    await db.from("league_waiver_assets").delete().eq("league_id", leagueId).eq("asset_sport", sport).eq("player_key", playerId).lte("waiver_until", nowIso);
  }

  await db.from("league_settings").update({ waivers_processed_at: nowIso }).eq("league_id", leagueId);

  if (outcomes.length) {
    try {
      const nameMeta = await playerMeta(sport, [...new Set([...outcomes.map((o) => o.playerId), ...outcomes.map((o) => o.dropPlayerId).filter((id): id is string => Boolean(id))])]);
      const { notifyWaiverResults } = await import("./notify.server");
      await notifyWaiverResults(
        outcomes.map((o) => ({
          teamId: o.teamId,
          playerName: nameMeta.get(o.playerId)?.name ?? "that player",
          won: o.won,
          bid: o.bid ?? null,
          droppedName: o.dropPlayerId ? nameMeta.get(o.dropPlayerId)?.name ?? null : null,
        })),
      );
    } catch {
      // Notifications are best-effort; waivers still processed.
    }
  }

  return { processed: targets.length, awarded };
}

/**
 * Daily-sport game lock: once the player's team has started its game today,
 * he can only be claimed until about 6 AM New York the next day.
 */
async function dailyGameLock(sport: DailySport, playerId: string) {
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const db = await admin();
  const { data: p } = await db.from("fantasy_players").select("team_code").eq("id", playerId).eq("sport", sport).maybeSingle();
  const code = (p as { team_code?: string | null } | null)?.team_code;
  if (!code) return null;
  const day = easternDayKey();
  const { data: games } = await db
    .from("hoops_game_times")
    .select("game_id")
    .eq("sport", sport)
    .eq("game_date", day)
    .or(`home_code.eq.${code},away_code.eq.${code}`)
    .lte("starts_at", new Date().toISOString())
    .limit(1);
  return games?.length ? new Date(`${shiftDate(day, 1)}T10:00:00Z`).toISOString() : null;
}
