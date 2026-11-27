import { createFileRoute, Link } from "@tanstack/react-router";

import { PickRace } from "@/components/dynasty/pick-race";
import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { isDailySport } from "@/lib/fantasy-sports";

export const Route = createFileRoute("/_league/pick-race")({
  head: () => ({
    meta: [
      { title: "Race to the 1.01 — BB Sports" },
      { name: "description", content: "Who's leading the race for next year's first rookie pick in your dynasty league, updated as scores come in." },
    ],
  }),
  component: PickRacePage,
});

/** Race to the first pick, on its own screen (League menu → Dynasty, league home, Standings). */
function PickRacePage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const football = !isDailySport(activeLeague?.sport);
  return (
    <div className="space-y-3">
      <PageHeader title="Race to the 1.01" description="Who's in line for next year's first rookie pick, counting this week's scores as they come in." />
      {activeLeague?.isDynasty && football ? (
        <PickRace leagueId={activeLeagueId} myTeamId={activeLeague?.myTeamId ?? null} />
      ) : (
        <p className="rounded-2xl border border-border bg-card px-3 py-3 text-xs text-muted-foreground">This is for football dynasty leagues. <Link to="/standings" className="font-semibold text-primary">Standings</Link></p>
      )}
    </div>
  );
}
