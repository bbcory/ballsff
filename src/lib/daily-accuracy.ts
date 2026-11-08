/**
 * Projection accuracy for daily sports (pure, tested in tests/daily-accuracy.test.ts).
 * Rows are one player-game: the projection saved before the game, the plain
 * season-average baseline, and what he scored. Only games he played count
 * (scratches are a lineup problem, not a projection miss), matching football's page.
 */

export interface AccuracyRow {
  game_date: string;
  pos_group: string;
  proj: number;
  base: number | null;
  actual: number | null;
  played: boolean | null;
}

/** "Close" for each sport: within this many fantasy points. */
export const CLOSE_PTS: Record<string, number> = { nba: 5, nhl: 1.5, mlb: 2, ncaaf: 5 };

export interface AccuracySummary {
  n: number;
  /** Average miss (fantasy points), model vs the season-average baseline. */
  mae: number | null;
  baseMae: number | null;
  /** Average of (projection − actual): above 0 = projects too high. */
  bias: number | null;
  /** Share of projections within CLOSE_PTS of the real score. */
  closeRate: number | null;
  /** Share of player-games where the model missed by less than the baseline. */
  beatBase: number | null;
  byDay: { day: string; n: number; mae: number; baseMae: number | null }[];
  byGroup: { group: string; n: number; mae: number; baseMae: number | null }[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function summarizeAccuracy(sport: string, rows: AccuracyRow[]): AccuracySummary {
  const done = rows.filter((r) => r.played === true && r.actual != null);
  const close = CLOSE_PTS[sport] ?? 3;
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const withBase = done.filter((r) => r.base != null);
  const group = (key: (r: AccuracyRow) => string) => {
    const m = new Map<string, AccuracyRow[]>();
    for (const r of done) (m.get(key(r)) ?? m.set(key(r), []).get(key(r))!).push(r);
    return [...m].map(([k, list]) => {
      const b = list.filter((r) => r.base != null);
      return { key: k, n: list.length, mae: r2(mean(list.map((r) => Math.abs(r.proj - r.actual!)))!), baseMae: b.length ? r2(mean(b.map((r) => Math.abs(r.base! - r.actual!)))!) : null };
    });
  };
  const mae = mean(done.map((r) => Math.abs(r.proj - r.actual!)));
  const baseMae = mean(withBase.map((r) => Math.abs(r.base! - r.actual!)));
  return {
    n: done.length,
    mae: mae == null ? null : r2(mae),
    baseMae: baseMae == null ? null : r2(baseMae),
    bias: done.length ? r2(mean(done.map((r) => r.proj - r.actual!))!) : null,
    closeRate: done.length ? Math.round((done.filter((r) => Math.abs(r.proj - r.actual!) <= close).length / done.length) * 1000) / 10 : null,
    beatBase: withBase.length ? Math.round((withBase.filter((r) => Math.abs(r.proj - r.actual!) < Math.abs(r.base! - r.actual!)).length / withBase.length) * 1000) / 10 : null,
    byDay: group((r) => r.game_date).map((g) => ({ day: g.key, n: g.n, mae: g.mae, baseMae: g.baseMae })).sort((a, b) => b.day.localeCompare(a.day)),
    byGroup: group((r) => r.pos_group || "—").map((g) => ({ group: g.key, n: g.n, mae: g.mae, baseMae: g.baseMae })).sort((a, b) => b.n - a.n),
  };
}
