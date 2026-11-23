/**
 * Site Admin → Health → Speed: timings grouped by where they came from and
 * which screen. Pure (tested). Instant server answers are sampled 1 in 5 and
 * carry a weight, so the share of instant answers is counted fairly.
 */
export type SpeedSample = { source: string; screen: string; path: string | null; ms: number; build_ms: number | null; detail?: { weight?: number } | null };

export type SpeedRow = {
  source: string;
  screen: string;
  samples: number;
  /** Median and slow-end (90th percentile) time, ms. */
  p50: number;
  p90: number;
  /** Server only: share of requests answered from a ready copy (no build). */
  instantShare: number | null;
  /** Server only: median build time when a build was needed, ms. */
  buildP50: number | null;
};

function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i]!;
}

export function summarizeSpeed(rows: SpeedSample[]): SpeedRow[] {
  const groups = new Map<string, SpeedSample[]>();
  for (const r of rows) {
    const k = `${r.source}\u0000${r.screen}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const out: SpeedRow[] = [];
  for (const [k, list] of groups) {
    const [source, screen] = k.split("\u0000") as [string, string];
    // Weighted times: a sampled instant answer stands for `weight` requests.
    const times: number[] = [];
    let total = 0;
    let instant = 0;
    for (const r of list) {
      const w = Math.max(1, Math.round(r.detail?.weight ?? 1));
      total += w;
      if (r.path === "hit" || r.path === "stale") instant += w;
      for (let i = 0; i < w; i += 1) times.push(r.ms);
    }
    times.sort((a, b) => a - b);
    const builds = list.filter((r) => r.build_ms !== null && r.build_ms !== undefined).map((r) => r.build_ms!).sort((a, b) => a - b);
    out.push({
      source,
      screen,
      samples: total,
      p50: pct(times, 0.5),
      p90: pct(times, 0.9),
      instantShare: source === "server" ? (total ? instant / total : 0) : null,
      buildP50: source === "server" && builds.length ? pct(builds, 0.5) : null,
    });
  }
  return out.sort((a, b) => (a.source === b.source ? b.samples - a.samples : a.source === "phone" ? -1 : 1));
}
