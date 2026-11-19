import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery } from "@/lib/engine-queries";
import { useOpenPlayer } from "@/lib/player-sheet";
import { PageHeader } from "@/components/league/page-header";
import { NflTeamLogo, PlayerAvatar } from "@/components/league/player-avatar";
import { Button } from "@/components/ui/button";
import { InjuryTag } from "@/components/league/injury-tag";
import { ContactMember } from "@/components/account/contact-member";
import { tradeHistoryQuery } from "@/lib/trade-history.functions";
import { tradeRecord } from "@/lib/trade-retro";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/rosters/$teamId")({
  head: () => ({
    meta: [
      { title: "Team Roster — BB Sports" },
      { name: "description", content: "Full current roster for this league team." },
      { property: "og:title", content: "Team Roster — BB Sports" },
      { property: "og:description", content: "Full current roster for this league team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // Every team now opens in the My Team view (read-only for other teams), so it looks exactly like yours.
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/roster", search: { team: params.teamId } });
  },
  component: TeamPage,
});

const POS_ORDER: Record<string, number> = { QB: 0, RB: 1, WR: 2, TE: 3, K: 4, DEF: 5 };

function TeamPage() {
  const { teamId } = Route.useParams();
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const rosters = useQuery(leagueRostersQuery(activeLeagueId));
  const openPlayer = useOpenPlayer();
  const history = useQuery(tradeHistoryQuery(activeLeagueId));
  const tradeCount = (history.data?.trades ?? []).filter((t) => t.sides.some((s) => s.teamId === teamId)).length;
  const rec = history.data ? tradeRecord(history.data.trades, teamId) : null;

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

      {team?.owner_user_id && <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3"><Button asChild variant="outline" size="sm"><Link to="/people/$userId" params={{userId:team.owner_user_id}}>Manager profile</Link></Button><ContactMember userId={team.owner_user_id} name={team.name}/></div>}
      {rec && tradeCount > 0 && (
        <Link
          to="/trades"
          search={{ tab: "history", team: teamId }}
          className="panel mb-3 flex items-center justify-between px-4 py-2.5"
        >
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Trade record</span>
          <span className="num text-[13px] font-semibold">
            {rec.wins}W · {rec.losses}L{rec.even ? ` · ${rec.even} even` : ""} ·{" "}
            <span className={rec.net >= 0 ? "text-success" : "text-destructive"}>{rec.net >= 0 ? "+" : ""}{Math.round(rec.net)} pts</span> ›
          </span>
        </Link>
      )}
      <section className="panel overflow-hidden">
        <div className="border-b border-border px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
            Roster · {roster.length}
          </h2>
        </div>
        {rosters.isLoading ? (
          <LoadingLine className="px-5 py-12 text-center text-sm text-muted-foreground">Loading roster…</LoadingLine>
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
                <InjuryTag status={player.injury} className="px-1.5 py-0.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
