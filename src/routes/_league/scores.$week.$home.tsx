import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";

import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { LivePlayerMeta, liveRowTone } from "@/components/league/live-player-meta";
import { LiveStatusBar } from "@/components/league/live-status-bar";
import { useActiveLeague } from "@/lib/active-league";
import { scoreboardQuery, teamWeekQuery } from "@/lib/engine-queries";
import type { PlayerRow } from "@/lib/lineup.server";
import { useOpenPlayer } from "@/lib/player-sheet";
import { TeamLogo } from "@/components/league/identity";


export const Route = createFileRoute("/_league/scores/$week/$home")({
  head: () => ({
    meta: [
      { title: "Matchup — BB Sports" },
      { name: "description", content: "Head-to-head fantasy matchup with starters, bench and live points." },
      { property: "og:title", content: "Matchup — BB Sports" },
      { property: "og:description", content: "Head-to-head fantasy matchup with starters, bench and live points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MatchupDetail,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BN", IR: "IR" };

function MatchupDetail() {
  const { week: weekParam, home } = Route.useParams();
  const week = Number(weekParam);
  const { activeLeagueId } = useActiveLeague();
  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  const game = board.data?.games.find((g) => g.home.id === home) ?? null;
  const awayId = game?.away.id ?? null;

  const homeWeek = useQuery(teamWeekQuery(activeLeagueId, home, week));
  const awayWeek = useQuery(teamWeekQuery(activeLeagueId, awayId, week));

  const openPlayer = useOpenPlayer();
  const homeStarters = (homeWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const awayStarters = (awayWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const homeBench = (homeWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");
  const awayBench = (awayWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");

  return (
    <div>
      <Link to="/scores" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft className="h-4 w-4" /> Scoreboard
      </Link>

      <LiveStatusBar
        live={board.data?.live}
        stale={board.data?.liveStale}
        syncedAt={board.data?.liveSyncedAt}
        refreshing={board.isFetching || homeWeek.isFetching || awayWeek.isFetching}
        onRefresh={() => {
          board.refetch();
          homeWeek.refetch();
          awayWeek.refetch();
        }}
      />
      <div className="panel mb-3 grid grid-cols-2 gap-2 px-3 py-3">
        {[awayWeek.data, homeWeek.data].map((side, i) => (
           <div key={i} className={`flex items-center gap-2 ${i === 1 ? "flex-row-reverse text-right" : ""}`}>
             <TeamLogo name={side?.team?.name ?? "Team"} path={side?.team?.logo_url ?? null} size={40} />
             <div className="min-w-0 flex-1">
             <p className="truncate text-sm font-medium">{side?.team?.name ?? "—"}</p>
            <p className="font-display text-3xl tabular-nums">{(side?.actual ?? 0).toFixed(1)}</p>
            <p className="text-[11px] text-muted-foreground">{(side?.liveProjected ?? side?.projected ?? 0).toFixed(1)} live proj</p>
             </div>
          </div>
        ))}
      </div>

      <MatchupSection title="Starters" away={awayStarters} home={homeStarters} />
      <div className="mt-4 border-t-4 border-surface-2 pt-3">
        <MatchupSection title="Bench & IR" away={awayBench} home={homeBench} bench />
      </div>
    </div>
  );
}

type Entry = { slotId: string; slot: string; index: number; player: PlayerRow | null } | undefined;

function MatchupSection({ title, away, home, bench = false }: { title: string; away: Entry[]; home: Entry[]; bench?: boolean }) {
  const count = Math.max(away.length, home.length);
  return (
    <section className="panel overflow-hidden">
      <div className="grid grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] items-center border-b border-border bg-surface-2 px-2 py-2 text-[10px] font-bold uppercase text-muted-foreground">
        <span>Away</span><span className="text-center">{title}</span><span className="text-right">Home</span>
      </div>
      {Array.from({ length: count }, (_, i) => {
        const left = away[i];
        const right = home[i];
        const slot = right?.slot ?? left?.slot ?? (bench ? "BN" : "—");
        return (
          <div key={`${left?.slotId ?? "a"}-${right?.slotId ?? "h"}-${i}`} className="grid min-h-16 grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] items-center gap-1 border-b border-border/60 px-2 py-2 last:border-0">
            <PlayerCell entry={left} align="left" />
            <span className="rounded-md bg-surface-2 px-1 py-1 text-center text-[10px] font-bold uppercase text-muted-foreground">{SLOT_LABEL[slot] ?? slot}</span>
            <PlayerCell entry={right} align="right" />
          </div>
        );
      })}
    </section>
  );
}

function PlayerCell({ entry, align }: { entry: Entry; align: "left" | "right" }) {
  const p = entry?.player ?? null;
  const openPlayer = useOpenPlayer();
  return (
    <button
      type="button"
      disabled={!p}
      onClick={() => p && openPlayer(p.id)}
      className={`grid min-h-12 min-w-0 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 rounded-lg border border-transparent px-1 py-1 transition-colors ${liveRowTone(p)} ${align === "right" ? "[&>span]:order-2 text-right" : "text-left"}`}
    >
      <PlayerAvatar playerId={p?.id} headshot={p?.headshot} name={p?.name ?? "Empty"} position={p?.position} proTeam={p?.nflTeam} size={30} />
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-semibold">{p?.name ?? "Empty"}</span>
        {p ? <LivePlayerMeta player={p} align={align} /> : <span className="block text-[10px] text-muted-foreground">—</span>}
        {p && <span className={`mt-0.5 flex items-center gap-1.5 text-[10px] ${align === "right" ? "justify-end" : ""}`}><strong className="text-foreground">{p.points.toFixed(1)}</strong><span className="text-muted-foreground">P {p.liveProjected.toFixed(1)}</span>{p.matchupDetail && <MatchupGradeChip detail={p.matchupDetail} />}</span>}
      </span>
    </button>
  );
}

