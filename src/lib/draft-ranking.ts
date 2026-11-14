import type { LeagueSettings } from "./league-settings";

/** Replacement reflects the actual league's lineup demand, including flex. */
export function draftReplacementIndex(settings: LeagueSettings, position: string) {
  let starters = 0;
  for (const { slot, count } of settings.slots) {
    if (slot === position) starters += count;
    // Nearly every team starts a QB in a superflex spot; the rest goes to RB/WR/TE.
    if ((slot === "SUPERFLEX" || slot === "OP") && ["QB", "RB", "WR", "TE"].includes(position)) starters += position === "QB" ? count * 0.9 : (count * 0.1) / 3;
    if (slot === "FLEX" && ["RB", "WR", "TE"].includes(position)) starters += count / 3;
    if (slot === "WRRB" && ["RB", "WR"].includes(position)) starters += count / 2;
  }
  return Math.max(0, Math.ceil(starters * settings.teamCount) - 1);
}

/** Rank the whole pool first. Availability and display limits must come later. */
export function rankDraftPool<T extends { id: string; position: string; rank: number }>(
  players: T[],
  ros: Map<string, number>,
  pool: Record<string, number[]>,
  settings: LeagueSettings,
  dynastyRanks?: Map<string, number>,
): T[] {
  const value = (p: T) => {
    const points = ros.get(p.id) ?? 0;
    const replacement = pool[p.position]?.[draftReplacementIndex(settings, p.position)] ?? 0;
    return points - replacement;
  };
  return [...players].sort((a, b) => {
    if (dynastyRanks) {
      const delta = (dynastyRanks.get(a.id) ?? Infinity) - (dynastyRanks.get(b.id) ?? Infinity);
      if (delta && !Number.isNaN(delta)) return delta;
    }
    return value(b) - value(a) || (ros.get(b.id) ?? 0) - (ros.get(a.id) ?? 0) || a.rank - b.rank || a.id.localeCompare(b.id);
  }).map((p, i) => ({ ...p, rank: i + 1 }));
}