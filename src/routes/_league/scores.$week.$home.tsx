import { useTapTiming } from "@/lib/perf-client";
import { weekName } from "@/lib/week-label";
import { useManualSpin } from "@/components/league/live-status-bar";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PlayoffMatchBanner } from "@/components/league/playoff-mode";
import { PlayoffLeagueMatchBanner } from "@/components/league/playoff-bracket";
import { PointsBreakdownButton, notPlayingLabel } from "@/components/league/points-breakdown";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, memo, Suspense, useEffect, useMemo, useState } from "react";
import { rememberQuery, seedQuery } from "@/lib/matchup-cache";
import { savedMyTeamId, storedActiveLeagueId } from "@/lib/my-team-cache";
import { ChevronLeft, ChevronRight, LineChart, RefreshCw, Share2 } from "lucide-react";
import { ShareButton } from "@/components/chat/share-button";
import { toast } from "sonner";

import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { FinalTag, LivePlayerMeta, isDone, liveRowTone } from "@/components/league/live-player-meta";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, matchupOpponentQuery, scoreboardQuery, standingsQuery, teamWeekQuery } from "@/lib/engine-queries";
import type { PlayerRow } from "@/lib/lineup.server";
import { useOpenPlayer } from "@/lib/player-sheet";
import { TeamLogo } from "@/components/league/identity";
import { WinBar } from "@/components/league/win-bar";
import { PickRaceDuel } from "@/components/league/pick-race-duel";
import { MedianLine } from "@/components/league/median-line";
import { WinNeedStrip } from "@/components/league/win-need-strip";
import { winChance } from "@/lib/win-probability";
// The chart library only loads when someone opens the win history.
const WinHistorySheet = lazy(() => import("@/components/league/win-history-sheet").then((m) => ({ default: m.WinHistorySheet })));
import { LiveActivityButton } from "@/components/live/live-activity-button";
import { LIVE_ACTIVITIES_ENABLED } from "@/lib/live-activity-contract";
import { GamePager } from "@/components/live/game-pager";
import { ManagerLink, ManagerTag } from "@/components/account/manager-link";
import { MatchupTalk } from "@/components/league/matchup-talk";
import { SeriesRecord } from "@/components/league/series-record";
import { SeasonImplicationsCard } from "@/components/league/season-implications";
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
    // The opponent comes from a tiny lookup, so the other side starts loading right
    // away instead of waiting on the whole-league scoreboard.
    void qc.fetchQuery(matchupOpponentQuery(leagueId, params.home, week)).then((o) => {
      if (o?.opponentId) {
        seedQuery(qc, teamWeekQuery(leagueId, o.opponentId, week).queryKey);
        void qc.prefetchQuery(teamWeekQuery(leagueId, o.opponentId, week));
      }
    }).catch(() => {});
    void qc.prefetchQuery(boardOpts);
  },
  component: MatchupDetail,
});

// Short labels: the slot bubble is a fixed small circle ("SUPERFLEX" spilled out of it).
const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BN", IR: "IR", SUPERFLEX: "SF", OP: "OP", FLEX: "FLX", WRRB: "W/R", RBWR: "W/R", WRTE: "W/T", UTIL: "UT" };

