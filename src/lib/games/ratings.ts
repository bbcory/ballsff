/**
 * Display ratings and league-season ranks, all derived from the fitted model
 * (strength.ts) so what a player "is worth" on screen is what he is worth in
 * the season. Cached per pack index.
 */
import { SPORT_GAMES } from "./sports";
import { player, row, rowStat, teamSeason, type PackIndex } from "./pack";
import { hoopsNorms, nflGroup, playerValue, teamFeatures, HOOPS_FEATURES, NFL_FEATURES } from "./strength";

interface RatingCache {
  value: number[];
  /** Sorted values of rows with a real sample, for percentiles (football: per position group). */
  sorted: number[];
  sortedBy: Map<string, number[]>;
  /** Rank of each row inside its season (1 = best), within the position group for football. */
  seasonRank: number[];
  /** Position slot-mask per row (basketball) or group (football). */
  group: string[];
  /** Real-team feature quantiles per feature: [p10, p50, p90, p99]. */
  teamQ: number[][];
}

const cache = new WeakMap<PackIndex, RatingCache>();

/** Basketball position bits. */
export const POS_BITS: Record<string, number> = { PG: 1, SG: 2, SF: 4, PF: 8, C: 16 };

export function hoopsMaskFromCode(code: string): number {
  const c = code.toUpperCase();
  if (c in POS_BITS) return POS_BITS[c] ?? 0;
  if (c === "G") return 3;
  if (c === "F") return 12;
  if (c === "GF" || c === "SF-SG" || c === "SG-SF") return 6;
  if (c === "FC" || c === "PF-C" || c === "C-PF") return 24;
  if (c === "PG-SG" || c === "SG-PG") return 3;
  return 0;
}

function quantile(sorted: readonly number[], q: number): number {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const i = Math.floor(pos);
  const a = sorted[i] ?? 0;
  const b = sorted[Math.min(sorted.length - 1, i + 1)] ?? a;
  return a + (b - a) * (pos - i);
}

export function ratingCache(index: PackIndex): RatingCache {
  const hit = cache.get(index);
  if (hit) return hit;
  const nfl = index.pack.sport === "nfl";
  if (!nfl) hoopsNorms(index);
  const value = index.rows.map((r) => playerValue(index, r.i));
  const enough = (i: number) => {
    const r = row(index, i);
    return nfl ? rowStat(r, "gp") >= 6 : rowStat(r, "min") >= (index.pack.sport === "wnba" ? 250 : 500);
  };
  const sorted = value.filter((_, i) => enough(i)).sort((a, b) => a - b);
  const groupOf = index.rows.map((r) => (nfl ? nflGroup(player(index, r.p).p) : String(rowStat(r, "pos") || hoopsMaskFromCode(player(index, r.p).p))));
  const group = groupOf;
  const sortedBy = new Map<string, number[]>();
  if (nfl) {
    value.forEach((v, i) => {
      if (!enough(i)) return;
      const g = group[i] ?? "";
      const list = sortedBy.get(g) ?? [];
      list.push(v);
      sortedBy.set(g, list);
    });
    for (const list of sortedBy.values()) list.sort((a, b) => a - b);
  }
  const seasonRank = new Array<number>(index.rows.length).fill(9999);
  for (const s of index.seasons) {
    const rowsIn = (index.tsBySeason.get(s) ?? []).flatMap((t) => index.byTeamSeason[t] ?? []);
    const buckets = new Map<string, number[]>();
    for (const i of rowsIn) {
      const key = nfl ? (group[i] ?? "") : "all";
      const list = buckets.get(key) ?? [];
      list.push(i);
      buckets.set(key, list);
    }
    for (const list of buckets.values()) {
      list.sort((a, b) => (value[b] ?? 0) - (value[a] ?? 0));
      list.forEach((i, k) => {
        seasonRank[i] = k + 1;
      });
    }
  }
  const dims = nfl ? NFL_FEATURES.length : HOOPS_FEATURES.length;
  const feats = index.pack.ts.map((t, i) => (t.g > 0 ? teamFeatures(index, i) : null)).filter((f): f is number[] => Boolean(f));
  const teamQ: number[][] = [];
  for (let k = 0; k < dims; k++) {
    const col = feats.map((f) => f[k] ?? 0).sort((a, b) => a - b);
    teamQ.push([quantile(col, 0.1), quantile(col, 0.5), quantile(col, 0.9), quantile(col, 0.99)]);
  }
  const out = { value, sorted, sortedBy, seasonRank, group, teamQ };
  cache.set(index, out);
  return out;
}

