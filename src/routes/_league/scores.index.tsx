import { ShortcutChips } from "@/components/league/league-pulse";
import { useTapTiming } from "@/lib/perf-client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { rememberQuery, seedQuery } from "@/lib/matchup-cache";
import { savedMyTeamId, storedActiveLeagueId } from "@/lib/my-team-cache";
import { ChevronLeft, ChevronRight, Flame, Trophy } from "lucide-react";

import {
  MatchupBroadcastCard,
  PinnedMyMatchupCard,
  StandingsSnapshotCard,
  TopPerformersSection,
} from "@/components/league/scores-broadcast";
import { SectionCard } from "@/components/league/section-card";
import { RootingGuideCard } from "@/components/league/season-implications";
import { useActiveLeague } from "@/lib/active-league";
import { weekList, weekName } from "@/lib/week-label";
import { scoreboardQuery, standingsQuery, weekInfoQuery, leagueBundleQuery, leagueSettingsQuery } from "@/lib/engine-queries";
import { RivalryBanner } from "@/components/league/rivalry-banner";
import { ChoppingBlock } from "@/components/league/knockout-panels";
import { knockoutBoardQuery } from "@/lib/knockout-queries";

export const Route = createFileRoute("/_league/scores/")({
  head: () => ({
    meta: [
      { title: "Scoreboard — BB Sports" },
      { name: "description", content: "Live weekly scores and standings for your fantasy league." },
      { property: "og:title", content: "Scoreboard — BB Sports" },
      { property: "og:description", content: "Live weekly scores and standings for your fantasy league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // Start the week and scoreboard reads the moment a Scores link is touched,
  // painting the last-seen copy from the device so the screen switches at once.
  loader: ({ context }) => {
    if (typeof window === "undefined") return;
    const leagueId = storedActiveLeagueId();
    if (!leagueId) return;
    const qc = context.queryClient;
    const wk = weekInfoQuery(leagueId);
    seedQuery(qc, wk.queryKey);
    const cachedWeek = (qc.getQueryData(wk.queryKey) as { week?: number } | undefined)?.week;
    if (cachedWeek) {
      seedQuery(qc, scoreboardQuery(leagueId, cachedWeek).queryKey);
      void qc.prefetchQuery(scoreboardQuery(leagueId, cachedWeek));
    }
    void qc.fetchQuery(wk).then((info) => {
      if (info?.week && info.week !== cachedWeek) void qc.prefetchQuery(scoreboardQuery(leagueId, info.week));
    }, () => null);
    void qc.prefetchQuery(leagueBundleQuery(leagueId));
    void qc.prefetchQuery(standingsQuery(leagueId));
  },
  component: ScoresPage,
});

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-2 ${className}`} aria-hidden />;
}

function ScoresPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const queryClient = useQueryClient();
  // Paint the last-seen week and scoreboard from the device, then refresh behind it.
  useEffect(() => {
    if (!activeLeagueId) return;
    const wk = weekInfoQuery(activeLeagueId).queryKey;
    seedQuery(queryClient, wk);
    const cached = queryClient.getQueryData(wk) as { week?: number } | undefined;
    if (cached?.week) seedQuery(queryClient, scoreboardQuery(activeLeagueId, cached.week).queryKey);
  }, [activeLeagueId, queryClient]);
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const settings = useQuery(leagueSettingsQuery(activeLeagueId));
  // Start on the week already in memory so the scoreboard read doesn't wait a render.
  const [week, setWeek] = useState<number | null>(
    () => (queryClient.getQueryData(weekInfoQuery(activeLeagueId).queryKey) as { week?: number } | undefined)?.week ?? null,
  );

  useEffect(() => {
    if (info.data && week === null) setWeek(info.data.week);
  }, [info.data, week]);

  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  useTapTiming("league scores", board.isPlaceholderData ? undefined : board.dataUpdatedAt, activeLeagueId);
  const standings = useQuery(standingsQuery(activeLeagueId));
  useEffect(() => {
    if (info.data && activeLeagueId) rememberQuery(weekInfoQuery(activeLeagueId).queryKey, info.data);
  }, [info.data, activeLeagueId]);
  useEffect(() => {
    if (board.data && !board.isPlaceholderData && activeLeagueId && week) rememberQuery(scoreboardQuery(activeLeagueId, week).queryKey, board.data);
  }, [board.data, board.isPlaceholderData, activeLeagueId, week]);

  const savedMine = useMemo(() => savedMyTeamId(activeLeagueId), [activeLeagueId]);
  const myTeamId = bundle.data ? (bundle.data.myTeamId ?? null) : savedMine;
  const weeks = info.data?.weeks ?? 14;
  // Playoff Leagues play weeks 19–22 (week-label.ts).
  const firstWeek = info.data?.first ?? 1;
  const shown = board.data?.week ?? null;
  const rivalry = settings.data?.settings.schedule.rivalry;
  const isRivalryWeek = Boolean(rivalry?.enabled && rivalry.week === week);

  // Warm the neighbouring weeks so stepping through the season feels instant.
  useEffect(() => {
    if (!activeLeagueId || !week) return;
    for (const w of [week - 1, week + 1]) {
      if (w >= firstWeek && w <= weeks) void queryClient.prefetchQuery(scoreboardQuery(activeLeagueId, w));
    }
  }, [activeLeagueId, week, weeks, queryClient]);

  const currentWeek = info.data?.week ?? null;
  const step = (by: -1 | 1) => setWeek((w) => {
    const next = (w ?? currentWeek ?? 1) + by;
    return next < firstWeek || next > weeks ? w : next;
  });
  // Swipe left/right on the scoreboard to change weeks.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]!;
    swipe.current = t.clientX < 28 ? null : { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const t = e.changedTouches[0]!;
    const dx = t.clientX - s.x;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.5) step(dx < 0 ? 1 : -1);
  };

  const myGame = board.data?.games.find((g) => g.home.id === myTeamId || g.away.id === myTeamId) ?? null;
  const otherGames = myGame
    ? board.data!.games.filter((g) => g.id !== myGame.id)
    : (board.data?.games ?? []);

  if (activeLeague?.isKnockout) return <KnockoutScores week={week} weeks={weeks} onWeek={setWeek} />;

  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <ShortcutChips keys={["standings", "schedule", "playoffs", "rankings", "rivalries"]} className="mb-3" />
      <section className="panel mb-4 shadow-[var(--shadow-glow)]">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="h-9 w-1 rounded-full bg-primary" aria-hidden />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Scoreboard
              </p>
              <h1 className="font-display flex items-center gap-2 text-2xl uppercase tracking-tight">
                {week != null ? weekName(week, info.data) : "Scoreboard"}
                {board.data?.live && (
                  <span className="relative inline-flex h-2 w-2" aria-label="Games live now">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-foreground opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-foreground" />
                  </span>
                )}
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" aria-label="Previous week" disabled={!week || week <= firstWeek} onClick={() => step(-1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
            <select
              value={week ?? ""}
              onChange={(e) => setWeek(Number(e.target.value))}
              className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm"
              aria-label="Choose week"
            >
              {weekList(info.data).map((w) => (
                <option key={w} value={w}>
                  {info.data?.labels?.[w] ?? `Wk ${w}`}{w === currentWeek ? " · now" : ""}
                </option>
              ))}
            </select>
            <button type="button" aria-label="Next week" disabled={!week || week >= weeks} onClick={() => step(1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </section>
      {isRivalryWeek && <div className="mb-4"><RivalryBanner name={rivalry?.name} /></div>}

      {!board.data ? (
        <div className="space-y-2">
          {myTeamId && <Skeleton className="h-44 w-full rounded-xl" />}
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          {shown !== week && board.isFetching && (
            <p className="mb-2 text-xs text-muted-foreground">Loading week {week}…</p>
          )}
          {myGame && (
            <section className="mb-4">
              <PinnedMyMatchupCard game={myGame} myTeamId={myTeamId} {...(isRivalryWeek && rivalry?.name ? { rivalryName: rivalry.name } : {})} />
            </section>
          )}
          {myGame && otherGames.length > 0 && (
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Other matchups
            </h2>
          )}
          {otherGames.length === 0 && !myGame && (
            <p className="panel mb-4 px-4 py-3 text-sm text-muted-foreground">
              No schedule yet. The commissioner can build one from the commissioner tools.
            </p>
          )}
          <div className="space-y-2">
            {otherGames.map((g) => (
              <MatchupBroadcastCard key={g.id} game={g} myTeamId={myTeamId} {...(isRivalryWeek && rivalry?.name ? { rivalryName: rivalry.name } : {})} />
            ))}
          </div>

          <div className="mt-4"><RootingGuideCard leagueId={activeLeagueId} week={week} myTeamId={myTeamId} /></div>

          <SectionCard title="Top performers" eyebrow="This week" icon={Flame}>
            <TopPerformersSection performers={board.data.topPerformers ?? []} />
          </SectionCard>

          {standings.data?.standings?.length ? (
            <SectionCard
              title="Standings"
              eyebrow="Season"
              icon={Trophy}
              action={
                <Link
                  to="/standings"
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary"
                >
                  Full standings <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              <StandingsSnapshotCard standings={standings.data.standings} games={board.data.games} myTeamId={myTeamId} />
            </SectionCard>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Knockout leagues have no matchups: the scoreboard is the Chopping Block. */
function KnockoutScores({ week, weeks, onWeek }: { week: number | null; weeks: number; onWeek: (w: number) => void }) {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(knockoutBoardQuery(activeLeagueId, week ?? undefined));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-2xl uppercase tracking-tight">{week != null ? `Week ${week}` : "Scoreboard"}</h1>
        <select value={week ?? ""} onChange={(e) => onWeek(Number(e.target.value))} className="min-h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm" aria-label="Choose week">
          {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Week {w}</option>)}
        </select>
      </div>
      {q.isLoading && <div className="panel h-64 animate-pulse" aria-hidden />}
      {q.data?.enabled && <ChoppingBlock board={q.data} />}
      <Link to="/knockout" className="block text-center text-xs font-semibold text-primary">Graveyard & Loot Drop</Link>
    </div>
  );
}
