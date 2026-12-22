/** Your rank as a felt pennant: the color is the tier, the stitched bars are the division (three bars is the top one). */
import type { Rank } from "@/lib/gameday/ranked";

export function Pennant({ rank, size = 48, className = "" }: { rank: Rank | null; size?: number; className?: string }) {
  const bars = rank ? (rank.div ? 4 - rank.div : 0) : 0;
  return (
    <svg viewBox="0 0 96 60" width={size * 1.6} height={size} className={`gmd-pennant ${className}`} data-tier={rank?.tier ?? "none"} role="img" aria-label={rank?.name ?? "Not ranked yet"}>
      <path d="M8 4 L92 30 L8 56 Z" className="gmd-pennant-felt" />
      <path d="M8 4 L22 8.4 V51.6 L8 56 Z" className="gmd-pennant-head" />
      <path d="M4 2 V58" className="gmd-pennant-pole" />
      {rank?.tier === "elite" ? (
        <path d="M44 17 L47.6 25.6 L57 26.4 L49.8 32.4 L52 41.6 L44 36.6 L36 41.6 L38.2 32.4 L31 26.4 L40.4 25.6 Z" className="gmd-pennant-mark" />
      ) : (
        Array.from({ length: bars }, (_, i) => <path key={i} d={`M${32 + i * 11} ${16 + i * 3.4} V${44 - i * 3.4}`} className="gmd-pennant-bar" />)
      )}
    </svg>
  );
}
