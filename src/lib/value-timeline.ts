/**
 * A player's value week by week through the season (Dec 10, 2026). Pure, tested in
 * tests/value-timeline.test.ts. Two different things, on the same public 1-99 scale:
 *
 *   Redraft  what he is worth for the rest of THIS season, rebuilt for each week from what he
 *            had done up to then: recent games count a little more than the season average,
 *            missed games pull it down, and it is measured against the last startable player
 *            at his position that week (so a QB and a WR can be compared).
 *   Dynasty  his long-term trade value: the dynasty market's number at the end of each week,
 *            moved a few points by how he is playing (dynastyLine). The market alone barely
 *            moves in-season, so a breakout showed as a flat line. Weeks from before the app
 *            started saving the market (Nov 17, 2026) are an estimate and are marked as one.
 *
 * Scale (v2, Dec 10: "the value needs to make more sense"): 55 is the last startable player at
 * his position, so the number reads like the rest of the app's 1-99 grades and the tier words
 * (redraftTier) are true: 90+ elite, 78+ every-week starter, 65+ solid starter, 55+ fringe
 * starter, 35+ bench, below that waiver wire.
 */

export interface WeekPoints { playerId: string; week: number; pts: number }
export interface RedraftWeek { week: number; grade: number; posRank: number; pts: number | null; games: number; /** His points per game through this week. */ avg: number }

/** Startable players per position in a standard 12-team league: the "replacement" line. */
export const STARTABLE: Record<string, number> = { QB: 12, RB: 30, WR: 36, TE: 12 };
/** Superflex leagues start about two quarterbacks a team, so the last startable QB is QB24. */
export const STARTABLE_SF: Record<string, number> = { ...STARTABLE, QB: 24 };

/**
 * Which scoring a league's redraft values are built in. The three presets read the saved weekly
 * totals; anything else (TE premium, bonuses, custom yardage) is scored from the raw stat lines,
 * so the value matches the points the league actually awards. `key` names the saved copy.
 */
export function scoringVariant(scoring: Record<string, unknown> | null | undefined, superflex: boolean): { key: string; column: "pts_ppr" | "pts_half_ppr" | "pts_std" | null } {
  const sf = superflex ? "sf" : "1qb";
  const preset = scoring?.["preset"];
  if (!scoring || preset === "ppr") return { key: `ppr-${sf}`, column: "pts_ppr" };
  if (preset === "half_ppr") return { key: `half-${sf}`, column: "pts_half_ppr" };
  if (preset === "standard") return { key: `std-${sf}`, column: "pts_std" };
  // Custom: a short stable fingerprint of the rules.
  const text = Object.keys(scoring).sort().map((k) => `${k}:${String(scoring[k])}`).join("|");
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return { key: `c${(h >>> 0).toString(36)}-${sf}`, column: null };
}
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

/** The grade of the last startable player at a position. */
export const REPLACEMENT_GRADE = 55;

/** Score to the 1-99 scale: 55 is the last startable player, 99 the most valuable player that week. */
export function gradeFor(score: number, replacement: number, topEdge: number): number {
  const edge = score - replacement;
  if (edge <= 0) return Math.max(1, Math.round(REPLACEMENT_GRADE * Math.pow(Math.max(0, score) / Math.max(1, replacement), 1.2)));
  return Math.min(99, Math.round(REPLACEMENT_GRADE + (99 - REPLACEMENT_GRADE) * Math.pow(Math.min(1, edge / Math.max(0.1, topEdge)), 0.6)));
}

/** Plain words for a redraft grade. */
export function redraftTier(grade: number): string {
  if (grade >= 90) return "Elite";
  if (grade >= 78) return "Every-week starter";
  if (grade >= 65) return "Solid starter";
  if (grade >= REPLACEMENT_GRADE) return "Fringe starter";
  if (grade >= 35) return "Bench";
  return "Waiver wire";
}

