/**
 * Bundled roster moves for football leagues (rules in roster-bundle.ts, tested).
 *
 * One call adds a player and makes room at the same time: drops, IR moves, taxi stashes,
 * and the new player going to the roster or straight to the taxi squad. Every check runs
 * with fresh data before anything is written. The add is written first (it is the only
 * step another team can beat us to), so losing that race changes nothing; the team's own
 * moves follow, and drops always come last.
 */
import { isDailySport } from "./fantasy-sports";
import { irRuleWords } from "./ir-rules";
import { irEligibleStatus, planBundle, type BundleMoves, type BundlePlayer, type BundleRules } from "./roster-bundle";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface BundleRequest {
  leagueId: string;
  teamId: string;
  userId: string;
  addPlayerId?: string | null;
  addTo?: "roster" | "taxi";
  drop?: string[];
  toIr?: string[];
  toTaxi?: string[];
  /** Winning waiver bid (his salary in contract leagues). */
  bid?: number | null;
}

/** Moves saved on a waiver claim: everything except the player being claimed. */
export interface ClaimMoves {
  addTo: "roster" | "taxi";
  drop: string[];
  toIr: string[];
  toTaxi: string[];
}

export function cleanClaimMoves(raw: unknown): ClaimMoves | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))].slice(0, 10) : []);
  const moves: ClaimMoves = { addTo: r["addTo"] === "taxi" ? "taxi" : "roster", drop: ids(r["drop"]), toIr: ids(r["toIr"]), toTaxi: ids(r["toTaxi"]) };
  return moves;
}

/** True when a claim's moves need the bundle path (anything beyond "add, maybe drop one"). */
export function needsBundle(m: ClaimMoves | null) {
  return Boolean(m && (m.addTo === "taxi" || m.toIr.length || m.toTaxi.length || m.drop.length > 1));
}

type Loaded = Awaited<ReturnType<typeof loadTeam>>;

/** Everything about one football team the bundle needs, read side by side. */
async function loadTeam(leagueId: string, teamId: string, extraIds: string[]) {
  const db = await admin();
  const [lu, eng, dyn, live] = await Promise.all([import("./lineup.server"), import("./engine.server"), import("./dynasty.server"), import("./nfl-live.server")]);
  const { week, season } = await lu.leagueNow(leagueId);
  const [team, settings, spotsRes, taxiRes, dynMeta, lineup, extraRes, games] = await Promise.all([
    db.from("teams_v2").select("id, name, league_id").eq("id", teamId).maybeSingle(),
    eng.getLeagueSettings(leagueId),
    db.from("roster_spots").select("player_id, nfl_players(full_name, position, nfl_team, injury_status, years_exp)").eq("league_id", leagueId).eq("team_id", teamId),
    db.from("taxi_spots").select("player_id").eq("league_id", leagueId).eq("team_id", teamId),
    dyn.assertDynasty(leagueId).catch(() => null),
    lu.ensureLineup(leagueId, teamId, week).catch(() => null),
    extraIds.length ? db.from("nfl_players").select("id, full_name, position, years_exp").in("id", extraIds) : Promise.resolve({ data: [] as { id: string; full_name: string; position: string | null; years_exp: number | null }[] }),
    live.gameStateByTeam(season, week).catch(() => new Map()),
  ]);
  if (!team.data || team.data.league_id !== leagueId) throw new Error("That team is not in this league.");

  const lineupId = lineup?.lineupId ?? null;
  const [{ data: slotRows }, { data: luRow }] = await Promise.all([
    lineupId ? db.from("lineup_slots").select("id, slot_type, player_id").eq("lineup_id", lineupId) : Promise.resolve({ data: [] as { id: string; slot_type: string; player_id: string | null }[] }),
    lineupId ? db.from("lineups").select("status").eq("id", lineupId).maybeSingle() : Promise.resolve({ data: null as { status: string } | null }),
  ]);
  const slotOf = new Map((slotRows ?? []).filter((r) => r.player_id).map((r) => [r.player_id as string, r.slot_type]));
  const taxiIds = new Set((taxiRes.data ?? []).map((t) => t.player_id as string));

  // Taxi rules: only dynasty-style leagues have a taxi squad.
  let taxi: BundleRules["taxi"] = { enabled: false, size: 0, maxYears: 0, closedReason: null };
  if (dynMeta) {
    const r = dynMeta.rules;
    let closedReason: string | null = null;
    const inSeason = dynMeta.league?.status === "in_season";
    if (r.taxiLocksInSeason && inSeason) closedReason = "Taxi squads are locked during the season.";
    else if (r.taxiDeadlineWeek > 0 && inSeason && (await dyn.getSeasonStage(leagueId)) === "in_season" && week > r.taxiDeadlineWeek) {
      closedReason = `The taxi squad deadline was Week ${r.taxiDeadlineWeek} — new players can't be stashed until the offseason.`;
    }
    // Out of in-season taxi moves (taxi-moves.ts): the sheet says so up front instead of failing at the end.
    if (!closedReason && r.taxiEnabled && r.taxiMovesPerSeason > 0 && inSeason) {
      const st = await (await import("./taxi-moves.server")).taxiMoveStatus(leagueId, r, dynMeta.season, teamId, true).catch(() => null);
      if (st?.left === 0) closedReason = st.line;
    }
    taxi = { enabled: r.taxiEnabled, size: r.taxiSize, maxYears: r.taxiMaxYears, closedReason };
  }

  const kickedOff = (nflTeam: string) => {
    const g = games.get(nflTeam);
    return Boolean(g && (g.status !== "pre" || (g.kickoff && Date.parse(g.kickoff) <= Date.now())));
  };

  const roster: (BundlePlayer & { position: string; nflTeam: string; injury: string | null; slot: string | null })[] = (spotsRes.data ?? []).map((r) => {
    const p = r.nfl_players as unknown as { full_name: string; position: string | null; nfl_team: string | null; injury_status: string | null; years_exp: number | null } | null;
    const id = r.player_id as string;
    const slot = slotOf.get(id) ?? null;
    const spot: BundlePlayer["spot"] = taxiIds.has(id) ? "taxi" : slot === "IR" ? "ir" : slot && slot !== "BN" ? "start" : "bench";
    return {
      id,
      name: p?.full_name ?? "Player",
      spot,
      irEligible: irEligibleStatus(p?.injury_status, settings.waivers.ir_rule),
      yearsExp: p?.years_exp ?? null,
      locked: kickedOff(p?.nfl_team ?? ""),
      position: p?.position ?? "",
      nflTeam: p?.nfl_team ?? "",
      injury: p?.injury_status ?? null,
      slot: taxiIds.has(id) ? "TAXI" : slot,
    };
  });

  const slots = settings.slots;
  const rules: BundleRules = {
    limit: slots.reduce((sum, s) => sum + s.count, 0),
    irSlots: slots.filter((s) => s.slot === "IR").reduce((sum, s) => sum + s.count, 0),
    taxi,
    irWords: irRuleWords(settings.waivers.ir_rule),
  };
  const extra = new Map((extraRes.data ?? []).map((p) => [p.id, { name: p.full_name, position: p.position ?? "", yearsExp: p.years_exp ?? null }]));
  return { team: team.data, week, season, roster, rules, lineupId, lineupStatus: luRow?.status ?? "open", slotRows: slotRows ?? [], extra };
}

