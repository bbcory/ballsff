import type { CSSProperties } from "react";
import { isBaseball } from "@/lib/sports-config";
import { GameLeaders, PreviewNotes } from "@/components/live/game-insights";
import { GameFlowSections } from "@/components/live/game-flow";
import { GameSocial } from "@/components/live/game-social";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Ticket } from "lucide-react";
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
import { myFollowsQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { LoadingLine } from "@/components/loading";
import { tagPlays, type PlayContext } from "@/lib/play-tags";
import { PregameReady } from "@/components/live/pregame-ready";
import { groupLivePlays, PlayRow, splitBasketballSubstitutions, type LivePlay, type PlayMilestone } from "@/components/live/play-row";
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
import { useDesignMode } from "@/components/design-mode";
import { GameHeader } from "@/components/live/game-header";
import { useGameNeighbors } from "@/lib/scoreboard-order";
import { gameMomentsQuery } from "@/lib/sports-moments-queries";
import { UfcFighterTab, UfcFightCenter } from "@/components/live/ufc";
import { isScopedCompetition, normalizeCompetition } from "@/lib/college-divisions";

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


const EMPTY_EXTRAS = { athletes: [] as PlayAthlete[], chips: [] as FeedChip[], tagged: undefined as PlayContext | undefined, milestones: [] as PlayMilestone[] };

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
  // New live plays are released to the screen one card at a time (staged-plays.ts).
  // Everything else on the page (score, clock, situation, Moments) reads its own data.
  const plays = useStagedPlays(allPlays, live, `${sport}:${activeCompetition}:${gameId}`);
  const moments = useQuery({ ...gameMomentsQuery(sport, gameId, live, activeCompetition), enabled: Boolean(game) && game?.status !== "pre" });
  const situation = useQuery(liveSituationQuery(sport, gameId, game?.status ?? "pre", activeCompetition));
  useGameFeedRealtime(sport, gameId, Boolean(game) && game?.status !== "post", activeCompetition);
  useLivePulse(sport, gameId, activeCompetition, live);
  useLiveWatchReward(sport, gameId, activeCompetition, live, Boolean(user));
  useWatchGame(gameId, sport);

  // Swipe between the games of this slate, in scoreboard order.
  const navigate = useNavigate();
  const { games: slateGames, index, total, prevId, nextId } = useGameNeighbors(sport, date, gameId, activeCompetition);
  const goToGame = (id: string | null) => {
    if (!id) return;
    void navigate({ to: "/live/$gameId", params: { gameId: id }, search: { sport, date, ...(competition ? { competition } : {}) }, replace: true });
  };
  useEffect(() => {
    for (const id of [prevId, nextId]) {
      if (id) void queryClient.prefetchQuery(scoreGameQuery(sport, id, activeCompetition));
    }
  }, [prevId, nextId, sport, queryClient]);


  const following = (follows.data?.games ?? []).includes(gameId);
  const latest = plays[0];
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<"feed" | "game" | "away" | "home">("feed");
  const boxTeam = Route.useSearch().box;
  const [boxApplied, setBoxApplied] = useState(false);
  useEffect(() => {
    if (!boxTeam || boxApplied || !game) return;
    const code = boxTeam.toUpperCase();
    setTab(code === game.home.code?.toUpperCase() ? "home" : code === game.away.code?.toUpperCase() ? "away" : "game");
    setBoxApplied(true);
  }, [boxTeam, boxApplied, game]);
  const [preTab, setPreTab] = useState<"overview" | "injuries" | "matchup" | "chat">("overview");
  const feedView = "all" as "all" | "recent" | "key";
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
      ? splitBasketballSubstitutions(sport, highlights).action
      : separatedPlays.action;
    const grouped = groupLivePlays(sport, source);
    return feedView === "recent" ? grouped.slice(0, 12) : grouped;
  }, [feedView, highlights, separatedPlays.action, sport]);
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
  const statFor = useCallback((play: LivePlay) => playStatLine(statIndex, play), [statIndex]);
  // Everything a row needs besides the play itself, computed once per data change
  // instead of once per row per render (the athlete match is regex-heavy).
  const rowExtras = useMemo(() => {
    const tables = boxForStats.data?.tables ?? [];
    const map = new Map<number, { athletes: PlayAthlete[]; chips: FeedChip[]; tagged: PlayContext | undefined; milestones: PlayMilestone[] }>();
    for (const play of shownPlays) {
      map.set(play.sequence, {
        athletes: footballPlayAthletes(sport, play, tables),
        chips: play.groupedSequences.flatMap((sequence) => feedChips.get(sequence) ?? []),
        tagged: play.groupedSequences.map((s) => playTags.get(s)).find(Boolean),
        milestones: play.groupedSequences.flatMap((sequence) => momentsBySequence.get(sequence) ?? []),
      });
    }
    return map;
  }, [shownPlays, sport, boxForStats.data?.tables, feedChips, playTags, momentsBySequence]);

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


  return (
    <LiveShell
      title={game ? `${game.away.code} ${ufc ? "vs" : "@"} ${game.home.code}` : ufc ? "Fight" : "Game"}
      subtitle={
        game
          ? [
              game.seasonType === "preseason"
                ? "Preseason"
                : game.seasonType === "postseason"
                  ? "Playoffs"
                  : "",
              statusLine,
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
             onFollow={() => void (async () => {
               await toggleGameFollow({ data: { gameId, follow: !following } });
               await queryClient.invalidateQueries({ queryKey: ["live-follows"] });
             })()}
             date={date}
             stubsSearch={(game.status === "in" || game.status === "post") && !isEventSport(sport)
               ? { ...(game.status === "in" ? { here: "1" } : {}), sport, date: game.gameDate, game: gameId, ...(activeCompetition ? { competition: activeCompetition } : {}) }
               : null}
           />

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
                      <li key={`${p.player}-${i}`} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate">
                          <span className="mr-1.5 text-[10px] uppercase text-muted-foreground">{p.team}</span>
                          {p.player}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">{p.detail || p.label}</span>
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
                      <li key={`${l.player}-${i}`} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate">
                          <span className="mr-1.5 text-[10px] uppercase text-muted-foreground">{l.team}</span>
                          {l.player}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">{l.detail}</span>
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
               {game.status === "post" && highlights[0] ? (
                 <section className="mb-2 border-y border-border/70 bg-surface-2/45 px-2 py-2">
                   <p className="text-[10px] font-semibold uppercase text-muted-foreground">Game recap</p>
                   <p className="mt-0.5 text-sm font-semibold">Decisive moment</p>
                   <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-muted-foreground">{highlights[0].text}</p>
                 </section>
               ) : null}
                <div role="tablist" className={`sticky top-0 z-20 mb-2 grid ${ufc ? "grid-cols-3" : "grid-cols-4"} border-b border-border bg-background/95 backdrop-blur`}>
                  {(ufc ? (["feed", "away", "home"] as const) : (["feed", "game", "away", "home"] as const)).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setTab(t)}
                      className={`relative h-11 text-[15px] font-semibold transition-colors ${tab === t ? "text-primary" : "text-foreground/85"}`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {t === "feed" ? (ufc ? "Fight" : "Feed") : t === "game" ? "Game" : t === "away" ? game.away.code : game.home.code}
                        {t === "feed" && live ? <span className="size-1.5 animate-pulse rounded-full bg-destructive" /> : null}
                      </span>
                      {tab === t ? <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" /> : null}
                    </button>
                  ))}
                </div>
              {tab === "game" ? (
                <div className="space-y-4">
                  <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="linescore" />
                  {!ufc ? <GameFlowSections sport={sport} plays={plays} away={game.away} home={game.home} broadcast={game.broadcast ?? ""} slot="top" /> : null}
                  <BoxScore sport={sport} gameId={gameId} live={live} game={game} competition={activeCompetition} view="game" part="stats" />
                  {sport === "soccer" ? <SoccerShotMap plays={allPlays} home={game.home} away={game.away} /> : null}
                  {!ufc ? <GameFlowSections sport={sport} plays={plays} away={game.away} home={game.home} slot="bottom" /> : null}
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
                 <div className="min-w-0">
                    {situation.data?.card?.kind === "football" ? null : situation.data?.card ? (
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
                    ) : footballField ? (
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
                    <LiveInjuryRibbon plays={plays} live={live} />
                    <BasketballSubstitutions sport={sport} plays={shownSubstitutions} />
                     {shownPlays.length === 0 && loadingFeed ? (
                    <PlayFeedSkeleton fallback={<LoadingLine className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Loading plays…</LoadingLine>} />
                  ) : shownPlays.length === 0 ? (
                    <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                      {ufc
                        ? "Round starts, round ends and the result appear in the fight timeline above as they happen."
                        : game.status === "post"
                          ? "No plays were recorded for this game."
                          : "No plays yet."}
                    </p>
                  ) : (
                     <ol aria-label="Live play-by-play">
                         {shownPlays.map((play) => {
                           const extras = rowExtras.get(play.sequence) ?? EMPTY_EXTRAS;
                           return (
                         <PlayRow
                           key={`${sport}:${activeCompetition}:${gameId}:${play.sequence}`}
                          sport={sport}
                          play={play}
                          home={game.home.code}
                          away={game.away.code}
                          logoFor={logoFor}
                           latest={shownPlays[0]?.sequence === play.sequence}
                            milestones={extras.milestones}
                           live={live}
                           athletes={extras.athletes}
                           chips={extras.chips}
                           statFor={statFor}
                           tagged={extras.tagged}
                         />
                         );})}
                    </ol>
                  )}
                 </div>
              )}
            </section>
          )}

          {game.status === "in" ? <LivePicksPanel sport={sport} gameId={gameId} competition={activeCompetition} status="in" /> : null}
          {game.status === "in" && <IfPredict><LiveProps sport={sport} gameId={gameId} /></IfPredict>}
          {game.status !== "pre" && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
          {(game.status !== "pre" || ufc || preTab === "chat") && <GameSocial key={`${sport}:${activeCompetition}:${gameId}`} sport={sport} competition={activeCompetition} gameId={gameId} />}
        </>
      )}
      </GamePager>
    </LiveShell>
  );
}
