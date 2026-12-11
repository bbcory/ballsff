/**
 * Two optional standings rules (Dec 11, 2026, Cory asked for both). Pure, tested in
 * tests/standings-rules.test.ts. Used by every place that builds a record or a playoff field:
 * lineup.server getStandings (football), hoops.server getHoopsStandings (daily sports) and the
 * playoff odds simulator (playoff-odds.ts), so the standings, the bracket, the rookie order and
 * the odds always agree.
 *
 *   League median   Each week every team also plays the league median: a score above it is a
 *                   win, below it a loss, exactly on it a tie. So a team can go 2-0, 1-1 or 0-2
 *                   in a week. Only weeks that counted toward the standings count here, and only
 *                   teams that played that week. Stored as schedule.median_game.
 *   Points wildcard The last N playoff spots go to the teams with the most points among those
 *                   that didn't make it on record. They take the lowest seeds. Stored as
 *                   schedule.points_wildcards (0 = off).
 */

/** 1 = beat the median, -1 = below it, 0 = exactly on it. */
export type MedianResult = 1 | 0 | -1;

/** The median of a week's scores (average of the two middle scores when the count is even). */
export function weekMedian(scores: number[]): number | null {
  const s = scores.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Each team's result against its week's median. With an even count exactly half the teams win. */
export function medianResults(scores: { id: string; pts: number }[]): Map<string, MedianResult> {
  const out = new Map<string, MedianResult>();
  if (scores.length < 2) return out;
  const med = weekMedian(scores.map((s) => s.pts));
  if (med == null) return out;
  for (const s of scores) out.set(s.id, Math.abs(s.pts - med) < 1e-9 ? 0 : s.pts > med ? 1 : -1);
  return out;
}

/** The setting, made safe: at least one playoff spot is always earned on record. */
export function wildcardCount(wildcards: unknown, field: number, teams: number): number {
  const n = Math.max(0, Math.floor(Number(wildcards) || 0));
  return Math.max(0, Math.min(n, field - 1, Math.max(0, teams - 1)));
}

/**
 * The playoff field with points wildcards. `byRecord` is the standings already sorted the normal
 * way. The first (field - wildcards) teams get in on record; then the wildcards go to the most
 * points among everyone else (ties keep the standings order), seeded right after them. Everyone
 * left keeps the standings order.
 */
export function wildcardOrder<T extends { id: string }>(byRecord: T[], field: number, wildcards: number, pointsFor: (t: T) => number): { order: T[]; wildcardIds: Set<string> } {
  const wc = wildcardCount(wildcards, field, byRecord.length);
  if (!wc || byRecord.length <= field - wc) return { order: byRecord, wildcardIds: new Set() };
  const onRecord = byRecord.slice(0, field - wc);
  const rest = byRecord.slice(field - wc);
  const picked = rest.map((t, i) => ({ t, i })).sort((a, b) => pointsFor(b.t) - pointsFor(a.t) || a.i - b.i).slice(0, wc).map((x) => x.t);
  const pickedIds = new Set(picked.map((t) => t.id));
  return { order: [...onRecord, ...picked, ...rest.filter((t) => !pickedIds.has(t.id))], wildcardIds: pickedIds };
}

/** One line for the rules page and the standings screen. */
export function standingsRulesLine(median: boolean, wildcards: number): string | null {
  const parts: string[] = [];
  if (median) parts.push("every team also plays the league median each week (above it is a win, below it a loss)");
  if (wildcards > 0) parts.push(`the last ${wildcards === 1 ? "playoff spot goes" : `${wildcards} playoff spots go`} to the most points among teams that missed on record`);
  if (!parts.length) return null;
  const s = parts.join("; ");
  return s[0]!.toUpperCase() + s.slice(1) + ".";
}