function toMoves(req: BundleRequest, loaded: Loaded): BundleMoves {
  const add = req.addPlayerId ? loaded.extra.get(req.addPlayerId) : null;
  if (req.addPlayerId && !add) throw new Error("Couldn't find that player.");
  return {
    add: req.addPlayerId && add ? { playerId: req.addPlayerId, name: add.name, to: req.addTo === "taxi" ? "taxi" : "roster", yearsExp: add.yearsExp } : null,
    drop: [...new Set(req.drop ?? [])],
    toIr: [...new Set(req.toIr ?? [])],
    toTaxi: [...new Set(req.toTaxi ?? [])],
  };
}

async function assertFootball(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  if (isDailySport(data?.sport)) throw new Error("Bundled moves are football-only for now.");
}

/**
 * The league's taxi move limit and no-return rule (taxi-moves.ts) for the stashes in a bundle.
 * `check` throws the manager-facing reason; `record` saves the moves once they went through.
 */
async function taxiRules(leagueId: string, teamId: string, moves: BundleMoves) {
  const stash = [...moves.toTaxi, ...(moves.add?.to === "taxi" ? [moves.add.playerId] : [])];
  if (!stash.length) return { check: async () => {}, record: async () => {} };
  const [dyn, tm] = await Promise.all([import("./dynasty.server"), import("./taxi-moves.server")]);
  const meta = await dyn.assertDynasty(leagueId);
  const move = { season: meta.season, teamId, inSeason: meta.league?.status === "in_season", stash, promote: [] as string[] };
  return { check: () => tm.taxiGate(leagueId, meta.rules, move), record: () => tm.taxiRecord(leagueId, meta.rules, move) };
}

