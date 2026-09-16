import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, SPORTS, sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";
import { playerStatsQuery, teamStatsQuery } from "@/lib/sports-teams-queries";
import { LiveShell } from "@/components/live/live-shell";
import { StatTable } from "@/components/live/stat-table";

export const Route = createFileRoute("/live/stats/$sport")({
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
  const navigate = useNavigate();
  const sport: SportKey = isSportKey(params.sport) ? params.sport : "nfl";

  const [mode, setMode] = useState<"players" | "teams">("players");
  const [page, setPage] = useState(1);

  const hasTeamStats = sportHasTeamProfiles(sport);
  const players = useQuery(playerStatsQuery(sport, { page, enabled: hasTeamStats && mode === "players" }));
  const teams = useQuery(teamStatsQuery(sport, undefined, hasTeamStats && mode === "teams"));
  const table = mode === "players" ? players.data : teams.data;

  return (
    <LiveShell title="Stats" subtitle={table?.seasonLabel || undefined} back backSearch={{ sport }}>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SPORTS.map((s) => (
          <Link
            key={s.key}
            to="/live/stats/$sport"
            params={{ sport: s.key }}
            onClick={() => setPage(1)}
            className={`flex h-8 shrink-0 items-center rounded-lg px-3 text-[11px] font-semibold uppercase tracking-wide ${
              s.key === sport ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      {hasTeamStats ? (
        <div className="mt-2 flex rounded-xl border border-border bg-surface-2 p-0.5">
          {(["players", "teams"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`h-8 flex-1 rounded-lg text-[11px] font-semibold uppercase tracking-wide ${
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
