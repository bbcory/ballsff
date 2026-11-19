/**
 * "DR" badge: a player's dynasty rank, with a crown, shown only in dynasty
 * leagues (My Team rows, the whole-roster view, the player card). Every badge
 * in a league reads the same cached list, so a roster costs one request.
 */
import { useQuery } from "@tanstack/react-query";
import { Crown } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueDynastyRanksQuery } from "@/lib/dynasty-queries";
import { cn } from "@/lib/utils";

export function DynastyRankChip({ playerId, position, leagueId, full = false, className }: {
  playerId: string | null | undefined;
  /** For the position rank label ("WR4"). */
  position?: string | undefined;
  /** Defaults to the league you're in. */
  leagueId?: string | null | undefined;
  /** Player card: "DR 12 · WR4". Rows: crown + number. */
  full?: boolean;
  className?: string;
}) {
  const { activeLeagueId, leagues } = useActiveLeague();
  const id = leagueId ?? activeLeagueId ?? null;
  const dynasty = Boolean(id && leagues.find((l) => l.id === id)?.isDynasty);
  const { data } = useQuery({ ...leagueDynastyRanksQuery(id), enabled: dynasty && Boolean(playerId) });
  const hit = playerId ? data?.[playerId] : undefined;
  if (!dynasty || !hit) return null;
  const [rank, posRank] = hit;
  const pos = (position ?? "").split("/")[0] ?? "";
  const label = `Dynasty rank ${rank}${pos ? ` · ${pos}${posRank}` : ""}`;
  return (
    <span title={label} aria-label={label} className={cn("inline-flex shrink-0 items-center gap-0.5 rounded border border-dynasty/40 bg-dynasty/10 font-bold leading-4 text-dynasty", full ? "px-1.5 text-[11px]" : "px-1 text-[9px]", className)}>
      <Crown className={full ? "h-3 w-3" : "h-2.5 w-2.5"} />
      {full ? `DR ${rank}${pos ? ` · ${pos}${posRank}` : ""}` : rank}
    </span>
  );
}
