/** Your rank as a crest: the metal is the tier, the bars under the star are the division (three bars is the top one). */
import type { Rank } from "@/lib/gameday/ranked";

export function RankMark({ rank, size = 48, className = "" }: { rank: Rank | null; size?: number; className?: string }) {
  const file = !rank ? "rank-none" : `rank-${rank.tier}-${rank.div ? 4 - rank.div : 0}`;
  return <img src={`/gameday/${file.replace(/-0$/, "")}${size <= 70 ? "-s" : ""}.webp`} alt={rank?.name ?? "Not ranked yet"} width={size} height={size} decoding="async" draggable={false} className={`rx-obj shrink-0 ${className}`} style={{ width: size, height: size }} />;
}
