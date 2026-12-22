import type { CSSProperties } from "react";
import { SPORT_LONG_NAMES, isBaseball } from "@/lib/sports-config";
import { GameLeaders, PreviewNotes } from "@/components/live/game-insights";
import { GameFlowSections } from "@/components/live/game-flow";
import { GameSocial } from "@/components/live/game-social";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, CalendarPlus, ChevronDown, ChevronRight, Eye, EyeOff, MessageCircle, Target, Ticket, Trophy } from "lucide-react";
import { myPlayersInGame, useMyLiveFantasy } from "@/components/live/fantasy-mark";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { EspnImg } from "@/components/espn-img";
import type { OwnerMap } from "@/components/live/feed-v2";
import { getMyLeagueOwners } from "@/lib/live-fantasy.functions";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";

import { APP_NAME } from "@/lib/app-config";
import { SoccerMatchSummary, SoccerShotMap } from "@/components/live/soccer-bits";
import { isEventSport, isSportKey, periodText, sportHasClock, startEventLabel, type SportKey } from "@/lib/sports-config";
import { topPlays } from "@/lib/play-highlights";

import { scoreGameQuery, liveSituationQuery, boxScoreQuery, seedScoreGameFromSlate } from "@/lib/sports-scores-queries";
import { basketballFeedChips, footballPlayAthletes, type FeedChip, type PlayAthlete } from "@/lib/live-feed-details";
import { buildStatLineIndex, playStatLine } from "@/lib/live-stat-lines";
import { SituationPanel } from "@/components/live/situation";
import { FootballField } from "@/components/live/field-map";
import { LiveInjuryRibbon } from "@/components/live/live-injury-ribbon";

import { getScoreGame } from "@/lib/sports-scores.functions";
import { useGameFeedRealtime } from "@/lib/live-realtime";
import { useLivePulse, useLiveWatchReward } from "@/lib/use-live-pulse";
import { useStagedPlays } from "@/lib/use-staged-plays";
import { missingLastPlay, playSentence } from "@/lib/catch-up-play";
import { myFollowsQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { useDesktop } from "@/lib/desktop";
import { LoadingLine } from "@/components/loading";
import { tagPlays, type PlayContext } from "@/lib/play-tags";
import { PregameReady } from "@/components/live/pregame-ready";
import { HalftimeFeedCard, useHalftimePhase } from "@/components/live/halftime-status";
import { halfPeriod, hasHalftime } from "@/lib/halftime";
import { groupLivePlays, PlayRow, splitBasketballSubstitutions, type LivePlay, type PlayMilestone } from "@/components/live/play-row";
import { reviewTimeouts } from "@/lib/play-review";
import { BasketballSubstitutions } from "@/components/live/basketball-substitutions";
import { PlayFeedSkeleton } from "@/components/live/scoreboard-skeleton";
import { BoxScore } from "@/components/live/box-score";
import { GameGrades } from "@/components/live/game-grades";
import { BBScoreInfo } from "@/components/live/bb-score-info";
import { hasBBScore } from "@/lib/bb-score";
import { PredictionPanel } from "@/components/live/prediction-panel";
import { LivePicksPanel } from "@/components/live/live-picks";
import { LiveProps } from "@/components/live/live-props";
import { DriveHook } from "@/components/predict/drive-hook";
import { IfPredict } from "@/components/predict/predict-gate";
import { useWatchGame } from "@/lib/game-presence";
import { GamePager } from "@/components/live/game-pager";
import { maskHidden, useHiddenGames } from "@/lib/hidden-games";
import { ownersForPlay } from "@/lib/live-owners";
import { useDesignMode } from "@/components/design-mode";
import { GameHeader } from "@/components/live/game-header";
import { useGameNeighbors } from "@/lib/scoreboard-order";
import { gameMomentsQuery } from "@/lib/sports-moments-queries";
import { UfcFighterTab, UfcFightCenter } from "@/components/live/ufc";
import { isScopedCompetition, normalizeCompetition } from "@/lib/college-divisions";

/** Drawer label for each sport's situation panel in the live feed. */
function situationLabel(kind: string): string {
  return kind === "mlb" ? "At-bat, pitches & bases" : kind === "basketball" ? "On the floor, runs & fouls" : kind === "hockey" ? "Goalies, penalties & shots" : kind === "soccer" ? "Lineups & match stats" : "Game situation";
}

export const Route = createFileRoute("/live/$gameId")({
  validateSearch: (search: { sport?: string; competition?: string; date?: string; box?: string }) => ({
    sport: isSportKey(search["sport"]) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    date: typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
      ? (search["date"] as string)
      : undefined,
    ...(isScopedCompetition(search.competition) ? { competition: search.competition } : {}),
    // Open straight to a team's box score (e.g. from a Player Card or Moment).
    ...(typeof search["box"] === "string" && /^[A-Za-z0-9]{1,8}$/.test(search["box"]) ? { box: search["box"] as string } : {}),
  }),
  loaderDeps: ({ search }) => ({ sport: search.sport, competition: normalizeCompetition(search.sport, search.competition) }),
  loader: ({ context, params, deps }) => {
    const qc = context.queryClient;
    const opts = scoreGameQuery(deps.sport, params.gameId, deps.competition);
    // Server render (shared links, page titles) and games we know nothing about wait for the read.
    if (typeof window === "undefined" || !seedScoreGameFromSlate(qc, deps.sport, params.gameId, deps.competition)) {
      return qc.ensureQueryData(opts);
    }
    // Opened from a slate: switch screens now with the game header, fill in plays behind it.
    void qc.prefetchQuery(opts);
    return qc.getQueryData(opts.queryKey);
  },
  head: ({ loaderData, params, match }) => {
    const game = loaderData?.game;
    const title = game ? `${game.away.name} vs ${game.home.name} — ${APP_NAME}` : `Live Game Tracker | ${APP_NAME}`;
    const description = game ? `${game.away.name} ${game.away.score} · ${game.home.name} ${game.home.score}. ${game.statusDetail}. Live plays and box scores on BB Sports.` : "Live score, clock and play-by-play for this game.";
    const url = new URL(`/live/${encodeURIComponent(params.gameId)}`, "https://bbsports.app");
    url.searchParams.set("sport", match.search.sport);
    const competition = normalizeCompetition(match.search.sport, match.search.competition);
    if (competition) url.searchParams.set("competition", competition);
    return {
    meta: [
      { title },
      {
        name: "description",
        content: description,
      },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url.toString() },
      { name: "robots", content: game ? "index, follow" : "noindex, follow" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: url.toString() }],
  }; },
  component: GameCenterPage,
});


