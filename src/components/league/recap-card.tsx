import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Trophy } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueRecapQuery } from "@/lib/engine-queries";

/** Short "the recap is in" teaser for Home. */
export function RecapCard() {
  const { activeLeagueId } = useActiveLeague();
  const { data } = useQuery(leagueRecapQuery(activeLeagueId));
  const recap = data?.recap;
  if (!recap) return null;

  return (
    <Link
      to="/recap"
      className="panel mb-4 flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/[0.06] px-4 py-3"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Trophy className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-widest text-primary">
          Week {recap.data.week} recap is in
        </span>
        <span className="block truncate text-sm font-semibold">{recap.headline}</span>
        <span className="line-clamp-2 text-xs text-muted-foreground">{recap.summary}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
