/**
 * Post-draft recap: every team's haul, a grade for it, and the steals/reaches.
 *
 * Grades use the same value model as the rest of the app — projected points
 * above replacement for this league's exact scoring and lineup — scored as the
 * lineup the picks actually produce, then put on the familiar band.
 */

import { getLeagueSettings } from "./engine.server";
import { loadPlayerValues, normalizeGroup } from "./player-value.server";
import { bandScores, replacementLevels, scoreTeamRooms, type ValuedPlayer } from "./player-value";
import { draftTeamAnalysis } from "./fantasy-narrative";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface RecapPick {
  round: number;
  pickInRound: number;
  overall: number;
  playerId: string;
  name: string;
  position: string;
  nflTeam: string | null;
  headshot: string | null;
  isAutopick: boolean;
  /** Rest-of-season projected points in this league's scoring. */
  ros: number;
  /** Points above a replacement-level player at the position. */
  vor: number;
  role: "starter" | "flex" | "insurance";
  /** Positive = taken later than his value says (a steal). */
  steal: number;
}

export interface RecapTeam {
  teamId: string;
  name: string;
  isMine: boolean;
  score: number;
  grade: string;
  projectedStarterPoints: number;
  picks: RecapPick[];
  bestPick: RecapPick | null;
  reach: RecapPick | null;
  summary: string;
}

function letter(score: number): string {
  if (score >= 96) return "A+";
  if (score >= 91) return "A";
  if (score >= 87) return "A-";
  if (score >= 83) return "B+";
  if (score >= 79) return "B";
  if (score >= 75) return "B-";
  if (score >= 71) return "C+";
  if (score >= 67) return "C";
  if (score >= 63) return "C-";
  return "D+";
}

export async function buildDraftRecap(
  leagueId: string,
  userId: string,
  options?: { live?: boolean },
) {
  const db = await admin();
  const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(userId, leagueId));

  const [{ data: draft }, { data: teams }, settings] = await Promise.all([
    db.from("drafts").select("id, status, completed_at").eq("league_id", leagueId).maybeSingle(),
    db.from("teams_v2").select("id, name, owner_user_id, draft_slot").eq("league_id", leagueId).order("draft_slot"),
    getLeagueSettings(leagueId),
  ]);

  // Live grades work mid-draft too — they just need at least one pick made.
  const ready = !!draft && (draft.status === "complete" || !!options?.live);
  if (!draft || !ready) {
    return { ready: false as const, teams: [] as RecapTeam[], completedAt: null as string | null };
  }

  const [{ data: rawPicks }, values] = await Promise.all([
    db
      .from("draft_picks_v2")
      .select("round, pick_in_round, overall_pick, team_id, player_id, is_autopick, nfl_players(full_name, position, nfl_team, headshot_url)")
      .eq("draft_id", draft.id)
      .not("player_id", "is", null)
      .order("overall_pick"),
    loadPlayerValues(settings),
  ]);

  if ((rawPicks ?? []).length === 0) {
    return { ready: false as const, teams: [] as RecapTeam[], completedAt: null as string | null };
  }

  const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);

  type Row = {
    round: number;
    pick_in_round: number;
    overall_pick: number;
    team_id: string;
    player_id: string;
    is_autopick: boolean;
    nfl_players: { full_name: string; position: string | null; nfl_team: string | null; headshot_url: string | null } | null;
  };
  const picks = ((rawPicks ?? []) as unknown as Row[]).map((p) => {
    const position = normalizeGroup(p.nfl_players?.position);
    const ros = values.ros.get(p.player_id) ?? 0;
    return {
      round: p.round,
      pickInRound: p.pick_in_round,
      overall: p.overall_pick,
      teamId: p.team_id,
      playerId: p.player_id,
      name: p.nfl_players?.full_name ?? "Player",
      position,
      nflTeam: p.nfl_players?.nfl_team ?? null,
      headshot: p.nfl_players?.headshot_url ?? null,
      isAutopick: Boolean(p.is_autopick),
      ros: Math.round(ros * 10) / 10,
      vor: Math.round(Math.max(0, ros - (levels[position] ?? 0)) * 10) / 10,
    };
  });

  // Where each player "should" have gone: order the drafted pool by value.
  const valueOrder = [...picks].sort((a, b) => b.vor - a.vor);
  const expected = new Map(valueOrder.map((p, i) => [p.playerId, i + 1] as const));

  const teamRows = (teams ?? []) as { id: string; name: string; owner_user_id: string | null }[];
  const byTeam = new Map<string, typeof picks>();
  for (const p of picks) {
    const list = byTeam.get(p.teamId) ?? [];
    list.push(p);
    byTeam.set(p.teamId, list);
  }

  const raws = new Map<string, number>();
  const rolesByTeam = new Map<string, Map<string, RecapPick["role"]>>();
  const starterPoints = new Map<string, number>();

  for (const team of teamRows) {
    const list = byTeam.get(team.id) ?? [];
    const valued: ValuedPlayer[] = list.map((p) => ({
      id: p.playerId,
      name: p.name,
      position: p.position,
      ros: p.ros,
      vor: p.vor,
      boardRank: 0,
    }));
    const rooms = scoreTeamRooms(valued, settings.slots);
    const roles = new Map<string, RecapPick["role"]>();
    let raw = 0;
    let starters = 0;
    for (const room of Object.values(rooms)) {
      raw += room.raw;
      for (const p of room.players) {
        roles.set(p.id, p.role);
        if (p.role !== "insurance") starters += p.ros;
      }
    }
    raws.set(team.id, Math.round(raw * 10) / 10);
    rolesByTeam.set(team.id, roles);
    starterPoints.set(team.id, Math.round(starters * 10) / 10);
  }

  const band = bandScores([...raws.values()]);

  const result: RecapTeam[] = teamRows.map((team) => {
    const roles = rolesByTeam.get(team.id) ?? new Map();
    const list = (byTeam.get(team.id) ?? []).map<RecapPick>((p) => ({
      round: p.round,
      pickInRound: p.pickInRound,
      overall: p.overall,
      playerId: p.playerId,
      name: p.name,
      position: p.position,
      nflTeam: p.nflTeam,
      headshot: p.headshot,
      isAutopick: p.isAutopick,
      ros: p.ros,
      vor: p.vor,
      role: roles.get(p.playerId) ?? "insurance",
      steal: p.overall - (expected.get(p.playerId) ?? p.overall),
    }));
    const sorted = [...list].sort((a, b) => b.steal - a.steal);
    const score = band(raws.get(team.id) ?? 0);
    const bestPick = sorted[0] ?? null;
    const reach = sorted.length > 1 ? (sorted[sorted.length - 1] ?? null) : null;
    return {
      teamId: team.id,
      name: team.name,
      isMine: mineIds.has(team.id),
      score,
      grade: letter(score),
      projectedStarterPoints: starterPoints.get(team.id) ?? 0,
      picks: list,
      bestPick,
      reach,
      summary: draftTeamAnalysis({ score, picks: list, bestPick, reach }),
    };
  });

  result.sort((a, b) => b.score - a.score);
  return { ready: true as const, completedAt: draft.completed_at as string | null, teams: result };
}