/** Every player's redraft value for every week that has games. `pos` gives each player's position. */
export function redraftTimelines(rows: WeekPoints[], pos: Map<string, string>, startable: Record<string, number> = STARTABLE): Map<string, RedraftWeek[]> {
  const byPlayer = new Map<string, { week: number; pts: number }[]>();
  let lastWeek = 0;
  for (const r of rows) {
    if (!startable[pos.get(r.playerId) ?? ""] || !(r.week > 0)) continue;
    (byPlayer.get(r.playerId) ?? byPlayer.set(r.playerId, []).get(r.playerId)!).push({ week: r.week, pts: r.pts });
    lastWeek = Math.max(lastWeek, r.week);
  }
  const out = new Map<string, RedraftWeek[]>();
  for (let w = 1; w <= lastWeek; w++) {
    const scored: { id: string; pos: string; score: number; games: number; pts: number | null; avg: number }[] = [];
    for (const [id, games] of byPlayer) {
      const score = formScore(games, w);
      if (score == null) continue;
      const sofar = games.filter((g) => g.week <= w);
      scored.push({ id, pos: pos.get(id)!, score, games: sofar.length, pts: games.find((g) => g.week === w)?.pts ?? null, avg: sofar.reduce((t, g) => t + g.pts, 0) / sofar.length });
    }
    const edges: { id: string; score: number; repl: number; rank: number; games: number; pts: number | null; avg: number }[] = [];
    let topEdge = 0.1;
    for (const p of Object.keys(startable)) {
      const group = scored.filter((s) => s.pos === p).sort((a, b) => b.score - a.score);
      const repl = group[Math.min(group.length - 1, startable[p]!)]?.score ?? 0;
      group.forEach((s, i) => { edges.push({ id: s.id, score: s.score, repl, rank: i + 1, games: s.games, pts: s.pts, avg: s.avg }); topEdge = Math.max(topEdge, s.score - repl); });
    }
    for (const e of edges) (out.get(e.id) ?? out.set(e.id, []).get(e.id)!).push({ week: w, grade: gradeFor(e.score, e.repl, topEdge), posRank: e.rank, pts: e.pts == null ? null : r1(e.pts), games: e.games, avg: r1(e.avg) });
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

export interface DynastyPoint { week: number; grade: number; /** The market's grade that week (carried back for estimated weeks). */ market: number; /** Points added or taken for how he was playing. */ play: number; /** From before the app saved the market: an estimate. */ est: boolean }

/** How much of a redraft-grade swing reaches the dynasty line, and the most it can move it. */
export const PLAY_WEIGHT = 0.3, PLAY_CAP = 8;

/**
 * The dynasty line for the whole season: the market's grade each week plus a small move for how
 * he is playing, measured from where his play stood when the market reading starts (never before
 * week 3: one or two games is noise). Weeks before the first market reading carry that first
 * reading back and are marked `est`.
 */
export function dynastyLine(market: { week: number; grade: number }[], redraft: { week: number; grade: number }[], lastWeek: number): DynastyPoint[] {
  if (!market.length) return [];
  const m = [...market].sort((a, b) => a.week - b.week), r = [...redraft].sort((a, b) => a.week - b.week);
  const anchor = m[0]!.week, end = Math.max(lastWeek, m[m.length - 1]!.week);
  const rAt = (w: number) => { let hit: number | null = null; for (const p of r) { if (p.week <= w) hit = p.grade; else break; } return hit; };
  const baseWeek = Math.max(anchor, 3), base = rAt(baseWeek);
  const out: DynastyPoint[] = [];
  for (let w = Math.min(anchor, 1); w <= end; w++) {
    let mk = m[0]!.grade; for (const p of m) { if (p.week <= w) mk = p.grade; else break; }
    const now = rAt(w);
    const play = base == null || now == null || w < 3 ? 0 : Math.max(-PLAY_CAP, Math.min(PLAY_CAP, Math.round(PLAY_WEIGHT * (now - base))));
    out.push({ week: w, grade: Math.max(1, Math.min(99, mk + play)), market: mk, play, est: w < anchor });
  }
  return out;
}

/** Compact saved form of one position's redraft lines: player id to [week, grade, rank, points or -1, games, average] rows. */
export type PackedRedraft = Record<string, number[][]>;
export const packRedraft = (weeks: RedraftWeek[]): number[][] => weeks.map((p) => [p.week, p.grade, p.posRank, p.pts ?? -1, p.games, p.avg]);
export const unpackRedraft = (rows: number[][] | undefined): RedraftWeek[] => (rows ?? []).map((a) => ({ week: a[0]!, grade: a[1]!, posRank: a[2]!, pts: a[3]! < 0 ? null : a[3]!, games: a[4]!, avg: a[5]! }));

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

export interface TeamValueLine { teamId: string; points: { week: number; total: number }[] }

/**
 * Each team's roster value by week: for every week, the sum of its players' market value at the
 * end of that week. Uses today's rosters all the way back, so it answers "how has the value of
 * the players I hold now moved", not "what did my roster look like then". Weeks where the app
 * has no saved value for any player are left out.
 */
export function teamValueLines(rosters: { teamId: string; playerIds: string[] }[], history: { playerId: string; week: number; value: number }[]): TeamValueLine[] {
  // Last known value per player per week, carried forward to later weeks.
  const byPlayer = new Map<string, Map<number, number>>();
  const weeks = new Set<number>();
  for (const h of history) {
    if (!(h.value > 0)) continue;
    weeks.add(h.week);
    (byPlayer.get(h.playerId) ?? byPlayer.set(h.playerId, new Map()).get(h.playerId)!).set(h.week, h.value);
  }
  const order = [...weeks].sort((a, b) => a - b);
  return rosters.map((r) => ({
    teamId: r.teamId,
    points: order.map((week) => {
      let total = 0;
      for (const id of r.playerIds) {
        const m = byPlayer.get(id);
        if (!m) continue;
        let v = 0;
        for (const w of order) { if (w > week) break; if (m.has(w)) v = m.get(w)!; }
        total += v;
      }
      return { week, total: Math.round(total) };
    }),
  }));
}

/** How far a player's play can move his estimated early-season value, and how much each redraft grade point moves it. */
export const BACKFILL_PER_POINT = 0.012, BACKFILL_CAP = 0.25;

/**
 * Estimated market values for the weeks before the app started saving them (same idea as
 * dynastyLine's estimated weeks): each player's first saved value, moved by how his play then
 * compared with his play when saving began (1.2% per redraft grade point, at most 25% either way,
 * and never before week 3). A player with no games is held flat. Returns the estimated rows and
 * the first week that has real saved values; everything before it is an estimate and must be
 * shown as one.
 */
export function backfillValues(history: { playerId: string; week: number; value: number }[], redraft: Map<string, { week: number; grade: number }[]>): { rows: { playerId: string; week: number; value: number }[]; realFrom: number | null } {
  const real = history.filter((h) => h.week >= 1 && h.value > 0);
  if (!real.length) return { rows: [], realFrom: null };
  const realFrom = Math.min(...real.map((h) => h.week));
  const first = new Map<string, { week: number; value: number }>();
  for (const h of real) { const f = first.get(h.playerId); if (!f || h.week < f.week) first.set(h.playerId, { week: h.week, value: h.value }); }
  const rows: { playerId: string; week: number; value: number }[] = [];
  for (const [playerId, f] of first) {
    const line = [...(redraft.get(playerId) ?? [])].sort((a, b) => a.week - b.week);
    const at = (w: number) => { let g: number | null = null; for (const p of line) { if (p.week <= w) g = p.grade; else break; } return g; };
    const base = at(Math.max(f.week, 3));
    for (let w = 1; w < realFrom; w++) {
      const g = w < 3 ? null : at(w);
      const factor = base == null || g == null ? 1 : Math.max(1 - BACKFILL_CAP, Math.min(1 + BACKFILL_CAP, 1 + BACKFILL_PER_POINT * (g - base)));
      rows.push({ playerId, week: w, value: Math.round(f.value * factor) });
    }
  }
  return { rows, realFrom };
}
