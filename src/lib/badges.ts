/** Badge tiers: shared look and ordering for the case, showcase and reveals. */

export type BadgeTier = "common" | "rare" | "epic" | "legendary" | "iconic";
export type BadgeSource = "fantasy" | "scores" | "predict" | "stubs";

export const TIERS: BadgeTier[] = ["common", "rare", "epic", "legendary", "iconic"];

export const TIER_RANK: Record<BadgeTier, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
  iconic: 4,
};

export interface TierStyle {
  label: string;
  ring: string;
  fill: string;
  text: string;
  glow: string;
}

/** Flat outline at the bottom, animated foil at the top. */
export const TIER_STYLE: Record<BadgeTier, TierStyle> = Object.fromEntries(
  TIERS.map((tier) => [tier, {
    label: tier.charAt(0).toUpperCase() + tier.slice(1),
    ring: `badge-tier-${tier} badge-tier-ring`,
    fill: `badge-tier-fill${tier === "legendary" || tier === "iconic" ? " badge-foil-motion" : ""}`,
    text: `badge-tier-${tier} badge-tier-text`,
    glow: TIER_RANK[tier] >= 2 ? "badge-tier-glow" : "",
  }]),
) as Record<BadgeTier, TierStyle>;

export const SOURCE_LABEL: Record<BadgeSource, string> = {
  fantasy: "Fantasy",
  scores: "Scores",
  predict: "Predict",
  stubs: "Stubs",
};

export const SOURCE_SHAPE: Record<BadgeSource, string> = {
  fantasy: "Shield",
  scores: "Circle",
  predict: "Hexagon",
  stubs: "Ticket",
};

export function sourceShapeClass(source: BadgeSource) {
  if (source === "fantasy") return "[clip-path:polygon(50%_0%,92%_17%,84%_75%,50%_100%,16%_75%,8%_17%)]";
  if (source === "predict") return "[clip-path:polygon(25%_7%,75%_7%,100%_50%,75%_93%,25%_93%,0%_50%)]";
  if (source === "stubs") return "badge-ticket-shape";
  return "rounded-full";
}

export interface BadgeView {
  slug: string;
  name: string;
  description: string;
  tier: BadgeTier;
  source: BadgeSource;
  icon: string;
  goal: number;
  hint: string;
  earnedAt: string | null;
  detail: string;
  progress: number;
  seen: boolean;
}

export function tierStyle(tier: string): TierStyle {
  return TIER_STYLE[(tier as BadgeTier) in TIER_STYLE ? (tier as BadgeTier) : "common"];
}

/** Rarest first, then newest. Used for the auto-suggested showcase. */
export function sortByPrestige(a: BadgeView, b: BadgeView) {
  const rank = TIER_RANK[b.tier] - TIER_RANK[a.tier];
  if (rank) return rank;
  return (b.earnedAt ?? "").localeCompare(a.earnedAt ?? "");
}
