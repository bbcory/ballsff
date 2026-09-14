import { RANKED_GROUPS, type PositionalEntry, type RankedGroup } from "./league-types";

export interface CompositeRow {
  team_id: string;
  rank: number;
  avgRank: number;
  score: number;
}

/** Fantasy-relevance weights used when blending group strengths into the composite. */
export const GROUP_WEIGHTS: Record<string, number> = { QB: 0.8, RB: 1, WR: 1, TE: 0.6 };

/**
 * Overall roster strength = total points above replacement across every
 * position room, put on the familiar 55-100 band. Summing surplus (rather
 * than averaging group grades) means a thin room only costs a team the value
 * it's actually missing.
 */
export function compositeFromSurplus(
  rows: { team_id: string; position_group: string; surplus: number }[],
): CompositeRow[] {
  const byTeam = new Map<string, number>();
  for (const row of rows) {
    const weight = GROUP_WEIGHTS[row.position_group] ?? 0.25;
    byTeam.set(row.team_id, (byTeam.get(row.team_id) ?? 0) + row.surplus * weight);
  }
  const totals = [...byTeam.values()];
  const min = totals.length ? Math.min(...totals) : 0;
  const max = totals.length ? Math.max(...totals) : 1;
  const span = Math.max(max - min, 1);
  return [...byTeam.entries()]
    .map(([team_id, total]) => ({
      team_id,
      avgRank: 0,
      score: Math.round(55 + ((total - min) / span) * 45),
      rank: 0,
      surplus: Math.round(total * 10) / 10,
    }))
    .sort((a, b) => b.surplus - a.surplus)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}


/**
 * Overall roster ranking from position-group strength scores (0-100 averages
 * per group). Groups are blended with fantasy-relevant weights, then the
 * league is scaled onto the familiar 55-100 grade band.
 */
export function compositeFromGroupScores(
  rows: { team_id: string; position_group: string; score: number }[],
): CompositeRow[] {
  const byTeam = new Map<string, { weighted: number; weight: number }>();
  for (const row of rows) {
    const weight = GROUP_WEIGHTS[row.position_group];
    if (!weight) continue;
    const acc = byTeam.get(row.team_id) ?? { weighted: 0, weight: 0 };
    acc.weighted += row.score * weight;
    acc.weight += weight;
    byTeam.set(row.team_id, acc);
  }
  const raw = [...byTeam.entries()].map(([team_id, acc]) => ({
    team_id,
    score: acc.weight > 0 ? acc.weighted / acc.weight : 0,
  }));
  const values = raw.map((r) => r.score);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  return raw
    .map((r) => ({
      team_id: r.team_id,
      avgRank: 0,
      score: Math.round(55 + ((r.score - min) / Math.max(max - min, 1)) * 45),
      rank: 0,
    }))
    .sort((a, b) => b.score - a.score)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

/**
 * Overall roster ranking = average of a team's QB/RB/WR/TE ranks in the edition.
 * Score is a 55-100 grade where 100 = ranked first in every group.
 */
export function computeComposite(entries: PositionalEntry[], editionId: string): CompositeRow[] {
  const rows = entries.filter(
    (e) => e.edition_id === editionId && RANKED_GROUPS.includes(e.position_group as RankedGroup),
  );
  const byTeam = new Map<string, number[]>();
  for (const row of rows) {
    const list = byTeam.get(row.team_id) ?? [];
    list.push(row.rank);
    byTeam.set(row.team_id, list);
  }
  const teamCount = Math.max(byTeam.size, 2);
  return [...byTeam.entries()]
    .map(([team_id, ranks]) => {
      const avgRank = ranks.reduce((a, b) => a + b, 0) / ranks.length;
      const score = Math.round(100 - ((avgRank - 1) / (teamCount - 1)) * 45);
      return { team_id, avgRank, score, rank: 0 };
    })
    .sort((a, b) => a.avgRank - b.avgRank)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

/** Green at the top, easing through yellow/orange to red only for far-and-away worst rosters. */
export function scoreTone(score: number): { text: string; bg: string; border: string } {
  if (score >= 90) return { text: "text-emerald-400", bg: "bg-emerald-500/15", border: "border-emerald-500/40" };
  if (score >= 82) return { text: "text-lime-400", bg: "bg-lime-500/15", border: "border-lime-500/40" };
  if (score >= 72) return { text: "text-yellow-400", bg: "bg-yellow-500/15", border: "border-yellow-500/40" };
  if (score >= 63) return { text: "text-orange-400", bg: "bg-orange-500/15", border: "border-orange-500/40" };
  return { text: "text-red-400", bg: "bg-red-500/15", border: "border-red-500/40" };
}
