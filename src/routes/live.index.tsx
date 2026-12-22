import { useEffect, useMemo, useRef, useState } from "react";
import { BracketsStrip } from "@/components/brackets/brackets-promo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, BarChart3, CalendarDays, ChevronDown, ChevronRight, GitCompare, LayoutGrid, ListOrdered, Medal, RefreshCw, Search, Settings, Sparkles, Sun, Trophy } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { lastScoresSport, rememberScoresSport } from "@/lib/scores-sport";
import { CFB_DIVISIONS, isScopedCompetition, normalizeCompetition } from "@/lib/college-divisions";
import { ScoresSearch } from "@/components/live/scores-search";
import { ChartNoAxesCombined, Tv } from "lucide-react";
import { DraftNightBanner } from "@/components/draft-night/draft-prompts";
import { isProDraftSport } from "@/lib/pro-draft";

import { APP_NAME } from "@/lib/app-config";
import {
  SPORTS,
  bracketInSeason,
  dayLabel,
  easternDayKey,
  isCollege,
  isEventSport,
  isSportKey,
  mergeSportOrder,
  sportConfig,
  SPORT_LONG_NAMES,
  sportHasTeamProfiles,
  type SportKey,
} from "@/lib/sports-config";
import { liveCountsQuery, scoreboardQuery, sportPrefsQuery, standingsQuery } from "@/lib/sports-scores-queries";
import { getScoreboard, toggleFavoriteTeam } from "@/lib/sports-scores.functions";
import { useScoreboardRealtime } from "@/lib/live-realtime";
import { useAuth } from "@/lib/auth";
import { useScoresCheckin } from "@/components/points-pill";
import { LiveDropsStrip } from "@/components/cards/live-drops-strip";
import { PackReadyStrip } from "@/components/cards/pack-ready-strip";
import { isCardSport } from "@/lib/cards";
import { LiveShell } from "@/components/live/live-shell";
import { ScoreSchedule } from "@/components/live/score-schedule";
import { FeaturedGame, PremiumDayStrip, pickFeatured } from "@/components/live/premium-live";
import { useDesignMode } from "@/components/design-mode";
import { usePinnedGames } from "@/lib/pinned-games";
import { maskHidden, useHiddenGames } from "@/lib/hidden-games";
import { StandingsTable } from "@/components/live/standings-table";
import { DateCalendar } from "@/components/live/date-calendar";
import { LiveBoardExtras, QuietGameCards } from "@/components/live/live-extras";
import { SlowDaySection } from "@/components/live/slow-day";
import { SportNews } from "@/components/live/sport-news";
import { TopGrades } from "@/components/live/top-grades";
import { hasBBScore } from "@/lib/bb-score";
import { ScoresGameStats } from "@/components/live/scores-game-stats";
import { IfPredict } from "@/components/predict/predict-gate";
import { dayMomentsQuery } from "@/lib/sports-moments-queries";
import { MomentRail } from "@/components/live/sport-moment";
import { TopPlaysRail } from "@/components/live/career-moments";
import { MyGamesStrip } from "@/components/live/my-games-strip";
import { SportGlyph } from "@/components/live/sport-glyph";
import { EventBoard, EventCompetitionPicker, EventStandingsView } from "@/components/live/event-sports";
import { eventBoardQuery } from "@/lib/event-sports.functions";
import { UfcCardList, UfcQuietFiller, UfcRankingsView } from "@/components/live/ufc";
import {
  DEFAULT_SOCCER_COMPETITION,
  featuredSoccerCompetitions,
  soccerCompetition,
  SOCCER_COMPETITIONS,
} from "@/lib/soccer-competitions";
import { EmptyState, daysAway } from "@/components/empty-state";
import { ScoreboardSkeleton } from "@/components/live/scoreboard-skeleton";

