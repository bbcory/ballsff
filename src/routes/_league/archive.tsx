import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Archive as ArchiveIcon, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useAuth } from "@/lib/auth";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { rankingSnapshotsQuery } from "@/lib/league-queries";
import { deleteRankingSnapshot, getRankingSnapshot } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { Movement } from "@/components/league/movement";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/archive")({
  head: () => ({
    meta: [
      { title: "Rankings Archive — BB Sports" },
      {
        name: "description",
        content:
          "Every past power ranking week and saved player ranking board, kept so you can see how the season moved.",
      },
      { property: "og:title", content: "Rankings Archive — BB Sports" },
      { property: "og:description", content: "Browse past power rankings and player ranking boards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  errorComponent: ({ error }) => <div role="alert" className="panel p-5 text-sm">{error instanceof Error ? error.message : "The archive did not load."}</div>,
  notFoundComponent: () => <div className="panel p-5 text-sm">Nothing archived yet.</div>,
  component: ArchivePage,
});

function ArchivePage() {
  const { isSiteAdmin } = useAuth();
  const [tab, setTab] = useState<"power" | "players">("power");

  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <h1 className="text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">This archive belongs to the platform owner.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="History"
        title="Rankings Archive"
        description="Every power ranking week and every saved player ranking board, kept for the whole season."
      />

      <div className="mb-5 flex gap-2">
        {(
          [
            ["power", "Power Rankings"],
            ["players", "Player Boards"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === key
                ? "bg-primary text-primary-foreground"
                : "bg-surface-2 text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "power" ? <PowerArchive /> : <PlayerArchive />}
    </>
  );
}

function PowerArchive() {
  const data = useLeague();
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  if (data.weeks.length === 0) {
    return <p className="panel p-5 text-sm text-muted-foreground">No power ranking weeks saved yet.</p>;
  }

  return (
    <div className="space-y-5">
      {data.weeks.map((week, index) => {
        const entries = data.entries
          .filter((e) => e.week_id === week.id)
          .sort((a, b) => a.rank - b.rank);
        const previous = data.weeks[index + 1];
        const prevRanks = new Map(
          previous ? data.entries.filter((e) => e.week_id === previous.id).map((e) => [e.team_id, e.rank]) : [],
        );
        return (
          <section key={week.id} className="panel p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-extrabold uppercase tracking-tight">
                {week.season} · Week {week.week}
              </h2>
              <span className="text-xs text-muted-foreground">
                {new Date(week.created_at).toLocaleDateString()}
              </span>
            </div>
            {week.intro && <p className="mb-3 text-sm text-muted-foreground">{week.intro}</p>}
            <ol className="space-y-1">
              {entries.map((entry) => {
                const team = teamById.get(entry.team_id);
                const prev = prevRanks.get(entry.team_id);
                return (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm"
                  >
                    <span className="w-6 font-mono text-xs text-muted-foreground">{entry.rank}</span>
                    <span className="font-semibold">{team?.name ?? "Unknown"}</span>
                    <Movement delta={prev === undefined ? 0 : prev - entry.rank} hasPrev={prev !== undefined} />
                    {entry.note && (
                      <span className="ml-auto truncate text-xs text-muted-foreground">{entry.note}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function PlayerArchive() {
  const { data: snapshots } = useSuspenseQuery(rankingSnapshotsQuery);
  const { run } = useLeagueActions();
  const isCommish = useCommish();
  const removeSnapshot = useServerFn(deleteRankingSnapshot);
  const loadSnapshot = useServerFn(getRankingSnapshot);

  const [selectedId, setSelectedId] = useState<string | null>(snapshots[0]?.id ?? null);
  const detail = useQuery({
    queryKey: ["ranking-snapshot", selectedId],
    queryFn: () => loadSnapshot({ data: { id: selectedId! } }),
    enabled: !!selectedId,
  });

  const rows = useMemo(
    () => (detail.data?.players ?? []).slice().sort((a, b) => a.rank - b.rank),
    [detail.data],
  );

  if (snapshots.length === 0) {
    return (
      <p className="panel p-5 text-sm text-muted-foreground">
        No saved boards yet. Every player rankings import from here on is archived automatically.
      </p>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      <aside className="panel h-max p-3">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <ArchiveIcon className="h-3.5 w-3.5" /> Saved boards
        </p>
        <ul className="space-y-1">
          {snapshots.map((snap) => (
            <li key={snap.id} className="group flex items-center gap-1">
              <button
                onClick={() => setSelectedId(snap.id)}
                className={`flex-1 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                  selectedId === snap.id
                    ? "bg-surface-2 text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="block font-medium">{snap.label || "Rankings"}</span>
                <span className="block text-xs text-muted-foreground">
                  {new Date(snap.created_at).toLocaleString()} · {snap.player_count} players
                </span>
              </button>
              {isCommish && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive"
                  onClick={() =>
                    run(() => removeSnapshot({ data: { id: snap.id } }), "Snapshot deleted")
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </aside>

      <section className="panel p-5">
        {detail.isPending && <LoadingLine className="text-sm text-muted-foreground">Loading board…</LoadingLine>}
        {!detail.isPending && rows.length === 0 && (
          <p className="text-sm text-muted-foreground">Select a board to view it.</p>
        )}
        {rows.length > 0 && (
          <ol className="space-y-1">
            {rows.map((player) => (
              <li
                key={`${player.rank}-${player.name}`}
                className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-1.5 text-sm"
              >
                <span className="w-7 font-mono text-xs text-muted-foreground">{player.rank}</span>
                <span className="font-semibold">{player.name}</span>
                <span className="text-xs text-muted-foreground">
                  {player.position}
                  {player.nfl_team ? ` · ${player.nfl_team}` : ""}
                </span>
                {player.tier && (
                  <span className="ml-auto text-xs text-muted-foreground">{player.tier}</span>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
