import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Users } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery } from "@/lib/engine-queries";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";
import { PageHeader } from "@/components/league/page-header";
import { LeagueSnapshotButton } from "@/components/league/league-snapshot";
import { Input } from "@/components/ui/input";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/rosters/")({
  head: () => ({
    meta: [
      { title: "Rosters — BB Sports" },
      { name: "description", content: "Every team's current roster in your fantasy football league." },
      { property: "og:title", content: "Rosters — BB Sports" },
      { property: "og:description", content: "Browse every roster and jump into any team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RostersPage,
});

function RostersPage() {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const rosters = useQuery(leagueRostersQuery(activeLeagueId));
  const [query, setQuery] = useState("");

  const myTeamId = bundle.data?.myTeamId ?? null;
  const rows = rosters.data?.rows ?? [];
  const term = query.trim().toLowerCase();

  const teams = (bundle.data?.teams ?? []).filter((team) => {
    if (!term) return true;
    if (team.name.toLowerCase().includes(term) || (team.abbr ?? "").toLowerCase().includes(term)) return true;
    return rows.some((p) => p.teamId === team.id && p.name.toLowerCase().includes(term));
  });

  return (
    <>
      <PageHeader
        eyebrow="Teams"
        title="Rosters"
        description="Tap a team to see its full roster. Search by team or player."
        action={<LeagueSnapshotButton leagueId={activeLeagueId} />}
      />

      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search teams or players…"
          className="h-11 bg-surface-2 pl-9"
        />
      </div>

      {bundle.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading teams…</LoadingLine>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => {
          const roster = rows.filter((p) => p.teamId === team.id);
          const mine = myTeamId !== null && team.id === myTeamId;
          return (
            <Link
              key={team.id}
              to="/roster"
              search={{ team: team.id }}
              className={`panel group p-4 transition-colors hover:border-primary/60 ${mine ? MINE_ROW : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-bold">
                    <span className="truncate">{team.name}</span>
                    {mine && <YouTag />}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {team.owner_user_id ? "Claimed" : "Open team"}
                  </p>
                </div>
                <span className="num shrink-0 rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary">
                  {team.abbr}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span className="num">{roster.length}</span> players
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {!bundle.isLoading && teams.length === 0 && (
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">No teams match that search.</p>
      )}
    </>
  );
}
