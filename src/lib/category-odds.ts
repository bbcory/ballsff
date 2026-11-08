/**
 * Win odds for a head-to-head categories matchup (pure, tested in
 * tests/category-odds.test.ts). Each category's end-of-week value is the
 * current total plus what's still projected; the chance of winning a
 * category comes from how far apart the two sides end up against how much
 * is still left to play. The matchup chance is the chance of winning more
 * categories than you lose (ties count half), from those per-category
 * chances. Points never enter it.
 */
import { FANTASY_SPORTS, categoryValue, sumOf, sumStats, type FantasySport, type StatLine } from "./fantasy-sports";

/** Standard normal CDF (Abramowitz–Stegun 7.1.26). */
function phi(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

export interface CategoryOdd {
  key: string;
  /** Chance the first side wins this category, 0–1 (0.5 = toss-up or tie). */
  p: number;
}

/**
 * Per-category chances for side A. Counting categories use a Poisson-style
 * spread (√ of the stats still to come); ratio categories (ERA, FG%) use a
 * spread that shrinks as the share of the week still to play shrinks.
 */
export function categoryOdds(sport: FantasySport, keys: string[], a: { now: StatLine; rest: StatLine }, b: { now: StatLine; rest: StatLine }): CategoryOdd[] {
  const defs = FANTASY_SPORTS[sport].categories.filter((c) => keys.includes(c.key));
  return defs.map((def) => {
    const endA = sumStats([a.now, a.rest]), endB = sumStats([b.now, b.rest]);
    const va = categoryValue(def, endA), vb = categoryValue(def, endB);
    if (va === null && vb === null) return { key: def.key, p: 0.5 };
    if (va === null) return { key: def.key, p: 0.15 };
    if (vb === null) return { key: def.key, p: 0.85 };
    const d = (def.lowerWins ? vb - va : va - vb);
    let sd: number;
    if (def.ratio) {
      // How much of each side's denominator (innings, attempts) is still to come.
      const share = (s: { now: StatLine; rest: StatLine }) => {
        const rest = sumOf(s.rest, def.ratio!.att), now = sumOf(s.now, def.ratio!.att);
        return rest + now > 0 ? rest / (rest + now) : 0;
      };
      const left = (share(a) + share(b)) / 2;
      const scale = Math.max(Math.abs(va), Math.abs(vb), 1e-6);
      sd = scale * 0.18 * Math.sqrt(left);
    } else {
      const rest = (s: StatLine) => Math.abs(def.sum ? sumOf(s, def.sum) : s[def.key] ?? 0);
      sd = Math.sqrt(rest(a.rest) + rest(b.rest));
    }
    if (sd < 1e-9) return { key: def.key, p: d > 0 ? 1 : d < 0 ? 0 : 0.5 };
    return { key: def.key, p: phi(d / sd) };
  });
}

/** Chance side A wins the matchup: more category wins than losses, ties count half. */
export function matchupWinChance(odds: CategoryOdd[]): number {
  // dist[k] = chance of k category wins for A (each category is win or loss here; a near-tie shows as p≈0.5).
  let dist = [1];
  for (const { p } of odds) {
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((v, k) => { next[k] += v * (1 - p); next[k + 1] += v * p; });
    dist = next;
  }
  const n = odds.length;
  let win = 0;
  dist.forEach((v, k) => { if (2 * k > n) win += v; else if (2 * k === n) win += v / 2; });
  return win;
}
