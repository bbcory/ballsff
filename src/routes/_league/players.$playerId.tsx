import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Activity, CalendarDays, ShieldCheck } from "lucide-react";
import { espnLeagueQuery, espnPlayerDetailQuery } from "@/lib/espn-queries";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { PlayerSchedule } from "@/components/league/player-schedule";
import { Badge } from "@/components/ui/badge";


export const Route = createFileRoute("/_league/players/$playerId")({
  head: () => ({ meta: [
    { title: "Player Details — BB Fantasy" },
    { name: "description", content: "ESPN fantasy player details, weekly results and projections." },
    { property: "og:title", content: "Player Details — BB Fantasy" },
    { property: "og:description", content: "Fantasy-focused ESPN player details and weekly results." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: PlayerDetailPage,
});

function PlayerDetailPage() {
  const { playerId } = Route.useParams();
  const league = useQuery(espnLeagueQuery);
  const week = league.data?.currentWeek ?? 1;
  const detail = useQuery(espnPlayerDetailQuery(Number(playerId), week));
  const player = detail.data?.player;
  const owner = player?.onTeamId ? league.data?.teams.find((team) => team.id === player.onTeamId)?.name : null;

  if (detail.isLoading) return <div className="panel p-8 text-center text-sm text-muted-foreground">Loading player details…</div>;
  if (!player) return <div className="panel p-8 text-center text-sm text-muted-foreground">This player could not be found.</div>;

  return (
    <div className="space-y-4">
      <Link to="/players" className="inline-flex items-center gap-1 text-xs font-semibold uppercase text-primary"><ArrowLeft className="h-4 w-4" /> Players</Link>
      <section className="panel overflow-hidden rounded-lg">
        <div className="flex items-center gap-4 border-b border-border p-4">
          <PlayerAvatar playerId={player.playerId} name={player.name} position={player.position} proTeam={player.proTeam} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-3xl uppercase">{player.name}</h1><Badge variant="outline" className="border-primary/40 text-primary">{player.position}{player.posRank}</Badge></div>
            <p className="text-xs uppercase text-muted-foreground">{player.proTeam} · Overall #{player.rank} · {owner ?? "Free agent"}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-border p-4 text-center">
          <Stat label={`Week ${week}`} value={player.weekProjection ? player.weekProjection.toFixed(1) : "—"} />
          <Stat label="Season pts" value={player.seasonPoints ? player.seasonPoints.toFixed(1) : "—"} />
          <Stat label="Owned" value={`${player.percentOwned}%`} />
        </div>
      </section>

      <section className="panel rounded-lg p-4">
        <div className="mb-2 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /><h2 className="text-lg uppercase">Fantasy outlook</h2></div>
        <p className="text-sm leading-relaxed text-muted-foreground">{player.news || "No ESPN player update is available right now."}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] uppercase text-muted-foreground"><span>{player.injury || "Active"}</span><span>·</span><span>{player.opponent || "Opponent unavailable"}</span><span>·</span><span>Bye {player.byeWeek || "—"}</span></div>
      </section>

      <section className="panel overflow-hidden rounded-lg">
        <div className="flex items-center gap-2 border-b border-border p-4"><CalendarDays className="h-4 w-4 text-primary" /><h2 className="text-lg uppercase">Season schedule</h2></div>
        <div className="p-4"><PlayerSchedule schedule={detail.data?.schedule ?? []} week={week} /></div>
      </section>

      <section className="panel overflow-hidden rounded-lg">
        <div className="flex items-center gap-2 border-b border-border p-4"><Activity className="h-4 w-4 text-primary" /><h2 className="text-lg uppercase">Weekly results</h2></div>
        {(detail.data?.weeks.length ?? 0) > 0 ? (
          <div className="divide-y divide-border">
            {detail.data?.weeks.map((row) => <WeekRow key={row.week} row={row} position={player.position} />)}
          </div>
        ) : <p className="p-5 text-sm text-muted-foreground">Weekly ESPN stats will appear after games are played.</p>}
      </section>

    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) { return <div><p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p><p className="num mt-1 text-lg font-bold">{value}</p></div>; }

function WeekRow({ row, position }: { row: { week: number; opponent: string; points: number; passingYards: number; passingTouchdowns: number; interceptions: number; rushingYards: number; rushingTouchdowns: number; receptions: number; receivingYards: number; receivingTouchdowns: number }; position: string }) {
  const details = position === "QB"
    ? `${row.passingYards} PYD · ${row.passingTouchdowns} PTD · ${row.interceptions} INT · ${row.rushingYards} RYD`
    : ["RB", "WR", "TE"].includes(position)
      ? `${row.rushingYards} RYD · ${row.rushingTouchdowns} RTD · ${row.receptions} REC · ${row.receivingYards} REYD · ${row.receivingTouchdowns} RETD`
      : "ESPN fantasy total";
  return <div className="flex items-center gap-3 px-4 py-3"><div className="w-10"><p className="text-xs font-bold">W{row.week}</p><p className="text-[10px] text-muted-foreground">{row.opponent || "—"}</p></div><p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{details}</p><p className="num text-base font-bold">{row.points.toFixed(1)}</p></div>;
}