export const Route = createFileRoute("/live/")({
  validateSearch: (search: { sport?: string; competition?: string; date?: string; tab?: string }) => ({
    // No sport in the link: the last one you looked at on this device.
    sport: isSportKey(search["sport"]) ? (search["sport"] as SportKey) : (lastScoresSport() ?? ("nfl" as SportKey)),
    date: typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
      ? (search["date"] as string)
      : undefined,
    ...(isScopedCompetition(search["competition"]) ? { competition: search["competition"] } : {}),
    tab: search["tab"] === "standings" ? ("standings" as const) : ("scores" as const),
  }),
  loaderDeps: ({ search }) => ({
    sport: search.sport,
    date: search.date ?? "",
    // No league picked = soccer's all-competitions day.
    competition: search.sport === "soccer" && !search.competition ? "all" : normalizeCompetition(search.sport, search.competition),
  }),
  // Begin loading the slate when a Scores link is touched, in parallel with the screen's code.
  loader: ({ context, deps }) => {
    if (typeof window === "undefined") return;
    if (isEventSport(deps.sport)) void context.queryClient.prefetchQuery(eventBoardQuery(deps.sport, deps.competition));
    else void context.queryClient.prefetchQuery(scoreboardQuery(deps.sport, deps.date, deps.competition));
  },
  head: () => ({
    meta: [
      { title: `Live Scores & Standings — NFL, NBA, MLB, NHL, WNBA, F1, Golf & more | ${APP_NAME}` },
      {
        name: "description",
        content:
          "Live scores and standings for NFL, NBA, MLB, NHL, soccer, UFC, college sports, WNBA, NASCAR, F1, golf and tennis with records, lines and a play-by-play feed that updates as it happens.",
      },
      { property: "og:title", content: `Live Scores | ${APP_NAME}` },
      { property: "og:description", content: "Every game, every league, play by play." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: "https://bbsports.app/live" },
    ],
    links: [{ rel: "canonical", href: "https://bbsports.app/live" }],
  }),
  component: ScoreboardPage,
});

