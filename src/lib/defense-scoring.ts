import type { ScoringRules } from "./league-settings";

/** ESPN-compatible net offensive yards allowed; missing stats earn no bracket. */
export function defenseYardsPoints(yards: number | undefined, rules: ScoringRules): number {
  if (yards == null || !Number.isFinite(yards)) return 0;
  const key = yards < 100 ? "def_ya_0_99" : yards < 200 ? "def_ya_100_199" : yards < 300 ? "def_ya_200_299" : yards < 350 ? "def_ya_300_349" : yards < 400 ? "def_ya_350_399" : yards < 450 ? "def_ya_400_449" : yards < 500 ? "def_ya_450_499" : yards < 550 ? "def_ya_500_549" : "def_ya_550_plus";
  return rules[key] ?? 0;
}

const YARD_BRACKETS: Array<[number, keyof ScoringRules]> = [
  [100, "def_ya_0_99"], [200, "def_ya_100_199"], [300, "def_ya_200_299"], [350, "def_ya_300_349"], [400, "def_ya_350_399"],
  [450, "def_ya_400_449"], [500, "def_ya_450_499"], [550, "def_ya_500_549"], [Infinity, "def_ya_550_plus"],
];

/** Standard normal cumulative distribution (Abramowitz & Stegun 7.1.26). */
export function normalCdf(z: number) {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/** Typical game-to-game spread of yards a defense allows around its expectation. */
export const YARDS_ALLOWED_SD = 65;

/**
 * Expected yards-allowed bracket points for a projected average. A projection
 * of 340 yards is not a guaranteed 300–349 game: each bracket is weighted by how
 * likely the defense is to land in it.
 */
export function expectedDefenseYardsPoints(mean: number | undefined, rules: ScoringRules, sd = YARDS_ALLOWED_SD): number {
  if (mean == null || !Number.isFinite(mean)) return 0;
  let prev = 0;
  let total = 0;
  for (const [upper, key] of YARD_BRACKETS) {
    const cdf = upper === Infinity ? 1 : normalCdf((upper - mean) / sd);
    total += (cdf - prev) * (Number(rules[key]) || 0);
    prev = cdf;
  }
  return total;
}