const EMPTY_EXTRAS = { athletes: [] as PlayAthlete[], chips: [] as FeedChip[], tagged: undefined as PlayContext | undefined, milestones: [] as PlayMilestone[], statLine: "", leadLine: "", athleteLines: [] as string[], assistLine: "" };

/** "End of 1st", "End of Q3"-style label for the period that just finished. */
function periodEndLabel(sport: SportKey, period: number, periodLabel: string) {
  const name = periodText(sport, period, periodLabel);
  return name ? `End of ${name}` : "Period break";
}

/** One feed entry: the play card, plus a score-at-the-break divider under it when a new period started. */
function FeedItem({ children, divider }: { children: React.ReactNode; divider: { label: string; half?: boolean; away: string; home: string; awayScore: number; homeScore: number } | null }) {
  return (
    <>
      {children}
      {divider?.half ? (
        // The break between halves gets a gold band, so the restart is easy to spot when scrolling.
        <li aria-hidden className="my-2.5 flex items-center gap-2 px-1">
          <span className="h-px flex-1 bg-primary/40" />
          <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">
            Halftime · {divider.away} {divider.awayScore}–{divider.homeScore} {divider.home}
          </span>
          <span className="h-px flex-1 bg-primary/40" />
        </li>
      ) : divider ? (
        <li aria-hidden className="my-2 flex items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          <span>{divider.label} · {divider.away} {divider.awayScore}–{divider.homeScore} {divider.home}</span>
          <span className="h-px flex-1 bg-border" />
        </li>
      ) : null}
    </>
  );
}

/** Face + name for a pre-game list row, linking to the player's page when ESPN gives an id. */
function PreviewPerson({ sport, person, right }: { sport: SportKey; person: { team: string; player: string; athleteId?: string; headshot?: string }; right: string }) {
  const body = (
    <span className="flex min-h-10 items-center gap-2 text-[13px]">
      {person.headshot ? <EspnImg src={person.headshot} px={32} alt="" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[9px] font-bold text-muted-foreground">{person.team}</span>}
      <span className="min-w-0 flex-1 truncate">
        <span className="mr-1.5 text-[10px] uppercase text-muted-foreground">{person.team}</span>
        {person.player}
      </span>
      <span className="shrink-0 text-[11px] text-muted-foreground">{right}</span>
      {person.athleteId ? <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : null}
    </span>
  );
  return person.athleteId ? (
    <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: person.athleteId }} search={{ date: undefined }} className="block active:opacity-70">{body}</Link>
  ) : body;
}

