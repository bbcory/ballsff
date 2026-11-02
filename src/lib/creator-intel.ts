import type { LabPlayer } from "./lab";
import { pointsAllowedBoard, type LabIntel } from "./lab-boards";
import type { GraphPoint } from "./lab-graphs";

/** Percentile describes magnitude, not desirability (e.g. high pressure is a risk). */
export function metricStanding(points: GraphPoint[], id: string) {
  const selected = points.find((p) => p.id === id);
  if (!selected) return null;
  const below = points.filter((p) => p.x < selected.x).length;
  const tied = points.filter((p) => p.x === selected.x).length;
  return { ...selected, percentile: Math.round(100 * (below + (tied - 1) / 2) / Math.max(1, points.length - 1)), peers: points.length, metricRank: 1 + points.filter((p) => p.x > selected.x).length };
}

export function defenseRows(intel: LabIntel | null, team: string, window: "season" | "last3") {
  return ["QB", "RB", "WR", "TE"].map((pos) => {
    const board = pointsAllowedBoard(intel, pos, window);
    const index = board.findIndex((r) => r.team === team);
    const row = board[index];
    return { pos, points: row?.[window] ?? null, rank: row ? index + 1 : null, teams: board.length, games: row?.games ?? null };
  });
}

export function recordedWeeks(intel: LabIntel | null, id: string, window: number) {
  if (!intel) return [];
  const end = Math.min(intel.lastWeek ?? intel.week - 1, intel.week - 1);
  return [...(intel.usage[id] ?? [])].filter((r) => r.w <= end && (!window || r.w > end - window)).sort((a, b) => b.w - a.w);
}

export function recentPpr(intel: LabIntel | null, id: string, window: number): number | null {
  const rows = recordedWeeks(intel, id, window);
  return rows.length ? rows.reduce((s, r) => s + r.ppr, 0) / rows.length : null;
}

export function intelTeams(players: LabPlayer[], intel: LabIntel | null) {
  return [...new Set([...players.map((p) => p.team), ...(intel?.games ?? []).flatMap((g) => [g.home, g.away]), ...(intel?.allowed ?? []).map((r) => r.team)])].filter((team) => Boolean(team) && !["FA", "UNK", "N/A"].includes(team)).sort();
}