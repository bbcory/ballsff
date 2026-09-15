import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { liveGameQuery, myFollowsQuery, myPlayersInGameQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useLiveGameRealtime } from "@/lib/live-realtime";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { PlayFeed } from "@/components/live/play-feed";

export const Route = createFileRoute("/live/$gameId")({
  head: () => ({
    meta: [
      { title: `Live Game Center | ${APP_NAME}` },
      {
        name: "description",
        content: "Live score, quarter, clock and a running play-by-play feed for this NFL game.",
      },
      { property: "og:title", content: `Live Game Center | ${APP_NAME}` },
      { property: "og:description", content: "Follow this NFL game play by play." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GameCenterPage,
});

function GameCenterPage() {
  const { gameId } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [onlyMine, setOnlyMine] = useState(false);

  const { data, isLoading } = useQuery(liveGameQuery(gameId));
  const game = data?.game ?? null;
  useLiveGameRealtime(gameId, game?.status === "in");

  const follows = useQuery({ ...myFollowsQuery, enabled: Boolean(user) });
  const mine = useQuery({ ...myPlayersInGameQuery(gameId), enabled: Boolean(user) });
  const following = Boolean(follows.data?.games.includes(gameId));

  const followMutation = useMutation({
    mutationFn: (next: boolean) => toggleGameFollow({ data: { gameId, follow: next } }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["live-follows"] });
      toast.success(res.following ? "Following this game" : "Stopped following");
    },
    onError: () => toast.error("Couldn't update that right now."),
  });

  if (isLoading && !game) {
    return (
      <LiveShell title="Game Center" back>
        <p className="text-sm text-muted-foreground">Loading the game…</p>
      </LiveShell>
    );
  }

  if (!game) {
    return (
      <LiveShell title="Game Center" back>
        <p className="rounded-2xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          We don't have this game. Head back to the scoreboard and pick one.
        </p>
      </LiveShell>
    );
  }

  const live = game.status === "in";
  const status = live
    ? `Q${game.period} ${game.clock}`.trim()
    : game.status === "post"
      ? "Final"
      : game.kickoff
        ? new Date(game.kickoff).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })
        : "Scheduled";

  const myNames = mine.data?.players.map((p) => p.name) ?? [];

  return (
    <LiveShell title={`${game.away} at ${game.home}`} subtitle={status} back>
      <section className="rounded-2xl border border-border bg-surface-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />}
            {status}
            {game.isRedZone && <span className="text-red-400">· Red zone</span>}
          </div>
          {user && (
            <button
              type="button"
              onClick={() => followMutation.mutate(!following)}
              className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold uppercase ${
                following ? "border-primary/50 text-primary" : "border-border text-muted-foreground"
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${following ? "fill-current" : ""}`} />
              {following ? "Following" : "Follow"}
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { code: game.away, score: game.awayScore },
            { code: game.home, score: game.homeScore },
          ].map((t) => (
            <div key={t.code} className="rounded-xl bg-background/40 p-3 text-center">
              <p className="font-display text-lg uppercase">{t.code}</p>
              <p className="tabular-nums text-3xl font-semibold">{game.status === "pre" ? "–" : t.score}</p>
              {live && game.possession === t.code && (
                <p className="mt-0.5 text-[10px] font-semibold uppercase text-primary">Has the ball</p>
              )}
            </div>
          ))}
        </div>

        {live && game.downDistance && (
          <p className="mt-3 text-center text-xs text-muted-foreground">{game.downDistance}</p>
        )}
        {game.stale && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Waiting on the next update from the feed…
          </p>
        )}
      </section>

      {myNames.length > 0 && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2 px-3 py-2.5">
          <p className="min-w-0 truncate text-xs text-muted-foreground">
            Your players: {myNames.join(", ")}
          </p>
          <button
            type="button"
            onClick={() => setOnlyMine((v) => !v)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase ${
              onlyMine ? "border-primary/50 text-primary" : "border-border text-muted-foreground"
            }`}
          >
            {onlyMine ? "All plays" : "My players"}
          </button>
        </div>
      )}

      <h2 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Play by play
      </h2>
      <PlayFeed
        plays={data?.plays ?? []}
        home={game.home}
        away={game.away}
        myPlayers={myNames}
        onlyMine={onlyMine}
      />
    </LiveShell>
  );
}
