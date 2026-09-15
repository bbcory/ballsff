import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { liveGamesQuery, myFollowsQuery } from "@/lib/live-scores-queries";
import { useLiveBoardRealtime } from "@/lib/live-realtime";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { GameCard } from "@/components/live/game-card";

export const Route = createFileRoute("/live/")({
  head: () => ({
    meta: [
      { title: `Live NFL Scores | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Live NFL scores with quarter, clock, possession and a running play-by-play feed for every game.",
      },
      { property: "og:title", content: `Live NFL Scores | ${APP_NAME}` },
      {
        property: "og:description",
        content: "Every NFL game, live scores and play-by-play as it happens.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LiveBoardPage,
});

function LiveBoardPage() {
  const [week, setWeek] = useState<number | undefined>(undefined);
  const { data, isLoading } = useQuery(liveGamesQuery(week));
  const { user } = useAuth();
  const follows = useQuery({ ...myFollowsQuery, enabled: Boolean(user) });
  useLiveBoardRealtime(Boolean(data?.live));

  const shownWeek = data?.week ?? week ?? 1;
  const followedGames = new Set(follows.data?.games ?? []);
  const games = data?.games ?? [];
  const sorted = [...games].sort((a, b) => {
    const fa = followedGames.has(a.externalId) ? 0 : 1;
    const fb = followedGames.has(b.externalId) ? 0 : 1;
    return fa - fb;
  });

  return (
    <LiveShell
      title="Live Scores"
      subtitle={data?.live ? "Games in progress" : "NFL scoreboard"}
    >
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-border bg-surface-2 px-2 py-1.5">
        <button
          type="button"
          aria-label="Previous week"
          onClick={() => setWeek(Math.max(1, shownWeek - 1))}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold uppercase tracking-wide">Week {shownWeek}</span>
        <button
          type="button"
          aria-label="Next week"
          onClick={() => setWeek(Math.min(18, shownWeek + 1))}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {isLoading && !data ? (
        <p className="text-sm text-muted-foreground">Loading the scoreboard…</p>
      ) : sorted.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          No games scheduled for this week.
        </p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {sorted.map((game) => (
            <GameCard key={game.externalId} game={game} followed={followedGames.has(game.externalId)} />
          ))}
        </div>
      )}

      {!user && (
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Sign in to follow games, get score alerts and see your fantasy players in the play feed.
        </p>
      )}
    </LiveShell>
  );
}
