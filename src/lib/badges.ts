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
export const TIER_STYLE: Record<BadgeTier, TierStyle> = {
  common: {
    label: "Common",
    ring: "border-border",
    fill: "bg-muted/40",
    text: "text-muted-foreground",
    glow: "",
  },
  rare: {
    label: "Rare",
    ring: "border-sky-500/50",
    fill: "bg-sky-500/15",
    text: "text-sky-300",
    glow: "",
  },
  epic: {
    label: "Epic",
    ring: "border-violet-500/60",
    fill: "bg-[linear-gradient(135deg,rgba(139,92,246,0.25),rgba(139,92,246,0.05)_60%,rgba(255,255,255,0.12))]",
    text: "text-violet-300",
    glow: "shadow-[0_0_18px_-6px_rgba(139,92,246,0.7)]",
  },
  legendary: {
    label: "Legendary",
    ring: "border-amber-400/70",
    fill: "bg-[linear-gradient(135deg,rgba(251,191,36,0.3),rgba(249,115,22,0.18),rgba(251,191,36,0.3))] bg-[length:200%_200%] animate-[badgeShift_6s_ease_infinite]",
    text: "text-amber-300",
    glow: "shadow-[0_0_24px_-6px_rgba(251,191,36,0.8)]",
  },
  iconic: {
    label: "Iconic",
    ring: "border-fuchsia-400/80",
    fill: "bg-[linear-gradient(120deg,rgba(236,72,153,0.35),rgba(56,189,248,0.3),rgba(250,204,21,0.35),rgba(236,72,153,0.35))] bg-[length:300%_300%] animate-[badgeShift_5s_linear_infinite]",
    text: "text-fuchsia-200",
    glow: "shadow-[0_0_30px_-4px_rgba(232,121,249,0.85)]",
  },
};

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
  if (source === "stubs") return "rounded-md";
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
