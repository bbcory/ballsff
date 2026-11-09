/**
 * Pure comparison of BB's final team scores against ESPN's for the same week
 * (the featured league is linked to ESPN). Any difference over a tenth of a
 * point means a scoring rule disagrees — TE premium, return yards, two-point
 * plays, defense points allowed. Tested in tests/scoring-check.test.ts.
 */
export interface ScoreDiff {
  teamId: string;
  teamName: string;
  espnTeamId: number;
  espn: number;
  ours: number;
  diff: number;
}

export function compareTeamScores(
  espn: { espnTeamId: number; score: number }[],
  ours: Map<string, number>,
  teamOf: Map<number, { id: string; name: string }>,
  tolerance = 0.1,
): ScoreDiff[] {
  const out: ScoreDiff[] = [];
  for (const e of espn) {
    const team = teamOf.get(e.espnTeamId);
    if (!team) continue;
    const mine = ours.get(team.id);
    if (mine === undefined) continue;
    const diff = Math.round((mine - e.score) * 100) / 100;
    if (Math.abs(diff) > tolerance) out.push({ teamId: team.id, teamName: team.name, espnTeamId: e.espnTeamId, espn: e.score, ours: mine, diff });
  }
  return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}
