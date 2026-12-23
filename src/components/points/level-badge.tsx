/** The BB Level crest: thirteen tiers, each a different metal and shape, with your level in the middle. */
import { levelTier } from "@/lib/points";

export const tierKey = (tier: string) => tier.toLowerCase().replace(/[^a-z]/g, "");
const PX = { xs: 20, sm: 34, md: 52, lg: 96, xl: 210 } as const;

export function LevelBadge({ level, size = "sm", px, dim = false, className = "" }: { level: number; size?: keyof typeof PX; /** Any other size. */ px?: number; /** Not reached yet. */ dim?: boolean; className?: string }) {
  const tier = levelTier(level);
  const w = px ?? PX[size];
  if (size === "xs" && !px)
    return (
      <span aria-label={`Level ${level}, ${tier}`} data-lv={tierKey(tier)} className={`lv-chip ${className}`}>
        {level}
      </span>
    );
  return (
    <span role="img" aria-label={`Level ${level}, ${tier}`} data-lv={tierKey(tier)} data-dim={dim ? "1" : undefined} className={`lv-crest ${className}`} style={{ width: w, height: w, fontSize: w * (level >= 100 ? 0.27 : 0.34) }}>
      <img src={`/gameday/level-${tierKey(tier)}${w <= 90 ? "-s" : ""}.webp`} alt="" draggable={false} decoding="async" />
      <b aria-hidden>{level}</b>
    </span>
  );
}

/** Progress to the next level, in the tier's color. */
export function LevelBar({ progress, tier, className = "" }: { progress: number; tier?: string; className?: string }) {
  return (
    <div data-lv={tier ? tierKey(tier) : undefined} className={`lv-bar ${className}`}>
      <i style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} />
    </div>
  );
}
