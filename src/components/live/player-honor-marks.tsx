import { isHoops, isBaseball } from "@/lib/sports-config";
import { Crown, Medal, Shield, Star, Trophy } from "lucide-react";

import type { PlayerHonor } from "@/lib/player-honors";

const ICONS = { champion: Crown, mvp: Trophy, defense: Shield, "all-star": Star, "all-league": Medal } as const;

export function PlayerHonorMarks({ honors, className = "" }: { honors: PlayerHonor[]; className?: string }) {
  if (honors.length === 0) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 ${className}`}>
      {honors.slice(0, 2).map((honor) => {
        const Icon = ICONS[honor.kind];
        return <span key={honor.kind} title={honor.label} aria-label={honor.label} className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-primary/35 bg-primary/10 text-primary"><Icon className="h-2.5 w-2.5" aria-hidden /></span>;
      })}
    </span>
  );
}

export function starterUnitNumber(sport: string) {
  return isHoops(sport) ? 5 : isBaseball(sport) ? 9 : sport === "nhl" ? 6 : sport === "nfl" || sport === "ncaaf" || sport === "soccer" ? 11 : 0;
}

export function StarterMark({ sport }: { sport: string }) {
  const number = starterUnitNumber(sport);
  if (!number) return null;
  return <span title="Starter" aria-label="Starter" className="inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-primary/45 px-0.5 text-[8px] font-bold leading-none text-primary">{number}</span>;
}