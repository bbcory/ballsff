import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";

import { espnLeagueQuery, espnPlayerCatalogQuery, espnRankMovementQuery } from "@/lib/espn-queries";
import { useMyTeam } from "@/lib/my-team";
import { PageHeader } from "@/components/league/page-header";
import { Movement } from "@/components/league/movement";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { PlayerQuickView } from "@/components/league/player-quick-view";
import type { EspnCatalogPlayer } from "@/lib/espn-players.server";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/players")({
  head: () => ({
    meta: [
      { title: "Players — BB Fantasy" },
      {
        name: "description",
        content:
          "The full ESPN fantasy player catalog with consensus expert rankings, weekly projections, roster status and injuries.",
      },
      { property: "og:title", content: "Player Rankings — BB Fantasy" },
      {
        property: "og:description",
        content: "Consensus rankings and projections for every player, pulled live from ESPN.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayersPage,
});

const FILTERS = ["ALL", "QB", "RB", "WR", "TE", "FLEX", "K", "D/ST"] as const;
const FLEX = ["RB", "WR", "TE"];

function statusTone(injury: string) {
  if (injury === "OUT" || injury === "INJURY_RESERVE" || injury === "SUSPENSION") return "text-destructive";
  if (injury === "QUESTIONABLE" || injury === "DOUBTFUL") return "text-amber-400";
  return "text-muted-foreground";
}

function shortInjury(injury: string) {
  const map: Record<string, string> = {
    OUT: "OUT",
    QUESTIONABLE: "Q",
    DOUBTFUL: "D",
    INJURY_RESERVE: "IR",
    SUSPENSION: "SUSP",
    DAY_TO_DAY: "DTD",
  };
  return map[injury] ?? injury.slice(0, 3);
}

function PlayersPage() {
  const league = useQuery(espnLeagueQuery);
  const week = league.data?.currentWeek ?? 1;
  const catalog = useQuery(espnPlayerCatalogQuery(week));
  const movement = useQuery(espnRankMovementQuery(week));
  const { teamId: myTeamId } = useMyTeam();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("ALL");
  const [freeAgentsOnly, setFreeAgentsOnly] = useState(false);
  const [limit, setLimit] = useState(100);
  const [selected, setSelected] = useState<EspnCatalogPlayer | null>(null);

  const teamNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of league.data?.teams ?? []) map.set(t.id, t.name);
    return map;
  }, [league.data]);

  const players = catalog.data?.players ?? [];
  const term = query.trim().toLowerCase();

  const rows = useMemo(() => {
    return players.filter((p) => {
      if (filter === "FLEX" ? !FLEX.includes(p.position) : filter !== "ALL" && p.position !== filter) return false;
      if (freeAgentsOnly && p.onTeamId) return false;
      if (!term) return true;
      return p.name.toLowerCase().includes(term) || p.proTeam.toLowerCase().includes(term);
    });
  }, [players, filter, freeAgentsOnly, term]);

  const shown = rows.slice(0, limit);

  return (
    <>
      <PageHeader
        eyebrow="ESPN player center"
        title="Players"
        description={`Search every player, check availability, and compare ESPN's Week ${week} rankings and projections.`}
        action={
          <Button size="sm" variant="outline" onClick={() => catalog.refetch()} disabled={catalog.isFetching}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${catalog.isFetching ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      <div className="sticky top-[calc(env(safe-area-inset-top)+3.25rem)] z-20 mb-4 flex flex-wrap items-center gap-2 border-b border-border bg-background py-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(100);
            }}
            placeholder="Search players…"
            className="h-11 bg-surface-2 pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((pos) => (
            <button
              key={pos}
              onClick={() => {
                setFilter(pos);
                setLimit(100);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
                filter === pos
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {pos}
            </button>
          ))}
          <button
            onClick={() => {
              setFreeAgentsOnly((v) => !v);
              setLimit(100);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
              freeAgentsOnly
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            }`}
          >
            Free agents
          </button>
        </div>
      </div>

      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-block h-3.5 w-3.5 rounded border border-success/30 bg-success/[0.05]" />
        Highlighted rows are unrostered free agents.
        {movement.data?.comparedTo && (
          <span className="ml-auto">Arrows show rank change since {movement.data.comparedTo}.</span>
        )}
      </div>

      {catalog.isLoading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading the ESPN player board…</p>
      ) : catalog.data?.error ? (
        <p className="panel px-6 py-14 text-center text-sm text-destructive">{catalog.data.error}</p>
      ) : shown.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">No players match that search.</p>
      ) : (
        <>
          <div className="panel divide-y divide-border overflow-hidden rounded-lg">
            <div className="flex items-center gap-3 bg-surface-2 px-4 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              <span className="w-14 text-right">#</span>
              <span className="w-12 text-center">Pos</span>
              <span className="flex-1">Player</span>
              <span className="hidden w-14 text-right sm:block">Own %</span>
              <span className="w-14 text-right">Wk {week}</span>
            </div>

            {shown.map((p) => {
              const owner = p.onTeamId ? teamNames.get(p.onTeamId) : null;
              const mine = p.onTeamId !== null && p.onTeamId === myTeamId;
              const freeAgent = !p.onTeamId;
              return (
                <button
                  type="button"
                  key={p.playerId}
                  onClick={() => setSelected(p)}
                  className={`flex w-full items-center gap-2 px-3 py-2.5 text-left ${mine ? MINE_ROW : ""} ${
                    freeAgent ? "border-l-2 border-l-success/50 bg-success/[0.05]" : ""
                  }`}
                >
                  <span className="flex w-14 shrink-0 items-center justify-end gap-1">
                    {movement.data?.comparedTo ? (
                      <Movement
                        delta={(movement.data.prev[p.playerId] ?? p.rank) - p.rank}
                        hasPrev={movement.data.prev[p.playerId] !== undefined}
                        showNew={false}
                      />
                    ) : null}
                    <span className="num text-sm font-semibold text-muted-foreground">{p.rank}</span>
                  </span>
                  <span className="num w-12 shrink-0 rounded-md border border-border bg-surface-2 py-1 text-center text-[11px] font-semibold uppercase text-primary">
                    {p.position}
                    {p.position !== "D/ST" ? p.posRank : ""}
                  </span>
                  <PlayerAvatar
                    playerId={p.playerId}
                    name={p.name}
                    position={p.position}
                    proTeam={p.proTeam}
                    size={30}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium">{p.name}</span>
                      {p.injury && (
                        <span className={`shrink-0 text-[10px] font-bold ${statusTone(p.injury)}`}>
                          {shortInjury(p.injury)}
                        </span>
                      )}
                      {mine && <YouTag />}
                    </span>
                    <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
                      {[p.proTeam, owner ?? "Free agent"].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="num hidden w-14 shrink-0 text-right text-xs text-muted-foreground sm:block">
                    {p.percentOwned}%
                  </span>
                  <span className="num w-14 shrink-0 text-right text-sm font-semibold">
                    {p.weekProjection ? p.weekProjection.toFixed(1) : "—"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              Showing {shown.length} of {rows.length}
            </span>
            {shown.length < rows.length && (
              <Button size="sm" variant="outline" onClick={() => setLimit((n) => n + 200)}>
                Show more
              </Button>
            )}
          </div>
        </>
      )}
      <PlayerQuickView
        player={selected}
        owner={selected?.onTeamId ? teamNames.get(selected.onTeamId) ?? null : null}
        open={selected !== null}
        onOpenChange={(open) => { if (!open) setSelected(null); }}
      />
    </>
  );
}
