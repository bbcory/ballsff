import { useEffect } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";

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
  // The link's league wins; the server checks you're in it. Never wait on the league list.
  const target = league ?? activeLeagueId ?? (!loading ? leagues[0]?.id ?? null : null);
  if (!target) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-background px-8 text-center">
        <span className="font-display text-sm uppercase tracking-widest text-muted-foreground">{loading ? "Loading draft…" : "No league to draft in"}</span>
        {!loading && <Link to="/" className="flex h-11 items-center rounded-xl border border-border bg-surface-2 px-5 text-sm font-semibold">Home</Link>}
      </div>
    );
  }
  return <DraftRoom key={target} leagueId={target} />;
}
