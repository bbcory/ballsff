/**
 * Win-chance calibration: when the matchup bar said 70%, did that side win
 * about 70% of the time? Built from the saved win-history timeline. A matchup
 * counts once it is final (its last reading is 100 or 0); every earlier
 * reading is weighted so each matchup adds up to one, no matter how many
 * snapshots it saved.
 */

export interface CalibrationPoint {
  /** One matchup (league + week + home team). */
  key: string;
  /** Capture time in ms. */
  at: number;
  /** Home win chance 0–100. */
  pct: number;
}

export interface CalibrationBucket {
  lo: number;
  hi: number;
  /** Weighted number of matchups behind this bucket. */
  weight: number;
  /** Average predicted chance in the bucket (0–100). */
  predicted: number;
  /** How often that side actually won (0–100). */
  actual: number;
}

export interface CalibrationReport {
  matchups: number;
  buckets: CalibrationBucket[];
  /** Mean squared error of every reading, 0 (perfect) – 1 (always wrong). 0.25 is a coin flip. */
  brier: number | null;
  /** Same score using only the first reading of each matchup (before games start). */
  openingBrier: number | null;
  /** Share of matchups where the opening favorite won (0–100). */
  openingHitRate: number | null;
}

const BUCKET = 10;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function calibrate(points: CalibrationPoint[]): CalibrationReport {
  const byKey = new Map<string, CalibrationPoint[]>();
  for (const p of points) (byKey.get(p.key) ?? byKey.set(p.key, []).get(p.key)!).push(p);

  const sums = Array.from({ length: 100 / BUCKET }, () => ({ w: 0, pred: 0, won: 0 }));
  let brierSum = 0, brierW = 0, openSum = 0, openN = 0, openHits = 0, openDecided = 0, matchups = 0;

  for (const list of byKey.values()) {
    list.sort((a, b) => a.at - b.at);
    const last = list[list.length - 1]!;
    if (last.pct !== 100 && last.pct !== 0) continue; // not final, or a tie
    const won = last.pct === 100 ? 1 : 0;
    const live = list.filter((p) => p.pct > 0 && p.pct < 100);
    if (!live.length) continue;
    matchups++;
    const w = 1 / live.length;
    for (const p of live) {
      const b = sums[Math.min(sums.length - 1, Math.floor(p.pct / BUCKET))]!;
      b.w += w;
      b.pred += p.pct * w;
      b.won += won * w;
      brierSum += (p.pct / 100 - won) ** 2 * w;
      brierW += w;
    }
    const open = live[0]!;
    openSum += (open.pct / 100 - won) ** 2;
    openN++;
    if (open.pct !== 50) {
      openDecided++;
      if ((open.pct > 50) === (won === 1)) openHits++;
    }
  }

  return {
    matchups,
    buckets: sums
      .map((s, i) => ({ lo: i * BUCKET, hi: (i + 1) * BUCKET, weight: round1(s.w), predicted: s.w ? round1(s.pred / s.w) : 0, actual: s.w ? round1((s.won / s.w) * 100) : 0 }))
      .filter((b) => b.weight > 0),
    brier: brierW ? Math.round((brierSum / brierW) * 1000) / 1000 : null,
    openingBrier: openN ? Math.round((openSum / openN) * 1000) / 1000 : null,
    openingHitRate: openDecided ? round1((openHits / openDecided) * 100) : null,
  };
}
