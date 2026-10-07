export interface RivalryWeekSettings {
  enabled: boolean;
  week: number;
  name: string;
}

export const DEFAULT_RIVALRY_WEEK: RivalryWeekSettings = {
  enabled: false,
  week: 1,
  name: "Rivalry Week",
};

export function normalizeRivalryWeek(value: unknown, maxWeek: number): RivalryWeekSettings {
  const row = value && typeof value === "object" ? value as Partial<RivalryWeekSettings> : {};
  const week = Math.min(Math.max(1, Math.floor(Number(row.week) || 1)), Math.max(1, maxWeek));
  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim().slice(0, 32) : "Rivalry Week";
  return { enabled: Boolean(row.enabled), week, name };
}

export function validateRivalryPairs(teamIds: string[], pairs: { homeTeamId: string; awayTeamId: string }[]) {
  if (teamIds.length < 2 || teamIds.length % 2 !== 0) return "Rivalry Week requires an even number of teams.";
  if (pairs.length !== teamIds.length / 2) return "Every team must have exactly one rival.";
  const valid = new Set(teamIds);
  const used = pairs.flatMap((pair) => [pair.homeTeamId, pair.awayTeamId]);
  if (pairs.some((pair) => !pair.homeTeamId || !pair.awayTeamId || pair.homeTeamId === pair.awayTeamId)) return "A team cannot play itself.";
  if (used.some((id) => !valid.has(id)) || new Set(used).size !== teamIds.length) return "Every league team must appear exactly once.";
  return null;
}