import { RANKED_GROUPS, type PositionalEntry, type RankedGroup } from "./league-types";

export interface CompositeRow {
  team_id: string;
  rank: number;
  avgRank: number;
  score: number;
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
