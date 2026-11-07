import { levelTier } from "@/lib/points";

/**
 * The BB Level crest: a gold-edged tile with the level number. It grows
 * richer by tier — plain at Rookie, gold at All-Star, glowing at Hall of Fame.
 */
const TIER_STYLE: Record<string, string> = {
  Rookie: "border-border bg-surface-3 text-foreground",
  Starter: "border-muted-foreground/60 bg-surface-3 text-foreground",
  Pro: "border-warning/50 bg-warning/10 text-warning",
  "All-Star": "border-warning/80 bg-warning/15 text-warning",
  MVP: "border-warning bg-warning/20 text-warning shadow-[0_0_10px_color-mix(in_oklab,var(--warning)_45%,transparent)]",
  Legend: "border-warning bg-warning/25 text-warning shadow-[0_0_14px_color-mix(in_oklab,var(--warning)_60%,transparent)]",
  "Hall of Fame": "border-warning bg-warning text-warning-foreground shadow-[0_0_18px_color-mix(in_oklab,var(--warning)_75%,transparent)]",
};

const SIZES = {
  xs: "h-5 min-w-5 text-[10px] border",
  sm: "h-7 min-w-7 text-[13px] border",
  md: "h-10 min-w-10 text-[18px] border-2",
  lg: "h-16 min-w-16 text-[30px] border-2",
  xl: "h-24 min-w-24 text-[46px] border-[3px]",
} as const;

export function LevelBadge({ level, size = "sm", className = "" }: { level: number; size?: keyof typeof SIZES; className?: string }) {
  const tier = levelTier(level);
  return (
    <span
      aria-label={`Level ${level}, ${tier}`}
      className={`inline-flex shrink-0 items-center justify-center px-1 font-display leading-none tabular-nums rounded-[32%] ${SIZES[size]} ${TIER_STYLE[tier] ?? TIER_STYLE["Rookie"]} ${className}`}
    >
      {level}
    </span>
  );
}

/** Thin progress bar to the next level. */
export function LevelBar({ progress, className = "" }: { progress: number; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-surface-3 ${className}`}>
      <div className="h-full rounded-full bg-gradient-to-r from-warning/60 to-warning transition-all duration-700" style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} />
    </div>
  );
}
