import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, SPORTS, sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";
import { playerStatsQuery, teamStatsQuery } from "@/lib/sports-teams-queries";
import { LiveShell } from "@/components/live/live-shell";
import { StatTable } from "@/components/live/stat-table";
import { Button } from "@/components/ui/button";
import { ChartNoAxesCombined } from "lucide-react";

export const Route = createFileRoute("/live/stats/$sport")({
  validateSearch: (search: { player?: string }): { player?: string } =>
    typeof search["player"] === "string" && search["player"] ? { player: search["player"] } : {},
  head: () => ({
    meta: [
      { title: `Stats Hub | ${APP_NAME}` },
      {
        name: "description",
        content: "League leaders and team statistics with sortable columns for every sport we cover.",
      },
      { property: "og:title", content: `Stats Hub | ${APP_NAME}` },
      { property: "og:description", content: "Sortable player and team statistics for every league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StatsHubPage,
});

function StatsHubPage() {
  const params = Route.useParams();
  const { player } = Route.useSearch();
  const navigate = useNavigate();
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";

  const [mode, setMode] = useState<"players" | "teams">("players");
  const [page, setPage] = useState(1);

  const hasTeamStats = sportHasTeamProfiles(sport);
  const players = useQuery(
    playerStatsQuery(sport, {
      page,
      ...(mode === "players" && player ? { playerId: player } : {}),
      enabled: hasTeamStats && mode === "players",
    }),
  );
  const teams = useQuery(teamStatsQuery(sport, undefined, hasTeamStats && mode === "teams"));
  const table = mode === "players" ? players.data : teams.data;

  // Arriving from a player profile: jump the pager to the page he's on.
  const playersPage = players.data && "page" in players.data ? players.data.page : undefined;
  useEffect(() => {
    if (player && playersPage && playersPage !== page) setPage(playersPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, playersPage]);

  return (
    <LiveShell title="Stats" subtitle={table?.seasonLabel || undefined} back backSearch={{ sport }}>
      <Button asChild variant="outline" className="mb-3 w-full"><Link to="/live/analytics/$sport" params={{ sport }} search={{ competition: "", mode: "players" }}><ChartNoAxesCombined />Analytics graphs</Link></Button>
      <div className="flex gap-1 overflow-x-auto border-y border-border/60 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SPORTS.map((s) => (
          <Link
            key={s.key}
            to="/live/stats/$sport"
            params={{ sport: s.key }}
            onClick={() => setPage(1)}
            className={`flex h-7 shrink-0 items-center rounded-md px-2.5 text-[10px] font-semibold uppercase ${
              s.key === sport ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      {hasTeamStats && (
        <Link
          to="/live/matchups"
          search={{ sport, mode: "team", type: "all" } as never}
          className="mt-2 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5"
        >
          <span>
            <span className="block text-[12px] font-extrabold">Matchups</span>
            <span className="block text-[10px] text-muted-foreground">Player vs team · head to head · any span of seasons</span>
          </span>
          <ChevronRight className="h-4 w-4 text-primary" />
        </Link>
      )}

      {hasTeamStats ? (
        <div className="mt-2 flex border-y border-border bg-surface-2/40 p-0.5">
          {(["players", "teams"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`h-7 flex-1 rounded-md text-[10px] font-semibold uppercase ${
              mode === m ? "bg-primary/15 text-primary" : "text-muted-foreground"
            }`}
          >
            {m}
          </button>
          ))}
        </div>
      ) : (
        <p className="mt-2 rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          UFC is tracked as fight cards and results here. Full fighter stat tables are not reliably available from the free public feed yet.
        </p>
      )}

      <div className="mt-3">
        {!hasTeamStats ? null : !table && (players.isLoading || teams.isLoading) ? (
          <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
            Loading statistics…
          </p>
        ) : (
          <StatTable
            sport={sport}
            categories={table?.categories ?? []}
            rows={table?.rows ?? []}
            linkTeams={mode === "teams"}
            perGameOf="general"
            highlightId={mode === "players" ? player : undefined}
            emptyText="No statistics published for this league yet."
          />
        )}
      </div>

      {mode === "players" && (table?.pages ?? 1) > 1 && (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[12px] tabular-nums text-muted-foreground">
            {page} / {table?.pages ?? 1}
          </span>
          <button
            type="button"
            disabled={page >= (table?.pages ?? 1)}
            onClick={() => setPage((p) => p + 1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => void navigate({ to: "/live", search: { sport, date: undefined } as never })}
        className="mt-4 w-full rounded-xl border border-border bg-surface-2/70 p-3 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground"
      >
        Back to scores
      </button>
    </LiveShell>
  );
}
