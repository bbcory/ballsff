// ============= Full file contents =============
import { createFileRoute } from "@tanstack/react-router";

import { useActiveLeague } from "@/lib/active-league";
import { DraftRoom } from "@/components/draft/room";

export const Route = createFileRoute("/_league/draft")({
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
  const { activeLeagueId } = useActiveLeague();
  if (!activeLeagueId) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <span className="font-display text-sm uppercase tracking-widest text-muted-foreground">Loading draft…</span>
      </div>
    );
  }
  return <DraftRoom leagueId={activeLeagueId} />;
}
