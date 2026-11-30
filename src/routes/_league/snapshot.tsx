import { createFileRoute } from "@tanstack/react-router";

import { LeagueSnapshotPanel } from "@/components/league/league-snapshot";
import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";

export const Route = createFileRoute("/_league/snapshot")({
  head: () => ({
    meta: [
      { title: "League Snapshot — BB Sports" },
      { name: "description", content: "Copy your whole league in one tap — standings, rosters, values, picks, draft and trades — to paste into an AI chat." },
    ],
  }),
  component: SnapshotPage,
});

/** League Snapshot (League menu → Teams, Dynasty HQ, League Rosters). */
function SnapshotPage() {
  const { activeLeagueId } = useActiveLeague();
  return (
    <div className="space-y-3">
      <PageHeader title="League Snapshot" description="Your whole league as one block of text. Copy it, paste it into any AI chat, and ask it anything about your league." />
      <LeagueSnapshotPanel leagueId={activeLeagueId} />
    </div>
  );
}
