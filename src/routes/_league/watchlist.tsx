import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Handshake, Star } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { leagueWatchlistQuery } from "@/lib/engine-queries";
import { setPlayerTradeBlock, toggleWatchPlayer } from "@/lib/engine.functions";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/watchlist")({
  head: () => ({
    meta: [
      { title: "Watchlist & Trade Block — BB Sports" },
      {
        name: "description",
        content: "Track players you are eyeing and see everyone your league has made available in a trade.",
      },
      { property: "og:title", content: "Watchlist & Trade Block — BB Sports" },
      { property: "og:description", content: "Your private watchlist plus the league-wide trade block." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WatchlistPage,
});

function ValueTag({ value }: { value: number | null }) {
  if (value === null) return null;
  return <span className="text-xs tabular-nums text-muted-foreground">{value.toFixed(1)} ROS</span>;
}

function WatchlistPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const qc = useQueryClient();
  const data = useQuery(leagueWatchlistQuery(leagueId));
  const toggleWatch = useServerFn(toggleWatchPlayer);
  const setBlock = useServerFn(setPlayerTradeBlock);
  const [busy, setBusy] = useState<string | null>(null);

  const watchlist = data.data?.watchlist ?? [];
  const tradeBlock = data.data?.tradeBlock ?? [];

  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["engine", "watchlist", leagueId] });
  }

  async function removeWatch(playerId: string) {
    if (!leagueId) return;
    setBusy(playerId);
    try {
      await toggleWatch({ data: { leagueId, playerId } });
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update your watchlist.");
    } finally {
      setBusy(null);
    }
  }

  async function pullFromBlock(playerId: string) {
    if (!leagueId) return;
    setBusy(playerId);
    try {
      await setBlock({ data: { leagueId, playerId, onBlock: false } });
      await refresh();
      toast.success("Removed from the trade block.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Only that player's team can change this.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5 pb-24">
      <PageHeader eyebrow="League" title="Watchlist" description="Players you're tracking, plus everyone your league has made available in a trade." />

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 px-1 text-sm font-semibold text-foreground">
          <Star className="size-4 text-primary" /> My watchlist
        </h2>
        {data.isLoading ? (
          <LoadingLine className="px-1 text-sm text-muted-foreground">Loading…</LoadingLine>
        ) : watchlist.length === 0 ? (
          <p className="rounded-xl border border-border/60 bg-card/60 p-4 text-sm text-muted-foreground">
            Nothing here yet. Tap the star on any player to start tracking them.
          </p>
        ) : (
          <ul className="space-y-2">
            {watchlist.map((p) => (
              <li
                key={p.playerId}
                className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/60 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.position} · {p.nflTeam || "FA"} ·{" "}
                    {p.rosteredBy ? `on ${p.rosteredBy}${p.onTradeBlock ? " (trade block)" : ""}` : "free agent"}
                  </p>
                </div>
                <ValueTag value={p.value} />
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-11 shrink-0 px-3"
                  disabled={busy === p.playerId}
                  onClick={() => removeWatch(p.playerId)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 px-1 text-sm font-semibold text-foreground">
          <Handshake className="size-4 text-primary" /> League trade block
        </h2>
        {tradeBlock.length === 0 ? (
          <p className="rounded-xl border border-border/60 bg-card/60 p-4 text-sm text-muted-foreground">
            No one has listed a player yet. Open My Team to put one of yours up.
          </p>
        ) : (
          <ul className="space-y-2">
            {tradeBlock.map((p) => (
              <li
                key={p.playerId}
                className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/60 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.position} · {p.nflTeam || "FA"} · {p.teamName}
                  </p>
                </div>
                <ValueTag value={p.value} />
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-11 shrink-0 px-3"
                  disabled={busy === p.playerId}
                  onClick={() => pullFromBlock(p.playerId)}
                >
                  Unlist
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
