import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, Search, Star } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueWatchlistQuery, playerPoolQuery } from "@/lib/engine-queries";
import { refreshPlayerFeed, rosterAddDrop, toggleWatchPlayer } from "@/lib/engine.functions";
import { setPendingAdd } from "@/lib/pending-add";
import { useOpenPlayer } from "@/lib/player-sheet";
import { logAction } from "@/lib/activity";
import { InjuryTag } from "@/components/league/injury-tag";
import { injuryInfo } from "@/lib/injury";

export const Route = createFileRoute("/_league/players")({
  head: () => ({
    meta: [
      { title: "Players — BB Sports" },
      { name: "description", content: "Search players, see who is rostered in your league, and check injuries and ranks." },
      { property: "og:title", content: "Players — BB Sports" },
      { property: "og:description", content: "Search every player and see who is available in your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlayersPage,
});

function PlayersPage() {
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  const sport = activeLeague?.sport === "nba" ? "nba" : "nfl";
  const filters = sport === "nba" ? ["ALL", "PG", "SG", "SF", "PF", "C"] : ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [avail, setAvail] = useState<"all" | "free" | "rostered">("free");
  const openPlayer = useOpenPlayer();
  const watchData = useQuery(leagueWatchlistQuery(activeLeagueId));
  const watchQc = useQueryClient();
  const watchFn = useServerFn(toggleWatchPlayer);
  const watchedIds = new Set((watchData.data?.watchlist ?? []).map((w) => w.playerId));
  async function toggleWatch(playerId: string) {
    if (!activeLeagueId) return;
    try {
      await watchFn({ data: { leagueId: activeLeagueId, playerId } });
      await watchQc.invalidateQueries({ queryKey: ["engine", "watchlist", activeLeagueId] });
    } catch {
      toast.error("Could not update your watchlist.");
    }
  }

  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const pool = useQuery(playerPoolQuery(activeLeagueId, filter, query));
  const qc = useQueryClient();

  const refresh = useMutation({
    mutationFn: () => refreshPlayerFeed({ data: { leagueId: activeLeagueId! } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["engine", "pool"] }),
  });

  const navigate = useNavigate();
  const addFn = useServerFn(rosterAddDrop);
  const [addingId, setAddingId] = useState<string | null>(null);
  const myTeamId = bundle.data?.myTeamId ?? null;

  async function addPlayer(playerId: string, playerName: string) {
    if (!activeLeagueId || !myTeamId) {
      toast.error("You do not own a team in this league yet.");
      return;
    }
    setAddingId(playerId);
    try {
      await addFn({ data: { leagueId: activeLeagueId, teamId: myTeamId, addPlayerId: playerId } });
      logAction("Player added", { player: playerName });
      toast.success(`${playerName} added to your team.`);
      await qc.invalidateQueries({ queryKey: ["engine"] });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not add that player.";
      if (/roster is full/i.test(message)) {
        setPendingAdd({ leagueId: activeLeagueId, playerId, playerName });
        toast.message(`Your roster is full — drop someone to add ${playerName}.`);
        void navigate({ to: "/roster" });
        return;
      }
      toast.error(message);
    } finally {
      setAddingId(null);
    }
  }

  const teamNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of bundle.data?.teams ?? []) map.set(t.id, t.name);
    return map;
  }, [bundle.data]);

  // Full unfiltered pool (cached from the default view) powers position ranks in search.
  const allPool = useQuery(playerPoolQuery(activeLeagueId, "ALL", ""));
  const posRanks = useMemo(() => {
    const map = new Map<string, number>();
    const byPos = new Map<string, { id: string; rank: number }[]>();
    for (const p of allPool.data?.players ?? []) {
      const list = byPos.get(p.position) ?? [];
      list.push({ id: p.id, rank: Number(p.rank ?? 9999) });
      byPos.set(p.position, list);
    }
    for (const list of byPos.values()) {
      list.sort((a, b) => a.rank - b.rank);
      list.forEach((p, i) => map.set(p.id, i + 1));
    }
    return map;
  }, [allPool.data]);

  const players = (pool.data?.players ?? []).filter((p) => avail === "free" ? !p.ownedByTeamId : avail === "rostered" ? Boolean(p.ownedByTeamId) : true).sort((a, b) => avail === "rostered" ? Number(a.rank ?? 9999) - Number(b.rank ?? 9999) : Number(b.projected ?? 0) - Number(a.projected ?? 0));

  const searching = query.trim().length > 0;
  const searchHits = useMemo(() => {
    if (!searching) return [];
    return [...(pool.data?.players ?? [])]
      .sort((a, b) => Number(a.rank ?? 9999) - Number(b.rank ?? 9999))
      .slice(0, 10);
  }, [pool.data, searching]);

  return (
    <div>
      <PageHeader
        eyebrow={`${sport === "nba" ? "NBA" : "NFL"} player board`}
        title="Players"
        description={`Live ${sport === "nba" ? "NBA" : "NFL"} player pool with league availability.`}
        action={
          isCommish ? (
            <Button size="sm" variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending || sport === "nba"}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refresh.isPending ? "animate-spin" : ""}`} /> Refresh pool
            </Button>
          ) : null
        }
      />

      <div className="sticky top-0 z-20 mb-3 space-y-2 border-b border-border bg-background py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search any ${sport === "nba" ? "NBA" : "NFL"} player…`} className="h-11 bg-surface-2 pl-9" />
          {searching && searchHits.length > 0 && (
            <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-border bg-background shadow-xl">
              {searchHits.map((p) => {
                const owner = p.ownedByTeamId ? teamNames.get(p.ownedByTeamId) : null;
                const posRank = posRanks.get(p.id);
                return (
                  <div key={p.id} className="flex items-center border-b border-border/60 last:border-b-0">
                    <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
                        {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-[9px]">{p.position}</span>}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5">
                          <span className="min-w-0 truncate text-sm font-semibold">{p.name}</span>
                          <InjuryTag status={p.injury} />
                        </p>
                        <p className="num truncate text-[10px] text-muted-foreground">
                          #{p.rank ?? "—"} overall{posRank != null ? ` · ${p.position}${posRank}` : ` · ${p.position}`} · {p.nflTeam}
                        </p>
                      </div>
                      <span className={`shrink-0 text-[10px] font-semibold ${owner ? "text-muted-foreground" : "text-success"}`}>{owner ?? "Free agent"}</span>
                    </button>
                    {!owner && (
                      <button
                        type="button"
                        aria-label={`Add or claim ${p.name}`}
                        onClick={() => addPlayer(p.id, p.name)}
                        disabled={addingId === p.id}
                        className="flex h-10 w-10 shrink-0 items-center justify-center text-success disabled:opacity-40"
                      >
                        <Plus className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((pos) => (
            <button
              key={pos}
              onClick={() => setFilter(pos)}
              className={`min-h-9 rounded-lg border px-3 text-xs font-semibold uppercase tracking-widest transition-colors ${
                filter === pos ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
              }`}
            >
              {pos === "DEF" ? "D/ST" : pos}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {([
            ["free", "Free agents"],
            ["all", "All"],
            ["rostered", "Rostered"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setAvail(key)}
              className={`min-h-9 flex-1 rounded-lg border px-3 text-xs font-semibold uppercase tracking-widest transition-colors ${
                avail === key ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {pool.data?.feedError && (
        <p className="mb-3 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
          Player feed is stale — showing the last saved copy.
        </p>
      )}

      {pool.isLoading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading the player pool…</p>
      ) : players.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">No players match that search.</p>
      ) : (
        <div className="panel divide-y divide-border overflow-hidden rounded-lg">
          {players.map((p, i) => {
            const owner = p.ownedByTeamId ? teamNames.get(p.ownedByTeamId) : null;
            return (
              <div key={p.id} className="flex items-center">
              <button type="button" onClick={() => openPlayer(p.id)} className={`flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left ${owner ? "" : "border-l-2 border-l-success/50 bg-success/[0.05]"}`}>
                <span className="num w-6 text-right text-xs text-muted-foreground">{i + 1}</span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
                  {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-[10px]">{p.position}</span>}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5">
                    <span className="min-w-0 truncate text-sm font-semibold">{p.name}</span>
                    <InjuryTag status={p.injury} />
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {p.position} · {p.nflTeam}
                    {injuryInfo(p.injury) ? ` · ${injuryInfo(p.injury)!.label}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-right"><span className="block text-sm font-bold tabular-nums text-primary">{Number(p.projected ?? 0).toFixed(1)}</span><span className={`block text-[10px] ${owner ? "text-muted-foreground" : "font-semibold text-success"}`}>{owner ?? "Free agent"}</span></span>
              </button>
              {!owner && (
                <button
                  type="button"
                   aria-label={`Add or claim ${p.name}`}
                  onClick={() => addPlayer(p.id, p.name)}
                  disabled={addingId === p.id}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-success disabled:opacity-40"
                >
                  <Plus className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                aria-label={watchedIds.has(p.id) ? `Remove ${p.name} from watchlist` : `Add ${p.name} to watchlist`}
                onClick={() => toggleWatch(p.id)}
                className="flex h-11 w-11 shrink-0 items-center justify-center"
              >
                <Star className={`h-4 w-4 ${watchedIds.has(p.id) ? "fill-primary text-primary" : "text-muted-foreground"}`} />
              </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
