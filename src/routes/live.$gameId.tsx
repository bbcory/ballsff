import { GameLeaders, PreviewNotes } from "@/components/live/game-insights";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, periodText, sportHasClock, sportHasTeamProfiles, startEventLabel, type SportKey } from "@/lib/sports-config";
import { topPlays } from "@/lib/play-highlights";

import { scoreGameQuery, liveSituationQuery, boxScoreQuery } from "@/lib/sports-scores-queries";
import { buildStatLineIndex, playStatLine } from "@/lib/live-stat-lines";
import { SituationPanel } from "@/components/live/situation";
import { FootballField } from "@/components/live/field-map";

import { getScoreGame } from "@/lib/sports-scores.functions";
import { useGameFeedRealtime } from "@/lib/live-realtime";
import { myFollowsQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { groupLivePlays, PlayRow } from "@/components/live/play-row";
import { BoxScore } from "@/components/live/box-score";
import { GameGrades } from "@/components/live/game-grades";
import { BBScoreInfo } from "@/components/live/bb-score-info";
import { hasBBScore } from "@/lib/bb-score";
import { PredictionPanel } from "@/components/live/prediction-panel";
import { LiveProps } from "@/components/live/live-props";
import { GameViewers } from "@/components/live/game-viewers";
import { DriveHook } from "@/components/predict/drive-hook";
import { IfPredict } from "@/components/predict/predict-gate";
import { useWatchGame } from "@/lib/game-presence";
import { GamePager } from "@/components/live/game-pager";
import { GameActions } from "@/components/live/game-actions";
import { useGameNeighbors } from "@/lib/scoreboard-order";
import { gameMomentsQuery } from "@/lib/sports-moments-queries";
import { UfcFightCenter } from "@/components/live/ufc";
import { DEFAULT_SOCCER_COMPETITION, isSoccerCompetition } from "@/lib/soccer-competitions";

export const Route = createFileRoute("/live/$gameId")({
  validateSearch: (search: { sport?: string; competition?: string; date?: string }) => ({
    sport: isSportKey(search["sport"]) ? (search["sport"] as SportKey) : ("nfl" as SportKey),
    date: typeof search["date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search["date"])
      ? (search["date"] as string)
      : undefined,
    ...(isSoccerCompetition(search.competition) ? { competition: search.competition } : {}),
  }),
  head: () => ({
    meta: [
      { title: `Live Game Tracker | ${APP_NAME}` },
      {
        name: "description",
        content: "Live score, clock and play-by-play for this game, updating as each play lands.",
      },
      { property: "og:title", content: `Live Game Tracker | ${APP_NAME}` },
      { property: "og:description", content: "Score, clock and every play as it happens." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GameCenterPage,
});

function Team({
  team,
  sport,
  date,
}: {
  team: { code: string; name: string; logo: string; record: string; score: number };
  sport: SportKey;
  date?: string | undefined;
}) {
  const body = (
    <>
      {team.logo ? (
         <img src={team.logo} alt="" className="h-6 w-6 object-contain" />
      ) : (
         <span className="h-6 w-6 rounded-full bg-surface-2" />
      )}
       <span className="max-w-full truncate text-xs font-bold uppercase">{team.code}</span>
    </>
  );
  const className = "flex min-w-0 items-center gap-1.5";
  if (!sportHasTeamProfiles(sport)) return <div className={className}>{body}</div>;
  return (
    <Link to="/live/team/$sport/$teamId" params={{ sport, teamId: team.code }} search={{ date }} className={className}>
      {body}
    </Link>
  );
}

function GameCenterPage() {
  const { gameId } = Route.useParams();
  const { sport, competition, date } = Route.useSearch();
  const activeCompetition = sport === "soccer" ? (competition ?? DEFAULT_SOCCER_COMPETITION) : "";
  const { data } = useQuery(scoreGameQuery(sport, gameId, activeCompetition));
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const follows = useQuery({ ...myFollowsQuery, enabled: Boolean(user) });

  const game = data?.game ?? null;
  const preview = data?.preview ?? null;
  const plays = data?.plays ?? [];
  const live = game?.status === "in";
  const moments = useQuery({ ...gameMomentsQuery(sport, gameId, live, activeCompetition), enabled: Boolean(game) && game?.status !== "pre" });
  const situation = useQuery(liveSituationQuery(sport, gameId, game?.status ?? "pre", activeCompetition));
  useGameFeedRealtime(sport, gameId, Boolean(game) && game?.status !== "post", activeCompetition);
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
  const [tab, setTab] = useState<"feed" | "box" | "grades">("feed");
  const [feedView, setFeedView] = useState<"all" | "recent" | "key">("recent");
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

  const shownPlays = useMemo(() => {
    const grouped = groupLivePlays(sport, feedView === "key" ? highlights : plays);
    return feedView === "recent" ? grouped.slice(0, 12) : grouped;
  }, [feedView, highlights, plays, sport]);
  const momentsBySequence = useMemo(() => {
    const all = moments.data?.moments ?? [];
    const map = new Map<number, typeof all>();
    for (const moment of all) {
      // Existing MLB stat moments may have been built from season-total blocks.
      // Play-triggered moments are authoritative and remain visible.
      if (moment.sport === "mlb" && moment.triggerSequence == null) continue;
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

  const logoFor = (code: string) =>
    code && game ? (code === game.home.code ? game.home.logo : code === game.away.code ? game.away.logo : "") : "";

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
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          Loading the game…
        </p>
      ) : (
        <>
           <section className="z-20 overflow-hidden rounded-md border border-border/70 bg-surface-2/95 shadow-sm backdrop-blur">
             <div className="flex min-h-12 items-center gap-2 px-2.5 py-1.5">
               <div className="flex min-w-0 flex-1 items-center gap-2">
                 <Team team={game.away} sport={sport} date={date} />
                 <span className="text-lg font-bold tabular-nums text-foreground">{game.status === "pre" ? "–" : ufc ? (game.away.score > 0 ? "W" : "") : game.away.score}</span>
               </div>
               <span className="text-[10px] text-muted-foreground">{ufc ? "vs" : "@"}</span>
               <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                 <span className="text-lg font-bold tabular-nums text-foreground">{game.status === "pre" ? "–" : ufc ? (game.home.score > 0 ? "W" : "") : game.home.score}</span>
                 <Team team={game.home} sport={sport} date={date} />
               </div>
               <div className="ml-1 flex shrink-0 flex-col items-end gap-0.5 border-l border-border/60 pl-2">
                 <span className={`flex items-center gap-1 text-[9px] font-bold uppercase ${live ? "text-destructive" : "text-muted-foreground"}`}>
                   {live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" /> : null}
                   {statusLine}
                 </span>
                 <span className="flex items-center gap-1"><GameViewers gameId={gameId} />
               <GameActions
                 sport={sport}
                 competition={activeCompetition}
                 gameId={gameId}
                 signedIn={Boolean(user)}
                 following={following}
                 refreshing={refreshing}
                 onRefresh={() => void refreshNow()}
                 onFollow={() => void (async () => {
                   await toggleGameFollow({ data: { gameId, follow: !following } });
                   await queryClient.invalidateQueries({ queryKey: ["live-follows"] });
                 })()}
                  iconOnly
               />
                 </span>
               </div>
            </div>
             {live && game.situation ? <p className="truncate border-t border-border/50 px-2.5 py-1 text-center text-[9px] text-muted-foreground">{game.situation}</p> : null}
          </section>

          {/* Before the event starts, picks lead; once live, the feed comes first. */}
          {game.status === "pre" && ufc ? <UfcFightCenter gameId={gameId} /> : null}
          {game.status === "pre" && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
          {game.status === "pre" && <IfPredict><DriveHook sport={sport} /></IfPredict>}

          {game.status === "pre" && preview && (
            <>
              {(preview.venue || preview.odds || preview.broadcast) && (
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

              <PreviewNotes weather={preview.weather ?? ""} injuries={preview.injuries ?? []} />

              {preview.probables.length > 0 && (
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

              {preview.teamForm.some((t) => t.results.length > 0) && (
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

              {preview.leaders.length > 0 && (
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

              {preview.lastMeetings.length > 0 && (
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

              {preview.headlines.length > 0 && (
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
                 <div className="mb-1.5 flex items-center justify-between gap-2 border-y border-border/70 bg-surface-2/40 py-0.5">
                <div className="flex rounded-md border border-border bg-surface-2 p-0.5">
                  {(hasBBScore(sport) ? (["feed", "box", "grades"] as const) : (["feed", "box"] as const)).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTab(t)}
                       className={`h-6 rounded px-2 text-[9px] font-semibold uppercase ${
                        tab === t ? "bg-primary/15 text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {t === "feed" ? "Play by play" : t === "box" ? "Box score" : "BB Scores"}
                    </button>
                  ))}
                </div>
                 {hasBBScore(sport) && tab === "grades" ? <BBScoreInfo /> : null}
                {live && (
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-destructive">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
                    Live
                  </span>
                )}
              </div>
              {tab === "grades" ? (
                 <GameGrades sport={sport} gameId={gameId} live={live} />
              ) : tab === "box" ? (
                 <BoxScore sport={sport} gameId={gameId} live={live} competition={activeCompetition} />
              ) : (
                 <div className="min-w-0">
                    {situation.data?.card ? (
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
                   {plays.length > 0 && (
                      <div className="mb-1.5 grid grid-cols-3 border-b border-border bg-surface-2/50">
                       {(["all", "recent", "key"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setFeedView(v)}
                            className={`h-7 border-b-2 px-2 text-[9px] font-semibold uppercase ${
                             feedView === v ? "border-primary text-primary" : "border-transparent text-muted-foreground"
                          }`}
                        >
                           {v === "all" ? "Every play" : v === "recent" ? "Recent plays" : "Key plays"}
                        </button>
                      ))}
                    </div>
                  )}
                    {shownPlays.length === 0 ? (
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
                           const playMoments = play.groupedSequences.flatMap((sequence) => momentsBySequence.get(sequence) ?? []);
                           return (
                         <PlayRow
                           key={`${play.sequence}:${play.homeScore}:${play.awayScore}:${play.text}`}
                          sport={sport}
                          play={play}
                          home={game.home.code}
                          away={game.away.code}
                          logoFor={logoFor}
                           latest={latest?.sequence === play.sequence}
                            milestones={playMoments}
                           statFor={(play) => playStatLine(statIndex, play)}
                         />
                         );})}
                    </ol>
                  )}
                 </div>
              )}
               {!ufc && (
                 <GameLeaders leaders={game.leaders ?? []} awayCode={game.away.code} homeCode={game.home.code} live={live} />
               )}
            </section>
          )}

          {game.status === "in" && <IfPredict><LiveProps sport={sport} gameId={gameId} /></IfPredict>}
          {game.status !== "pre" && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
        </>
      )}
      </GamePager>
    </LiveShell>
  );
}
