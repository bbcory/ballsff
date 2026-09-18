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
  adds: { playerId: string; name: string; position: string }[];
  drops: { playerId: string; name: string; position: string }[];
}

export interface RosterSyncPlan {
  teams: RosterSyncTeamDiff[];
  unmatched: { team: string; name: string; position: string; proTeam: string }[];
  unmatchedTeams: string[];
  totalAdds: number;
  totalDrops: number;
}

/** Work out what would change, without writing anything. */
export async function previewEspnRosters(leagueId: string): Promise<RosterSyncPlan> {
  const db = await admin();
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);

  const { map, unmatched: unmatchedTeams } = await mapEspnTeams(leagueId);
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
    for (const r of espnTeam.roster) {
      const hit = matchPlayer(players, byName, r);
      if (!hit) {
        unmatched.push({ team: espnTeam.name, name: r.name, position: r.position, proTeam: r.proTeam });
        continue;
      }
      wanted.set(hit.id, { name: r.name, position: ourPosition(r.position) });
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
      adds,
      drops,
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

/** Make our rosters match ESPN exactly. */
export async function applyEspnRosters(leagueId: string, userId: string) {
  const db = await admin();
  const plan = await previewEspnRosters(leagueId);
  if (plan.totalAdds === 0 && plan.totalDrops === 0) {
    return { ...plan, applied: false, message: "Rosters already match ESPN — nothing to change." };
  }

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
  }

  const inserts = plan.teams.flatMap((team) =>
    team.adds.map((a) => ({
      league_id: leagueId,
      team_id: team.teamId,
      player_id: a.playerId,
      acquisition: "commissioner",
    })),
  );
  for (let i = 0; i < inserts.length; i += 400) {
    const { error } = await db.from("roster_spots").insert(inserts.slice(i, i + 400));
    if (error) throw new Error(error.message);
  }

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

  return { ...plan, applied: true, message: `Updated ${plan.teams.filter((t) => t.adds.length || t.drops.length).length} teams.` };
}