/** The phone's sheet data: the roster with spots, the rules, and the player being added. */
export async function rosterMoveOptions(leagueId: string, teamId: string, addPlayerId?: string | null) {
  await assertFootball(leagueId);
  const loaded = await loadTeam(leagueId, teamId, addPlayerId ? [addPlayerId] : []);
  const db = await admin();
  const ids = loaded.roster.map((p) => p.id);
  const { data: extras } = ids.length ? await db.from("nfl_players").select("id, headshot_url, proj_ppr").in("id", ids) : { data: [] as { id: string; headshot_url: string | null; proj_ppr: number | null }[] };
  const extraOf = new Map((extras ?? []).map((e) => [e.id, e]));
  const add = addPlayerId ? loaded.extra.get(addPlayerId) ?? null : null;
  return {
    rules: loaded.rules,
    lineupLocked: loaded.lineupStatus === "locked" || loaded.lineupStatus === "final",
    players: loaded.roster.map((p) => ({
      ...p,
      headshot: extraOf.get(p.id)?.headshot_url ?? null,
      value: extraOf.get(p.id)?.proj_ppr != null ? Math.round(Number(extraOf.get(p.id)!.proj_ppr)) : null,
    })),
    target: add && addPlayerId ? { id: addPlayerId, name: add.name, position: add.position, yearsExp: add.yearsExp } : null,
  };
}

/**
 * Check a bundle without writing (used when a waiver claim is placed — everything is
 * judged again with fresh data when the claim runs).
 */
export async function checkRosterBundle(req: BundleRequest) {
  await assertFootball(req.leagueId);
  const loaded = await loadTeam(req.leagueId, req.teamId, req.addPlayerId ? [req.addPlayerId] : []);
  const moves = toMoves(req, loaded);
  // Claims run after games, so today's game locks don't count yet (they're checked again when the claim runs).
  const plan = planBundle(loaded.roster.map((p) => ({ ...p, locked: false })), loaded.rules, moves);
  if (!plan.ok) throw new Error(plan.error);
  await (await taxiRules(req.leagueId, req.teamId, moves)).check();
  return plan;
}

