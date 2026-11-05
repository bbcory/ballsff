/**
 * One trade engine for every calculator (league Trade Calculator / Trade Hub,
 * Lab Trade Calculator, admin Trade Lab). Pure and client-safe.
 *
 * Player values come from the same league value board everywhere
 * (admin-trade-lab.server buildLabBoard → cachedValueBoard). This file only
 * decides how a PACKAGE of players adds up and how a gap becomes a verdict,
 * so the same deal can never get two different answers on two screens.
 */

export type DealVerdict = "Fair" | "Slight edge" | "Clear win" | "Lopsided";

/** Gap thresholds, as a share of the bigger side. */
export const VERDICT_STEPS = { fair: 0.05, slight: 0.1, clear: 0.18 } as const;

export function dealVerdict(gapShare: number): DealVerdict {
  const g = Math.abs(gapShare);
  if (g <= VERDICT_STEPS.fair) return "Fair";
  if (g <= VERDICT_STEPS.slight) return "Slight edge";
  if (g <= VERDICT_STEPS.clear) return "Clear win";
  return "Lopsided";
}

/**
 * What a package is really worth. Adding up player values treats two
 * mid-level starters as equal to one star of the same total, but a lineup has
 * a fixed number of seats: the star fills one seat with all his value, while
 * the second piece of a 2-for-1 either takes a seat from someone already on
 * the roster or sits. So the best piece on each side counts fully and every
 * extra piece counts in part — close to fully when it is a real starter next to
 * the deal's best player, and much less when it is filler.
 *
 *   weight = 0.55 + 0.4 × (piece value ÷ best value anywhere in the deal)
 *
 * Two equal pieces each worth 60% of a star come to ~1.07 stars; a star for
 * three bench pieces is no longer "fair" because the numbers add up.
 */
export function packageValue(values: number[], dealTop?: number): number {
  const sorted = values.filter((v) => v > 0).sort((a, b) => b - a);
  if (!sorted.length) return 0;
  const top = Math.max(dealTop ?? 0, sorted[0]!);
  let total = sorted[0]!;
  for (let i = 1; i < sorted.length; i += 1) {
    const v = sorted[i]!;
    total += v * (0.55 + 0.4 * Math.min(1, v / top));
  }
  return Math.round(total * 10) / 10;
}

export interface DealRead {
  /** Package value each team SENDS (consolidation-adjusted). */
  sentA: number;
  sentB: number;
  /** |difference| ÷ the bigger side. */
  gap: number;
  verdict: DealVerdict;
  /** Team that comes out ahead on value, or null when fair. */
  favors: "a" | "b" | null;
  /** Share of all value received, 0–100, summing to 100. */
  share: { a: number; b: number };
}

/** Grade a two-team deal from the values each side sends. */
export function readDeal(sendA: number[], sendB: number[], extra: { costA?: number; costB?: number } = {}): DealRead {
  const top = Math.max(0, ...sendA, ...sendB);
  // Taking back extra bodies can force a drop; that cost comes off what the
  // receiving team gets, i.e. off the other side's package.
  const sentA = Math.max(0, packageValue(sendA, top) - (extra.costB ?? 0));
  const sentB = Math.max(0, packageValue(sendB, top) - (extra.costA ?? 0));
  const max = Math.max(sentA, sentB);
  const gap = max > 0 ? Math.abs(sentA - sentB) / max : 0;
  const verdict = dealVerdict(gap);
  const favors = verdict === "Fair" || sentA === sentB ? null : sentA > sentB ? "b" : "a";
  const total = sentA + sentB;
  const a = total > 0 ? Math.round((sentB / total) * 100) : 50;
  return { sentA, sentB, gap: Math.round(gap * 1000) / 1000, verdict, favors, share: { a, b: 100 - a } };
}

/**
 * Chance the other manager says yes, from what they'd see: whether the deal
 * looks fair to them on value and whether their own lineup gets better.
 * A rough read for the admin lab — not a promise.
 */
export function acceptChance(input: { theirShare: number; theirLineupDelta: number }): number {
  const valueEdge = (input.theirShare - 50) / 50; // -1 … 1
  const lineup = Math.max(-1, Math.min(1, input.theirLineupDelta / 6));
  const z = -0.4 + 3 * valueEdge + 1.6 * lineup;
  return Math.round(100 / (1 + Math.exp(-z)));
}
