import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Target } from "lucide-react";

import { accuracyPublishedQuery, projectionAccuracyQuery, SOURCE_LABELS } from "@/lib/projection-accuracy-queries";

/**
 * Small "how our projections stack up" card. Only renders once the owner has
 * published the comparison and there is something to show.
 */
export function ProjectionAccuracyCard() {
  const { data: published = false } = useQuery(accuracyPublishedQuery);
  const { data } = useQuery({ ...projectionAccuracyQuery, enabled: published });

  const totals = data?.summary?.season_totals ?? [];
  if (!published || totals.length < 2) return null;

  const ours = totals.find((t) => t.source === "app");
  if (!ours) return null;
  const rival = totals.find((t) => t.source !== "app");
  if (!rival) return null;

  const closer = ours.mae <= rival.mae;
  const gap = Math.abs(Math.round((rival.mae - ours.mae) * 100) / 100);

  return (
    <Link to="/projection-accuracy" className="panel block p-4 transition-colors hover:border-primary/60">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-primary" />
        <p className="text-sm font-bold">How our projections stack up</p>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {closer
          ? `Closer than ${SOURCE_LABELS[rival.source] ?? rival.source} by ${gap} pts a player this season`
          : `${SOURCE_LABELS[rival.source] ?? rival.source} is ahead by ${gap} pts a player this season`}
        {" · "}
        best in {ours.weeksWon} of {ours.weeksScored} weeks
      </p>
      <p className="num mt-1 text-xs text-muted-foreground">
        Average miss {ours.mae} pts · within 3 pts {ours.hitRate3}% of the time
      </p>
    </Link>
  );
}
