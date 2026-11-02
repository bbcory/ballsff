import type { ScoringRules } from "./league-settings";

/** ESPN-compatible net offensive yards allowed; missing stats earn no bracket. */
export function defenseYardsPoints(yards: number | undefined, rules: ScoringRules): number {
  if (yards == null || !Number.isFinite(yards)) return 0;
  const key = yards < 100 ? "def_ya_0_99" : yards < 200 ? "def_ya_100_199" : yards < 300 ? "def_ya_200_299" : yards < 350 ? "def_ya_300_349" : yards < 400 ? "def_ya_350_399" : yards < 450 ? "def_ya_400_449" : yards < 500 ? "def_ya_450_499" : yards < 550 ? "def_ya_500_549" : "def_ya_550_plus";
  return rules[key] ?? 0;
}