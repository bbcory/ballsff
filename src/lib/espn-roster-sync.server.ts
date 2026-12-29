/**
 * On-demand roster sync from the owner's ESPN league into our own engine.
 * Owner-only, featured league only. Preview first, then apply.
 */
import { fetchEspnLeague } from "./espn.server";
import { mapEspnTeams } from "./espn-import.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const FEATURED_FALLBACK_LEAGUE_ID = "f1d20746-4f05-4f58-b75b-8d45d309b832";

/** The featured (ESPN-linked) league's id. */
export async function featuredLeagueId() {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "featured_league_id").maybeSingle();
  return ((data?.value ?? {}) as { leagueId?: string | null }).leagueId ?? FEATURED_FALLBACK_LEAGUE_ID;
}

/** The one league this tool may ever touch (Big Balls). */
export async function assertFeaturedLeague(leagueId: string) {
  const db = await admin();
  const { data } = await db.from("site_settings").select("value").eq("key", "featured_league_id").maybeSingle();
  const value = (data?.value ?? {}) as { leagueId?: string | null };
  const featured = value.leagueId ?? FEATURED_FALLBACK_LEAGUE_ID;
  if (leagueId !== featured) throw new Error("ESPN roster sync only runs on the featured league.");
  return featured;
}

function normalizeName(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Same name without the Jr./Sr./III trailers the two sources disagree on. */
function baseName(name: string) {
  return normalizeName(name).replace(/\s+(jr|sr|ii|iii|iv|v)$/, "").trim();
}

function ourPosition(espnPosition: string) {
  if (espnPosition === "D/ST") return "DEF";
  return espnPosition;
}

interface PoolPlayer {
  id: string;
  search_name: string;
  position: string;
  nfl_team: string;
}

function matchPlayer(pool: PoolPlayer[], byName: Map<string, PoolPlayer[]>, espn: { name: string; position: string; proTeam: string }) {
  const position = ourPosition(espn.position);
  if (position === "DEF") {
    const hit = pool.find((p) => p.position === "DEF" && p.nfl_team === espn.proTeam);
    return hit ?? null;
  }
  const candidates = byName.get(normalizeName(espn.name)) ?? byName.get(baseName(espn.name)) ?? [];
  if (candidates.length === 1) return candidates[0]!;
  const byPos = candidates.filter((c) => c.position === position);
  if (byPos.length === 1) return byPos[0]!;
  const byTeam = byPos.filter((c) => c.nfl_team === espn.proTeam);
  if (byTeam.length === 1) return byTeam[0]!;
  // Last resort: same name, same pro team, whatever position each source lists.
  const anyTeam = candidates.filter((c) => c.nfl_team === espn.proTeam);
  if (anyTeam.length === 1) return anyTeam[0]!;
  return null;
}

export interface RosterSyncTeamDiff {
  teamId: string;
  teamName: string;
  espnTeamName: string;
  /** ESPN's own team id, so legacy rows are matched by id, never by name. */
  espnTeamId?: number;
  adds: { playerId: string; name: string; position: string }[];
  drops: { playerId: string; name: string; position: string }[];
  /** ESPN lineup slot for each matched player (QB, RB, FLEX, D/ST, BE, IR…). */
  espnSlots: Record<string, string>;
}

export interface RosterSyncPlan {
  teams: RosterSyncTeamDiff[];
  unmatched: { team: string; name: string; position: string; proTeam: string }[];
  unmatchedTeams: string[];
  totalAdds: number;
  totalDrops: number;
}

export interface TeamRename {
  teamId: string;
  from: string;
  to: string;
  espnTeamId?: number;
}

/**
 * Pure: which mapped teams changed their name on ESPN. Whitespace-only
 * differences don't count — ESPN pads some names with trailing spaces.
 */
export function teamNameRenames(teams: { teamId: string; teamName: string; espnTeamName: string; espnTeamId?: number }[]): TeamRename[] {
  const out: TeamRename[] = [];
  for (const t of teams) {
    const to = t.espnTeamName.trim();
    if (!to || !t.teamName) continue;
    if (normalizeName(t.teamName) === normalizeName(to)) continue;
    out.push({ teamId: t.teamId, from: t.teamName, to, ...(t.espnTeamId !== undefined ? { espnTeamId: t.espnTeamId } : {}) });
  }
  return out;
}

/**
 * Rename our teams to their current ESPN names. Runs inside every roster
 * sync so renames on ESPN show up in the app without a manual step. The
 * legacy teams row (keyed by old name) moves with it so name matching keeps
 * working next time.
 */
export async function syncEspnTeamNames(leagueId: string, plan: RosterSyncPlan): Promise<TeamRename[]> {
  const renames = teamNameRenames(plan.teams);
  if (renames.length === 0) return [];
  const db = await admin();
  for (const r of renames) {
    const { error } = await db.from("teams_v2").update({ name: r.to }).eq("id", r.teamId).eq("league_id", leagueId);
    if (error) throw new Error(error.message);
    // Legacy League HQ row: match by ESPN team id only, so a shared name in another league is never touched.
    if (r.espnTeamId !== undefined && Number.isFinite(r.espnTeamId)) {
      await db.from("teams").update({ name: r.to }).eq("espn_team_id", r.espnTeamId);
    }
  }
  return renames;
}

/** Work out what would change, without writing anything. */
export async function previewEspnRosters(leagueId: string, given?: import("./espn.server").EspnLeague): Promise<RosterSyncPlan> {
  const db = await admin();
  const league = given ?? (await fetchEspnLeague());
  if (league.error) throw new Error(league.error);

  const { map, unmatched: unmatchedTeams } = await mapEspnTeams(leagueId, league);
  if (map.size === 0) throw new Error("No teams could be matched to ESPN by name.");

  // The player pool is far bigger than one page, so read it in chunks —
  // a single request silently caps out and most players look "unmatched".
  async function loadPool(): Promise<PoolPlayer[]> {
    const out: PoolPlayer[] = [];
    const size = 1000;
    for (let from = 0; ; from += size) {
      const { data, error } = await db
        .from("nfl_players")
        .select("id, search_name, position, nfl_team")
        .eq("is_fantasy", true)
        .order("id", { ascending: true })
        .range(from, from + size - 1);
      if (error) throw new Error(error.message);
      const page = (data ?? []) as PoolPlayer[];
      out.push(...page);
      if (page.length < size) return out;
    }
  }

  const [players, { data: spots }, { data: ourTeams }] = await Promise.all([
    loadPool(),
    db.from("roster_spots").select("id, team_id, player_id, nfl_players(full_name, position)").eq("league_id", leagueId),
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
  ]);

  const byName = new Map<string, PoolPlayer[]>();
  const push = (key: string, p: PoolPlayer) => {
    if (!key) return;
    const list = byName.get(key);
    if (list) {
      if (!list.includes(p)) list.push(p);
    } else byName.set(key, [p]);
  };
  for (const p of players) {
    const full = normalizeName(p.search_name ?? "");
    push(full, p);
    push(baseName(full), p);
  }
  const nameById = new Map(players.map((p) => [p.id, p]));
  // ESPN player id → our player first; the name match is only a fallback for players without one.
  const { espnPlayerMap } = await import("./trade-history.server");
  const byEspnId = await espnPlayerMap(league.teams.flatMap((t) => t.roster.map((r) => r.playerId)).filter((x) => Number.isFinite(x) && x !== 0)).catch(() => new Map<number, string>());
  const teamNames = new Map((ourTeams ?? []).map((t) => [t.id, t.name]));

  const current = new Map<string, Map<string, { spotId: string; name: string; position: string }>>();
  for (const s of spots ?? []) {
    const bucket = current.get(s.team_id) ?? new Map();
    bucket.set(s.player_id, {
      spotId: s.id,
      name: s.nfl_players?.full_name ?? "Unknown",
      position: s.nfl_players?.position ?? "",
    });
    current.set(s.team_id, bucket);
  }

  const teams: RosterSyncTeamDiff[] = [];
  const unmatched: RosterSyncPlan["unmatched"] = [];

  for (const espnTeam of league.teams) {
    const teamId = map.get(espnTeam.id);
    if (!teamId) continue;
    const wanted = new Map<string, { name: string; position: string }>();
    const espnSlots: Record<string, string> = {};
    for (const r of espnTeam.roster) {
      const viaId = byEspnId.get(r.playerId);
      const hit = (viaId ? nameById.get(viaId) : undefined) ?? matchPlayer(players, byName, r);
      if (!hit) {
        unmatched.push({ team: espnTeam.name, name: r.name, position: r.position, proTeam: r.proTeam });
        continue;
      }
      wanted.set(hit.id, { name: r.name, position: ourPosition(r.position) });
      espnSlots[hit.id] = r.slot;
    }

    const have = current.get(teamId) ?? new Map();
    const adds = [...wanted.entries()]
      .filter(([id]) => !have.has(id))
      .map(([playerId, v]) => ({ playerId, name: v.name, position: v.position }));
    const drops = [...have.entries()]
      .filter(([id]) => !wanted.has(id))
      .map(([playerId, v]) => ({
        playerId,
        name: v.name || nameById.get(playerId)?.search_name || "Unknown",
        position: v.position,
      }));

    teams.push({
      teamId,
      teamName: teamNames.get(teamId) ?? espnTeam.name,
      espnTeamName: espnTeam.name,
      espnTeamId: Number(espnTeam.id),
      adds,
      drops,
      espnSlots,
    });
  }

  return {
    teams,
    unmatched,
    unmatchedTeams,
    totalAdds: teams.reduce((n, t) => n + t.adds.length, 0),
    totalDrops: teams.reduce((n, t) => n + t.drops.length, 0),
  };
}

/**
 * Everything about the season that isn't a roster: scoring rules, then the schedule, seeds, bracket and past scores
 * (Dec 29, 2026: "a lot of the info is incorrect and out of date"). A changed scoring rule re-scores the past weeks
 * that disagree with ESPN first; ESPN's own finals then go on top. Used by the sweep and the manual "Sync now".
 */
export async function syncEspnSeason(leagueId: string, league: import("./espn.server").EspnLeague) {
  const scoring = await (await import("./espn-scoring.server")).syncEspnScoring(leagueId, league);
  if (scoring.changes.length) await (await import("./espn-rescore.server")).rescoreSeasonAgainstEspn(leagueId).catch((e) => console.error("[espn] rescore", e));
  const season = await (await import("./espn-import.server")).syncEspnFinalScores(leagueId, league);
  return { scoring: scoring.changes, ...season };
}

/** Make our rosters match ESPN exactly. */
export async function applyEspnRosters(leagueId: string, userId: string) {
  const db = await admin();
  const league = await fetchEspnLeague();
  const plan = await previewEspnRosters(leagueId, league);
  await syncEspnSeason(leagueId, league);
  const renames = await syncEspnTeamNames(leagueId, plan);
  const renameNote = renames.length
    ? ` Renamed ${renames.map((r) => `${r.from} → ${r.to}`).join(", ")}.`
    : "";
  if (plan.totalAdds === 0 && plan.totalDrops === 0) {
    const lineups = await mirrorEspnLineups(leagueId, plan);
    return { ...plan, renames, applied: lineups.updated > 0 || renames.length > 0, lineups, message: `Rosters already match ESPN.${renameNote} ${lineupNote(lineups)}` };
  }

  // Trades first, while our rosters still show who had whom — otherwise the sync would move the players and the trade would never be recorded.
  const { recordEspnTrades } = await import("./espn-sweep.server");
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  await recordEspnTrades(leagueId, plan, season, week).catch((e) => console.error("[espn-roster-sync] trades", e));
  await writeRosterChanges(leagueId, plan);

  await db.from("league_transactions").insert({
    league_id: leagueId,
    kind: "commissioner",
    created_by: userId,
    summary: `ESPN roster sync — ${plan.totalAdds} added, ${plan.totalDrops} removed`,
    detail: {
      source: "espn",
      adds: plan.totalAdds,
      drops: plan.totalDrops,
      teams: plan.teams.filter((t) => t.adds.length || t.drops.length).map((t) => t.teamName),
    },
  });

  const lineups = await mirrorEspnLineups(leagueId, plan);
  return {
    ...plan,
    renames,
    applied: true,
    lineups,
    message: `Updated ${plan.teams.filter((t) => t.adds.length || t.drops.length).length} teams.${renameNote} ${lineupNote(lineups)}`,
  };
}

/** Write a plan's drops and adds to roster_spots (no log, no lineups). */
export async function writeRosterChanges(leagueId: string, plan: RosterSyncPlan) {
  const db = await admin();
  // Drops first so players who switched teams have a free spot on the way in.
  for (const team of plan.teams) {
    if (team.drops.length === 0) continue;
    const { error } = await db
      .from("roster_spots")
      .delete()
      .eq("league_id", leagueId)
      .eq("team_id", team.teamId)
      .in(
        "player_id",
        team.drops.map((d) => d.playerId),
      );
    if (error) throw new Error(error.message);
    // Free their lineup spots (past weeks and already-played starters stay put).
    await (await import("./lineup.server")).releaseFromLineups(leagueId, team.drops.map((d) => d.playerId), team.teamId).catch(() => null);
  }

  // A player can only sit on one roster per league. Two ESPN names can match
  // the same player, and a player can still be held by a team ESPN didn't map,
  // so keep one add per player and clear any leftover spot before inserting.
  const seenAdd = new Set<string>();
  const inserts = plan.teams.flatMap((team) =>
    team.adds
      .filter((a) => (seenAdd.has(a.playerId) ? false : (seenAdd.add(a.playerId), true)))
      .map((a) => ({
        league_id: leagueId,
        team_id: team.teamId,
        player_id: a.playerId,
        acquisition: "commissioner",
      })),
  );
  const addIds = inserts.map((r) => r.player_id);
  for (let i = 0; i < addIds.length; i += 200) {
    const { error } = await db
      .from("roster_spots")
      .delete()
      .eq("league_id", leagueId)
      .in("player_id", addIds.slice(i, i + 200));
    if (error) throw new Error(error.message);
  }
  for (let i = 0; i < inserts.length; i += 400) {
    const { error } = await db.from("roster_spots").insert(inserts.slice(i, i + 400));
    if (error) throw new Error(error.message);
  }
}

function lineupNote(l: { updated: number; failed: string[] }) {
  return `Lineups copied from ESPN for ${l.updated} team${l.updated === 1 ? "" : "s"}${l.failed.length ? ` (couldn't copy: ${l.failed.join(", ")})` : ""}.`;
}

function espnToOurSlot(slot: string) {
  if (slot === "D/ST") return "DEF";
  if (slot === "BE" || slot === "") return "BN";
  if (slot === "RB/WR/TE" || slot === "OP") return "FLEX";
  return slot;
}

/** Set every team's current-week lineup to match where ESPN has each player slotted. */
export async function mirrorEspnLineups(leagueId: string, plan: RosterSyncPlan) {
  const { currentWeek, ensureLineup, saveLineup } = await import("./lineup.server");
  const db = await admin();
  const { week } = await currentWeek();
  let updated = 0;
  const failed: string[] = [];
  for (const team of plan.teams) {
    try {
      const { lineupId } = await ensureLineup(leagueId, team.teamId, week);
      const { data: rows } = await db
        .from("lineup_slots")
        .select("id, slot_type, slot_index")
        .eq("lineup_id", lineupId)
        .order("slot_index");
      const slots = (rows ?? []).map((r) => ({ id: r.id, type: r.slot_type, player: null as string | null }));
      const leftovers: string[] = [];
      // Starters and IR first, into the matching slot type; anything that doesn't fit falls to the bench.
      const entries = Object.entries(team.espnSlots).sort(([, a], [, b]) => (espnToOurSlot(a) === "BN" ? 1 : 0) - (espnToOurSlot(b) === "BN" ? 1 : 0));
      for (const [playerId, espnSlot] of entries) {
        const want = espnToOurSlot(espnSlot);
        const open = want === "BN" ? null : slots.find((s) => s.type === want && !s.player);
        if (open) open.player = playerId;
        else leftovers.push(playerId);
      }
      for (const playerId of leftovers) {
        const bench = slots.find((s) => s.type === "BN" && !s.player);
        if (bench) bench.player = playerId;
      }
      await saveLineup(
        leagueId,
        team.teamId,
        week,
        slots.map((s) => ({ slotId: s.id, playerId: s.player })),
        { override: true, source: "espn" },
      );
      updated += 1;
    } catch {
      failed.push(team.teamName);
    }
  }
  return { week, updated, failed };
}
