/** Gameday on a profile: this season's rank in each sport, and any season they've won. Shown to people who can open Gameday. */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { gamedayBadges } from "@/lib/gameday/gameday.functions";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { SPORTS } from "@/lib/rebuild/app";
import { RankMark } from "./rank-mark";

export function GamedayBadges({ userId, className = "" }: { userId: string; className?: string }) {
  const { allowed } = useRebuildAccess();
  const { data } = useQuery({ queryKey: ["gameday", "badges", userId], queryFn: () => gamedayBadges({ data: { user: userId } }), enabled: allowed, staleTime: 60_000 });
  if (!data || (!data.ranks.length && !data.titles.length)) return null;
  return (
    <Link to="/rebuild" search={{ at: "gameday", g: "ranked" }} aria-label="Gameday ranks" className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface-1 px-3 py-2.5 ${className}`}>
      {data.ranks.map((r) => (
        <span key={r.sport} className="flex items-center gap-2">
          <RankMark rank={r.rank} size={44} className="-my-1.5 -ml-1" />
          <span className="leading-tight">
            <span className="block font-display text-lg leading-none">{r.rank.name}</span>
            <span className="block text-[11px] text-muted-foreground">
              {SPORTS[r.sport].name}, {r.wins}-{r.losses}
            </span>
          </span>
        </span>
      ))}
      {data.titles.map((t) => (
        <span key={`${t.sport}${t.season}`} className="flex w-full items-center gap-1.5 text-[13px] font-semibold">
          <Trophy className="h-4 w-4 text-primary" aria-hidden />
          {SPORTS[t.sport].name} champion, {t.season}
        </span>
      ))}
    </Link>
  );
}
