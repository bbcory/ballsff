/**
 * Display ratings and league-season ranks, all derived from the fitted model
 * (strength.ts) so what a player "is worth" on screen is what he is worth in
 * the season. Cached per pack index.
 */
import { SPORT_GAMES, type SportFamily } from "./sports";
import { player, row, rowStat, teamSeason, type PackIndex, type PackRow } from "./pack";
import { featuresOf, hoopsNorms, nflGroup, playerQuality, playerValue, teamFeatures } from "./strength";
import { hockeyGroup } from "./strength-hockey";
import { BASE_POS, isPitcherRow, isStarter } from "./strength-baseball";

interface RatingCache {
  /** Margin a player adds at his real availability (what the draft bot maximises). */
  value: number[];
  /** Margin he adds when he plays (what OVR, prices and season ranks show). */
  quality: number[];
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

/** A real sample for ratings: enough of a season that the percentile means something. */
export function hasSample(index: PackIndex, r: PackRow): boolean {
  switch (index.pack.sport) {
    case "nfl":
      return rowStat(r, "gp") >= 6;
    case "ncaaf":
      return rowStat(r, "gp") >= 4;
    case "nhl":
      return rowStat(r, "toi") >= 400 || rowStat(r, "gtoi") >= 900;
    case "mlb":
      return rowStat(r, "pa") >= 200 || rowStat(r, "ipo") >= 150;
    case "nba":
      return rowStat(r, "min") >= 500;
    default:
      return rowStat(r, "min") >= 250;
  }
}

/** Rating group of a row: its position group in football, hockey and baseball; one group in basketball. */
function groupKey(index: PackIndex, family: SportFamily, r: PackRow): string {
  if (family === "football") return nflGroup(player(index, r.p).p);
  if (family === "hockey") {
    const g = hockeyGroup(player(index, r.p).p);
    return g === "F" ? (player(index, r.p).p === "C" ? "C" : "W") : g;
  }
  if (family === "baseball") return isPitcherRow(r) ? (isStarter(r) ? "SP" : "RP") : "BAT";
  return String(rowStat(r, "pos") || hoopsMaskFromCode(player(index, r.p).p));
}

export function ratingCache(index: PackIndex): RatingCache {
  const hit = cache.get(index);
  if (hit) return hit;
  const family = SPORT_GAMES[index.pack.sport].family;
  const byGroup = family !== "hoops";
  if (family === "hoops") hoopsNorms(index);
  const value = index.rows.map((r) => playerValue(index, r.i));
  const quality = index.rows.map((r) => playerQuality(index, r.i));
  const enough = (i: number) => hasSample(index, row(index, i));
  const sorted = quality.filter((_, i) => enough(i)).sort((a, b) => a - b);
  const group = index.rows.map((r) => groupKey(index, family, r));
  const sortedBy = new Map<string, number[]>();
  if (byGroup) {
    quality.forEach((v, i) => {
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
      const key = byGroup ? (group[i] ?? "") : "all";
      const list = buckets.get(key) ?? [];
      list.push(i);
      buckets.set(key, list);
    }
    for (const list of buckets.values()) {
      list.sort((a, b) => (quality[b] ?? 0) - (quality[a] ?? 0));
      list.forEach((i, k) => {
        seasonRank[i] = k + 1;
      });
    }
  }
  const dims = featuresOf(index.pack.sport).length;
  const feats = index.pack.ts.map((t, i) => (t.g > 0 && t.s !== index.live ? teamFeatures(index, i) : null)).filter((f): f is number[] => Boolean(f));
  const teamQ: number[][] = [];
  for (let k = 0; k < dims; k++) {
    const col = feats.map((f) => f[k] ?? 0).sort((a, b) => a - b);
    teamQ.push([quantile(col, 0.1), quantile(col, 0.5), quantile(col, 0.9), quantile(col, 0.99)]);
  }
  const out = { value, quality, sorted, sortedBy, seasonRank, group, teamQ };
  cache.set(index, out);
  return out;
}

/** Percentile (0–1) of a row's value: across the sport (basketball), or within the position group. */
export function valuePercentile(index: PackIndex, rowIdx: number): number {
  const c = ratingCache(index);
  const v = c.quality[rowIdx] ?? 0;
  const s = SPORT_GAMES[index.pack.sport].family !== "hoops" ? (c.sortedBy.get(c.group[rowIdx] ?? "") ?? c.sorted) : c.sorted;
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

/**
 * OVR curve: percentile of a season → rating. Only the top ~2% reach 95,
 * the top ~7% reach 90, the middle of the league sits around 72.
 */
const OVR_CURVE: ReadonlyArray<readonly [number, number]> = [
  [0, 45],
  [0.14, 60],
  [0.5, 72],
  [0.714, 79],
  [0.857, 85],
  [0.93, 90],
  [0.986, 95],
  [0.997, 98],
  [1, 99],
];

export function ovrFromPercentile(p: number): number {
  const x = Math.max(0, Math.min(1, p));
  for (let k = 1; k < OVR_CURVE.length; k++) {
    const [p1, r1] = OVR_CURVE[k]!;
    const [p0, r0] = OVR_CURVE[k - 1]!;
    if (x <= p1) return Math.round(r0 + ((r1 - r0) * (x - p0)) / Math.max(1e-9, p1 - p0));
  }
  return 99;
}

/** 45–99 rating from a row's value percentile (within position in football). */
export function overall(index: PackIndex, rowIdx: number): number {
  return ovrFromPercentile(valuePercentile(index, rowIdx));
}

export function seasonRankOf(index: PackIndex, rowIdx: number): number {
  return ratingCache(index).seasonRank[rowIdx] ?? 9999;
}

const posCache = new WeakMap<PackIndex, Array<string[] | undefined>>();

/** Positions a row can play: basketball and baseball from the season's mask, football by group, hockey by position. */
export function rowPositions(index: PackIndex, rowIdx: number): string[] {
  let c = posCache.get(index);
  if (!c) {
    c = new Array<string[] | undefined>(index.rows.length);
    posCache.set(index, c);
  }
  const hit = c[rowIdx];
  if (hit) return hit;
  const out = computePositions(index, rowIdx);
  c[rowIdx] = out;
  return out;
}

function computePositions(index: PackIndex, rowIdx: number): string[] {
  const family = SPORT_GAMES[index.pack.sport].family;
  const g = ratingCache(index).group[rowIdx] ?? "";
  if (family === "football") return g ? [g] : [];
  if (family === "hockey") {
    const p = player(index, row(index, rowIdx).p).p;
    return p ? [p] : [];
  }
  if (family === "baseball") {
    const mask = rowStat(row(index, rowIdx), "pos");
    return Object.entries(BASE_POS)
      .filter(([, bit]) => (mask & bit) !== 0)
      .map(([k]) => k);
  }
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

const HOCKEY_LABEL: Record<string, string> = { C: "C", L: "LW", R: "RW", D: "D", G: "G" };

/** Position label for a row ("PG/SG", "WR", "LW", "SS/2B"). */
export function positionLabel(index: PackIndex, rowIdx: number): string {
  const family = SPORT_GAMES[index.pack.sport].family;
  if (family === "hockey") {
    const p = player(index, row(index, rowIdx).p).p;
    return HOCKEY_LABEL[p] ?? p;
  }
  if (family === "baseball") return rowPositions(index, rowIdx).filter((p) => p !== "DH").slice(0, 2).join("/") || player(index, row(index, rowIdx).p).p;
  if (family === "football") {
    const p = player(index, row(index, rowIdx).p).p;
    return p || (ratingCache(index).group[rowIdx] ?? "");
  }
  return rowPositions(index, rowIdx).join("/") || player(index, row(index, rowIdx).p).p;
}

/** Chemistry needs: how full each area of a drafted roster is (0–1 against a 99th-percentile real team). */
export const NEEDS: Record<SportFamily, Array<{ key: string; label: string; features: number[]; sign: number[] }>> = {
  hoops: [
    { key: "scoring", label: "Scoring", features: [0], sign: [1] },
    { key: "shooting", label: "Shooting", features: [1], sign: [1] },
    { key: "playmaking", label: "Playmaking", features: [2], sign: [1] },
    { key: "boards", label: "Rebounding", features: [3, 4], sign: [1, 1] },
    { key: "perimeter", label: "Perimeter D", features: [5], sign: [1] },
    { key: "rim", label: "Rim protection", features: [6], sign: [1] },
  ],
  hockey: [
    { key: "goals", label: "Scoring", features: [0], sign: [1] },
    { key: "assists", label: "Playmaking", features: [1], sign: [1] },
    { key: "shots", label: "Shot volume", features: [2], sign: [1] },
    { key: "defense", label: "Defense", features: [3, 4], sign: [1, 1] },
    { key: "hits", label: "Physical", features: [5], sign: [1] },
    { key: "goalie", label: "Goaltending", features: [6], sign: [1] },
  ],
  baseball: [
    { key: "onbase", label: "On base", features: [0], sign: [1] },
    { key: "power", label: "Power", features: [1], sign: [1] },
    { key: "speed", label: "Speed", features: [2], sign: [1] },
    { key: "rotation", label: "Rotation", features: [3], sign: [1] },
    { key: "bullpen", label: "Bullpen", features: [4], sign: [1] },
  ],
  football: [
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
  const needs = NEEDS[SPORT_GAMES[index.pack.sport].family];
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
