import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { RefreshCw, Search, Users } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { syncEspnRosters } from "@/lib/espn-sync.functions";
import { Button } from "@/components/ui/button";

import { useLeague, useLeagueActions, useMyLeagueTeam } from "@/lib/league-hooks";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { DuesBadge } from "@/components/league/dues-badge";
import { PageHeader } from "@/components/league/page-header";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/rosters/")({
  head: () => ({
    meta: [
      { title: "Rosters — Balls League" },
      { name: "description", content: "Every team's current roster in our private fantasy football league." },
      { property: "og:title", content: "Rosters — Balls League" },
      { property: "og:description", content: "Browse all 10 rosters and jump into any team." },
    ],
  }),
  component: RostersPage,
});

function RostersPage() {
  const data = useLeague();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const [query, setQuery] = useState("");
  const isCommish = useCommish();
  const { run } = useLeagueActions();
  const sync = useServerFn(syncEspnRosters);
  const [syncing, setSyncing] = useState(false);

  const term = query.trim().toLowerCase();
  const teams = data.teams.filter((team) => {
    if (!term) return true;
    if (team.name.toLowerCase().includes(term) || team.owner_name.toLowerCase().includes(term)) return true;
    return data.players.some(
      (p) => p.team_id === team.id && p.name.toLowerCase().includes(term),
    );
  });

  return (
    <>
      <PageHeader
        eyebrow="Teams"
        title="Rosters"
        description="Tap a team to see its full roster. Search by team, owner or player."
        action={
          isCommish ? (
            <Button
              variant="outline"
              size="sm"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                await run(() => sync(), "Rosters synced from ESPN");
                setSyncing(false);
              }}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              Sync from ESPN
            </Button>
          ) : undefined
        }
      />

      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search teams, owners or players…"
          className="h-11 bg-surface-2 pl-9"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => {
          const roster = data.players.filter((p) => p.team_id === team.id);
          const picks = data.picks.filter((p) => p.current_team_id === team.id);
          const mine = myTeamId !== null && team.id === myTeamId;
          return (
            <Link
              key={team.id}
              to="/rosters/$teamId"
              params={{ teamId: team.id }}
              className={`panel group p-4 transition-colors hover:border-primary/60 ${mine ? MINE_ROW : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-bold">
                    <span className="truncate">{team.name}</span>
                    {mine && <YouTag />}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {team.owner_name || "Owner not set"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="num rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary">
                    {team.abbrev}
                  </span>
                  <DuesBadge status={team.dues_status} />
                </div>
              </div>
              <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span className="num">{roster.length}</span> players
                </span>
                <span>
                  <span className="num">{picks.length}</span> picks owned
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      {teams.length === 0 && (
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">No teams match that search.</p>
      )}
    </>
  );
}
