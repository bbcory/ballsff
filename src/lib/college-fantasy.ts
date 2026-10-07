/** College rules are independent of NFL/daily-sport projections and calendars. */
export type CollegePool = "fbs" | "power_four";
export interface CollegeRules {
  pool: CollegePool;
  championshipWeek: boolean;
  bowlWeek: boolean;
  draftConfirmed: boolean;
  teamScoring?: Record<string, number>;
}
export const DEFAULT_COLLEGE_RULES: CollegeRules = {
  pool: "fbs", championshipWeek: true, bowlWeek: false, draftConfirmed: false,
};
export const COLLEGE_POSITIONS = ["QB", "RB", "WR", "TE"];
export const COLLEGE_SLOTS = ["QB", "RB", "WR", "TE", "FLEX", "SUPERFLEX", "TEAM_OFFENSE", "BN"];
export const COLLEGE_POINTS: Record<string, number> = {
  pass_yd: 0.04, pass_td: 4, pass_int: -2,
  rush_yd: 0.1, rush_td: 6, rec: 0.5, rec_yd: 0.1, rec_td: 6,
  fum_lost: -2, conversion: 2,
};
export const COLLEGE_TEAM_POINTS: Record<string, number> = {
  team_rush_yd: 0.1, team_rec_yd: 0.1, team_pass_yd: 0.04,
  offensive_td: 6, field_goal: 3, win: 2, turnover: -2,
};
export const COLLEGE_DEFAULT_SLOTS = [
  { slot: "QB", count: 1 }, { slot: "RB", count: 2 },
  { slot: "WR", count: 3 }, { slot: "TE", count: 1 },
  { slot: "FLEX", count: 1 }, { slot: "BN", count: 8 },
];
export function normalizeCollegeRules(value: unknown): CollegeRules {
  const v = value && typeof value === "object" ? value as Partial<CollegeRules> : {};
  return {
    pool: v.pool === "power_four" ? "power_four" : "fbs",
    championshipWeek: v.championshipWeek !== false,
    bowlWeek: v.bowlWeek === true,
    draftConfirmed: v.draftConfirmed === true,
    teamScoring: Object.fromEntries(Object.entries(COLLEGE_TEAM_POINTS).map(([key, fallback]) => {
      const stored = v.teamScoring?.[key];
      return [key, typeof stored === "number" && Number.isFinite(stored) ? stored : fallback];
    })),
  };
}
/** Optional starters consume bench capacity, never expand the sixteen-asset roster. */
export function collegeSlots(slots: { slot: string; count: number }[]) {
  const counts = new Map<string, number>();
  for (const s of slots) {
    if (!COLLEGE_SLOTS.includes(s.slot)) continue;
    const cap = ["TEAM_OFFENSE", "SUPERFLEX"].includes(s.slot) ? 1 : 8;
    counts.set(s.slot, Math.min(cap, (counts.get(s.slot) ?? 0) + Math.max(0, Math.floor(s.count) || 0)));
  }
  const starters = COLLEGE_SLOTS.filter((s) => s !== "BN").map((slot) => ({ slot, count: counts.get(slot) ?? 0 })).filter((s) => s.count > 0);
  const total = starters.reduce((n, s) => n + s.count, 0);
  if (!total || total > 16) throw new Error("College rosters require 1–16 starting spots.");
  const bench = Math.min(counts.get("BN") ?? 0, 16 - total);
  return bench ? [...starters, { slot: "BN", count: bench }] : starters;
}
export function scoreCollegeStats(stats: Record<string, number> | null, weights = COLLEGE_POINTS): number | null {
  if (!stats || !Object.keys(weights).some((key) => Number.isFinite(stats[key]))) return null;
  const total = Object.entries(weights).reduce((sum, [key, weight]) => {
    const value = stats[key];
    return sum + (typeof value === "number" && Number.isFinite(value) ? value : 0) * weight;
  }, 0);
  return Math.round(total * 100) / 100;
}
export function collegeKickoffLocked(kickoff: string | null, state: string, now = Date.now()) {
  if (state === "postponed" || state === "canceled") return false;
  if (state === "in" || state === "post") return true;
  return kickoff !== null && Number.isFinite(Date.parse(kickoff)) && Date.parse(kickoff) <= now;
}
export function collegePoolIncludes(pool: CollegePool, division: string, conference: string, schoolId: string) {
  if (division !== "fbs") return false;
  return pool === "fbs" || schoolId === "87" || ["ACC", "SEC", "Big Ten", "Big 12"].includes(conference);
}