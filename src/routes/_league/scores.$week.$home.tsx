import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, RefreshCw } from "lucide-react";

import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { LivePlayerMeta, liveRowTone } from "@/components/league/live-player-meta";
import { useActiveLeague } from "@/lib/active-league";
import { scoreboardQuery, teamWeekQuery } from "@/lib/engine-queries";
import type { PlayerRow } from "@/lib/lineup.server";
import { useOpenPlayer } from "@/lib/player-sheet";
import { TeamLogo } from "@/components/league/identity";
import { WinBar } from "@/components/league/win-bar";
import { winChance } from "@/lib/win-probability";
import { WinHistorySheet } from "@/components/league/win-history-sheet";
import { LiveActivityButton } from "@/components/live/live-activity-button";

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
  const [historyOpen, setHistoryOpen] = useState(false);
  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  const game = board.data?.games.find((g) => g.home.id === home) ?? null;
  const awayId = game?.away.id ?? null;

  const homeWeek = useQuery(teamWeekQuery(activeLeagueId, home, week));
  const awayWeek = useQuery(teamWeekQuery(activeLeagueId, awayId, week));

  const homeStarters = (homeWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const awayStarters = (awayWeek.data?.slots ?? []).filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const homeBench = (homeWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");
  const awayBench = (awayWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");

  const chance =
    game &&
    winChance(
      {
        actual: game.away.actual,
        projected: game.away.projected,
        liveProjected: game.away.liveProjected,
        yetToPlay: game.away.yetToPlay,
        inPlay: game.away.inPlay,
      },
      {
        actual: game.home.actual,
        projected: game.home.projected,
        liveProjected: game.home.liveProjected,
        yetToPlay: game.home.yetToPlay,
        inPlay: game.home.inPlay,
      },
    );

  const awayName = awayWeek.data?.team?.name ?? game?.away.name ?? "Away";
  const homeName = homeWeek.data?.team?.name ?? game?.home.name ?? "Home";

  const sides = [
    { data: awayWeek.data, board: game?.away, side: "away" as const },
    { data: homeWeek.data, board: game?.home, side: "home" as const },
  ];

  return (
    <div className="pb-4">
      <section className="panel mb-3 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2/60 px-3 py-2">
          <Link to="/scores" className="inline-flex min-h-8 items-center gap-1 text-sm text-muted-foreground">
            <ChevronLeft className="h-4 w-4" /> Scoreboard
          </Link>
          <span className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                board.refetch();
                homeWeek.refetch();
                awayWeek.refetch();
              }}
              aria-label="Refresh scores"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${board.isFetching || homeWeek.isFetching || awayWeek.isFetching ? "animate-spin" : ""}`} />
            </button>
            {game && activeLeagueId && (
              <LiveActivityButton
                sport="fantasy"
                leagueId={activeLeagueId}
                matchupId={game.id}
                deepLink={`/scores/${week}/${home}`}
                compact
              />
            )}
          </span>
        </div>

        {chance && (
          <div className="px-3 py-3">
            <WinBar
              chance={chance}
              mineLabel={awayName}
              themLabel={homeName}
              onOpenHistory={() => setHistoryOpen(true)}
            />
            <WinHistorySheet
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              leagueId={activeLeagueId}
              week={week}
              homeTeamId={home}
              mineIsHome={false}
              mineLabel={awayName}
              themLabel={homeName}
            />
          </div>
        )}
      </section>

      <section className="panel mb-3 overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-3 py-3">
          {sides.map(({ data, board: side }, i) => {
            const right = i === 1;
            const name = data?.team?.name ?? side?.name ?? "—";
            const actual = data?.actual ?? side?.actual ?? 0;
            const proj = data?.liveProjected ?? side?.liveProjected ?? 0;
            const left = (side?.yetToPlay ?? 0) + (side?.inPlay ?? 0);
            return (
              <div key={i} className={right ? "text-right" : ""}>
                <span className={`flex items-center gap-2 ${right ? "flex-row-reverse" : ""}`}>
                  <TeamLogo name={name} path={data?.team?.logo_url ?? side?.logo_url ?? null} size={34} />
                  <span className="min-w-0 truncate text-[13px] font-semibold leading-tight">{name}</span>
                </span>
                <p className="mt-1.5 font-display text-4xl leading-none tabular-nums">{actual.toFixed(1)}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{proj.toFixed(1)} live proj</p>
                <p className="text-[11px] text-muted-foreground">
                  {left > 0 ? `${left} starter${left === 1 ? "" : "s"} left` : "All done"}
                </p>
              </div>
            );
          }).flatMap((node, i) =>
            i === 0
              ? [
                  node,
                  <span
                    key="vs"
                    className="self-center rounded-full bg-surface-2 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    vs
                  </span>,
                ]
              : [node],
          )}
        </div>
      </section>

      <MatchupSection title="Starters" away={awayStarters} home={homeStarters} />
      <div className="mt-3">
        <MatchupSection title="Bench & IR" away={awayBench} home={homeBench} bench />
      </div>
    </div>
  );
}

type Entry = { slotId: string; slot: string; index: number; player: PlayerRow | null } | undefined;

function MatchupSection({
  title,
  away,
  home,
  bench = false,
}: {
  title: string;
  away: Entry[];
  home: Entry[];
  bench?: boolean;
}) {
  const count = Math.max(away.length, home.length);
  return (
    <section className="panel overflow-hidden">
      <div className="grid grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] items-center border-b border-border bg-surface-2 px-2 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <span>Away</span>
        <span className="text-center text-primary">{title}</span>
        <span className="text-right">Home</span>
      </div>
      {Array.from({ length: count }, (_, i) => {
        const left = away[i];
        const right = home[i];
        const slot = right?.slot ?? left?.slot ?? (bench ? "BN" : "—");
        return (
          <div
            key={`${left?.slotId ?? "a"}-${right?.slotId ?? "h"}-${i}`}
            className="grid min-h-16 grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] items-center gap-1 border-b border-border/60 px-2 py-2 last:border-0 odd:bg-surface-2/25"
          >
            <PlayerCell entry={left} align="left" />
            <span className="rounded-md bg-surface-2 px-1 py-1 text-center text-[10px] font-bold uppercase text-muted-foreground">
              {SLOT_LABEL[slot] ?? slot}
            </span>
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
      className={`grid min-h-12 w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 rounded-lg border border-transparent px-1 py-1 transition-colors ${liveRowTone(p)} ${align === "right" ? "[&>span]:order-2 text-right" : "text-left"}`}
    >
      <PlayerAvatar
        playerId={p?.id}
        headshot={p?.headshot}
        name={p?.name ?? "Empty"}
        position={p?.position}
        proTeam={p?.nflTeam}
        size={30}
      />
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-semibold">{p?.name ?? "Empty"}</span>
        {p ? <LivePlayerMeta player={p} align={align} /> : <span className="block text-[10px] text-muted-foreground">—</span>}
        {p && (
          <span className={`mt-0.5 flex items-center gap-1.5 text-[10px] ${align === "right" ? "justify-end" : ""}`}>
            <strong className="text-sm text-foreground">{p.points.toFixed(1)}</strong>
            <span className="text-muted-foreground">P {p.liveProjected.toFixed(1)}</span>
            {p.matchupDetail && <MatchupGradeChip detail={p.matchupDetail} />}
          </span>
        )}
      </span>
    </button>
  );
}