function ScoreboardPage() {
  const { sport, competition, date, tab } = Route.useSearch();
  const navigate = useNavigate({ from: "/live/" });
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [competitionOpen, setCompetitionOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => rememberScoresSport(sport), [sport]);
  // Deliberately not saved: the Top 25 filter resets on every visit.
  const [top25Only, setTop25Only] = useState(false);
  const [slate, setSlate] = useState<"all" | "live" | "mine">("all");
  const premium = useDesignMode() === "premium";
  const { pinned } = usePinnedGames();
  // Spoiler shield: games this viewer hid are blanked before anything on the page reads them.
  const { hidden: hiddenGames } = useHiddenGames();
  useEffect(() => setSlate("all"), [sport, date]);

  const prefs = useQuery({ ...sportPrefsQuery, enabled: Boolean(user) });
  useScoresCheckin(Boolean(user));
  const favorites = useMemo(
    () => (prefs.data?.favorites?.[sport] ?? []) as string[],
    [prefs.data, sport],
  );

  const leagues = useMemo(() => {
    return mergeSportOrder((prefs.data?.order ?? []).filter(isSportKey)).map((k) => sportConfig(k));
  }, [prefs.data]);

  // No date in the URL means "let the server pick the right day for this league".
  const keyDate = date ?? "";
  // Soccer opens on every competition's matches for the day; picking a league narrows it.
  const allSoccer = sport === "soccer" && (!competition || competition === "all");
  const activeCompetition = allSoccer ? "all" : normalizeCompetition(sport, competition);
  // Standings, news, moments and graphs always need one real league.
  const leagueCompetition = allSoccer ? DEFAULT_SOCCER_COMPETITION : activeCompetition;
  // Field sports (NASCAR, F1, golf, tennis) have their own event board; the
  // team-sport scoreboard would only crawl months of empty feeds for them.
  const eventSport = isEventSport(sport);
  const { data, isLoading, dataUpdatedAt, isFetching } = useQuery({ ...scoreboardQuery(sport, keyDate, activeCompetition), enabled: !eventSport });
  const eventBoard = useQuery({ ...eventBoardQuery(sport, activeCompetition), enabled: eventSport });
  const day = data?.date ?? date ?? "";
  // The cache entry is keyed by the requested date; realtime matches it by sport, competition and the resolved day.
  useScoreboardRealtime(sport, keyDate, true, activeCompetition, day);

  // Live count per sport for the selector: one small request a minute, not every sport's full board.
  const liveCountsData = useQuery(liveCountsQuery).data;
  const liveCounts = useMemo(
    () => Object.fromEntries(SPORTS.map((item) => [item.key, liveCountsData?.[item.key] ?? 0])) as Record<SportKey, number>,
    [liveCountsData],
  );

  // Past seasons' standings: picked on the Standings tab (kept per sport while you're here).
  const [standingsSeason, setStandingsSeason] = useState<number | undefined>(undefined);
  useEffect(() => setStandingsSeason(undefined), [sport]);
  const standings = useQuery({ ...standingsQuery(sport, leagueCompetition, standingsSeason), enabled: tab === "standings" });
  const currentStandingsSeason = useQuery({ ...standingsQuery(sport, leagueCompetition), enabled: tab === "standings" && standingsSeason != null }).data?.season ?? null;

  const games = useMemo(() => {
    let list = maskHidden(data?.games ?? [], hiddenGames);
    if (isCollege(sport) && top25Only) {
      list = list.filter((g) => g.home.rank != null || g.away.rank != null);
    }
    const isFav = (g: (typeof list)[number]) =>
      favorites.includes(g.home.code) || favorites.includes(g.away.code);
    // Favorites first, then live games, then upcoming by start time, finals last.
    const statusOrder = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
    return [...list].sort((a, b) => {
      const favoriteOrder = Number(isFav(b)) - Number(isFav(a));
      if (favoriteOrder !== 0) return favoriteOrder;
      const so = statusOrder(a.status) - statusOrder(b.status);
      if (so !== 0) return so;
      return (a.startTime ?? "").localeCompare(b.startTime ?? "");
    });
  }, [data, favorites, sport, top25Only, hiddenGames]);

  const days = data?.days?.length ? data.days : day ? [day] : [];
  const liveCount = games.filter((g) => g.status === "in").length;
  const isFavGame = (g: (typeof games)[number]) => favorites.includes(g.home.code) || favorites.includes(g.away.code);
  const favoriteCount = games.filter(isFavGame).length;
  const shownGames =
    slate === "live" ? games.filter((g) => g.status === "in") : slate === "mine" ? games.filter(isFavGame) : games;
  // Selected sport stays put; other sports with live games move to the front.
  const orderedLeagues = useMemo(() => {
    const live = leagues.filter((s) => (liveCounts[s.key] ?? 0) > 0);
    const rest = leagues.filter((s) => !((liveCounts[s.key] ?? 0) > 0));
    return [...live, ...rest];
  }, [leagues, liveCounts]);
  // Next day in the feed's slate list after the one being viewed.
  const nextSlate = days.find((d) => d > day) ?? null;
  // Premium leads the board with the most important live game as a big card.
  const featured = premium && slate !== "mine" ? pickFeatured(shownGames, favorites, pinned) : null;
  const moments = useQuery({ ...dayMomentsQuery(sport, day, liveCount > 0, leagueCompetition), enabled: tab === "scores" && Boolean(day) });
  // Brackets stay hidden until a sport is within about a week of its postseason.
  const showBracket =
    sport !== "ufc" && !isEventSport(sport) && (bracketInSeason(sport) || games.some((g) => g.seasonType === "postseason"));

  // Sport, day and tab changes go into history so Back steps through them
  // instead of leaving Scores; competition pickers replace.
  const go = (next: { sport?: SportKey; competition?: string; date?: string | undefined; resetDate?: boolean; tab?: "scores" | "standings" }) =>
    void navigate({
      search: ({
        sport: next.sport ?? sport,
        date: next.resetDate || next.sport ? undefined : (next.date ?? day),
        tab: next.tab ?? tab,
        ...(() => {
          const c = next.sport ? "" : next.competition ?? competition;
          return c ? { competition: c } : {};
        })(),
      }) as never,
      replace: next.sport === undefined && next.date === undefined && next.tab === undefined,
    });

  // Swipe left/right on the slate to change days (the left edge stays the back gesture).
  const daySwipe = useRef<{ x: number; y: number } | null>(null);
  const onDayTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]!;
    // Edge starts count too: this area turns the back-swipe off (data-no-swipe-back below),
    // because a swipe meant for the previous day kept leaving Scores altogether (Dec 13, 2026).
    daySwipe.current = { x: t.clientX, y: t.clientY };
  };
  const onDayTouchEnd = (e: React.TouchEvent) => {
    const st = daySwipe.current;
    daySwipe.current = null;
    if (!st || !days.length) return;
    const t = e.changedTouches[0]!;
    const dx = t.clientX - st.x;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(t.clientY - st.y) * 1.6) return;
    // Ignore swipes that started on something that scrolls sideways (carousels, chip rows).
    const target = e.target as HTMLElement | null;
    if (target?.closest("[data-hscroll], .overflow-x-auto")) return;
    const i = days.indexOf(day);
    const nextDay = dx < 0 ? days[i + 1] : days[i - 1];
    if (nextDay) go({ date: nextDay });
  };

  const starTeam = async (code: string) => {
    const res = await toggleFavoriteTeam({ data: { sport, code } }).catch(() => null);
    if (res) queryClient.setQueryData(["sport-prefs"], { order: prefs.data?.order ?? [], favorites: res.favorites });
  };

  const refreshNow = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const fresh = await getScoreboard({ data: { sport, competition: activeCompetition, date: keyDate, force: true } });
      queryClient.setQueryData(["scoreboard", sport, activeCompetition, keyDate], fresh);
    } catch {
      await queryClient.invalidateQueries({ queryKey: ["scoreboard", sport, activeCompetition, keyDate] });
    } finally {
      setTimeout(() => setRefreshing(false), 700);
    }
  };

  const eventLive = (eventBoard.data?.events ?? []).filter((e) => e.state === "in");
  const subtitle = eventSport
    ? eventLive.length > 0
      ? eventLive.length === 1
        ? `Live · ${eventLive[0]!.name}${eventLive[0]!.headline ? ` · ${eventLive[0]!.headline}` : ""}`
        : `${eventLive.length} events live`
      : (() => {
          const next = (eventBoard.data?.events ?? []).find((e) => e.state === "pre");
          return next ? `Next · ${next.name}` : "Events and results";
        })()
    : liveCount > 0
      ? `${liveCount} game${liveCount === 1 ? "" : "s"} live now`
      : data?.seasonOver
        ? "Season over — last game played"
        : games.length > 0
          ? `${games.length} game${games.length === 1 ? "" : "s"} on this day`
          : "No games scheduled";

  return (
    <LiveShell title="Scores" subtitle={subtitle} controls>
      {/* One slim swipeable sport strip; sports with live games float forward. */}
      <div className={`-mx-1 ${premium ? "mb-3" : "mb-2"} overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`} role="tablist" aria-label="Sport">
        <div className="flex w-max gap-1">
          {orderedLeagues.map((s) => {
            const active = s.key === sport;
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => go({ sport: s.key })}
                // Start the read the moment a finger lands, before the tap finishes.
                onPointerDown={() => {
                  if (s.key === sport) return;
                  if (isEventSport(s.key)) {
                    void queryClient.prefetchQuery(eventBoardQuery(s.key, ""));
                    return;
                  }
                  const c = s.key === "soccer" ? "all" : normalizeCompetition(s.key, undefined);
                  void queryClient.prefetchQuery(scoreboardQuery(s.key, "", c));
                }}
                aria-label={SPORT_LONG_NAMES[s.key]}
                className={premium
                  ? `relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 transition-colors ${
                      active ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-surface-2/60 text-muted-foreground"
                    }`
                  : `relative flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 transition-colors ${
                      active ? "border-primary bg-primary/12 text-primary" : "border-border/70 bg-surface-2/75 text-muted-foreground"
                    }`}
              >
                <SportGlyph sport={s.key} className="h-3.5 w-3.5" />
                <span className={premium ? "text-[12px] font-bold uppercase" : "text-[10px] font-extrabold uppercase"}>{s.label}</span>
                {liveCounts[s.key] > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-destructive/15 px-1 text-[8px] font-bold text-destructive tabular-nums">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-destructive" />
                    {liveCounts[s.key]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {sport === "ncaaf" && (
        <div className="mb-2 flex items-center gap-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Division</span>
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="College football division">
            {CFB_DIVISIONS.map((d) => (
              <button key={d.id} type="button" role="tab" aria-selected={activeCompetition === d.id} title={d.long}
                onClick={() => go({ competition: d.id, resetDate: true })}
                className={`h-8 shrink-0 rounded-full px-3 text-[11px] font-bold uppercase ${activeCompetition === d.id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "scores" && <div className="mb-2 empty:hidden"><DraftNightBanner sport={sport} /></div>}
      {tab === "scores" && <BracketsStrip sport={sport} />}

      {sport === "soccer" && (
        <section className="relative mb-2 rounded-xl border border-border/70 bg-surface-2/60 p-2">
          <button type="button" onClick={() => setCompetitionOpen((open) => !open)} className="flex w-full items-center gap-2 text-left">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary"><SportGlyph sport="soccer" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Competition</span><span className="block truncate text-sm font-semibold">{allSoccer ? (tab === "standings" ? `All competitions · ${soccerCompetition(leagueCompetition)?.label} table` : "All competitions") : soccerCompetition(activeCompetition)?.label}</span></span>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${competitionOpen ? "rotate-180" : ""}`} />
          </button>
          {competitionOpen && (
            <div className="mt-2 max-h-72 space-y-3 overflow-y-auto border-t border-border/60 pt-2">
              <button type="button" onClick={() => { setCompetitionOpen(false); go({ competition: "all", resetDate: true }); }} className={`min-h-9 w-full rounded-lg border px-2 text-left text-[11px] font-semibold ${allSoccer ? "border-primary/60 bg-primary/10 text-primary" : "border-border/60 bg-background text-foreground"}`}>All competitions<span className="block truncate text-[8px] font-normal text-muted-foreground">Every league's matches for the day, live first</span></button>
              {([
                ["Top leagues", SOCCER_COMPETITIONS.filter((item) => item.tier === "primary")],
                ["Featured cups", featuredSoccerCompetitions(day)],
                ["More leagues", SOCCER_COMPETITIONS.filter((item) => item.tier === "more")],
                ["Women", SOCCER_COMPETITIONS.filter((item) => item.tier === "women")],
              ] as const).map(([label, items]) => items.length > 0 && (
                <div key={label}><p className="mb-1 px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p><div className="grid grid-cols-2 gap-1">{items.map((item) => (
                  <button key={item.id} type="button" onClick={() => { setCompetitionOpen(false); go({ competition: item.id, resetDate: true }); }} className={`min-h-9 rounded-lg border px-2 text-left text-[11px] font-semibold ${item.id === activeCompetition ? "border-primary/60 bg-primary/10 text-primary" : "border-border/60 bg-background text-foreground"}`}>{item.shortLabel}<span className="block truncate text-[8px] font-normal text-muted-foreground">{item.region}</span></button>
                ))}</div></div>
              ))}
            </div>
          )}
        </section>
      )}

      {isEventSport(sport) && (
        <EventCompetitionPicker sport={sport as "nascar"} value={activeCompetition} onChange={(c) => go({ competition: c, resetDate: true })} />
      )}

      {/* Every sport: today's games with your fantasy players or favorite teams */}
      {tab === "scores" ? <MyGamesStrip /> : null}

      {/* Scores / Standings, then the deeper league pages */}
      <div className={premium ? "mb-3 flex items-center gap-2 rounded-2xl border border-border bg-surface-2/50 p-1" : "mb-2 flex items-center gap-2 border-y border-border bg-surface-2/40 px-1 py-1"}>
        <div className="flex shrink-0 gap-1">
          {(["scores", "standings"] as const).map((t) => (
            <button
              key={t}
              type="button"
              disabled={t === "standings" && !sportHasTeamProfiles(sport) && sport !== "ufc" && !isEventSport(sport)}
              onClick={() => go({ tab: t })}
              className={`${premium ? "h-8 rounded-xl px-3.5" : "h-7 rounded-md px-3"} text-[11px] font-semibold uppercase ${
                tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground disabled:opacity-40"
              }`}
            >
              {t === "scores" ? (isEventSport(sport) ? "Events" : "Scores") : sport === "ufc" || sport === "tennis" ? "Rankings" : "Standings"}
            </button>
          ))}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2.5 overflow-x-auto whitespace-nowrap pr-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Link to="/live/guide/$sport" params={{ sport }} aria-label={`How ${SPORT_LONG_NAMES[sport]} works`} className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-surface-2 px-2 text-foreground">
            <BookOpen className="h-3.5 w-3.5 text-primary" />Rules
          </Link>
          <button type="button" aria-label="Search teams and players" onClick={() => setSearchOpen(true)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-foreground">
            <Search className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setMoreOpen(true)} className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-surface-2 px-2.5 text-foreground">
            <LayoutGrid className="h-3.5 w-3.5 text-primary" />More
          </button>
        </div>
      </div>



      {tab === "standings" ? (
        !sportHasTeamProfiles(sport) ? (
          sport === "ufc" ? <UfcRankingsView /> : isEventSport(sport) ? <EventStandingsView sport={sport as "nascar"} competition={activeCompetition} /> : (
          <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
            Standings are not part of this sport.
          </p>)
        ) : standings.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-border/60 bg-surface-2/50" />
            ))}
          </div>
        ) : (
          <StandingsTable
            sport={sport}
            groups={standings.data?.groups ?? []}
            ranked={standings.data?.ranked ?? []}
            season={standings.data?.season ?? null}
            currentSeason={standingsSeason == null ? standings.data?.season ?? null : currentStandingsSeason}
            onSeason={(y) => setStandingsSeason(y ?? undefined)}
            favorites={favorites}
            onToggleFavorite={user ? (code) => void starTeam(code) : undefined}
          />
        )
      ) : isEventSport(sport) ? (
        <>
          <EventBoard sport={sport as "nascar"} competition={activeCompetition} />
          <SportNews key={`${sport}:${leagueCompetition}`} sport={sport} competition={leagueCompetition} />
        </>
      ) : (
        <>
          <IfPredict><ScoresGameStats sport={sport} /></IfPredict>
          {liveCount === 0 && !isLoading && (() => {
            const elsewhere = orderedLeagues.filter((l) => l.key !== sport && (liveCounts[l.key] ?? 0) > 0);
            if (!elsewhere.length) return null;
            const top = elsewhere[0]!;
            return (
              <button type="button" onClick={() => go({ sport: top.key })} className="mb-2 flex w-full items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-left text-[12px]">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-destructive" />
                <span className="min-w-0 flex-1 truncate"><b>{liveCounts[top.key]} {top.label}</b> game{liveCounts[top.key] === 1 ? "" : "s"} live now{elsewhere.length > 1 ? ` · ${elsewhere.slice(1, 3).map((l) => `${liveCounts[l.key]} ${l.label}`).join(" · ")}` : ""}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            );
          })()}
          {/* Days + calendar */}
          {premium ? (
            <PremiumDayStrip
              days={days}
              day={day}
              today={easternDayKey()}
              count={games.length}
              onPick={(d) => go({ date: d })}
              onCalendar={() => setCalendarOpen(true)}
              onRefresh={() => void refreshNow()}
              refreshing={refreshing}
            />
          ) : (
          <div className="mb-2 flex items-center gap-1.5">
            <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max gap-1.5">
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => go({ date: d })}
                    className={`h-7 whitespace-nowrap rounded-md px-2 text-[10px] font-semibold uppercase transition-colors ${
                      d === day
                        ? "bg-surface-2 text-foreground ring-1 ring-primary/50"
                        : "text-muted-foreground active:bg-surface-2/60"
                    }`}
                  >
                    {dayLabel(d)}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              aria-label="Pick a date"
              onClick={() => setCalendarOpen(true)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-muted-foreground"
            >
              <CalendarDays className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Refresh scores"
              onClick={() => void refreshNow()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-muted-foreground"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-primary" : ""}`} />
            </button>
          </div>
          )}

          <div className="mb-1.5 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sport !== "ufc" && games.length > 0 && ([
              ["all", `All ${games.length}`],
              ...(liveCount > 0 ? [["live", `Live ${liveCount}`]] : []),
              ...(favoriteCount > 0 ? [["mine", `My teams ${favoriteCount}`]] : []),
            ] as Array<[typeof slate, string]>).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSlate(key)}
                className={`h-6 shrink-0 rounded-full border px-2.5 text-[10px] font-bold uppercase tracking-wide ${
                  slate === key ? "border-primary/60 bg-primary/12 text-primary" : "border-border bg-surface-2 text-muted-foreground"
                }`}
              >
                {key === "live" && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-destructive align-middle" />}
                {label}
              </button>
            ))}
            {isCollege(sport) && (
              <button
                type="button"
                onClick={() => setTop25Only(!top25Only)}
                className={`h-6 shrink-0 rounded-full border px-2.5 text-[10px] font-bold uppercase tracking-wide ${
                  top25Only ? "border-primary/50 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"
                }`}
              >
                Top 25
              </button>
            )}
            <span className="ml-auto min-w-0 truncate pl-2 [&_*]:mb-0"><Freshness updatedAt={dataUpdatedAt} fetching={refreshing || (isFetching && liveCount === 0)} live={liveCount > 0} /></span>
          </div>

          <div data-no-swipe-back onTouchStart={onDayTouchStart} onTouchEnd={onDayTouchEnd}>
          {isLoading && !data ? (
            <ScoreboardSkeleton fallback={
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                 <div key={i} className="h-[104px] animate-pulse rounded-md border border-border/60 bg-surface-2/50" />
              ))}
            </div>
            } />
          ) : games.length === 0 ? (
            <>
              <EmptyState
                title={isCollege(sport) && top25Only ? "No ranked teams playing" : data?.seasonOver ? "Season's over" : `No ${sportConfig(sport).label} games ${day ? (dayLabel(day).toLowerCase() === "today" ? "today" : "on " + dayLabel(day)) : "today"}`}
                detail={nextSlate ? <>Next games <b className="text-foreground">{dayLabel(nextSlate)}</b> · {daysAway(nextSlate, easternDayKey())}</> : data?.seasonOver ? "Standings and history are still here." : "Check another day or another sport."}
                action={isCollege(sport) && top25Only ? <button type="button" onClick={() => setTop25Only(false)} className="h-10 rounded-xl border border-primary/50 px-4 text-[12px] font-bold uppercase text-primary">Show all games</button>
                  : nextSlate ? <button type="button" onClick={() => go({ date: nextSlate })} className="h-10 rounded-xl bg-primary px-4 text-[12px] font-bold uppercase text-primary-foreground">Jump to {dayLabel(nextSlate)}</button>
                  : <button type="button" onClick={() => setCalendarOpen(true)} className="h-10 rounded-xl border border-border px-4 text-[12px] font-bold uppercase">Pick a date</button>}
                className="mb-3"
                fallback={
              <div className="rounded-xl border border-border bg-surface-2 p-4 text-center">
                <CalendarDays className="mx-auto mb-1.5 h-5 w-5 text-muted-foreground" />
                <p className="text-sm font-semibold">
                  {isCollege(sport) && top25Only ? "No ranked teams playing" : data?.seasonOver ? "Season's over" : `No ${sportConfig(sport).label} games ${day ? dayLabel(day).toLowerCase() === "today" ? "today" : "on " + dayLabel(day) : "today"}`}
                </p>
                {isCollege(sport) && top25Only ? (
                  <button type="button" onClick={() => setTop25Only(false)} className="mt-2 h-8 rounded-md border border-primary/50 px-3 text-[11px] font-semibold uppercase text-primary">Show all games</button>
                ) : nextSlate ? (
                  <button type="button" onClick={() => go({ date: nextSlate })} className="mt-2 h-8 rounded-md bg-primary px-3 text-[11px] font-semibold uppercase text-primary-foreground">Next games: {dayLabel(nextSlate)}</button>
                ) : (
                  <button type="button" onClick={() => setCalendarOpen(true)} className="mt-2 h-8 rounded-md border border-border px-3 text-[11px] font-semibold uppercase text-foreground">Pick a date</button>
                )}
              </div>
                }
              />
              {days.filter((d) => d > day).length > 1 ? (
                <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                  {days.filter((d) => d > day).slice(0, 3).map((d) => (
                    <button key={d} type="button" onClick={() => go({ date: d })} className="h-8 rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold uppercase">{dayLabel(d)}</button>
                  ))}
                </div>
              ) : null}
              <QuietGameCards sport={sport} />
              {sport === "ufc" && <UfcQuietFiller />}
            </>
          ) : (
            <>
               {sport === "ufc" ? <UfcCardList date={day} /> : (
                 shownGames.length > 0 ? (
                   <>
                     {featured ? <FeaturedGame game={featured} date={day} competition={allSoccer ? featured.competition ?? "" : activeCompetition} /> : null}
                     <ScoreSchedule games={shownGames} date={day} favorites={favorites} competition={allSoccer ? "" : activeCompetition} variant={premium ? "list" : "grid"} excludeId={featured?.externalId ?? null} leagueLabel={allSoccer ? (g) => soccerCompetition(g.competition)?.shortLabel ?? "" : undefined} />
                   </>
                 ) : (
                   <p className="rounded-md border border-border/60 bg-surface-2/50 p-3 text-center text-[11px] text-muted-foreground">No games match this filter.</p>
                 )
               )}
              {/* Big plays sit under the slate so scores are the first thing you see. */}
              <div className="mt-3">
                <TopPlaysRail sport={sport} competition={leagueCompetition} />
                <MomentRail moments={(moments.data?.moments ?? []).filter((m) => !hiddenGames.includes(m.gameId))} />
              </div>
              <PackReadyStrip className="mt-3" />
              <LiveDropsStrip sport={sport} />
              {hasBBScore(sport) && day ? <TopGrades sport={sport} date={day} hideTeams={games.filter((g) => hiddenGames.includes(g.externalId)).flatMap((g) => [g.home.code, g.away.code])} /> : null}
              <LiveBoardExtras sport={sport} date={day} games={games} />
              {/* Thin slates leave a lot of open screen, so quietly fill it. */}
              {sport === "ufc" ? <UfcQuietFiller /> : games.length <= 2 && (
                <SlowDaySection
                  sport={sport}
                  competition={leagueCompetition}
                  onViewStandings={() => go({ tab: "standings" })}
                />
              )}
            </>
          )}
          </div>
          <div className="mt-6 border-t-2 border-border/80" aria-hidden />
          <SportNews key={`${sport}:${leagueCompetition}`} sport={sport} competition={leagueCompetition} />
        </>
      )}

      {calendarOpen && day && (
        <DateCalendar
          sport={sport}
          competition={leagueCompetition}
          selected={day}
          onPick={(picked) => {
            setCalendarOpen(false);
            go({ date: picked });
          }}
          onClose={() => setCalendarOpen(false)}
        />
      )}
      {searchOpen && <ScoresSearch onClose={() => setSearchOpen(false)} />}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom)+1rem)]">
          <SheetHeader className="px-0 text-left"><SheetTitle>{SPORT_LONG_NAMES[sport]}</SheetTitle></SheetHeader>
          <div className="mt-3 grid grid-cols-3 gap-2" onClick={() => setMoreOpen(false)}>
            {sportHasTeamProfiles(sport) && <MoreTile to="/live/stats/$sport" params={{ sport }} icon={BarChart3} label="Stats" hint="League leaders" />}
            <MoreTile to="/live/analytics/$sport" params={{ sport }} search={{ competition: leagueCompetition, mode: "players" }} icon={ChartNoAxesCombined} label="Graphs" hint="Charts & trends" />
            {sport !== "ufc" && !isEventSport(sport) && <MoreTile to="/live/compare" search={{ sport }} icon={GitCompare} label="Compare" hint="Player seasons" />}
            {hasBBScore(sport) && <MoreTile to="/live/bb-leaders" search={{ sport, range: "season", mode: "game" }} icon={Medal} label="BB Leaders" hint="Best games" />}
            {hasBBScore(sport) && day && <MoreTile to="/live/grades" search={{ sport, date: day }} icon={Medal} label="BB Scores" hint="Today's grades" />}
            {showBracket && <MoreTile to="/live/postseason/$sport" params={{ sport }} icon={Trophy} label="Bracket" hint="Postseason" />}
            <MoreTile to="/brackets" icon={Trophy} label="Bracket challenges" hint="Fill one out" />
            {isProDraftSport(sport) && <MoreTile to="/draft-night" search={{ sport }} icon={Tv} label="Draft Night" hint="The real draft, pick by pick" />}
            {sport === "nfl" && <MoreTile to="/prospects" icon={Search} label="Prospects" hint="Research the draft class" />}
            {(sport === "nfl" || sport === "nba" || sport === "nhl" || sport === "mlb") && <MoreTile to="/mock-draft-monthly" search={{ sport }} icon={ListOrdered} label="BB Mock Draft" hint="Our mock, new every Tuesday" />}
            {(sport === "nfl" || sport === "nba" || sport === "nhl" || sport === "mlb") && <MoreTile to="/real-mock" search={{ sport }} icon={ListOrdered} label="Mock the draft" hint="Real draft, your picks" />}
            {isCardSport(sport) && <MoreTile to="/cards" search={{ view: "locker", u: undefined }} icon={Sparkles} label="Cards" hint="Your collection" />}
            {user && <MoreTile to="/today" icon={Sun} label="My Day" hint="Your teams today" />}
            <MoreTile to="/live/guide/$sport" params={{ sport }} icon={BookOpen} label="How it works" hint={`${SPORT_LONG_NAMES[sport]} rules`} />
            <MoreTile to="/live/leaderboard" icon={Trophy} label="Leaderboards" hint="Picks & games" />
            <MoreTile to="/live/settings" icon={Settings} label="Settings" hint="Sports & alerts" />
          </div>
        </SheetContent>
      </Sheet>
    </LiveShell>
  );
}

/** One big tile in the More sheet. */
function MoreTile({ icon: Icon, label, hint, ...link }: { icon: typeof Trophy; label: string; hint: string; to: string; params?: Record<string, string>; search?: Record<string, unknown> }) {
  return (
    <Link to={link.to as never} params={link.params as never} search={link.search as never} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface-2/60 px-1 text-center active:bg-surface-2">
      <Icon className="h-5 w-5 text-primary" />
      <span className="text-[12px] font-bold">{label}</span>
      <span className="text-[10px] leading-tight text-muted-foreground">{hint}</span>
    </Link>
  );
}

/** "Updated 12s ago · auto-refreshing" — ticks locally so users can trust the board. */
function Freshness({ updatedAt, fetching, live }: { updatedAt: number; fetching: boolean; live: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, []);
  if (!updatedAt) return null;
  const secs = Math.max(0, Math.round((now - updatedAt) / 1000));
  const ago = secs < 10 ? "just now" : secs < 60 ? `${secs}s ago` : `${Math.floor(secs / 60)}m ago`;
  return (
    <p className="-mt-1 mb-2 flex items-center gap-1.5 text-[10px] text-muted-foreground" aria-live="polite">
      <span className={`h-1.5 w-1.5 rounded-full ${fetching ? "animate-pulse bg-primary" : live ? "bg-destructive" : "bg-muted-foreground/50"}`} />
      {fetching ? "Updating…" : `Updated ${ago}`}
      <span aria-hidden>·</span>
      {live ? "Auto-refreshing every few seconds" : "Auto-refreshes"}
    </p>
  );
}