export async function runRosterBundle(req: BundleRequest & { viaWaiver?: boolean | undefined }) {
  await assertFootball(req.leagueId);
  const db = await admin();
  const [lu, dyn, w, tx] = await Promise.all([import("./lineup.server"), import("./dynasty.server"), import("./waivers.server"), import("./transactions.server")]);
  const loaded = await loadTeam(req.leagueId, req.teamId, req.addPlayerId ? [req.addPlayerId] : []);
  const moves = toMoves(req, loaded);
  const plan = planBundle(loaded.roster, loaded.rules, moves);
  if (!plan.ok) throw new Error(plan.error);

  // A plain add/drop keeps using the long-standing path (same log, undo, alerts).
  if (plan.simple) {
    return tx.addDropPlayer({ leagueId: req.leagueId, teamId: req.teamId, userId: req.userId, addPlayerId: moves.add?.playerId ?? null, dropPlayerId: moves.drop[0] ?? null, viaWaiver: Boolean(req.viaWaiver), bid: req.bid ?? null });
  }

  if (moves.toIr.length && (loaded.lineupStatus === "locked" || loaded.lineupStatus === "final")) throw new Error("This week's lineup is locked, so nobody can move to IR right now.");
  if (moves.add) await tx.assertCanAdd({ leagueId: req.leagueId, teamId: req.teamId, playerId: moves.add.playerId, week: loaded.week, viaWaiver: req.viaWaiver, leaving: moves.drop, bid: req.bid ?? null });
  // Taxi move limit / no-return: refused before anything is written.
  const taxiRule = await taxiRules(req.leagueId, req.teamId, moves);
  await taxiRule.check();

  const nameOf = new Map(loaded.roster.map((p) => [p.id, p.name]));
  const addId = moves.add?.playerId ?? null;

  // 1. The add — the only step another team can beat us to.
  if (addId) {
    const { error } = await db.from("roster_spots").insert({ league_id: req.leagueId, team_id: req.teamId, player_id: addId, acquisition: req.viaWaiver ? "waiver" : "free_agent" });
    if (error) throw new Error("Could not add that player — he may have just been picked up.");
  }

  // 2. The team's own moves: IR, then taxi. If one fails, the add is taken back.
  const taxiInserted: string[] = [];
  try {
    if (moves.toIr.length && loaded.lineupId) {
      const rows = loaded.slotRows.map((r) => ({ ...r }));
      const leaving = new Set([...moves.drop, ...moves.toTaxi]);
      const setSlot = async (id: string, playerId: string | null) => {
        const { error } = await db.from("lineup_slots").update({ player_id: playerId }).eq("id", id).eq("lineup_id", loaded.lineupId!);
        if (error) throw new Error("Couldn't update your lineup.");
        const r = rows.find((x) => x.id === id);
        if (r) r.player_id = playerId;
      };
      // IR spots held by players leaving in this bundle open up.
      for (const r of rows) if (r.slot_type === "IR" && r.player_id && leaving.has(r.player_id)) await setSlot(r.id, null);
      for (const pid of moves.toIr) {
        const open = rows.find((r) => r.slot_type === "IR" && !r.player_id);
        if (!open) throw new Error("No open IR spot.");
        const seat = rows.find((r) => r.player_id === pid);
        if (seat) await setSlot(seat.id, null);
        await setSlot(open.id, pid);
      }
    }
    const stash = [...moves.toTaxi, ...(moves.add?.to === "taxi" && addId ? [addId] : [])];
    for (const pid of stash) {
      const { error } = await db.from("taxi_spots").insert({ league_id: req.leagueId, team_id: req.teamId, player_id: pid });
      if (error) throw new Error("Couldn't update your taxi squad.");
      taxiInserted.push(pid);
    }
    if (taxiInserted.length) await taxiRule.record();
  } catch (err) {
    if (taxiInserted.length) await db.from("taxi_spots").delete().eq("league_id", req.leagueId).in("player_id", taxiInserted).then(() => null, () => null);
    if (addId) await db.from("roster_spots").delete().eq("league_id", req.leagueId).eq("team_id", req.teamId).eq("player_id", addId).then(() => null, () => null);
    lu.forgetTaxi(req.leagueId);
    throw err;
  }
  lu.forgetTaxi(req.leagueId);

  // 3. Drops last.
  if (moves.drop.length) {
    const { error } = await db.from("roster_spots").delete().eq("league_id", req.leagueId).eq("team_id", req.teamId).in("player_id", moves.drop);
    if (error) throw new Error("Your other moves went through, but the drop didn't — try dropping him again.");
  }

  // Follow-ups (same as a normal add/drop).
  await Promise.all([
    addId ? db.from("league_waiver_assets").delete().eq("league_id", req.leagueId).eq("asset_sport", "nfl").eq("player_key", addId).then(() => null) : null,
    moves.drop.length
      ? (async () => {
          await lu.releaseFromLineups(req.leagueId, moves.drop);
          await Promise.all([dyn.clearTaxi(req.leagueId, moves.drop), ...moves.drop.map((id) => w.placeOnWaivers(req.leagueId, id).catch(() => null))]);
        })()
      : null,
    moves.toTaxi.length ? lu.releaseFromLineups(req.leagueId, moves.toTaxi, req.teamId) : null,
    moves.toIr.length ? lu.carryIrForward(req.leagueId, req.teamId, loaded.week, moves.toIr, []).catch(() => null) : null,
  ]);
  if (addId && moves.add?.to === "roster") await lu.seatNewPlayers(req.leagueId, [req.teamId]);

  const added = moves.add?.name ?? null;
  const droppedNames = moves.drop.map((id) => nameOf.get(id) ?? "Player");
  const parts = [
    added ? `added ${added}${moves.add?.to === "taxi" ? " to the taxi squad" : ""}` : null,
    moves.toIr.length ? `moved ${moves.toIr.map((id) => nameOf.get(id)).join(", ")} to IR` : null,
    moves.toTaxi.length ? `stashed ${moves.toTaxi.map((id) => nameOf.get(id)).join(", ")} on the taxi squad` : null,
    droppedNames.length ? `dropped ${droppedNames.join(", ")}` : null,
  ].filter(Boolean) as string[];
  const summary = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0] ?? "made roster moves";

  await db.from("league_transactions").insert({
    league_id: req.leagueId,
    kind: addId && moves.drop.length ? "add_drop" : addId ? "add" : moves.drop.length ? "drop" : "roster_move",
    team_id: req.teamId,
    other_team_id: null,
    summary: `${loaded.team.name} ${summary}`,
    detail: {
      addPlayerId: addId,
      dropPlayerId: moves.drop[0] ?? null,
      drops: moves.drop.join(","),
      ir: moves.toIr.join(","),
      taxi: moves.toTaxi.join(","),
      addTo: moves.add?.to ?? null,
      week: loaded.week,
      via: req.viaWaiver ? "waiver" : "free_agent",
      bundle: true,
    },
    created_by: req.userId,
  });

  if (addId || droppedNames.length) {
    const pickup = () =>
      import("./notify.server").then((n) =>
        n.notifyLeaguePickup({ leagueId: req.leagueId, actorId: req.userId, teamName: loaded.team.name, added, dropped: droppedNames.length ? droppedNames.join(", ") : null, viaWaiver: Boolean(req.viaWaiver), byCommish: false }),
      ).catch(() => null);
    const { runInBackground } = await import("./background.server");
    if (!runInBackground(pickup)) await pickup();
  }

  return { ok: true as const, added, dropped: droppedNames.length ? droppedNames.join(", ") : null, steps: plan.steps };
}
