import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Star } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey, periodText, sportHasClock, sportHasTeamProfiles, startEventLabel, type SportKey } from "@/lib/sports-config";
import { topPlays } from "@/lib/play-highlights";

import { scoreGameQuery, liveSituationQuery } from "@/lib/sports-scores-queries";
import { SituationPanel } from "@/components/live/situation";
import { FootballField } from "@/components/live/field-map";
import { CourtMap, type CourtShot } from "@/components/live/court-map";

import { getScoreGame } from "@/lib/sports-scores.functions";
import { useGameFeedRealtime } from "@/lib/live-realtime";
import { myFollowsQuery } from "@/lib/live-scores-queries";
import { toggleGameFollow } from "@/lib/live-scores.functions";
import { useAuth } from "@/lib/auth";
import { LiveShell } from "@/components/live/live-shell";
import { PlayRow } from "@/components/live/play-row";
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
import { LiveActivityButton } from "@/components/live/live-activity-button";
import { useGameNeighbors } from "@/lib/scoreboard-order";
import { gameMomentsQuery } from "@/lib/sports-moments-queries";
import { GameMoments } from "@/components/live/sport-moment";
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
        <img src={team.logo} alt="" className="h-10 w-10 object-contain" />
      ) : (
        <span className="h-10 w-10 rounded-full bg-surface-2" />
      )}
      <span className="font-display text-sm uppercase">{team.code}</span>
      <span className="text-[10px] text-muted-foreground">{team.record}</span>
    </>
  );
  const className = "flex flex-1 flex-col items-center gap-1 text-center";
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
  useGameFeedRealtime(sport, gameId, Boolean(game) && game?.status !== "post");
  useWatchGame(gameId, sport);

  // Swipe between the games of this slate, in scoreboard order.
  const navigate = useNavigate();
  const { index, total, prevId, nextId } = useGameNeighbors(sport, date, gameId, activeCompetition);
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
  const [feedView, setFeedView] = useState<"top" | "all">("top");
  const highlights = useMemo(() => topPlays(sport, plays), [sport, plays]);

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

  // Shot chart: every shot the feed placed on the floor, newest first.
  const shots = useMemo<CourtShot[]>(() => {
    if (!["nba", "ncaam", "ncaaw"].includes(sport)) return [];
    return plays
      .filter((p) => p.shootingPlay && p.coordX != null && p.coordY != null)
      .slice(0, 60)
      .map((p) => ({
        key: p.sequence,
        x: p.coordX as number,
        y: p.coordY as number,
        made: p.shotMade ?? null,
        team: p.team ?? "",
        label: p.text,
      }));
  }, [sport, plays]);

  const shownPlays = game?.status === "post" && feedView === "top" && highlights.length > 0 ? highlights : plays;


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
      >
      {!game ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
          Loading the game…
        </p>
      ) : (
        <>
          <section className="border-b border-border/70 bg-surface-2/45 px-2 py-2.5">
            <div className="flex items-center gap-2">
              <Team team={game.away} sport={sport} date={date} />
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-2xl font-semibold">{game.status === "pre" ? "–" : ufc ? (game.away.score > 0 ? "W" : "") : game.away.score}</span>
                  <span className="text-xs text-muted-foreground">{ufc ? "vs" : "@"}</span>
                  <span className="text-2xl font-semibold">{game.status === "pre" ? "–" : ufc ? (game.home.score > 0 ? "W" : "") : game.home.score}</span>
                </div>
                <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
                  {statusLine}
                </span>
                <GameViewers gameId={gameId} size="md" />
              </div>
              <Team team={game.home} sport={sport} date={date} />
            </div>

            {(game.situation || game.spread) && (
                <p className="mt-2 truncate border-t border-border/60 pt-1.5 text-center text-[10px] text-muted-foreground">
                {live && game.situation
                  ? game.situation
                  : [game.spread, game.overUnder ? `O/U ${game.overUnder}` : ""].filter(Boolean).join(" · ")}
              </p>
            )}

            <div className="mt-2 flex gap-1.5">
              {sport !== "ufc" && (
                <LiveActivityButton
                  sport={sport}
                   competition={activeCompetition}
                  externalEventId={gameId}
                   deepLink={`/live/${encodeURIComponent(gameId)}?sport=${sport}${activeCompetition ? `&competition=${encodeURIComponent(activeCompetition)}` : ""}`}
                  compact
                />
              )}
              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await toggleGameFollow({ data: { gameId, follow: !following } });
                    await queryClient.invalidateQueries({ queryKey: ["live-follows"] });
                  }}
                  className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border text-[10px] font-semibold uppercase ${
                    following
                      ? "border-primary/50 bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${following ? "fill-current" : ""}`} />
                  {following ? "Following" : "Follow game"}
                </button>
              )}
              <button
                type="button"
                onClick={() => void refreshNow()}
                aria-label="Refresh this game"
                className={`flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-[10px] font-semibold uppercase text-muted-foreground ${
                  user ? "" : "flex-1"
                }`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {user ? "" : "Refresh"}
              </button>
            </div>
          </section>

          {situation.data?.card ? (
            <div className="mt-1.5">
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
            <div className="mt-1.5 border-y border-border/60 bg-card/50 px-2 py-1.5">
              <FootballField
                ballPct={footballField.ballPct}
                firstDownPct={footballField.firstDownPct}
                homeCode={game.home.code}
                awayCode={game.away.code}
                possession={footballField.team}
                label={footballField.label}
              />
            </div>
          ) : null}

          {/* Before the event starts, picks lead; once live, the feed comes first. */}
          {game.status === "pre" && <IfPredict><PredictionPanel sport={sport} gameId={gameId} /></IfPredict>}
          {game.status === "pre" && <IfPredict><DriveHook sport={sport} /></IfPredict>}

          {game.status === "pre" && preview && (
            <>
              {(preview.venue || preview.odds || preview.broadcast) && (
                <section className="mt-2 grid grid-cols-2 border-y border-border/60">
                  {[
                    { label: "Venue", value: [preview.venue, preview.location].filter(Boolean).join(" · ") },
                    { label: ufc ? "Class" : "Line", value: preview.odds },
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
              <GameMoments moments={moments.data?.moments ?? []} live={live} />
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex rounded-md border border-border bg-surface-2 p-0.5">
                  {(hasBBScore(sport) ? (["feed", "box", "grades"] as const) : (["feed", "box"] as const)).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTab(t)}
                      className={`h-7 rounded px-2.5 text-[10px] font-semibold uppercase ${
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
                 <div className={shots.length > 0 ? "md:grid md:grid-cols-[18rem_minmax(0,1fr)] md:items-start md:gap-3" : ""}>
                   {shots.length > 0 ? (
                     <section className="mb-2 border-y border-border/60 bg-card/50 px-2 py-2 md:sticky md:top-2 md:mb-0 md:rounded-md md:border">
                       <div className="grid grid-cols-[minmax(0,3fr)_minmax(7rem,2fr)] items-center gap-2 md:block">
                         <div className="min-w-0">
                           <h2 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                             Live shots
                           </h2>
                           <CourtMap
                             shots={shots}
                             homeCode={game.home.code}
                             awayCode={game.away.code}
                             caption={shots[0]?.label ?? ""}
                           />
                         </div>
                         <div className="min-w-0 border-l border-border/60 pl-2 text-center md:mt-2 md:border-l-0 md:border-t md:pl-0 md:pt-2">
                           <p className="text-[9px] font-semibold uppercase text-muted-foreground">{statusLine}</p>
                           <div className="mt-1 flex items-center justify-center gap-2 tabular-nums">
                             <span className="min-w-0 truncate text-[11px] font-semibold uppercase">{game.away.code}</span>
                             <strong className="text-xl">{game.away.score}</strong>
                             <span className="text-[10px] text-muted-foreground">–</span>
                             <strong className="text-xl">{game.home.score}</strong>
                             <span className="min-w-0 truncate text-[11px] font-semibold uppercase">{game.home.code}</span>
                           </div>
                           <p className="mt-1 line-clamp-3 text-[10px] leading-snug text-muted-foreground">
                             {shots[0]?.label ?? "Waiting for the next shot"}
                           </p>
                         </div>
                       </div>
                     </section>
                   ) : null}
                   <div className="min-w-0">
                  {game.status === "post" && plays.length > 0 && highlights.length > 0 && (
                    <div className="mb-2 flex rounded-xl border border-border bg-surface-2 p-0.5">
                      {(["top", "all"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setFeedView(v)}
                          className={`h-7 rounded-lg px-3 text-[11px] font-semibold uppercase tracking-wide ${
                            feedView === v ? "bg-primary/15 text-primary" : "text-muted-foreground"
                          }`}
                        >
                          {v === "top" ? "Top plays" : "Every play"}
                        </button>
                      ))}
                    </div>
                  )}
                  {shownPlays.length === 0 ? (
                    <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
                      {ufc
                        ? "Detailed round-by-round UFC feeds are not available from the public source yet. Fight card and result notes will appear when published."
                        : game.status === "post"
                          ? "No plays were recorded for this game."
                          : "No plays yet."}
                    </p>
                  ) : (
                    <ol className="overflow-hidden border-y border-border/60">
                      {shownPlays.map((play) => (
                        <PlayRow
                          key={play.sequence}
                          sport={sport}
                          play={play}
                          home={game.home.code}
                          away={game.away.code}
                          logoFor={logoFor}
                          latest={latest?.sequence === play.sequence}
                        />
                      ))}
                    </ol>
                  )}
                   </div>
                 </div>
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
