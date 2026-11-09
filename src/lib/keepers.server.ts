/**
 * Keeper planner I/O (football keeper leagues). Costs come from this season's
 * draft (the app's own draft board, else the imported ESPN draft results),
 * value from the dynasty board in league scoring. Keepers lock when the draft
 * starts, and startDraft places each one in his cost-round pick.
 */
import { adviseKeepers, keeperCost, keeperSlots, type KeeperCostRule } from "./keepers";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

async function context(leagueId: string) {
  const conn = await db();
  const { getLeagueSettings } = await import("./engine.server");
  const [{ data: league }, settings] = await Promise.all([
    conn.from("leagues").select("id, status, season_year, league_format, sport").eq("id", leagueId).maybeSingle(),
    getLeagueSettings(leagueId),
  ]);
  if (!league) throw new Error("League not found.");
  const season = league.status === "complete" ? Number(league.season_year) + 1 : Number(league.season_year);
  const rule = ((settings.dynasty as any).keeperCost ?? "round") as KeeperCostRule;
  return { conn, league, settings, season, rule, rounds: settings.draft.rounds, keeperCount: settings.dynasty.keeperCount, teams: settings.teamCount };
}

/** Round each player was drafted in this league's most recent draft. */
async function draftedRounds(conn: any, leagueId: string, season: number) {
  const out = new Map<string, number>();
  const { data: draft } = await conn.from("drafts").select("id, kind").eq("league_id", leagueId).maybeSingle();
  if (draft && draft.kind !== "rookie") {
    const { data: picks } = await conn.from("draft_picks_v2").select("player_id, round").eq("draft_id", draft.id).not("player_id", "is", null);
    for (const p of (picks ?? []) as any[]) out.set(p.player_id, p.round);
  }
  if (!out.size) {
    const { data: rows } = await conn.from("league_draft_results").select("player_id, round, season").eq("league_id", leagueId).in("season", [season, season - 1]);
    for (const r of (rows ?? []) as any[]) if (r.player_id && !out.has(r.player_id)) out.set(r.player_id, r.round);
  }
  return out;
}

export async function getKeeperPlanner(leagueId: string, userId: string) {
  const c = await context(leagueId);
  const { conn } = c;
  const { data: teams } = await conn.from("teams_v2").select("id, name, owner_user_id").eq("league_id", leagueId);
  const myTeam = ((teams ?? []) as any[]).find((t) => t.owner_user_id === userId) ?? null;
  const { data: m } = await conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  const isCommish = ["commissioner", "co_commissioner"].includes(m?.role ?? "");
  const locked = c.league.status === "drafting" || c.league.status === "in_season" && (await conn.from("drafts").select("status").eq("league_id", leagueId).maybeSingle()).data?.status === "live";

  const [{ data: keeperRows }, rounds] = await Promise.all([
    conn.from("league_keepers").select("team_id, player_id, cost_round").eq("league_id", leagueId).eq("season", c.season),
    draftedRounds(conn, leagueId, c.season),
  ]);
  let advice: ReturnType<typeof adviseKeepers> = [];
  if (myTeam) {
    const { data: spots } = await conn.from("roster_spots").select("player_id, nfl_players(full_name, position, nfl_team, headshot_url)").eq("league_id", leagueId).eq("team_id", myTeam.id);
    const { nflDynastyBoard } = await import("./dynasty-rank.server");
    const board = await nflDynastyBoard({ settings: c.settings }).catch(() => []);
    const rankOf = new Map(board.map((r) => [r.id, r.dynastyRank]));
    advice = adviseKeepers(((spots ?? []) as any[]).filter((s) => s.player_id).map((s) => ({
      playerId: s.player_id, name: s.nfl_players?.full_name ?? "Player", position: s.nfl_players?.position ?? "", team: s.nfl_players?.nfl_team ?? null,
      headshot: s.nfl_players?.headshot_url ?? null, draftedRound: rounds.get(s.player_id) ?? null, valueRank: rankOf.get(s.player_id) ?? null,
    })), { rule: c.rule, rounds: c.rounds, teams: c.teams, keeperCount: c.keeperCount });
  }
  const ids = [...new Set(((keeperRows ?? []) as any[]).map((k) => k.player_id))];
  const { data: names } = ids.length ? await conn.from("nfl_players").select("id, full_name, position, nfl_team").in("id", ids) : { data: [] };
  const nm = new Map(((names ?? []) as any[]).map((p) => [p.id, p]));
  const tn = new Map(((teams ?? []) as any[]).map((t) => [t.id, t.name]));
  return {
    season: c.season, rule: c.rule, rounds: c.rounds, keeperCount: c.keeperCount, isKeeperLeague: c.settings.format === "keeper",
    locked, isCommish, myTeamId: myTeam?.id ?? null, advice,
    mine: ((keeperRows ?? []) as any[]).filter((k) => k.team_id === myTeam?.id).map((k) => k.player_id as string),
    league: ((keeperRows ?? []) as any[]).map((k) => ({ teamId: k.team_id, teamName: tn.get(k.team_id) ?? "Team", playerId: k.player_id, name: nm.get(k.player_id)?.full_name ?? "Player", position: nm.get(k.player_id)?.position ?? "", costRound: k.cost_round as number | null })),
  };
}

