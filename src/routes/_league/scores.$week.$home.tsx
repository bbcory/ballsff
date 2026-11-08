import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PointsBreakdownButton, notPlayingLabel } from "@/components/league/points-breakdown";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { rememberQuery, seedQuery } from "@/lib/matchup-cache";
import { storedActiveLeagueId } from "@/lib/my-team-cache";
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
import { LIVE_ACTIVITIES_ENABLED } from "@/lib/live-activity-contract";
import { GamePager } from "@/components/live/game-pager";
import { ManagerLink } from "@/components/account/manager-link";
import { MatchupTalk } from "@/components/league/matchup-talk";
import { SeriesRecord } from "@/components/league/series-record";
import { useDesignMode } from "@/components/design-mode";
import { StorylinesCard } from "@/components/league/storylines-card";
import { RollingNumber } from "@/components/rolling-number";
import { MatchupSkeleton } from "@/components/live/scoreboard-skeleton";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/scores/$week/$home")({
  head: () => ({
    meta: [
      { title: "Matchup — BB Sports" },
      {
        name: "description",
        content: "Head-to-head fantasy matchup with starters, bench and live points.",
      },
      { property: "og:title", content: "Matchup — BB Sports" },
      {
        property: "og:description",
        content: "Head-to-head fantasy matchup with starters, bench and live points.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // Start loading both sides the moment the matchup is touched (intent preload),
  // instead of waiting for the scoreboard to learn who the opponent is.
  loader: ({ context, params }) => {
    if (typeof window === "undefined") return;
    const leagueId = storedActiveLeagueId();
    const week = Number(params.week);
    if (!leagueId || !week) return;
    const qc = context.queryClient;
    const boardOpts = scoreboardQuery(leagueId, week);
    seedQuery(qc, boardOpts.queryKey);
    seedQuery(qc, teamWeekQuery(leagueId, params.home, week).queryKey);
    void qc.prefetchQuery(teamWeekQuery(leagueId, params.home, week));
    void qc.fetchQuery(boardOpts).then((b) => {
      const away = b?.games.find((g) => g.home.id === params.home)?.away.id;
      if (away) void qc.prefetchQuery(teamWeekQuery(leagueId, away, week));
    }).catch(() => {});
  },
  component: MatchupDetail,
});

const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BN", IR: "IR" };

function MatchupDetail() {
  const premium = useDesignMode() === "premium";
  const { week: weekParam, home } = Route.useParams();
  const week = Number(weekParam);
  const { activeLeagueId } = useActiveLeague();
  const [historyOpen, setHistoryOpen] = useState(false);
  const qc = useQueryClient();
  const boardOpts = scoreboardQuery(activeLeagueId, week);
  // Paint the last-seen matchup instantly from the device, then refresh behind it.
  useEffect(() => {
    if (!activeLeagueId) return;
    seedQuery(qc, boardOpts.queryKey);
    seedQuery(qc, teamWeekQuery(activeLeagueId, home, week).queryKey);
    const awayKnown = qc.getQueryData(boardOpts.queryKey) as { games?: { home: { id: string }; away: { id: string } }[] } | undefined;
    const away = awayKnown?.games?.find((g) => g.home.id === home)?.away.id;
    if (away) seedQuery(qc, teamWeekQuery(activeLeagueId, away, week).queryKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLeagueId, home, week, qc]);
  const board = useQuery(boardOpts);
  const game = board.data?.games.find((g) => g.home.id === home) ?? null;
  const awayId = game?.away.id ?? null;

  const navigate = useNavigate();
  const pager = useMemo(() => {
    const ids = (board.data?.games ?? []).map((g) => g.home.id);
    const index = ids.indexOf(home);
    return {
      index,
      total: ids.length,
      prevId: index > 0 ? ids[index - 1]! : null,
      nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1]! : null,
    };
  }, [board.data, home]);
  const goTo = (homeId: string) =>
    navigate({
      to: "/scores/$week/$home",
      params: { week: weekParam, home: homeId },
      replace: true,
    });

  const homeWeek = useQuery(teamWeekQuery(activeLeagueId, home, week));
  const awayWeek = useQuery(teamWeekQuery(activeLeagueId, awayId, week));
  useEffect(() => {
    if (board.data && !board.isPlaceholderData) rememberQuery(boardOpts.queryKey, board.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.data]);
  useEffect(() => {
    if (homeWeek.data) rememberQuery(["engine", "teamweek", activeLeagueId, home, week], homeWeek.data);
  }, [homeWeek.data, activeLeagueId, home, week]);
  useEffect(() => {
    if (awayWeek.data && awayId) rememberQuery(["engine", "teamweek", activeLeagueId, awayId, week], awayWeek.data);
  }, [awayWeek.data, activeLeagueId, awayId, week]);

  const homeStarters = (homeWeek.data?.slots ?? []).filter(
    (s) => s.slot !== "BN" && s.slot !== "IR",
  );
  const awayStarters = (awayWeek.data?.slots ?? []).filter(
    (s) => s.slot !== "BN" && s.slot !== "IR",
  );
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
        inPlayShare: game.away.inPlayShare,
        swing: "swing" in game.away ? game.away.swing : undefined,
      },
      {
        actual: game.home.actual,
        projected: game.home.projected,
        liveProjected: game.home.liveProjected,
        yetToPlay: game.home.yetToPlay,
        inPlay: game.home.inPlay,
        inPlayShare: game.home.inPlayShare,
        swing: "swing" in game.home ? game.home.swing : undefined,
      },
    );

  const awayName = awayWeek.data?.team?.name ?? game?.away.name ?? "Away";
  const homeName = homeWeek.data?.team?.name ?? game?.home.name ?? "Home";

  const sides = [
    { data: awayWeek.data, board: game?.away, side: "away" as const },
    { data: homeWeek.data, board: game?.home, side: "home" as const },
  ];

  if (!game && !homeWeek.data && !awayWeek.data && (board.isPending || homeWeek.isPending)) {
    return <div className="pb-4"><MatchupSkeleton fallback={<LoadingLine className="py-10 text-center text-sm text-muted-foreground">Loading the matchup…</LoadingLine>} /></div>;
  }

  return (
    <div className={`pb-4 ${premium ? "[&_[data-matchup-top]]:mb-0 [&_[data-matchup-top]]:rounded-b-none [&_[data-matchup-top]]:border-b-0 [&_[data-matchup-scores]]:rounded-t-none [&_[data-matchup-scores]]:border-t-0" : ""}`}>
      <GamePager
        index={pager.index}
        total={pager.total}
        hasPrev={pager.prevId !== null}
        hasNext={pager.nextId !== null}
        onPrev={() => pager.prevId && goTo(pager.prevId)}
        onNext={() => pager.nextId && goTo(pager.nextId)}
      >
        <section data-matchup-top className="panel mb-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2/60 px-3 py-2">
            <Link
              to="/scores"
              className="inline-flex min-h-8 items-center gap-1 text-sm text-muted-foreground"
            >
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
                <RefreshCw
                  className={`h-3.5 w-3.5 ${board.isFetching || homeWeek.isFetching || awayWeek.isFetching ? "animate-spin" : ""}`}
                />
              </button>
              {LIVE_ACTIVITIES_ENABLED && game && activeLeagueId && (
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
            <div className="px-3 py-2.5">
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

        <section data-matchup-scores className={`panel mb-3 overflow-hidden`}>
          <div className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 ${premium ? "py-3.5" : "py-2"}`}>
            {sides
              .map(({ data, board: side }, i) => {
                const right = i === 1;
                const name = data?.team?.name ?? side?.name ?? "—";
                const actual = data?.actual ?? side?.actual ?? 0;
                const proj = data?.liveProjected ?? side?.liveProjected ?? 0;
                const left = (side?.yetToPlay ?? 0) + (side?.inPlay ?? 0);
                const g = side && "games" in side ? side.games : undefined;
                const st = side && "starts" in side ? side.starts : undefined;
                const cat = side && "categories" in side ? side.categories : undefined;
                return (
                  <div key={i} className={`min-w-0 ${right ? "text-right" : ""}`}>
                    <span
                      className={`flex items-center gap-1.5 ${right ? "flex-row-reverse" : ""}`}
                    >
                      <TeamLogo
                        name={name}
                        path={data?.team?.logo_url ?? side?.logo_url ?? null}
                        size={22}
                      />
                      <span className="min-w-0 truncate text-[12px] font-semibold leading-tight">
                        {name}
                      </span>
                      {side && <ManagerLink teamId={side.id} />}
                    </span>
                    <p className={`mt-1 font-display leading-none tabular-nums ${premium ? "text-[44px]" : "text-2xl"}`}>
                      <RollingNumber value={actual.toFixed(1)} />
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                      Proj {proj.toFixed(1)} · {g ? `${g.left} of ${g.played + g.left} games left` : left > 0 ? `${left} left` : "done"}
                    </p>
                    {g?.cap != null ? <p className="truncate text-[10px] text-muted-foreground">{g.played + g.left}/{g.cap} cap{g.capped ? ` · ${g.capped} over` : ""}</p> : null}
                    {st?.cap != null ? <p className="truncate text-[10px] text-muted-foreground">Starts {st.used + st.planned}/{st.cap}{st.over ? ` · ${st.over} over` : ""}</p> : null}
                    {cat ? <p className="mt-0.5 truncate text-[12px] font-bold tabular-nums">Cats {cat.wins}-{cat.losses}{cat.ties ? `-${cat.ties}` : ""}</p> : null}
                  </div>
                );
              })
              .flatMap((node, i) =>
                i === 0
                  ? [
                      node,
                      <span
                        key="vs"
                        className="text-[10px] font-bold uppercase text-muted-foreground"
                      >
                        vs
                      </span>,
                    ]
                  : [node],
              )}
          </div>
        </section>

        {game && "categories" in game.away && game.away.categories ? (
          <CategoryBoard away={game.away.categories} awayName={awayName} homeName={homeName} />
        ) : null}
        {game && "days" in game.away && game.away.days && "days" in game.home && game.home.days ? (
          <WeekByDay away={game.away.days} home={game.home.days} awayName={awayName} homeName={homeName} />
        ) : null}
        <MatchupSection title="Starters" away={awayStarters} home={homeStarters} premium={premium} />
        <div className="mt-2">
          <MatchupSection title="Bench & IR" away={awayBench} home={homeBench} bench premium={premium} />
        </div>
        <SeriesRecord leagueId={activeLeagueId} homeId={home} awayId={awayId} />
        {/* The series line above already covers the record and streak. */}
        <div className="mt-3"><StorylinesCard leagueId={activeLeagueId} week={week} home={home} skip={["series", "streak"]} /></div>
        <MatchupTalk leagueId={activeLeagueId} week={week} homeTeamId={home} />
      </GamePager>
    </div>
  );
}

type DayTotal = { day: string; points: number; projected: number; games: number };
type CategorySideView = { wins: number; losses: number; ties: number; results: { key: string; label: string; mine: string; theirs: string; winner: "mine" | "theirs" | "tie" }[] };

/** Categories leagues: each category this week, leader in bold (away team on the left, like the header). */
function CategoryBoard({ away, awayName, homeName }: { away: CategorySideView; awayName: string; homeName: string }) {
  return (
    <section className="panel mb-3 overflow-hidden">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Categories</h3>
        <span className="text-[11px] font-bold tabular-nums">{away.wins}-{away.losses}{away.ties ? `-${away.ties}` : ""}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] gap-y-0.5 px-3 py-2 text-[12px] tabular-nums">
        <span className="truncate text-[10px] font-semibold text-muted-foreground">{awayName}</span>
        <span />
        <span className="truncate text-right text-[10px] font-semibold text-muted-foreground">{homeName}</span>
        {away.results.map((r) => (
          <div key={r.key} className="contents">
            <span className={r.winner === "mine" ? "font-bold text-foreground" : "text-muted-foreground"}>{r.mine}</span>
            <span className="px-3 text-center text-[10px] font-semibold uppercase text-muted-foreground">{r.label}</span>
            <span className={`text-right ${r.winner === "theirs" ? "font-bold text-foreground" : "text-muted-foreground"}`}>{r.theirs}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Basketball week planner: each day's points (or projection) and games for both teams. */
function WeekByDay({ away, home, awayName, homeName }: { away: DayTotal[]; home: DayTotal[]; awayName: string; homeName: string }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const cell = (d: DayTotal | undefined, mine: DayTotal | undefined) => {
    if (!d) return <span className="text-muted-foreground">—</span>;
    const done = d.day < today;
    const v = done ? d.points : d.points + d.projected;
    const other = mine ? (mine.day < today ? mine.points : mine.points + mine.projected) : 0;
    return (
      <span className="flex flex-col items-center leading-tight">
        <span className={`tabular-nums ${!done ? "text-muted-foreground" : v > other ? "font-semibold text-foreground" : ""}`}>{v.toFixed(0)}<span className="ml-0.5 text-[9px] text-muted-foreground">{done ? "" : "p"}</span></span>
        <span className="text-[9px] text-muted-foreground">{d.games}g</span>
      </span>
    );
  };
  const games = (list: DayTotal[], day: string) => list.find((x) => x.day === day);
  return (
    <section className="panel mb-3 overflow-hidden">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Week by day</h3>
        <span className="text-[9px] text-muted-foreground">p = projected</span>
      </div>
      <div className="grid grid-cols-[3.2rem_repeat(7,minmax(0,1fr))] gap-y-1 px-2 py-2 text-center text-[11px]">
        <span />
        {home.map((d) => <span key={d.day} className={`text-[9px] uppercase ${d.day === today ? "font-bold text-primary" : "text-muted-foreground"}`}>{new Date(`${d.day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" })}</span>)}
        <span className="truncate text-left text-[10px] font-semibold">{awayName}</span>
        {home.map((d) => <span key={d.day}>{cell(games(away, d.day), games(home, d.day))}</span>)}
        <span className="truncate text-left text-[10px] font-semibold">{homeName}</span>
        {home.map((d) => <span key={d.day}>{cell(games(home, d.day), games(away, d.day))}</span>)}
      </div>
    </section>
  );
}

type Entry = { slotId: string; slot: string; index: number; player: PlayerRow | null } | undefined;

function MatchupSection({
  title,
  away,
  home,
  bench = false,
  premium = false,
}: {
  title: string;
  away: Entry[];
  home: Entry[];
  bench?: boolean;
  premium?: boolean;
}) {
  const count = Math.max(away.length, home.length);
  return (
    <section className="panel overflow-hidden">
      {premium ? (
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{title}</span>
          {!bench ? <span className="text-[10.5px] text-muted-foreground">Tap a player for the points breakdown</span> : null}
        </div>
      ) : (
      <div className="border-b border-border bg-surface-2 px-2 py-1 text-center text-[10px] font-bold uppercase tracking-widest text-primary">
        {title}
      </div>
      )}
      {Array.from({ length: count }, (_, i) => {
        const left = away[i];
        const right = home[i];
        const slot = right?.slot ?? left?.slot ?? (bench ? "BN" : "—");
        return (
          <div
            key={`${left?.slotId ?? "a"}-${right?.slotId ?? "h"}-${i}`}
            className="grid h-12 grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center gap-1 border-b border-border/50 px-1.5 last:border-0 odd:bg-surface-2/25"
          >
            <PlayerCell entry={left} align="left" />
            <span className={premium ? "mx-auto rounded-md border border-primary/35 bg-primary/10 px-1 py-0.5 text-center text-[9px] font-bold uppercase leading-none text-primary" : "text-center text-[9px] font-bold uppercase text-muted-foreground"}>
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
  const premium = useDesignMode() === "premium";
  const p = entry?.player ?? null;
  const openPlayer = useOpenPlayer();
  const right = align === "right";
  return (
    <button
      type="button"
      disabled={!p}
      onClick={() => p && openPlayer(p.id)}
      className={`flex h-11 w-full min-w-0 items-center gap-1.5 rounded-md border border-transparent px-0.5 transition-colors ${liveRowTone(p)} ${right ? "flex-row-reverse text-right" : "text-left"}`}
    >
      <PlayerAvatar
        playerId={p?.id}
        headshot={p?.headshot}
        name={p?.name ?? "Empty"}
        position={p?.position}
        proTeam={p?.nflTeam}
        size={26}
      />
      <span className="min-w-0 flex-1 leading-tight [&_*]:text-[9px]! [&_*]:leading-tight!">
        <span className="block truncate text-[11px]! font-semibold">{p?.name ?? "Empty"}</span>
        {p ? <LivePlayerMeta player={p} align={align} /> : null}
      </span>
      {p && (
        <span className="flex shrink-0 flex-col items-end leading-tight tabular-nums">
          <strong className={premium ? "font-display text-[16px] font-normal leading-none text-foreground" : "text-[13px] text-foreground"}>
            {p.breakdown && (p.points !== 0 || p.gameStatus === "in" || p.gameStatus === "post") ? <PointsBreakdownButton player={p} /> : p.points.toFixed(1)}
          </strong>
          <span className="flex items-center gap-0.5 text-[9px] text-muted-foreground">
            {notPlayingLabel(p) ? (
              <span className="font-bold uppercase text-destructive">{notPlayingLabel(p)}</span>
            ) : (
              <>
                {p.matchupDetail && (
                  <span className="origin-right scale-75">
                    <MatchupGradeChip detail={p.matchupDetail} />
                  </span>
                )}
                P {p.liveProjected.toFixed(1)}
              </>
            )}
          </span>
        </span>
      )}
    </button>
  );
}