/** Percentile (0–1) of a row's value: across the sport, or within the position group in football. */
export function valuePercentile(index: PackIndex, rowIdx: number): number {
  const c = ratingCache(index);
  const v = c.value[rowIdx] ?? 0;
  const s = index.pack.sport === "nfl" ? (c.sortedBy.get(c.group[rowIdx] ?? "") ?? c.sorted) : c.sorted;
  if (!s.length) return 0.5;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((s[mid] ?? 0) < v) lo = mid + 1;
    else hi = mid;
  }
  return lo / s.length;
}

/** 40–99 rating from a row's value percentile (within position in football). */
export function overall(index: PackIndex, rowIdx: number): number {
  return Math.max(40, Math.min(99, Math.round(40 + 59 * Math.pow(valuePercentile(index, rowIdx), 1.15))));
}

export function seasonRankOf(index: PackIndex, rowIdx: number): number {
  return ratingCache(index).seasonRank[rowIdx] ?? 9999;
}

/** Basketball position mask for a row; football group bit (one per group). */
export function rowPositions(index: PackIndex, rowIdx: number): string[] {
  const g = ratingCache(index).group[rowIdx] ?? "";
  if (index.pack.sport === "nfl") return g ? [g] : [];
  const mask = Number(g) || 0;
  return Object.entries(POS_BITS)
    .filter(([, bit]) => (mask & bit) !== 0)
    .map(([k]) => k);
}

/** Can this row fill this roster slot? */
export function fitsSlot(index: PackIndex, rowIdx: number, slotKey: string): boolean {
  const slot = SPORT_GAMES[index.pack.sport].slots.find((s) => s.key === slotKey);
  if (!slot) return false;
  if (!slot.fits.length) return true;
  const pos = rowPositions(index, rowIdx);
  return pos.some((p) => slot.fits.includes(p));
}

/** Position label for a row ("PG/SG", "WR"). */
export function positionLabel(index: PackIndex, rowIdx: number): string {
  if (index.pack.sport === "nfl") {
    const p = player(index, row(index, rowIdx).p).p;
    return p || (ratingCache(index).group[rowIdx] ?? "");
  }
  return rowPositions(index, rowIdx).join("/") || player(index, row(index, rowIdx).p).p;
}

/** Chemistry needs: how full each area of a drafted roster is (0–1 against a 99th-percentile real team). */
export const NEEDS: Record<"hoops" | "nfl", Array<{ key: string; label: string; features: number[]; sign: number[] }>> = {
  hoops: [
    { key: "scoring", label: "Scoring", features: [0], sign: [1] },
    { key: "shooting", label: "Shooting", features: [1], sign: [1] },
    { key: "playmaking", label: "Playmaking", features: [2, 3], sign: [1, -1] },
    { key: "boards", label: "Rebounding", features: [4, 5], sign: [1, 1] },
    { key: "perimeter", label: "Perimeter D", features: [6], sign: [1] },
    { key: "rim", label: "Rim protection", features: [7], sign: [1] },
  ],
  nfl: [
    { key: "passing", label: "Passing", features: [0], sign: [1] },
    { key: "qbLegs", label: "QB legs", features: [1], sign: [1] },
    { key: "backfield", label: "Backfield", features: [2], sign: [1] },
    { key: "receivers", label: "Receivers", features: [3], sign: [1] },
    { key: "teFlex", label: "TE & flex", features: [4], sign: [1] },
    { key: "defense", label: "Defense", features: [5], sign: [1] },
  ],
};

export function chemistry(index: PackIndex, features: readonly number[]): Array<{ key: string; label: string; fill: number }> {
  const c = ratingCache(index);
  const needs = NEEDS[index.pack.sport === "nfl" ? "nfl" : "hoops"];
  return needs.map((n) => {
    let sum = 0;
    let lo = 0;
    let hi = 0;
    n.features.forEach((f, i) => {
      const s = n.sign[i] ?? 1;
      const q = c.teamQ[f] ?? [0, 0, 0, 1];
      sum += s * (features[f] ?? 0);
      lo += s > 0 ? (q[0] ?? 0) : -(q[3] ?? 0);
      hi += s > 0 ? (q[3] ?? 1) : -(q[0] ?? 0);
    });
    const fill = hi > lo ? (sum - lo) / (hi - lo) : 0.5;
    return { key: n.key, label: n.label, fill: Math.max(0, Math.min(1, fill)) };
  });
}

/** Season label shortcut for a row. */
export function rowSeason(index: PackIndex, rowIdx: number): number {
  return teamSeason(index, row(index, rowIdx).ts).s;
}