/** Add an upcoming game to the phone's calendar (.ics) or Google Calendar. */
function AddToCalendar({ title, start, sport, where, gameId, competition }: { title: string; start: string; sport: SportKey; where: string; gameId: string; competition: string }) {
  const begin = new Date(start);
  if (!Number.isFinite(begin.getTime())) return null;
  const hours = sport === "mlb" ? 3 : sport === "nfl" || sport === "ncaaf" ? 3.5 : sport === "soccer" ? 2 : 2.5;
  const end = new Date(begin.getTime() + hours * 3_600_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const url = `https://bbsports.app/live/${encodeURIComponent(gameId)}?sport=${sport}${competition ? `&competition=${competition}` : ""}`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BB Sports//Live//EN", "BEGIN:VEVENT",
    `UID:${gameId}-${sport}@bbsports.app`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(begin)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${title.replace(/[,;]/g, " ")}`, ...(where ? [`LOCATION:${where.replace(/[,;]/g, " ")}`] : []), `URL:${url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${stamp(begin)}/${stamp(end)}&details=${encodeURIComponent(url)}${where ? `&location=${encodeURIComponent(where)}` : ""}`;
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download={`${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border text-[12px] font-semibold">
        <CalendarPlus className="h-4 w-4 text-primary" /> Add to calendar
      </a>
      <a href={google} target="_blank" rel="noreferrer" className="flex h-10 items-center justify-center rounded-xl border border-border text-[12px] font-semibold">Google Calendar</a>
    </div>
  );
}


function GameCenterPage() {
  const premium = useDesignMode() === "premium";
  const { gameId } = Route.useParams();
  const { sport, competition, date } = Route.useSearch();
  const activeCompetition = normalizeCompetition(sport, competition);
  const gameQuery = useSuspenseQuery(scoreGameQuery(sport, gameId, activeCompetition));
  const { data } = gameQuery;
  // Header-only copy from the slate while the full game read is on its way.
  const loadingFeed = gameQuery.dataUpdatedAt === 0 && gameQuery.isFetching;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const follows = useQuery({ ...myFollowsQuery, enabled: Boolean(user) });

  const game = data?.game ?? null;
  const preview = data?.preview ?? null;
  const allPlays = data?.plays ?? [];
  const live = game?.status === "in";
  // New live plays are released to the screen one card at a time while you watch; opening
  // the game or coming back to it shows what was missed at once (staged-plays.ts).
  // Everything else on the page (score, clock, situation, Moments) reads its own data.
  const { plays, quietThrough } = useStagedPlays(allPlays, live, `${sport}:${activeCompetition}:${gameId}`, gameQuery.dataUpdatedAt);
  // Halftime, "about to end" and the restart (lib/halftime.ts). Uses the full play list so the
  // end-of-half play's time is there even while new cards are still being released.
  const halftime = useHalftimePhase(
    gameId,
    game ? { sport, status: game.status, period: game.period, clock: game.clock, statusDetail: game.statusDetail ?? "" } : null,
    allPlays,
  );
  const moments = useQuery({ ...gameMomentsQuery(sport, gameId, live, activeCompetition), enabled: Boolean(game) && game?.status !== "pre" });
  const situation = useQuery(liveSituationQuery(sport, gameId, game?.status ?? "pre", activeCompetition));
  useGameFeedRealtime(sport, gameId, Boolean(game) && game?.status !== "post", activeCompetition);
  useLivePulse(sport, gameId, activeCompetition, live);
  useLiveWatchReward(sport, gameId, activeCompetition, live, Boolean(user));
  useWatchGame(gameId, sport);

  // Swipe between the games of this slate, in scoreboard order.
  const navigate = useNavigate();
  const { games: rawSlateGames, index, total, prevId, nextId } = useGameNeighbors(sport, date, gameId, activeCompetition);
  // Spoiler shield: hidden games show no score in the strip, and a hidden game opens behind a cover.
  const { hidden: hiddenGames, isHidden, toggle: toggleHidden } = useHiddenGames();
  const slateGames = useMemo(() => maskHidden(rawSlateGames ?? [], hiddenGames), [rawSlateGames, hiddenGames]);
  const hiddenHere = isHidden(gameId);
  const goToGame = (id: string | null) => {
    if (!id) return;
    void navigate({ to: "/live/$gameId", params: { gameId: id }, search: { sport, date, ...(competition ? { competition } : {}) }, replace: true });
  };
  useEffect(() => {
    for (const id of [prevId, nextId]) {
      if (id) void queryClient.prefetchQuery(scoreGameQuery(sport, id, activeCompetition));
    }
  }, [prevId, nextId, sport, activeCompetition, queryClient]);


  const [followOverride, setFollowOverride] = useState<boolean | null>(null);
  const following = followOverride ?? (follows.data?.games ?? []).includes(gameId);
  const myFantasy = useMyLiveFantasy(sport);
  // New feed preview: site admin only, football only, switched on per device.
  const { isSiteAdmin } = useAuth();
  // New feed (Nov 23, 2026): every sport. Slim header, compact cards, ownership dots;
  // each sport's own details stay (strip in the header, situation drawer, card lines).
  const v2 = true;
  const ownersQ = useQuery({
    queryKey: ["live-owners", user?.id ?? null, sport],
    queryFn: () => getMyLeagueOwners({ data: { sport } }),
    enabled: Boolean(user) && ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaamb", "wnba"].includes(sport),
    staleTime: 5 * 60_000,
  });
  const owners: OwnerMap = ownersQ.data?.owners ?? {};
  const myInGame = game ? myPlayersInGame(myFantasy, game.home.code, game.away.code) : [];
  const toggleFollow = async () => {
    const next = !following;
    setFollowOverride(next);
    try {
      await toggleGameFollow({ data: { gameId, follow: next } });
      await queryClient.invalidateQueries({ queryKey: ["live-follows"] });
      toast.success(next ? "Following this game." : "Stopped following this game.");
    } catch {
      toast.error("Couldn't update that. Try again.");
      setFollowOverride(!next);
      return;
    }
    setFollowOverride(null);
  };
  const latest = plays[0];
  // Football: the play ESPN's situation already describes but the play-by-play hasn't delivered yet.
  const footballCard = situation.data?.card?.kind === "football" ? situation.data.card : null;
  const justIn = live && footballCard ? missingLastPlay(footballCard.lastPlay, allPlays) : "";
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<"feed" | "game" | "away" | "home" | "chat">("feed");
  const [picksOpen, setPicksOpen] = useState(false);
  const desktop = useDesktop();
  // Sticky score bar: shows once the big header scrolls out of view.
  const headerEnd = useRef<HTMLDivElement>(null);
  const [headerGone, setHeaderGone] = useState(false);
  useEffect(() => {
    const el = headerEnd.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setHeaderGone(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 0)), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  });
  const boxTeam = Route.useSearch().box;
  const [boxApplied, setBoxApplied] = useState(false);
  useEffect(() => {
    if (!boxTeam || boxApplied || !game) return;
    const code = boxTeam.toUpperCase();
    setTab(code === game.home.code?.toUpperCase() ? "home" : code === game.away.code?.toUpperCase() ? "away" : "game");
    setBoxApplied(true);
  }, [boxTeam, boxApplied, game]);
  const [preTab, setPreTab] = useState<"overview" | "injuries" | "matchup" | "chat">("overview");
  const [feedView, setFeedView] = useState<"all" | "scoring" | "key">("all");
  const highlights = useMemo(() => topPlays(sport, plays, 60), [sport, plays]);

  // Fallback field graphic, drawn from the newest play when the live situation
  // feed has nothing for this game.
  const footballField = useMemo(() => {
    if (sport !== "nfl" && sport !== "ncaaf") return null;
    const spot = plays.find((p) => p.endPct != null || p.startPct != null);
    if (!spot) return null;
    const ballPct = spot.endPct ?? spot.startPct ?? null;
    if (ballPct == null) return null;
    return { ballPct, firstDownPct: null, team: spot.team ?? "", label: spot.yardLine ?? "" };
  }, [sport, plays]);

  const puck = useMemo(() => {
    if (sport !== "nhl") return undefined;
    const spot = plays.find((p) => p.coordX != null && p.coordY != null);
    return spot ? { x: spot.coordX ?? null, y: spot.coordY ?? null } : undefined;
  }, [sport, plays]);

  const playTags = useMemo(
    () => (game ? tagPlays(sport, plays, { home: game.home.code, away: game.away.code, final: game.status === "post" }) : new Map()),
    [sport, plays, game?.home.code, game?.away.code, game?.status],
  );
  const separatedPlays = useMemo(() => splitBasketballSubstitutions(sport, plays), [plays, sport]);
  const shownSubstitutions = useMemo(
    () => feedView === "key" ? [] : separatedPlays.substitutions,
    [feedView, separatedPlays.substitutions],
  );
  const shownPlays = useMemo(() => {
    const source = feedView === "key"
      ? splitBasketballSubstitutions(sport, [...highlights].sort((a, b) => b.sequence - a.sequence)).action
      : feedView === "scoring"
        ? separatedPlays.action.filter((p) => p.isScoring)
        : separatedPlays.action;
    return groupLivePlays(sport, source);
  }, [feedView, highlights, separatedPlays.action, sport]);
  // Timeouts that were really video reviews (ESPN logs them as plain timeouts).
  const reviews = useMemo(() => reviewTimeouts(plays), [plays]);
  // Long games: draw the newest plays first, older ones on request.
  const [feedLimit, setFeedLimit] = useState(80);
  useEffect(() => setFeedLimit(80), [gameId, feedView]);
  const momentsBySequence = useMemo(() => {
    const all = moments.data?.moments ?? [];
    const map = new Map<number, typeof all>();
    for (const moment of all) {
      // Existing MLB stat moments may have been built from season-total blocks.
      // Play-triggered moments are authoritative and remain visible.
      if (isBaseball(moment.sport) && moment.triggerSequence == null) continue;
      const target = moment.triggerSequence == null
        ? plays.find((play) => moment.athleteId && play.athleteId === moment.athleteId && (play.isScoring || play.isTurnover))
          ?? plays.find((play) => moment.athleteId && play.athleteId === moment.athleteId)
          ?? plays.find((play) => moment.teamCode && play.team === moment.teamCode && (play.isScoring || play.isTurnover))
        : plays.find((play) => play.sequence === moment.triggerSequence);
      if (!target) continue;
      map.set(target.sequence, [...(map.get(target.sequence) ?? []), moment]);
    }
    return map;
  }, [moments.data, plays]);

  // The box score doubles as the source for each player's running stat line
  // beside their play cards. Same cached query the box-score tab uses.
  const boxForStats = useQuery({
    ...boxScoreQuery(sport, gameId, live, activeCompetition),
    enabled: Boolean(game) && tab === "feed" && game?.status !== "pre",
  });
  // A new play means the box score (stat lines on cards) and the field/court
  // situation probably moved: refresh them right away instead of waiting for
  // their own slow timers. Throttled so a burst of plays makes one refresh.
  const newestSeq = allPlays[0]?.sequence ?? null;
  const lastPoke = useRef(0);
  useEffect(() => {
    if (!live || newestSeq == null) return;
    const wait = Math.max(0, 2_500 - (Date.now() - lastPoke.current));
    const t = window.setTimeout(() => {
      lastPoke.current = Date.now();
      void queryClient.invalidateQueries({ queryKey: boxScoreQuery(sport, gameId, live, activeCompetition).queryKey });
      void queryClient.invalidateQueries({ queryKey: liveSituationQuery(sport, gameId, "in", activeCompetition).queryKey });
    }, wait);
    return () => window.clearTimeout(t);
  }, [newestSeq, live, sport, gameId, activeCompetition, queryClient]);
  // The down and spot in the header move as soon as ESPN's situation does, often before the
  // play reaches the play-by-play. Re-read the situation then, so its last-play text can show
  // as a "Just in" card until the real card lands.
  const headerDown = game?.situation ?? "";
  useEffect(() => {
    if (!live || !headerDown || (sport !== "nfl" && sport !== "ncaaf")) return;
    const wait = Math.max(0, 1_500 - (Date.now() - lastPoke.current));
    const t = window.setTimeout(() => {
      lastPoke.current = Date.now();
      void queryClient.invalidateQueries({ queryKey: liveSituationQuery(sport, gameId, "in", activeCompetition).queryKey });
    }, wait);
    return () => window.clearTimeout(t);
  }, [headerDown, live, sport, gameId, activeCompetition, queryClient]);

  const statIndex = useMemo(
    () => buildStatLineIndex(sport, boxForStats.data?.tables ?? [], game?.status ?? "pre"),
    [sport, boxForStats.data, game?.status],
  );

  const feedChips = useMemo(() => {
    const totals = new Map<string, number>();
    const stats = boxForStats.data?.teamStats;
    const row = stats?.rows.find(r => /^(TO|turnovers|total turnovers)$/i.test(r.label));
    if (row) stats?.columns.forEach((team, i) => {
      const value = row.values[i];
      if (value && /^\d+$/.test(value)) totals.set(team, Number(value));
    });
    return basketballFeedChips(sport, plays, totals);
  }, [sport, plays, boxForStats.data]);


  const liveStatus = !game
    ? ""
    : sportHasClock(sport)
      ? `${periodText(sport, game.period, game.periodLabel)} ${game.clock}`.trim()
      : game.statusDetail || periodText(sport, game.period, game.periodLabel);

  const startLabel = startEventLabel(sport);
  const ufc = sport === "ufc";
  const statusLine = !game
    ? ""
    : live
      ? liveStatus
      : game.status === "post"
        ? "Final"
        : game.statusDetail || "Scheduled";

  const homeCode = game?.home.code ?? "", homeLogo = game?.home.logo ?? "", awayCode = game?.away.code ?? "", awayLogo = game?.away.logo ?? "";
  // Stable across renders so memoized play rows don't redraw on every tick.
  const logoFor = useCallback((code: string) =>
    code ? (code === homeCode ? homeLogo : code === awayCode ? awayLogo : "") : "",
    [homeCode, homeLogo, awayCode, awayLogo]);
  // Everything a row needs besides the play itself. Each row keeps the same
  // object until its content really changes, so memoized rows don't redraw
  // when a different play arrives (the athlete match is regex-heavy, so it is
  // cached per play and box-score version).
  type RowExtras = { athletes: PlayAthlete[]; chips: FeedChip[]; tagged: PlayContext | undefined; milestones: PlayMilestone[]; statLine: string; leadLine: string; athleteLines: string[]; assistLine: string };
  const extrasCache = useRef(new Map<number, { key: string; value: RowExtras }>());
  const athleteCache = useRef(new WeakMap<object, { tables: unknown; athletes: PlayAthlete[] }>());
  useEffect(() => { extrasCache.current = new Map(); }, [gameId]);
  const rowExtras = useMemo(() => {
    const tables = boxForStats.data?.tables ?? [];
    const map = new Map<number, RowExtras>();
    for (const play of shownPlays) {
      const cachedAthletes = athleteCache.current.get(play);
      const athletes = cachedAthletes && cachedAthletes.tables === tables ? cachedAthletes.athletes : footballPlayAthletes(sport, play, tables);
      if (!cachedAthletes || cachedAthletes.tables !== tables) athleteCache.current.set(play, { tables, athletes });
      const fresh: RowExtras = {
        athletes,
        chips: play.groupedSequences.flatMap((sequence) => feedChips.get(sequence) ?? []),
        tagged: play.groupedSequences.map((s) => playTags.get(s)).find(Boolean),
        milestones: play.groupedSequences.flatMap((sequence) => momentsBySequence.get(sequence) ?? []),
        statLine: playStatLine(statIndex, play),
        // Fan-style lines under each name ("61 yd, 5 rec"): the lead player, everyone in a
        // football play (receiver, passer, tackler…), and a basketball assist.
        leadLine: playStatLine(statIndex, play, "real"),
        athleteLines: athletes.map((a) => playStatLine(statIndex, { ...play, athleteId: a.id, athleteName: a.name, athleteRole: a.role, team: a.team }, "real")),
        assistLine: play.assistName ? playStatLine(statIndex, { ...play, athleteId: "", athleteName: play.assistName, athleteRole: "", text: `${play.assistName} assists`, playType: "Assist" }, "real") : "",
      };
      const key = JSON.stringify(fresh);
      const prev = extrasCache.current.get(play.sequence);
      const value = prev && prev.key === key ? prev.value : fresh;
      if (value === fresh) extrasCache.current.set(play.sequence, { key, value });
      map.set(play.sequence, value);
    }
    return map;
  }, [shownPlays, sport, boxForStats.data?.tables, feedChips, playTags, momentsBySequence, statIndex]);

  const refreshNow = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const fresh = await getScoreGame({ data: { sport, competition: activeCompetition, gameId, force: true } });
      queryClient.setQueryData(["score-game", sport, activeCompetition, gameId], fresh);
    } catch {
      await queryClient.invalidateQueries({ queryKey: ["score-game", sport, activeCompetition, gameId] });
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };


  // Computer only: the box score sits beside the play feed once a game has started.
  // Mounted only on a computer so phones and the app never load a second box score.
  const deskSide = desktop && Boolean(game) && game?.status !== "pre" && !ufc;

  return (
    <LiveShell
      wide={deskSide}
      title={game ? `${game.away.code} ${ufc ? "vs" : "@"} ${game.home.code}` : ufc ? "Fight" : "Game"}
      subtitle={
        game
          ? [
              game.seasonType === "preseason"
                ? "Preseason"
                : game.seasonType === "postseason"
                  ? "Playoffs"
                  : "",
              hiddenHere ? "Scores hidden" : statusLine,
              game.broadcast,
            ]
              .filter(Boolean)
              .join(" · ")
          : undefined
      }
      back
      backSearch={{ sport, competition, date }}
    >
      {premium && game ? <div className="relative -mx-3 -mt-2"><div aria-hidden className="bb-team-wash" style={{ "--team-a": game.away.color ? `#${game.away.color.replace("#", "")}` : "transparent", "--team-b": game.home.color ? `#${game.home.color.replace("#", "")}` : "transparent" } as CSSProperties} /></div> : null}
      <GamePager
        index={index}
        total={total}
        hasPrev={Boolean(prevId)}
        hasNext={Boolean(nextId)}
        onPrev={() => goToGame(prevId)}
        onNext={() => goToGame(nextId)}
        games={slateGames}
        activeGameId={gameId}
        sport={sport}
        onSelect={goToGame}
      >
      {!game ? (
        <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          <p>{gameQuery.isLoading ? "Loading the game…" : "This game is not available right now."}</p>
          {!gameQuery.isLoading ? <button type="button" onClick={() => void gameQuery.refetch()} className="mt-2 rounded-md border border-border px-3 py-1.5 text-[12px] font-semibold uppercase text-primary">Try again</button> : null}
        </div>
      ) : hiddenHere ? (
        <div className="rounded-2xl border border-border bg-surface-1 px-5 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2"><EyeOff className="h-6 w-6 text-muted-foreground" aria-hidden /></span>
          <p className="mt-3 text-base font-extrabold">{game.away.code} {ufc ? "vs" : "@"} {game.home.code}</p>
          <p className="mt-1 text-sm text-muted-foreground">You hid this game. No score, plays or stats are shown until you bring it back.</p>
          <button type="button" onClick={() => toggleHidden(gameId)} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
            <Eye className="h-4 w-4" aria-hidden /> Show this game
          </button>
        </div>
      ) : (
        <>
           <GameHeader
             sport={sport}
             competition={activeCompetition}
             game={game}
             statusLine={statusLine}
             live={live}
             card={situation.data?.card ?? null}
             fallbackBallPct={footballField?.ballPct ?? null}
             gameId={gameId}
             signedIn={Boolean(user)}
             following={following}
             refreshing={refreshing}
             onRefresh={() => void refreshNow()}
             onFollow={() => void toggleFollow()}
             date={date}
             stubsSearch={(game.status === "in" || game.status === "post") && !isEventSport(sport)
               ? { ...(game.status === "in" ? { here: "1" } : {}), sport, date: game.gameDate, game: gameId, ...(activeCompetition ? { competition: activeCompetition } : {}) }
               : null}
             compact={v2}
             halftime={halftime}
           />

          <div ref={headerEnd} aria-hidden className="h-px" />
          {sport === "soccer" ? <SoccerMatchSummary game={game} live={live} /> : null}

          {/* Favorite-team toggles live in the header's alerts / actions menu, so the feed starts higher. */}

          {!premium && (game.status === "in" || game.status === "post") && !isEventSport(sport) && (
            <Link
              to="/stubs/new"
              search={{ ...(game.status === "in" ? { here: "1" as const } : {}), sport, date: game.gameDate, game: gameId, ...(activeCompetition ? { competition: activeCompetition } : {}) }}
              className="mt-2 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/8 px-3 py-2 text-[12px] font-semibold text-primary"
            >
              <Ticket className="h-4 w-4 -rotate-12" />
              <span className="min-w-0 flex-1 truncate">{game.status === "in" ? "At this game? Check in to Stubs" : "Were you there? Add it to your Stubs"}</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </Link>
          )}

          {game.status === "pre" && !ufc && (
            <div role="tablist" aria-label="Game sections" className="sticky top-0 z-20 mb-2 mt-2 grid grid-cols-4 border-b border-border bg-background/95 backdrop-blur">
              {(["overview", "injuries", "matchup", "chat"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={preTab === t} onClick={() => setPreTab(t)}
                  className={`relative h-10 text-[13px] font-semibold capitalize ${preTab === t ? "text-primary" : "text-foreground/80"}`}>
                  {t === "injuries" ? `Injuries${preview?.injuries?.length ? ` ${preview.injuries.length}` : ""}` : t}
                  {preTab === t ? <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" /> : null}
                </button>
              ))}
            </div>
          )}
          {/* Before the event starts, picks lead; once live, the feed comes first. */}
          {game.status === "pre" && !ufc && preTab === "overview" ? <PregameReady startTime={game.startTime ?? null} statusDetail={game.statusDetail} /> : null}
          {game.status === "pre" && game.startTime && (ufc || preTab === "overview") ? (
            <AddToCalendar title={`${game.away.name} ${ufc ? "vs" : "at"} ${game.home.name}`} start={game.startTime} sport={sport} where={preview?.venue ?? ""} gameId={gameId} competition={activeCompetition} />
          ) : null}
          {game.status === "pre" && (ufc || preTab === "overview") ? (
            <Link to="/live/guide/$sport" params={{ sport }} className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5 text-[13px] active:opacity-70">
              <BookOpen className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1"><b>New to {SPORT_LONG_NAMES[sport]}?</b> <span className="text-muted-foreground">The rules in plain English, with examples.</span></span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : null}
          {game.status === "pre" && ufc ? <UfcFightCenter gameId={gameId} /> : null}
          {game.status === "pre" && !ufc && preTab === "overview" ? <LivePicksPanel sport={sport} gameId={gameId} competition={activeCompetition} status="pre" /> : null}
          {game.status === "pre" && (ufc || preTab === "overview") && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
          {game.status === "pre" && (ufc || preTab === "overview") && <IfPredict><DriveHook sport={sport} /></IfPredict>}

          {game.status === "pre" && preview && (
            <>
              {(ufc || preTab === "overview") && (preview.venue || preview.odds || preview.broadcast) && (
                <section className="mt-2 grid grid-cols-2 border-y border-border/60">
                  {[
                    { label: "Venue", value: [preview.venue, preview.location].filter(Boolean).join(" · ") },
                    { label: "Class", value: ufc ? preview.odds : "" },
                    { label: "TV", value: preview.broadcast },
                    {
                      label: startLabel,
                      value: game.startTime
                        ? new Date(game.startTime).toLocaleString(undefined, {
                            weekday: "short",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "",
                    },
                  ]
                    .filter((x) => x.value)
                    .map((x) => (
                      <div key={x.label} className="border-b border-border/50 px-2 py-1.5 odd:border-r">
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{x.label}</p>
                        <p className="mt-0.5 text-[13px] leading-snug">{x.value}</p>
                      </div>
                    ))}
                </section>
              )}

              {(ufc || preTab === "overview" || preTab === "injuries") && (
                <PreviewNotes
                  weather={ufc || preTab === "overview" ? preview.weather ?? "" : ""}
                  injuries={ufc || preTab === "injuries" ? preview.injuries ?? [] : []}
                />
              )}
              {!ufc && preTab === "injuries" && !(preview.injuries ?? []).length && (
                <p className="mt-2 rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No injuries reported for this game.</p>
              )}

              {(ufc || preTab === "matchup") && preview.probables.length > 0 && (
                <section className="mt-2 border-t border-border/70 pt-2">
                  <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Probable starters
                  </h2>
                  <ul className="space-y-1.5">
                    {preview.probables.map((p, i) => (
                      <li key={`${p.player}-${i}`}>
                        <PreviewPerson sport={sport} person={p} right={p.detail || p.label} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(ufc || preTab === "matchup") && preview.teamForm.some((t) => t.results.length > 0) && (
                <section className="mt-2 border-t border-border/70 pt-2">
                  <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Recent form
                  </h2>
                  <ul className="space-y-1.5">
                    {preview.teamForm.map((t) => (
                      <li key={t.team} className="flex items-center gap-2">
                        <span className="w-10 shrink-0 text-[11px] uppercase text-muted-foreground">{t.team}</span>
                        <span className="flex gap-1">
                          {t.results.map((r, i) => (
                            <span
                              key={i}
                              className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold ${
                                r.startsWith("W")
                                  ? "bg-primary/15 text-primary"
                                  : r.startsWith("L")
                                    ? "bg-destructive/15 text-destructive"
                                    : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {r.slice(0, 1)}
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(ufc || preTab === "matchup") && preview.leaders.length > 0 && (
                <section className="mt-2 border-t border-border/70 pt-2">
                  <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Players to watch
                  </h2>
                  <ul className="space-y-1.5">
                    {preview.leaders.slice(0, 6).map((l, i) => (
                      <li key={`${l.player}-${i}`}>
                        <PreviewPerson sport={sport} person={l} right={[l.label, l.detail].filter(Boolean).join(" · ")} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(ufc || preTab === "matchup") && preview.lastMeetings.length > 0 && (
                <section className="mt-2 border-t border-border/70 pt-2">
                  <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Season series
                  </h2>
                  <ul className="space-y-1 text-[12px] text-muted-foreground">
                    {preview.lastMeetings.map((m, i) => (
                      <li key={i} className="truncate">
                        {[m.date, m.text].filter(Boolean).join(" — ")}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(ufc || preTab === "matchup") && preview.headlines.length > 0 && (
                <section className="mt-2 border-t border-border/70 pt-2">
                  <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Around the game
                  </h2>
                  <ul className="space-y-1 text-[12px] leading-snug">
                    {preview.headlines.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          {game.status !== "pre" && (
            <section className="mt-2">
               {game.status === "post" && !ufc ? (
                 <section className="mb-3 overflow-hidden rounded-xl border border-border bg-surface-2/45">
                   <p className="border-b border-border/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Final recap</p>
                   <div className="px-2 py-2"><BoxScore sport={sport} gameId={gameId} live={false} game={game} competition={activeCompetition} view="game" part="linescore" /></div>
                   {(game.leaders ?? []).length > 0 ? (
                     <div className="border-t border-border/60 px-2 py-2"><GameLeaders leaders={(game.leaders ?? []).slice(0, 4)} awayCode={game.away.code} homeCode={game.home.code} live={false} awayColor={game.away.color} homeColor={game.home.color} /></div>
                   ) : null}
                   {highlights.length > 0 ? (
                     <div className="border-t border-border/60 px-3 py-2">
                       <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Biggest plays</p>
                       <ol className="space-y-1">
                         {highlights.slice(0, 3).map((h) => (
                           <li key={h.sequence} className="flex gap-2 text-[12px] leading-snug">
                             <span className="w-14 shrink-0 text-[10px] font-semibold uppercase text-muted-foreground">{periodText(sport, h.period, h.periodLabel)}{sportHasClock(sport) && h.clock ? ` ${h.clock}` : ""}</span>
                             <span className="min-w-0 flex-1 line-clamp-2">{h.text}</span>
                           </li>
                         ))}
                       </ol>
                     </div>
                   ) : null}
                   <button type="button" onClick={() => setTab("game")} className="flex h-10 w-full items-center justify-center gap-1 border-t border-border/60 text-[12px] font-semibold text-primary">Flow chart, team stats and BB Scores <ChevronRight className="h-3.5 w-3.5" /></button>
                 </section>
               ) : null}
                <div className="sticky top-0 z-20 mb-2 border-b border-border bg-background/95 backdrop-blur">
                {headerGone ? (
                  <div className="flex items-center justify-between gap-2 border-b border-border/60 px-1 py-1.5" aria-live="polite">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {game.away.logo ? <EspnImg src={game.away.logo} px={18} alt="" className="h-[18px] w-[18px] object-contain" /> : null}
                      <span className="text-[13px] font-bold">{game.away.code}</span>
                      <span className="font-display text-lg leading-none tabular-nums">{ufc ? "" : game.away.score}</span>
                    </span>
                    <span className={`truncate text-[11px] font-semibold ${live ? "text-destructive" : "text-muted-foreground"}`}>{statusLine}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="font-display text-lg leading-none tabular-nums">{ufc ? "" : game.home.score}</span>
                      <span className="text-[13px] font-bold">{game.home.code}</span>
                      {game.home.logo ? <EspnImg src={game.home.logo} px={18} alt="" className="h-[18px] w-[18px] object-contain" /> : null}
                    </span>
                  </div>
                ) : null}
                <div role="tablist" className={`grid ${ufc ? "grid-cols-4" : "grid-cols-5"}`}>
                  {(ufc ? (["feed", "away", "home", "chat"] as const) : (["feed", "game", "away", "home", "chat"] as const)).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setTab(t)}
                      className={`relative h-11 text-[14px] font-semibold transition-colors ${tab === t ? "text-primary" : "text-foreground/85"}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {t === "chat" ? <MessageCircle className="h-3.5 w-3.5" aria-hidden /> : null}
                        {t === "feed" ? (ufc ? "Fight" : "Feed") : t === "game" ? "Game" : t === "chat" ? "Chat" : t === "away" ? game.away.code : game.home.code}
                        {t === "feed" && live ? <span className="size-1.5 animate-pulse rounded-full bg-destructive" /> : null}
                      </span>
                      {tab === t ? <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" /> : null}
                    </button>
                  ))}
                </div>
                </div>
              {live && !ufc && tab !== "feed" && tab !== "chat" ? (
                <button type="button" onClick={() => setPicksOpen(true)} className="mb-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 text-[12px] font-bold text-primary">
                  <Target className="h-3.5 w-3.5" /> Make a free Live Pick
                </button>
              ) : null}
              {tab === "chat" ? (
                <GameSocial key={`${sport}:${activeCompetition}:${gameId}`} sport={sport} competition={activeCompetition} gameId={gameId} />
              ) : tab === "game" ? (
                <div className="space-y-4">
                  <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="linescore" />
                  {!ufc ? <GameFlowSections sport={sport} plays={plays} away={game.away} home={game.home} broadcast={game.broadcast ?? ""} slot="top" gameId={gameId} competition={activeCompetition} live={live} /> : null}
                  <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="stats" />
                  {sport === "soccer" ? <SoccerShotMap plays={allPlays} home={game.home} away={game.away} /> : null}
                  {!ufc ? <GameFlowSections sport={sport} plays={plays} away={game.away} home={game.home} slot="bottom" gameId={gameId} competition={activeCompetition} live={live} /> : null}
                  {!ufc ? <GameLeaders leaders={game.leaders ?? []} awayCode={game.away.code} homeCode={game.home.code} live={live} awayColor={game.away.color} homeColor={game.home.color} /> : null}
                  {hasBBScore(sport) ? (
                    <section>
                      <div className="mb-1 flex items-center justify-between"><h3 className="font-display text-[15px] uppercase">BB Scores</h3><BBScoreInfo /></div>
                      <GameGrades sport={sport} gameId={gameId} live={live} />
                    </section>
                  ) : null}
                </div>
              ) : (tab === "away" || tab === "home") && ufc ? (
                <div className="space-y-3">
                  <UfcFighterTab gameId={gameId} side={tab} />
                  <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view={tab} />
                </div>
              ) : tab === "away" || tab === "home" ? (
                <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view={tab} />
              ) : (
                 // Computer (desk:): the play feed gets the box score beside it.
                 <div className={deskSide ? "desk:grid desk:grid-cols-[minmax(0,1fr)_380px] desk:items-start desk:gap-5" : undefined}>
                 <div className="min-w-0">
                    {situation.data?.card?.kind === "football" ? null : situation.data?.card && v2 && situation.data.card.kind !== "final" ? (
                      // Each sport's full situation (at-bat & pitches, who's on the floor, goalies &
                      // penalties, lineups) stays one tap away instead of filling the top of the feed.
                      <details className="group mb-1.5 border-b border-border/50">
                        <summary className="flex h-8 cursor-pointer list-none items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">
                          <span className="min-w-0 flex-1 truncate">{situationLabel(situation.data.card.kind)}</span>
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <div className="pb-1.5">
                          <SituationPanel
                            card={situation.data.card}
                            homeCode={game.home.code}
                            awayCode={game.away.code}
                            puck={puck}
                            fallbackBallPct={footballField?.ballPct ?? null}
                            plays={plays}
                          />
                        </div>
                      </details>
                    ) : situation.data?.card && !v2 ? (
                       <div className="mb-1.5 opacity-90">
                        <SituationPanel
                          card={situation.data.card}
                          homeCode={game.home.code}
                          awayCode={game.away.code}
                          puck={puck}
                          fallbackBallPct={footballField?.ballPct ?? null}
                          plays={plays}
                        />
                      </div>
                    ) : footballField && !v2 ? (
                      <div className="mb-2 border-y border-border/50 bg-card/35 px-2 py-1 opacity-90">
                        <FootballField
                          ballPct={footballField.ballPct}
                          firstDownPct={footballField.firstDownPct}
                          homeCode={game.home.code}
                          awayCode={game.away.code}
                          possession={footballField.team}
                          label={footballField.label}
                        />
                      </div>
                    ) : ufc ? (
                      <div className="mb-2 opacity-90"><UfcFightCenter gameId={gameId} /></div>
                    ) : null}
                    {/* Kept to two short rows so 2–3 plays still show on the first screen. */}
                    {!ufc && (plays.length > 0 || live) ? (
                      <div className="mb-1.5 flex items-center gap-1">
                        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto no-scrollbar" role="tablist" aria-label="Which plays">
                          {(["all", "scoring", "key"] as const).map((v) => (
                            <button key={v} type="button" role="tab" aria-selected={feedView === v} onClick={() => setFeedView(v)}
                              className={`h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold uppercase ${feedView === v ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                              {v === "all" ? "All" : v === "scoring" ? "Scoring" : "Key plays"}
                            </button>
                          ))}
                        </div>
                        {live ? (
                          <button type="button" onClick={() => setPicksOpen(true)} className="flex h-7 shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 text-[11px] font-bold uppercase text-primary">
                            <Target className="h-3 w-3" /> Live Pick
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {!v2 && myInGame.length > 0 ? (
                      <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar" aria-label="Your players in this game">
                        <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary"><Trophy className="h-3 w-3" />Yours</span>
                        {myInGame.map((m) => (
                          <Link key={m.id} to="/live/player/$sport/$playerId" params={{ sport, playerId: m.id }} search={{ date: undefined }} className="flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border border-primary/30 bg-primary/5 px-2 text-[11px] font-semibold active:opacity-70" title={m.leagues.map((l) => `${l.team} · ${l.league}`).join(", ")}>
                            {m.name}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                    {v2 ? null : <LiveInjuryRibbon plays={plays} live={live} />}
                    {feedView === "all" ? <BasketballSubstitutions sport={sport} plays={shownSubstitutions} /> : null}
                     {shownPlays.length === 0 && loadingFeed ? (
                    <PlayFeedSkeleton fallback={<LoadingLine className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Loading plays…</LoadingLine>} />
                  ) : shownPlays.length === 0 ? (
                    <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                      {ufc
                        ? "Round starts, round ends and the result appear in the fight timeline above as they happen."
                        : game.status === "post"
                          ? feedView === "all" ? "No plays were recorded for this game." : "No plays match this filter."
                          : feedView === "all" ? "No plays yet." : "No plays match this filter yet."}
                    </p>
                  ) : (
                     <>
                     {justIn && feedView === "all" ? (
                       <div className="mb-2 overflow-hidden rounded-xl border border-primary/40 bg-primary/5" role="status" aria-live="polite">
                         <div className="flex items-center gap-1.5 border-b border-border/40 bg-primary/10 px-2.5 py-1.5 text-[10px] font-semibold uppercase text-primary">
                           <span className="size-1.5 animate-pulse rounded-full bg-destructive" />Just in
                           <span className="ml-auto text-muted-foreground">Full play card coming</span>
                         </div>
                         <p className="break-words px-3 py-2.5 text-[14px] leading-snug text-foreground">{playSentence(justIn)}</p>
                       </div>
                     ) : null}
                     {feedView === "all" ? <HalftimeFeedCard phase={halftime} sport={sport} away={game.away} home={game.home} /> : null}
                     <ol aria-label="Live play-by-play">
                         {shownPlays.slice(0, feedLimit).map((play, i, list) => {
                           const extras = rowExtras.get(play.sequence) ?? EMPTY_EXTRAS;
                           // Plays are newest first: a divider sits under the first play of each period.
                           const older = list[i + 1];
                           const divider = feedView === "all" && older && older.period !== play.period ? older : null;
                           return (
                         <FeedItem key={`${sport}:${activeCompetition}:${gameId}:${play.sequence}`} divider={divider ? { label: hasHalftime(sport) && divider.period === halfPeriod(sport) ? "Halftime" : periodEndLabel(sport, divider.period, divider.periodLabel), half: hasHalftime(sport) && divider.period === halfPeriod(sport), away: game.away.code, home: game.home.code, awayScore: divider.awayScore, homeScore: divider.homeScore } : null}>
                         <PlayRow
                          sport={sport}
                          play={play}
                          home={game.home.code}
                          away={game.away.code}
                          logoFor={logoFor}
                           latest={shownPlays[0]?.sequence === play.sequence}
                           arrive={shownPlays[0]?.sequence === play.sequence && play.sequence > quietThrough}
                           scoredBy={play.isScoring && older
                             ? play.homeScore > older.homeScore && play.awayScore === older.awayScore ? game.home.code
                               : play.awayScore > older.awayScore && play.homeScore === older.homeScore ? game.away.code : ""
                             : ""}
                            milestones={extras.milestones}
                           live={live}
                           mine={Boolean(play.athleteId && myFantasy.has(play.athleteId))}
                           athletes={extras.athletes}
                           chips={extras.chips}
                           statLine={extras.statLine}
                           leadLine={extras.leadLine}
                           athleteLines={extras.athleteLines}
                           assistLine={extras.assistLine}
                           tagged={extras.tagged}
                           gameId={gameId}
                           competition={activeCompetition}
                           review={reviews.get(play.sequence)}
                           compact={v2}
                           owners={v2 && play.athleteId ? ownersForPlay(owners[play.athleteId], play.team) : undefined}
                         />
                         </FeedItem>
                         );})}
                    </ol>
                    {shownPlays.length > feedLimit ? (
                      <button type="button" onClick={() => setFeedLimit((n) => n + 120)} className="mt-2 h-10 w-full rounded-xl border border-border text-[12px] font-semibold">
                        Show earlier plays ({shownPlays.length - feedLimit} more)
                      </button>
                    ) : null}
                    </>
                  )}
                 </div>
                 {deskSide ? (
                   <aside aria-label="Box score" className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] space-y-4 overflow-y-auto pb-4 desk:block">
                     <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="linescore" />
                     <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="stats" />
                     <GameLeaders leaders={game.leaders ?? []} awayCode={game.away.code} homeCode={game.home.code} live={live} awayColor={game.away.color} homeColor={game.home.color} />
                   </aside>
                 ) : null}
                 </div>
              )}
            </section>
          )}

          {game.status === "in" && ufc ? <LivePicksPanel sport={sport} gameId={gameId} competition={activeCompetition} status="in" /> : null}
          <Sheet open={picksOpen} onOpenChange={setPicksOpen}>
            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom)+1rem)]">
              <SheetHeader className="px-0 text-left"><SheetTitle>Live Picks</SheetTitle></SheetHeader>
              {picksOpen ? <LivePicksPanel sport={sport} gameId={gameId} competition={activeCompetition} status="in" /> : null}
            </SheetContent>
          </Sheet>
          {game.status === "in" && <IfPredict><LiveProps sport={sport} gameId={gameId} /></IfPredict>}
          {game.status !== "pre" && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
          {/* Once the game starts, chat lives in its own tab instead of under the whole feed. */}
          {game.status === "pre" && (ufc || preTab === "chat") && <GameSocial key={`${sport}:${activeCompetition}:${gameId}`} sport={sport} competition={activeCompetition} gameId={gameId} />}
        </>
      )}
      </GamePager>
    </LiveShell>
  );
}
