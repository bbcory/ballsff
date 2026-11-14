import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useActiveLeague } from "@/lib/active-league";
import { DraftRoom } from "@/components/draft/room";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_league/draft")({
  // ?league=<id> opens that league's room (notifications and the draft-time pull-in use it),
  // so nobody lands in whatever league they last looked at.
  validateSearch: (search: Record<string, unknown>): { league?: string } =>
    typeof search["league"] === "string" && UUID.test(search["league"]) ? { league: search["league"] } : {},
  head: () => ({
    meta: [
      { title: "Draft Room — BB Sports" },
      { name: "description", content: "Live draft room: grid board, player cards, queue, clock and autopick." },
      { property: "og:title", content: "Draft Room — BB Sports" },
      { property: "og:description", content: "Run your league's live draft right here." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DraftPage,
});

function DraftPage() {
  const { league } = Route.useSearch();
  const { activeLeagueId, leagues, switchLeague, loading } = useActiveLeague();
  const member = league ? leagues.some((l) => l.id === league) : false;
  // Opening a league's draft makes it the league you're in, so the rest of the app follows.
  useEffect(() => {
    if (league && member && league !== activeLeagueId) switchLeague(league);
  }, [league, member, activeLeagueId]); // eslint-disable-line react-hooks/exhaustive-deps
  const target = league && member ? league : league && loading ? null : activeLeagueId;
  if (!target) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <span className="font-display text-sm uppercase tracking-widest text-muted-foreground">Loading draft…</span>
      </div>
    );
  }
  return <DraftRoom key={target} leagueId={target} />;
}
