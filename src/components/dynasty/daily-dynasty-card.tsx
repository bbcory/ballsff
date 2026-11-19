/** Home card for daily-sport dynasty leagues: where the offseason stands, your window and picks. */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Crown } from "lucide-react";

import { dailyDynastyOverviewQuery } from "@/lib/dynasty-queries";
import { WINDOW_LABELS, WINDOW_TONES, type Window } from "@/lib/dynasty";

export function DailyDynastyHomeCard({ leagueId }: { leagueId: string | null }) {
  const q = useQuery(dailyDynastyOverviewQuery(leagueId));
  const d = q.data;
  if (!d) return null;
  const me = d.profiles.find((p) => p.teamId === d.myTeamId);
  const rank = me ? d.profiles.indexOf(me) + 1 : null;
  const firsts = d.picks.filter((p) => p.currentTeamId === d.myTeamId && !p.used && p.round === 1).length;
  const line =
    d.stage === "rookie_draft" ? "Rookie draft is live"
    : d.stage === "order_set" ? "Season over: rookie draft next"
    : d.stage === "preseason" ? "New season starts soon"
    : "Dynasty HQ";
  return (
    <Link to="/dynasty" className="panel flex items-center gap-3 p-3">
      <Crown className="h-6 w-6 shrink-0 text-dynasty" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{line}</span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {me ? <span className={WINDOW_TONES[me.window as Window]}>{WINDOW_LABELS[me.window as Window]}</span> : null}
          {rank ? ` · value #${rank} of ${d.profiles.length}` : ""}
          {` · ${firsts} first${firsts === 1 ? "" : "s"}`}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
