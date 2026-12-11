import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/league/page-header";
import { TeamValueChart } from "@/components/dynasty/team-value-chart";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";

export const Route = createFileRoute("/_league/roster-value")({
  head: () => ({
    meta: [
      { title: "Roster Value — BB Sports" },
      { name: "description", content: "Every team's roster value by week, on one chart." },
      { property: "og:title", content: "Roster Value — BB Sports" },
      { property: "og:description", content: "Every team's roster value by week, on one chart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RosterValuePage,
});

/** The roster value chart on its own screen (also on Dynasty HQ > Teams). League menu > Teams > Roster Value. */
function RosterValuePage() {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  return (
    <div className="space-y-3">
      <PageHeader eyebrow="Dynasty" title="Roster Value" description="What each team's players are worth, week by week. Tap a team to follow its line." />
      <TeamValueChart leagueId={activeLeagueId} myTeamId={bundle.data?.myTeamId ?? null} />
    </div>
  );
}
