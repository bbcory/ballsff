/** Normalize only explicitly reported statistics, preserving unknowns as absent keys. */
interface AthleteLine { athlete?: { id?: string }; stats?: string[] }
interface Category { name?: string; keys?: string[]; athletes?: AthleteLine[]; totals?: string[] }
export interface CollegeBoxscore {
  header?: { competitions?: { status?: { type?: { completed?: boolean } }; competitors?: { team?: { id?: string }; winner?: boolean }[] }[] };
  boxscore?: {
    players?: { team?: { id?: string }; statistics?: Category[] }[];
    teams?: { team?: { id?: string }; statistics?: { name?: string; displayValue?: string }[] }[];
  };
}
const KEYS: Record<string, Record<string, string>> = {
  passing: { passingYards: "pass_yd", passingTouchdowns: "pass_td", interceptions: "pass_int" },
  rushing: { rushingYards: "rush_yd", rushingTouchdowns: "rush_td" },
  receiving: { receptions: "rec", receivingYards: "rec_yd", receivingTouchdowns: "rec_td" },
  fumbles: { fumblesLost: "fum_lost" },
};
function numeric(value: string | undefined): number | null {
  if (value === undefined || !/^-?\d+(?:\.\d+)?$/.test(value.trim())) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
export function parseCollegePlayerStats(payload: CollegeBoxscore) {
  const players = new Map<string, { sourceId: string; schoolId: string; stats: Record<string, number> }>();
  for (const side of payload.boxscore?.players ?? []) {
    const schoolId = side.team?.id;
    if (!schoolId) continue;
    for (const category of side.statistics ?? []) {
      const mapping = KEYS[category.name ?? ""];
      if (!mapping) continue;
      for (const line of category.athletes ?? []) {
        const sourceId = line.athlete?.id;
        if (!sourceId) continue;
        const player = players.get(sourceId) ?? { sourceId, schoolId, stats: {} };
        for (const [index, key] of (category.keys ?? []).entries()) {
          const target = mapping[key];
          const n = numeric(line.stats?.[index]);
          if (target && n !== null) player.stats[target] = n;
        }
        players.set(sourceId, player);
      }
    }
  }
  // Passing conversions are deliberately not credited; scorer attribution requires stable participant evidence.
  return [...players.values()];
}

/** Use offensive category totals, not final scores or return/defensive touchdowns. */
export function parseCollegeTeamStats(payload: CollegeBoxscore) {
  const competition = payload.header?.competitions?.[0];
  const completed = competition?.status?.type?.completed === true;
  return (payload.boxscore?.players ?? []).flatMap((side) => {
    if (!side.team?.id) return [];
    const stats: Record<string, number> = {};
    let passingTd: number | null = null;
    let rushingTd: number | null = null;
    for (const category of side.statistics ?? []) {
      for (const [index, key] of (category.keys ?? []).entries()) {
        const value = category.totals?.[index];
        const n = numeric(value);
        if (n !== null) {
          if (category.name === "passing" && key === "passingYards") stats['team_pass_yd'] = n;
          if (category.name === "rushing" && key === "rushingYards") stats['team_rush_yd'] = n;
          if (category.name === "receiving" && key === "receivingYards") stats['team_rec_yd'] = n;
          if (category.name === "passing" && key === "passingTouchdowns") passingTd = n;
          if (category.name === "rushing" && key === "rushingTouchdowns") rushingTd = n;
        }
        if (category.name === "kicking" && key === "fieldGoalsMade/fieldGoalAttempts" && value) {
          const made = numeric(value.split("/")[0]);
          if (made !== null) stats['field_goal'] = made;
        }
      }
    }
    if (passingTd !== null && rushingTd !== null) stats['offensive_td'] = passingTd + rushingTd;
    const teamStats = payload.boxscore?.teams?.find((team) => team.team?.id === side.team?.id)?.statistics;
    const turnovers = numeric(teamStats?.find((stat) => stat.name === "turnovers")?.displayValue);
    if (turnovers !== null) stats['turnover'] = turnovers;
    const result = competition?.competitors?.find((team) => team.team?.id === side.team?.id);
    if (completed && typeof result?.winner === "boolean") stats['win'] = result.winner ? 1 : 0;
    return [{ schoolId: side.team.id, stats }];
  });
}