function MatchupDetail() {
  const premium = useDesignMode() === "premium";
  const { week: weekParam, home } = Route.useParams();
  const week = Number(weekParam);
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const [historyOpen, setHistoryOpen] = useState(false);
  // Compact matchup (Nov 24, 2026; everyone, every sport, after Cory's preview): one short
  // header and tighter rows so every starter fits on the first screen.
  const compact = true;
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
  const opponent = useQuery(matchupOpponentQuery(activeLeagueId, home, week));
  const awayId = game?.away.id ?? opponent.data?.opponentId ?? null;

  const navigate = useNavigate();
  // Your own matchup is always first in the list (Dec 12, 2026, Cory), the same order the Scores
  // screen uses: yours, then the rest as the league has them.
  const mineForOrder = useQuery(leagueBundleQuery(activeLeagueId)).data?.myTeamId ?? savedMyTeamId(activeLeagueId);
  const pager = useMemo(() => {
    const games = board.data?.games ?? [];
    const own = mineForOrder ? games.find((g) => g.home.id === mineForOrder || g.away.id === mineForOrder) : undefined;
    const ids = (own ? [own, ...games.filter((g) => g !== own)] : games).map((g) => g.home.id);
    const index = ids.indexOf(home);
    return {
      index,
      total: ids.length,
      prevId: index > 0 ? ids[index - 1]! : null,
      nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1]! : null,
    };
  }, [board.data, home, mineForOrder]);
  const goTo = (homeId: string) =>
    navigate({
      to: "/scores/$week/$home",
      params: { week: weekParam, home: homeId },
      replace: true,
    });

  // Keep the matchups either side loaded (and current while games are on), so moving
  // between them shows up-to-date numbers at once instead of the last-seen copy.
  const neighborTeams = useMemo(() => {
    const games = board.data?.games ?? [];
    return [pager.prevId, pager.nextId]
      .flatMap((id) => {
        const g = id ? games.find((x) => x.home.id === id) : undefined;
        return g ? [g.home.id, g.away.id] : [];
      })
      .join(",");
  }, [board.data, pager.prevId, pager.nextId]);
  const gamesOn = Boolean(board.data?.live);
  useEffect(() => {
    if (!activeLeagueId || !week || !neighborTeams) return;
    const warm = () => {
      if (document.visibilityState !== "visible") return;
      for (const teamId of neighborTeams.split(",")) void qc.prefetchQuery(teamWeekQuery(activeLeagueId, teamId, week));
    };
    warm();
    if (!gamesOn) return;
    const timer = window.setInterval(warm, 12_000);
    return () => window.clearInterval(timer);
  }, [activeLeagueId, week, neighborTeams, gamesOn, qc]);

  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  // Each team's record and place, shown small under its name (Dec 11, 2026, Cory).
  const standingsQ = useQuery(standingsQuery(activeLeagueId));
  const recordOf = useMemo(() => {
    const rows = ((standingsQ.data as { standings?: { id: string; wins: number; losses: number; ties: number; roto?: unknown }[] } | undefined)?.standings ?? []);
    const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
    return new Map(rows.filter((r) => !r.roto && r.wins + r.losses + r.ties > 0).map((r) => [r.id, `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""} · ${ord(rows.indexOf(r) + 1)}`]));
  }, [standingsQ.data]);
  // Until the league info loads, use your team as saved on this device, so your side
  // starts on the left instead of flipping over once it arrives.
  const savedMine = useMemo(() => savedMyTeamId(activeLeagueId), [activeLeagueId]);
  const myTeamId = bundle.data ? (bundle.data.myTeamId ?? null) : savedMine;
  // Your team is always on the left (and "mine" on the win bar); otherwise away/home as before.
  const homeLeft = myTeamId !== null && myTeamId === home;
  const homeWeek = useQuery(teamWeekQuery(activeLeagueId, home, week));
  const awayWeek = useQuery(teamWeekQuery(activeLeagueId, awayId, week));
  // Stopwatch: tap → both sides showing numbers fetched after the tap (Site Admin → Health → Speed).
  useTapTiming(
    "matchup",
    homeWeek.dataUpdatedAt && (awayWeek.dataUpdatedAt || !awayId) && !homeWeek.isPlaceholderData && !awayWeek.isPlaceholderData
      ? Math.min(homeWeek.dataUpdatedAt, awayId ? awayWeek.dataUpdatedAt : Infinity)
      : undefined,
    activeLeagueId,
  );
  // The icon spins for a tap, not for the automatic re-checks every few seconds.
  // ...and keeps spinning while the server is still building newer numbers (a "refreshing" copy came back).
  const building = [board.data, homeWeek.data, awayWeek.data].some((d) => Boolean((d as { refreshing?: boolean } | undefined)?.refreshing));
  const [spin, startSpin] = useManualSpin(board.isFetching || homeWeek.isFetching || awayWeek.isFetching || building);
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

  // Never show empty lineups while they load (Dec 18, 2026, Cory: playoff matchups "don't load" — the score came
  // from the board while both rosters were still on their way, so the screen looked broken).
  const lineupsLoading = (!homeWeek.data && !homeWeek.isError) || (Boolean(awayId) && !awayWeek.data && !awayWeek.isError);
  const lineupsFailed = (!homeWeek.data && homeWeek.isError) || (Boolean(awayId) && !awayWeek.data && awayWeek.isError);
  const homeStarters = (homeWeek.data?.slots ?? []).filter(
    (s) => s.slot !== "BN" && s.slot !== "IR",
  );
  const awayStarters = (awayWeek.data?.slots ?? []).filter(
    (s) => s.slot !== "BN" && s.slot !== "IR",
  );
  const homeBench = (homeWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");
  const awayBench = (awayWeek.data?.slots ?? []).filter((s) => s.slot === "BN" || s.slot === "IR");

  const asWin = (side: NonNullable<typeof game>["home"]) => ({
    actual: side.actual,
    projected: side.projected,
    liveProjected: side.liveProjected,
    yetToPlay: side.yetToPlay,
    inPlay: side.inPlay,
    inPlayShare: side.inPlayShare,
    swing: "swing" in side ? side.swing : undefined,
    ...("categoryWinPct" in side && typeof side.categoryWinPct === "number" ? { categoryWinPct: side.categoryWinPct } : {}),
  });
  const chance = game && (homeLeft ? winChance(asWin(game.home), asWin(game.away)) : winChance(asWin(game.away), asWin(game.home)));

  const awayName = awayWeek.data?.team?.name ?? game?.away.name ?? "Away";
  const homeName = homeWeek.data?.team?.name ?? game?.home.name ?? "Home";
  const leftName = homeLeft ? homeName : awayName;
  const rightName = homeLeft ? awayName : homeName;

  const awayEntry = { data: awayWeek.data, board: game?.away, side: "away" as const };
  const homeEntry = { data: homeWeek.data, board: game?.home, side: "home" as const };
  const sides = homeLeft ? [homeEntry, awayEntry] : [awayEntry, homeEntry];
  const [leftStarters, rightStarters] = homeLeft ? [homeStarters, awayStarters] : [awayStarters, homeStarters];
  const [leftBench, rightBench] = homeLeft ? [homeBench, awayBench] : [awayBench, homeBench];
  const playing = (list: typeof homeStarters) => {
    let live = 0, left = 0, done = 0;
    for (const s of list) {
      const p = s.player;
      if (!p) continue;
      if (p.gameStatus === "in") live++;
      else if (p.gameStatus === "pre") left++;
      else done++;
    }
    return { live, left, done };
  };
  // "What you need to win" is football-only for now (daily sports next).
  const isFootball = (activeLeague?.sport ?? "nfl") === "nfl" && !activeLeague?.isPlayoff;
  const leftPlay = playing(leftStarters);
  const rightPlay = playing(rightStarters);

  if (!game && !homeWeek.data && !awayWeek.data && (board.isPending || homeWeek.isPending)) {
    return <div className="pb-4"><MatchupSkeleton fallback={<LoadingLine className="py-10 text-center text-sm text-muted-foreground">Loading the matchup…</LoadingLine>} /></div>;
  }

  const actions = (
            <span className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  startSpin();
                  board.refetch();
                  homeWeek.refetch();
                  awayWeek.refetch();
                }}
                aria-label="Refresh scores"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${spin ? "animate-spin text-primary" : ""}`}
                />
              </button>
              {game && (
                <button
                  type="button"
                  aria-label="Share this matchup"
                  onClick={() => {
                    const [l, r] = sides;
                    const ls = l?.data?.actual ?? l?.board?.actual ?? 0;
                    const rs = r?.data?.actual ?? r?.board?.actual ?? 0;
                    const final = leftPlay.live + leftPlay.left + rightPlay.live + rightPlay.left === 0;
                    const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
                    void import("@/lib/finale-card").then((m) => m.shareFinaleCard({
                      kicker: `${weekName(week)} · ${activeLeague?.name ?? "Fantasy"}`,
                      title: `${leftName} vs ${rightName}`,
                      big: `${f1(ls)}–${f1(rs)}`,
                      bigLabel: final ? (ls > rs ? `${leftName} wins` : rs > ls ? `${rightName} wins` : "Tie game") : `Live · ${leftPlay.live + rightPlay.live} playing, ${leftPlay.left + rightPlay.left} to go`,
                      sub: activeLeague?.name,
                    }, `matchup-week-${week}.png`)).catch(() => toast.error("Couldn't make that image."));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
              )}
              {game && (
                <ShareButton
                  size="sm"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground"
                  share={() => {
                    const [l, r] = sides;
                    const ls = l?.data?.actual ?? l?.board?.actual ?? 0;
                    const rs = r?.data?.actual ?? r?.board?.actual ?? 0;
                    const final = leftPlay.live + leftPlay.left + rightPlay.live + rightPlay.left === 0;
                    const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
                    const top = leftStarters
                      .flatMap((sl) => (sl.player ? [sl.player] : []))
                      .sort((a, b) => b.points - a.points)
                      .slice(0, 4);
                    const bench = leftBench.reduce((sum, sl) => sum + (sl.player?.points ?? 0), 0);
                    const proj = (side: typeof l) => side?.data?.liveProjected ?? side?.board?.liveProjected ?? null;
                    const lp = proj(l);
                    const rp = proj(r);
                    return {
                      kind: "matchup",
                      path: `/scores/${weekParam}/${home}`,
                      leagueId: activeLeagueId,
                      kicker: `${weekName(week)} · ${activeLeague?.name ?? "Fantasy"}`,
                      title: `${leftName} ${f1(ls)}, ${rightName} ${f1(rs)}`,
                      sides: [
                        { name: leftName, score: f1(ls), sub: final ? null : lp != null ? `Proj ${f1(lp)}` : null, win: final && ls > rs },
                        { name: rightName, score: f1(rs), sub: final ? null : rp != null ? `Proj ${f1(rp)}` : null, win: final && rs > ls },
                      ],
                      badge: final ? "Final" : `${leftPlay.live + rightPlay.live} playing`,
                      subtitle: final ? null : `${leftPlay.left + rightPlay.left} players still to go`,
                      stats: [
                        ...(chance && !final ? [{ label: "Win odds", value: `${Math.round(chance.mine)}%` }] : []),
                        ...(bench > 0 ? [{ label: "Bench pts", value: f1(bench) }] : []),
                      ],
                      rows: top.map((pl) => ({ label: pl.name, sub: [pl.position, pl.nflTeam].filter(Boolean).join(" · ") || null, image: pl.headshot || null, value: f1(pl.points) })),
                    };
                  }}
                />
              )}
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
  );
  const historySheet = historyOpen ? (
    <Suspense fallback={null}>
      <WinHistorySheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        leagueId={activeLeagueId}
        week={week}
        homeTeamId={home}
        mineIsHome={homeLeft}
        mineLabel={leftName}
        themLabel={rightName}
        note={chance ? `${chance.note}${chance.decided ? "" : ` Projected to finish ${chance.margin >= 0 ? "+" : ""}${chance.margin.toFixed(1)}.`}` : undefined}
      />
    </Suspense>
  ) : null;

  return (
    <div className={`pb-4 ${premium ? "[&_[data-matchup-top]]:mb-0 [&_[data-matchup-top]]:rounded-b-none [&_[data-matchup-top]]:border-b-0 [&_[data-matchup-scores]]:rounded-t-none [&_[data-matchup-scores]]:border-t-0" : ""}`}>
      {activeLeague?.isPlayoff ? (
        <PlayoffLeagueMatchBanner leagueId={activeLeagueId} week={week} homeId={home} />
      ) : (
        <PlayoffMatchBanner leagueId={activeLeagueId} week={week} homeId={home} myTeamId={myTeamId} />
      )}
      <PickRaceDuel leagueId={activeLeagueId} week={week} homeId={home} awayId={awayId} />
      {!activeLeague?.isPlayoff ? <MedianLine leagueId={activeLeagueId} week={week} homeId={home} awayId={awayId} /> : null}
      <GamePager
        index={pager.index}
        total={pager.total}
        hasPrev={pager.prevId !== null}
        hasNext={pager.nextId !== null}
        onPrev={() => pager.prevId && goTo(pager.prevId)}
        onNext={() => pager.nextId && goTo(pager.nextId)}
        hideBar={compact}
      >
        {compact ? (
        <section className="panel mb-2 overflow-hidden">
          <div className="flex items-center gap-0.5 px-1 pt-1 [&_button]:h-7 [&_button]:w-7">
            <button type="button" aria-label="Previous matchup" disabled={!pager.prevId} onClick={() => pager.prevId && goTo(pager.prevId)} className="flex shrink-0 items-center justify-center text-muted-foreground disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
            <Link to="/scores" className="min-w-0 flex-1 truncate px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Scoreboard{pager.total > 1 && pager.index >= 0 ? ` · ${pager.index + 1} of ${pager.total}` : ""}
            </Link>
            {actions}
            <button type="button" aria-label="Next matchup" disabled={!pager.nextId} onClick={() => pager.nextId && goTo(pager.nextId)} className="flex shrink-0 items-center justify-center text-muted-foreground disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
          </div>
          {(() => {
            const info = sides.map(({ data, board: side }) => ({
              side,
              name: data?.team?.name ?? side?.name ?? "—",
              logo: data?.team?.logo_url ?? side?.logo_url ?? null,
              actual: data?.actual ?? side?.actual ?? 0,
              proj: data?.liveProjected ?? side?.liveProjected ?? 0,
              left: (side?.yetToPlay ?? 0) + (side?.inPlay ?? 0),
              g: side && "games" in side ? side.games : undefined,
              st: side && "starts" in side ? side.starts : undefined,
              cat: side && "categories" in side ? side.categories : undefined,
            }));
            const [l, r] = info;
            const nameCell = (x: typeof l, right: boolean) => x ? (
              <span className={`flex min-w-0 items-center gap-1 ${right ? "flex-row-reverse" : ""}`}>
                <TeamLogo name={x.name} path={x.logo} size={18} />
                <span className="min-w-0 truncate text-[12px] font-semibold leading-tight">{x.name}</span>
              </span>
            ) : <span />;
            const subCell = (x: typeof l, play: typeof leftPlay, right: boolean) => x ? (
              <div className={`min-w-0 text-[10px] leading-tight text-muted-foreground ${right ? "text-right" : ""}`}>
                {/* Record and place (Dec 12, 2026: the first version only went on the older header, which this screen no longer shows). */}
                {x.side && recordOf.get(x.side.id) ? <p className="mb-0.5 truncate text-[11px] font-semibold tabular-nums text-foreground/80">{recordOf.get(x.side.id)}</p> : null}
                <p className={`flex min-w-0 items-center gap-1 ${right ? "flex-row-reverse" : ""}`}>
                  {x.side ? <ManagerTag teamId={x.side.id} className="!inline max-w-[45%] shrink !text-[10px]" /> : null}
                  <span className="min-w-0 truncate">
                    {play.live ? <span className="font-semibold text-success">{play.live} playing · </span> : null}
                    Proj {x.proj.toFixed(1)} · {x.g ? `${x.g.left} of ${x.g.played + x.g.left} games left` : x.left > 0 ? `${x.left} left` : "done"}
                  </span>
                </p>
                {x.g?.cap != null ? <p className="truncate">{x.g.played + x.g.left}/{x.g.cap} cap{x.g.capped ? ` · ${x.g.capped} over` : ""}</p> : null}
                {x.st?.cap != null ? <p className="truncate">Starts {x.st.used + x.st.planned}/{x.st.cap}{x.st.over ? ` · ${x.st.over} over` : ""}</p> : null}
                {x.cat ? <p className="truncate text-[11px] font-bold tabular-nums text-foreground">Cats {x.cat.wins}-{x.cat.losses}{x.cat.ties ? `-${x.cat.ties}` : ""}</p> : null}
              </div>
            ) : <span />;
            return (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2.5">
                  {nameCell(l, false)}
                  <p className="flex items-baseline gap-1.5 font-display text-[26px] leading-none tabular-nums">
                    <RollingNumber value={(l?.actual ?? 0).toFixed(1)} />
                    <span className="font-sans text-[9px] font-bold uppercase text-muted-foreground">vs</span>
                    <RollingNumber value={(r?.actual ?? 0).toFixed(1)} />
                  </p>
                  {nameCell(r, true)}
                </div>
                <div className="grid grid-cols-2 gap-3 px-2.5 pt-0.5">
                  {subCell(l, leftPlay, false)}
                  {subCell(r, rightPlay, true)}
                </div>
              </>
            );
          })()}
          {chance ? (
            <div className="px-2.5 pb-1.5 pt-1">
              <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Win chance. See how this matchup has moved" className="flex w-full items-center gap-2 text-[11px] font-bold tabular-nums">
                <span className="text-primary">{chance.mine}%</span>
                <span className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span className="h-full rounded-l-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${chance.mine}%` }} />
                  <span className="h-full flex-1 bg-muted-foreground/30" />
                </span>
                <LineChart className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                <span className="text-muted-foreground">{chance.theirs}%</span>
              </button>
              {isFootball && activeLeagueId && (
                <WinNeedStrip
                  leagueId={activeLeagueId}
                  week={week}
                  left={leftStarters}
                  right={rightStarters}
                  leftName={leftName}
                  rightName={rightName}
                  leftIsMine={myTeamId !== null && myTeamId === (homeLeft ? home : awayId)}
                  rightIsMine={myTeamId !== null && myTeamId === (homeLeft ? awayId : home)}
                />
              )}
              {historySheet}
            </div>
          ) : null}
        </section>
        ) : (<>
        <section data-matchup-top className="panel mb-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2/60 px-3 py-2">
            <Link
              to="/scores"
              className="inline-flex min-h-8 items-center gap-1 text-sm text-muted-foreground"
            >
              <ChevronLeft className="h-4 w-4" /> Scoreboard
            </Link>
            {actions}
          </div>

          {chance && (
            <div className="px-3 py-2.5">
              <WinBar
                chance={chance}
                mineLabel={leftName}
                themLabel={rightName}
                onOpenHistory={() => setHistoryOpen(true)}
              />
              {isFootball && activeLeagueId && (
                <WinNeedStrip
                  leagueId={activeLeagueId}
                  week={week}
                  left={leftStarters}
                  right={rightStarters}
                  leftName={leftName}
                  rightName={rightName}
                  leftIsMine={myTeamId !== null && myTeamId === (homeLeft ? home : awayId)}
                  rightIsMine={myTeamId !== null && myTeamId === (homeLeft ? awayId : home)}
                />
              )}
              {historySheet}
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
                    {side && <ManagerTag teamId={side.id} className={`mt-0.5 ${right ? "text-right" : ""}`} />}
                    {side && recordOf.get(side.id) ? <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">{recordOf.get(side.id)}</p> : null}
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

        {(leftPlay.live + leftPlay.left + rightPlay.live + rightPlay.left) > 0 && (
          <div className="panel mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-1.5 text-[10px] font-semibold text-muted-foreground">
            <span className="truncate">{leftPlay.live ? <span className="text-success">{leftPlay.live} playing</span> : null}{leftPlay.live && leftPlay.left ? " · " : ""}{leftPlay.left ? `${leftPlay.left} to play` : leftPlay.live ? "" : "All done"}</span>
            <span className="uppercase tracking-wider">Starters</span>
            <span className="truncate text-right">{rightPlay.live ? <span className="text-success">{rightPlay.live} playing</span> : null}{rightPlay.live && rightPlay.left ? " · " : ""}{rightPlay.left ? `${rightPlay.left} to play` : rightPlay.live ? "" : "All done"}</span>
          </div>
        )}
        </>)}
        {game && "categories" in game.away && game.away.categories ? (
          <CategoryBoard away={game.away.categories} awayName={awayName} homeName={homeName} />
        ) : null}
        {game && "days" in game.away && game.away.days && "days" in game.home && game.home.days ? (
          <WeekByDay away={game.away.days} home={game.home.days} awayName={awayName} homeName={homeName} />
        ) : null}
        {lineupsLoading ? (
          <section className="panel overflow-hidden">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="grid h-10 grid-cols-[minmax(0,1fr)_2.4rem_minmax(0,1fr)] items-center gap-1 border-b border-border/50 px-1.5 last:border-0">
                <span className="h-3 w-3/4 animate-pulse rounded bg-surface-2" />
                <span className="mx-auto h-3 w-6 animate-pulse rounded bg-surface-2" />
                <span className="ml-auto h-3 w-3/4 animate-pulse rounded bg-surface-2" />
              </div>
            ))}
            <LoadingLine className="py-2 text-center text-[11px] text-muted-foreground">Loading lineups…</LoadingLine>
          </section>
        ) : lineupsFailed ? (
          <section className="panel p-4 text-center text-sm">
            <p className="text-muted-foreground">The lineups didn't load.</p>
            <button type="button" onClick={() => { void homeWeek.refetch(); void awayWeek.refetch(); }} className="mt-2 min-h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary">Try again</button>
          </section>
        ) : (
          <>
            <MatchupSection title="Starters" away={leftStarters} home={rightStarters} premium={premium} showGap compact={compact} />
            <div className="mt-2">
              <MatchupSection title="Bench & IR" away={leftBench} home={rightBench} bench premium={premium} compact={compact} />
            </div>
          </>
        )}
        <div className="mt-3"><SeasonImplicationsCard leagueId={activeLeague?.isKnockout ? null : activeLeagueId} week={week} homeId={home} awayId={awayId} myTeamId={myTeamId} homeLeft={homeLeft} /></div>
        <SeriesRecord leagueId={activeLeagueId} homeId={home} awayId={awayId} />
        {/* The series line above already covers the record and streak. */}
        <div className="mt-3"><StorylinesCard leagueId={activeLeagueId} week={week} home={home} skip={["series", "streak"]} /></div>
        <div id="talk" className="scroll-mt-4">
          <MatchupTalk leagueId={activeLeagueId} week={week} homeTeamId={home} />
        </div>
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
  showGap = false,
  compact = false,
}: {
  /** Preview: no title bar on starters, shorter rows. */
  compact?: boolean;
  title: string;
  away: Entry[];
  home: Entry[];
  bench?: boolean;
  premium?: boolean;
  /** Point gap per slot under the slot label (starters only). */
  showGap?: boolean;
}) {
  const count = Math.max(away.length, home.length);
  return (
    <section className="panel overflow-hidden">
      {compact && !bench ? null : premium ? (
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{title}</span>
          {!bench ? <span className="text-[10.5px] text-muted-foreground">Tap a score for the breakdown</span> : null}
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
        const lp = left?.player?.points ?? 0;
        const rp = right?.player?.points ?? 0;
        const gap = Math.round((lp - rp) * 10) / 10;
        const scored = showGap && (left?.player || right?.player) && (lp !== 0 || rp !== 0);
        return (
          <div
            key={`${left?.slotId ?? "a"}-${right?.slotId ?? "h"}-${i}`}
            className={`grid ${compact ? "h-10" : "h-12"} grid-cols-[minmax(0,1fr)_2.4rem_minmax(0,1fr)] items-center gap-1 border-b border-border/50 px-1.5 last:border-0 odd:bg-surface-2/25`}
          >
            <PlayerCell entry={left} align="left" compact={compact} />
            <span className="flex flex-col items-center gap-0.5">
              <span className={premium ? "mx-auto rounded-md border border-primary/35 bg-primary/10 px-1 py-0.5 text-center text-[9px] font-bold uppercase leading-none text-primary" : "text-center text-[9px] font-bold uppercase text-muted-foreground"}>
                {SLOT_LABEL[slot] ?? slot}
              </span>
              {scored ? (
                <span className={`text-[9px] font-bold tabular-nums leading-none ${gap > 0 ? "text-success" : gap < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                  {gap > 0 ? "◂" : gap < 0 ? "" : ""}{Math.abs(gap).toFixed(1)}{gap < 0 ? "▸" : ""}
                </span>
              ) : null}
            </span>
            <PlayerCell entry={right} align="right" compact={compact} />
          </div>
        );
      })}
    </section>
  );
}

/*
 * memo: during games this screen re-reads every few seconds. A slot whose numbers did not change
 * keeps the very same object (the data layer shares unchanged parts), so its cell is skipped and
 * only the players who actually scored redraw.
 */
const PlayerCell = memo(function PlayerCell({ entry, align, compact = false }: { entry: Entry; align: "left" | "right"; compact?: boolean }) {
  const premium = useDesignMode() === "premium";
  const p = entry?.player ?? null;
  const openPlayer = useOpenPlayer();
  const right = align === "right";
  return (
    <button
      type="button"
      disabled={!p}
      onClick={() => p && openPlayer(p.id)}
      className={`flex ${compact ? "h-9" : "h-11"} w-full min-w-0 items-center gap-1.5 rounded-md border border-transparent px-0.5 transition-colors ${liveRowTone(p)} ${right ? "flex-row-reverse text-right" : "text-left"}`}
    >
      <PlayerAvatar
        playerId={p?.id}
        headshot={p?.headshot}
        name={p?.name ?? "Empty"}
        position={p?.position}
        proTeam={p?.nflTeam}
        size={compact ? 24 : 26}
      />
      <span className="min-w-0 flex-1 leading-tight [&_*]:text-[9px]! [&_*]:leading-tight!">
        <span className="block truncate text-[11px]! font-semibold">{p?.name ?? "Empty"}</span>
        {p ? <LivePlayerMeta player={p} align={align} /> : null}
      </span>
      {p && (
        <span className="flex shrink-0 flex-col items-end leading-tight tabular-nums">
          <strong className={premium ? `font-display ${compact ? "text-[15px]" : "text-[16px]"} font-normal leading-none text-foreground` : "text-[13px] text-foreground"}>
            {p.breakdown && (p.points !== 0 || p.gameStatus === "in" || p.gameStatus === "post") ? <PointsBreakdownButton player={p} /> : p.points.toFixed(1)}
          </strong>
          <span className="flex items-center gap-0.5 text-[9px] text-muted-foreground">
            {notPlayingLabel(p) ? (
              <span className="font-bold uppercase text-destructive">{notPlayingLabel(p)}</span>
            ) : isDone(p) ? (
              <FinalTag />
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
});