export async function saveKeepers(leagueId: string, userId: string, playerIds: string[]) {
  const c = await context(leagueId);
  const { conn } = c;
  if (c.settings.format !== "keeper") throw new Error("This isn't a keeper league.");
  if (c.league.status === "drafting") throw new Error("Keepers locked when the draft started.");
  const { data: team } = await conn.from("teams_v2").select("id").eq("league_id", leagueId).eq("owner_user_id", userId).maybeSingle();
  if (!team) throw new Error("You don't have a team in this league.");
  const unique = [...new Set(playerIds)];
  if (unique.length > c.keeperCount) throw new Error(`You can keep up to ${c.keeperCount}.`);
  const { data: spots } = await conn.from("roster_spots").select("player_id").eq("league_id", leagueId).eq("team_id", team.id).in("player_id", unique.length ? unique : ["00000000-0000-0000-0000-000000000000"]);
  if ((spots ?? []).length !== unique.length) throw new Error("You can only keep players on your roster.");
  const rounds = await draftedRounds(conn, leagueId, c.season);
  await conn.from("league_keepers").delete().eq("league_id", leagueId).eq("season", c.season).eq("team_id", team.id);
  if (unique.length) {
    const { error } = await conn.from("league_keepers").insert(unique.map((pid) => ({ league_id: leagueId, season: c.season, team_id: team.id, player_id: pid, cost_round: keeperCost(rounds.get(pid) ?? null, c.rule, c.rounds) })));
    if (error) throw new Error(/league_keepers/.test(error.message) ? "Keepers turn on after the next app update." : error.message);
  }
  return { saved: unique.length };
}

export async function setKeeperRules(leagueId: string, userId: string, rules: { keeperCount: number; keeperCost: KeeperCostRule }) {
  const conn = await db();
  const { data: m } = await conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!["commissioner", "co_commissioner"].includes(m?.role ?? "")) throw new Error("Only the commissioner can change keeper rules.");
  const { data: row } = await conn.from("league_settings").select("dynasty_json").eq("league_id", leagueId).maybeSingle();
  const next = { ...((row?.dynasty_json ?? {}) as object), keeperCount: Math.max(0, Math.min(20, Math.floor(rules.keeperCount))), keeperCost: rules.keeperCost };
  const { error } = await conn.from("league_settings").update({ dynasty_json: next }).eq("league_id", leagueId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

/**
 * Called by startDraft in keeper leagues: drop non-keepers from rosters, keep the
 * keepers, and fill each keeper's pick (his cost round, moved earlier on a clash).
 */
export async function applyKeepersToDraft(leagueId: string, draftId: string, rounds: number) {
  const conn = await db();
  const { data: rows } = await conn.from("league_keepers").select("season").eq("league_id", leagueId).order("season", { ascending: false }).limit(1);
  const season = rows?.[0]?.season;
  if (season === undefined) return { applied: 0 };
  const { data: keepers } = await conn.from("league_keepers").select("team_id, player_id, cost_round").eq("league_id", leagueId).eq("season", season);
  const list = (keepers ?? []) as { team_id: string; player_id: string; cost_round: number | null }[];
  if (!list.length) return { applied: 0 };
  const keepIds = new Set(list.map((k) => k.player_id));
  // Rosters reset to keepers only.
  const { data: spots } = await conn.from("roster_spots").select("id, player_id").eq("league_id", leagueId);
  const drop = ((spots ?? []) as any[]).filter((s) => !keepIds.has(s.player_id)).map((s) => s.id);
  for (let i = 0; i < drop.length; i += 200) await conn.from("roster_spots").delete().in("id", drop.slice(i, i + 200));
  const have = new Set(((spots ?? []) as any[]).filter((s) => keepIds.has(s.player_id)).map((s) => s.player_id));
  let applied = 0;
  const byTeam = new Map<string, typeof list>();
  for (const k of list) byTeam.set(k.team_id, [...(byTeam.get(k.team_id) ?? []), k]);
  for (const [teamId, ks] of byTeam) {
    const slots = keeperSlots(ks.map((k) => ({ playerId: k.player_id, cost: k.cost_round })), rounds);
    for (const s of slots) {
      if (!have.has(s.playerId)) await conn.from("roster_spots").insert({ league_id: leagueId, team_id: teamId, player_id: s.playerId, acquisition: "keeper" });
      else await conn.from("roster_spots").update({ team_id: teamId, acquisition: "keeper" }).eq("league_id", leagueId).eq("player_id", s.playerId);
      const { data: pick } = await conn.from("draft_picks_v2").select("id").eq("draft_id", draftId).eq("team_id", teamId).eq("round", s.round).is("player_id", null).limit(1).maybeSingle();
      if (pick) { await conn.from("draft_picks_v2").update({ player_id: s.playerId, picked_at: new Date().toISOString(), is_autopick: false }).eq("id", pick.id); applied++; }
    }
  }
  return { applied };
}
