import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { FantasyStatsView } from "@/components/league/fantasy-stats-view";
import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/fantasy-stats")({
  head: () => ({
    meta: [
      { title: "Fantasy Stats — BB Sports" },
      { name: "description", content: "Start/sit accuracy, points left on the bench, luck, scoring and more for every team in your league." },
      { property: "og:title", content: "Fantasy Stats — BB Sports" },
      { property: "og:description", content: "Start/sit accuracy, points left on the bench, luck, scoring and more for every team in your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FantasyStatsPage,
});

/** Fantasy Stats for the league on screen (League menu > Season > Fantasy Stats; also linked from Profile). */
function FantasyStatsPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  return (
    <div className="space-y-3">
      <PageHeader title="Fantasy Stats" description="How every team has really played the season: lineup calls, luck, scoring." />
      <FantasyStatsView leagueId={activeLeagueId} myTeamId={bundle.data?.myTeamId ?? activeLeague?.myTeamId ?? null} />
    </div>
  );
}
