/**
 * A player's value week by week through the season (Dec 10, 2026). Pure, tested in
 * tests/value-timeline.test.ts. Two different things, on the same public 1-99 scale:
 *
 *   Redraft  what he is worth for the rest of THIS season, rebuilt for each week from what he
 *            had done up to then: recent games count a little more than the season average,
 *            missed games pull it down, and it is measured against the last startable player
 *            at his position that week (so a QB and a WR can be compared).
 *   Dynasty  his long-term trade value: the dynasty market's number at the end of each week.
 */

export interface WeekPoints { playerId: string; week: number; pts: number }
export interface RedraftWeek { week: number; grade: number; posRank: number; pts: number | null; games: number }

/** Startable players per position in a standard 12-team league: the "replacement" line. */
export const STARTABLE: Record<string, number> = { QB: 12, RB: 30, WR: 36, TE: 12 };
const r1 = (n: number) => Math.round(n * 10) / 10;

/** His standing after week `w` from the games he had played by then. Null before his first game. */
export function formScore(games: { week: number; pts: number }[], w: number): number | null {
  const played = games.filter((g) => g.week <= w).sort((a, b) => a.week - b.week);
  if (!played.length) return null;
  const season = played.reduce((s, g) => s + g.pts, 0) / played.length;
  const last = played.slice(-3);
  const recent = last.reduce((s, g) => s + g.pts, 0) / last.length;
  // One or two games is thin evidence: lean on it less.
  const trust = played.length / (played.length + 1);
  let score = (0.55 * recent + 0.45 * season) * (0.5 + 0.5 * trust);
  // Out of the lineup: two straight weeks with no game (a bye is one) starts to cost him.
  const idle = w - played[played.length - 1]!.week;
  if (idle >= 4) score *= 0.5; else if (idle >= 2) score *= 0.75;
  return score;
}

/** Score to the 1-99 scale: 25 is the last startable player, 99 the most valuable player that week. */
export function gradeFor(score: number, replacement: number, topEdge: number): number {
  const edge = score - replacement;
  if (edge <= 0) return Math.max(1, Math.round(1 + 24 * Math.max(0, score) / Math.max(1, replacement)));
  return Math.min(99, Math.round(25 + 74 * Math.pow(Math.min(1, edge / Math.max(0.1, topEdge)), 0.7)));
}

/** Every player's redraft value for every week that has games. `pos` gives each player's position. */
export function redraftTimelines(rows: WeekPoints[], pos: Map<string, string>): Map<string, RedraftWeek[]> {
  const byPlayer = new Map<string, { week: number; pts: number }[]>();
  let lastWeek = 0;
  for (const r of rows) {
    if (!STARTABLE[pos.get(r.playerId) ?? ""] || !(r.week > 0)) continue;
    (byPlayer.get(r.playerId) ?? byPlayer.set(r.playerId, []).get(r.playerId)!).push({ week: r.week, pts: r.pts });
    lastWeek = Math.max(lastWeek, r.week);
  }
  const out = new Map<string, RedraftWeek[]>();
  for (let w = 1; w <= lastWeek; w++) {
    const scored: { id: string; pos: string; score: number; games: number; pts: number | null }[] = [];
    for (const [id, games] of byPlayer) {
      const score = formScore(games, w);
      if (score == null) continue;
      scored.push({ id, pos: pos.get(id)!, score, games: games.filter((g) => g.week <= w).length, pts: games.find((g) => g.week === w)?.pts ?? null });
    }
    const edges: { id: string; score: number; repl: number; rank: number; games: number; pts: number | null }[] = [];
    let topEdge = 0.1;
    for (const p of Object.keys(STARTABLE)) {
      const group = scored.filter((s) => s.pos === p).sort((a, b) => b.score - a.score);
      const repl = group[Math.min(group.length - 1, STARTABLE[p]!)]?.score ?? 0;
      group.forEach((s, i) => { edges.push({ id: s.id, score: s.score, repl, rank: i + 1, games: s.games, pts: s.pts }); topEdge = Math.max(topEdge, s.score - repl); });
    }
    for (const e of edges) (out.get(e.id) ?? out.set(e.id, []).get(e.id)!).push({ week: w, grade: gradeFor(e.score, e.repl, topEdge), posRank: e.rank, pts: e.pts == null ? null : r1(e.pts), games: e.games });
  }
  return out;
}

export interface DynastyWeek { week: number; grade: number; sfGrade: number }

/** Daily dynasty values to one point per week: the last value of each week. `weekOf` maps a day to its NFL week (0 = before week 1). */
export function dynastyTimeline(days: { day: string; value: number; sf: number }[], weekOf: (day: string) => number, grade: (value: number, superflex: boolean) => number): DynastyWeek[] {
  const last = new Map<number, { day: string; value: number; sf: number }>();
  for (const d of days) { const w = weekOf(d.day); const had = last.get(w); if (!had || d.day > had.day) last.set(w, d); }
  return [...last.entries()].sort((a, b) => a[0] - b[0]).map(([week, d]) => ({ week, grade: grade(d.value, false), sfGrade: grade(d.sf, true) }));
}

export interface TimelineRead { now: number; start: number; change: number; high: { week: number; grade: number }; low: { week: number; grade: number }; last4: number | null }

/** The headline numbers for a timeline: where he is, where he started, his high and low, and the last four weeks. */
export function readTimeline(points: { week: number; grade: number }[]): TimelineRead | null {
  if (!points.length) return null;
  const first = points[0]!, now = points[points.length - 1]!;
  let high = first, low = first;
  for (const p of points) { if (p.grade > high.grade) high = p; if (p.grade < low.grade) low = p; }
  const back = points.length > 4 ? points[points.length - 5]! : null;
  return { now: now.grade, start: first.grade, change: now.grade - first.grade, high: { week: high.week, grade: high.grade }, low: { week: low.week, grade: low.grade }, last4: back ? now.grade - back.grade : null };
}
