import { computeComposite } from "./positional-composite";
import type { PositionalEntry, Team } from "./league-types";

export interface SosGame {
  week: number;
  opponentEspnId: number | null;
  opponentRank: number | null;
  difficulty: number | null;
}

export interface SosRow {
  espnTeamId: number;
  teamName: string;
  rating: number;
  games: SosGame[];
}

interface MatchupLike {
  week: number;
  homeTeamId: number;
  awayTeamId: number | null;
}

/** 1 (easiest) to 10 (hardest) from an opponent's composite roster rank. */
function rankToDifficulty(rank: number, teamCount: number) {
  if (teamCount <= 1) return 5.5;
  return 1 + ((teamCount - rank) / (teamCount - 1)) * 9;
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export function difficultyTone(value: number): { text: string; bg: string; border: string } {
  if (value >= 8) return { text: "text-red-400", bg: "bg-red-500/15", border: "border-red-500/40" };
  if (value >= 6.5)
    return { text: "text-orange-400", bg: "bg-orange-500/15", border: "border-orange-500/40" };
  if (value >= 4.5)
    return { text: "text-yellow-400", bg: "bg-yellow-500/15", border: "border-yellow-500/40" };
  if (value >= 3)
    return { text: "text-lime-400", bg: "bg-lime-500/15", border: "border-lime-500/40" };
  return { text: "text-emerald-400", bg: "bg-emerald-500/15", border: "border-emerald-500/40" };
}

/**
 * Strength of schedule from the newest positional (composite roster) rankings.
 * Only weeks >= fromWeek are counted, so it naturally becomes "rest of season".
 */
export function computeStrengthOfSchedule({
  entries,
  editionId,
  teams,
  matchups,
  espnTeams,
  fromWeek,
}: {
  entries: PositionalEntry[];
  editionId: string | undefined;
  teams: Team[];
  matchups: MatchupLike[];
  espnTeams: { id: number; name: string }[];
  fromWeek: number;
}): SosRow[] {
  if (!editionId) return [];
  const composite = computeComposite(entries, editionId);
  if (composite.length === 0) return [];

  const espnIdByLeagueId = new Map(teams.map((t) => [t.id, t.espn_team_id] as const));
  const rankByEspnId = new Map<number, number>();
  for (const row of composite) {
    const espnId = espnIdByLeagueId.get(row.team_id);
    if (espnId != null) rankByEspnId.set(espnId, row.rank);
  }
  if (rankByEspnId.size === 0) return [];
  const teamCount = composite.length;

  const scheduleByTeam = new Map<number, SosGame[]>();
  const add = (teamId: number, week: number, opponent: number | null) => {
    const rank = opponent == null ? null : (rankByEspnId.get(opponent) ?? null);
    const list = scheduleByTeam.get(teamId) ?? [];
    list.push({
      week,
      opponentEspnId: opponent,
      opponentRank: rank,
      difficulty: rank == null ? null : round1(rankToDifficulty(rank, teamCount)),
    });
    scheduleByTeam.set(teamId, list);
  };

  for (const m of matchups) {
    if (m.week < fromWeek) continue;
    add(m.homeTeamId, m.week, m.awayTeamId);
    if (m.awayTeamId != null) add(m.awayTeamId, m.week, m.homeTeamId);
  }

  return espnTeams
    .filter((t) => rankByEspnId.has(t.id))
    .map((t) => {
      const games = (scheduleByTeam.get(t.id) ?? []).sort((a, b) => a.week - b.week);
      const rated = games.filter((g) => g.difficulty != null).map((g) => g.difficulty!);
      const rating = rated.length
        ? round1(rated.reduce((a, b) => a + b, 0) / rated.length)
        : 0;
      return { espnTeamId: t.id, teamName: t.name, rating, games };
    })
    .sort((a, b) => a.rating - b.rating)
    .map((row) => row);
}
