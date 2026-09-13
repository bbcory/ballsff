import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery } from "@/lib/engine-queries";
import { useOpenPlayer } from "@/lib/player-sheet";
import { PageHeader } from "@/components/league/page-header";
import { NflTeamLogo, PlayerAvatar } from "@/components/league/player-avatar";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/rosters/$teamId")({
  head: () => ({
    meta: [
      { title: "Team Roster — BB Fantasy" },
      { name: "description", content: "Full current roster for this league team." },
      { property: "og:title", content: "Team Roster — BB Fantasy" },
      { property: "og:description", content: "Full current roster for this league team." },
    ],
  }),
  component: TeamPage,
});

const POS_ORDER: Record<string, number> = { QB: 0, RB: 1, WR: 2, TE: 3, K: 4, DEF: 5 };

function TeamPage() {
  const { teamId } = Route.useParams();
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const rosters = useQuery(leagueRostersQuery(activeLeagueId));
  const openPlayer = useOpenPlayer();

  const team = (bundle.data?.teams ?? []).find((t) => t.id === teamId) ?? null;
  const roster = (rosters.data?.rows ?? [])
    .filter((p) => p.teamId === teamId)
    .sort(
      (a, b) =>
        (POS_ORDER[a.position] ?? 9) - (POS_ORDER[b.position] ?? 9) || a.rank - b.rank || a.name.localeCompare(b.name),
    );

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground">
        <Link to="/rosters">
          <ArrowLeft className="mr-1 h-4 w-4" /> All rosters
        </Link>
      </Button>

      <PageHeader
        eyebrow={team?.abbr ?? ""}
        title={team?.name ?? "Team"}
        description={team?.owner_user_id ? "Claimed team" : "This team is still open"}
      />

      <section className="panel overflow-hidden">
        <div className="border-b border-border px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
            Roster · {roster.length}
          </h2>
        </div>
        {rosters.isLoading ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">Loading roster…</p>
        ) : roster.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            No players on this roster yet — they arrive with the draft.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {roster.map((player) => (
              <li key={player.playerId}>
                <button type="button" onClick={() => openPlayer(player.playerId)} className="grid min-h-16 w-full grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left">
                <span className="num w-12 shrink-0 rounded-md border border-border bg-surface-2 py-1 text-center text-[11px] font-semibold uppercase text-primary">
                  {player.position || "—"}
                </span>
                 <PlayerAvatar playerId={player.playerId} headshot={player.headshot} name={player.name} position={player.position} proTeam={player.nflTeam} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{player.name}</p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                    <NflTeamLogo abbrev={player.nflTeam} size={14} />
                    {player.nflTeam || "FA"}
                  </p>
                </div>
                {player.injury && player.injury !== "NA" && (
                  <span className="shrink-0 rounded border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                    {player.injury.replace(/_/g, " ")}
                  </span>
                )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
