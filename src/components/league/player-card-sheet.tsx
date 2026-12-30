import { openDropToAdd } from "@/components/league/add-player-flow";
import { InjuryDetail } from "@/components/status/injury-detail";
import { AdminStatusCall } from "@/components/status/admin-status-call";
import { ShareButton } from "@/components/chat/share-button";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { DynastyRankChip } from "@/components/dynasty/dynasty-rank-chip";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ValueTimelineCard } from "@/components/league/value-timeline";
import { ProjectionWhyCard } from "@/components/league/projection-why";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { invalidateRosterMove, leagueBundleQuery, playerDetailQuery, removePlayerFromTeamWeekCache } from "@/lib/engine-queries";
import { commishMovePlayer, rosterAddDrop } from "@/lib/engine.functions";
import { ClaimForm, clearsLabel } from "./claim-sheet";
import { askConfirm } from "@/components/confirm-host";
import { leagueAbbr } from "@/lib/fantasy-sports";
import { gradeLabel, gradeTone } from "@/lib/grade-tone";
import { MatchupGradeChip } from "./matchup-grade-chip";
import { Bell, BellRing, ChevronRight, Radio, TrendingDown, TrendingUp } from "lucide-react";
import { LiveGameLink } from "@/components/league/player-game-panel";
import { useActiveLeague } from "@/lib/active-league";
import { SELL_AGE } from "@/lib/dynasty";
import { playerNewsQuery } from "@/lib/news-queries";
import { togglePlayerNewsFollow } from "@/lib/news.functions";
import { QbSplitsPanel } from "@/components/qb-splits/qb-splits-panel";
import { FantasyGameLog, FantasySchedule } from "./fantasy-game-log";
import type { SportKey } from "@/lib/sports-config";


function statusChip(status: string, period: number, clock: string, opponent: string) {
  if (status === "in") return `Q${period} ${clock} · ${opponent}`;
  if (status === "post") return `Final · ${opponent}`;
  if (status === "bye") return "Bye week";
  return opponent;
}

const gradeClass = gradeTone;


export function PlayerCardSheet({
  leagueId,
  playerId,
  open,
  onOpenChange,
}: {
  leagueId: string | null;
  playerId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const detail = useQuery(playerDetailQuery(open ? leagueId : null, open ? playerId : null));
  const bundle = useQuery(leagueBundleQuery(open ? leagueId : null));
  const d = detail.data;
  const role = bundle.data?.role ?? null;
  const isCommish = role === "commissioner" || role === "co_commissioner";
  const leagueTeams = bundle.data?.teams ?? [];
  const [moveTeamId, setMoveTeamId] = useState("");
  const sport = d?.sport ?? "nfl";
  const daily = d?.daily ?? null;
  // QB splits: pass catchers, backs and quarterbacks (football only).
  const qbTab = Boolean(d && playerId && sport === "nfl" && ["WR", "TE", "RB", "QB", "FB"].includes(d.player.position));

  const refresh = () => {
    void invalidateRosterMove(qc, leagueId);
  };

  const add = useMutation({
    mutationFn: () =>
      rosterAddDrop({ data: { leagueId: leagueId!, teamId: d!.myTeamId!, addPlayerId: playerId! } }),
    onSuccess: () => {
      toast.success(`${d?.player.name} added to your team.`);
      refresh();
      onOpenChange(false);
    },
    onError: (e: Error) => (/roster (is )?full/i.test(e.message) ? goDropFirst() : toast.error(e.message)),
  });

  const drop = useMutation({
    mutationFn: () =>
      rosterAddDrop({ data: { leagueId: leagueId!, teamId: d!.owner!.id, dropPlayerId: playerId! } }),
    onSuccess: () => {
      toast.success(`${d?.player.name} dropped.`);
      removePlayerFromTeamWeekCache(qc, leagueId, d?.owner?.id, playerId);
      refresh();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const forceMove = useMutation({
    mutationFn: () =>
      commishMovePlayer({ data: { leagueId: leagueId!, playerId: playerId!, toTeamId: moveTeamId } }),
    onSuccess: () => {
      toast.success("Player moved.");
      refresh();
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Full roster: your roster opens in a sheet to pick who to drop (or Cancel).
  const goDropFirst = () => {
    if (!leagueId || !d?.myTeamId) return;
    onOpenChange(false);
    openDropToAdd({ leagueId, teamId: d.myTeamId, player: { id: playerId!, name: d.player.name, position: d.player.position, team: d.player.nflTeam, headshot: d.player.headshot ?? null } });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-2xl px-4 pb-[calc(var(--safe-bottom)+1rem)]">
        {!d ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {detail.isError ? "Could not load that player." : "Loading player…"}
          </div>
        ) : (
          <>
            <SheetHeader className="px-0 text-left">
              <div className="flex items-center gap-3">
                {d.player.headshot ? (
                  <img loading="lazy" decoding="async" src={d.player.headshot} alt={d.player.name} className="h-14 w-14 rounded-full bg-muted object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                    {d.player.position}
                  </div>
                )}
                <div className="min-w-0">
                  <SheetTitle className="flex min-w-0 items-center gap-1.5 text-lg"><span className="min-w-0 truncate">{d.player.name}</span><DynastyRankChip playerId={playerId} position={d.player.position} leagueId={leagueId} full /></SheetTitle>
                  <p className="text-xs text-muted-foreground">
                    {d.player.position} · {d.player.nflTeam || "FA"}
                    {d.player.rank && d.player.rank <= 400 ? (daily ? ` · ${leagueAbbr(sport)} #${d.player.rank}` : ` · PPR #${d.player.rank}`) : ""}
                  </p>
                  {/* The score line is the way into the live game feed. */}
                  <LiveGameLink gameId={daily || d.live.gameStatus === "bye" ? null : d.live.gameId} kickoff={d.live.kickoff} onNavigate={() => onOpenChange(false)} className="flex items-center gap-1 text-xs text-muted-foreground">
                    {d.live.gameStatus === "in" && (
                      <span className={`relative flex h-1.5 w-1.5 ${d.live.isRedZone ? "text-destructive" : "text-success"}`} aria-hidden>
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-70" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
                      </span>
                    )}
                    {d.live.gameStatus === "in" && d.live.gameScore
                      ? `${d.live.gameScore} · Q${d.live.period || 1} ${d.live.clock}`
                      : daily
                        ? d.live.gameStatus === "in" ? `Live · ${d.live.opponent}` : d.live.gameStatus === "post" ? `Final · ${d.live.opponent}` : d.live.kickoff ? `${d.live.opponent} · ${new Date(d.live.kickoff).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : d.live.opponent
                        : statusChip(d.live.gameStatus, d.live.period, d.live.clock, d.live.opponent)}
                    {d.live.isRedZone && (
                      <span className="rounded border border-destructive/50 bg-destructive/20 px-1 text-[9px] font-bold uppercase text-destructive">RZ</span>
                    )}
                    {!daily && d.live.gameId && d.live.gameStatus !== "bye" && <span className="ml-0.5 flex shrink-0 items-center font-bold text-primary"><Radio className="h-3 w-3" /><ChevronRight className="h-3 w-3" /></span>}
                  </LiveGameLink>
                  {d.live.statLine && <p className="truncate text-xs text-foreground/80">{d.live.statLine}</p>}

                </div>
                <ShareButton
                  size="sm"
                  className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full border border-border text-muted-foreground"
                  share={() => ({
                    kind: "player",
                    path: d.player.espnId ? `/live/player/${sport}/${d.player.espnId}` : `/players/${d.player.id}`,
                    title: d.player.name,
                    subtitle: [
                      `${d.player.position} · ${d.player.nflTeam || "FA"}`,
                      d.player.rank && d.player.rank <= 400 ? (daily ? `${leagueAbbr(sport)} #${d.player.rank}` : `PPR #${d.player.rank}`) : "",
                      d.player.injury || "",
                    ].filter(Boolean).join(" · "),
                    image: d.player.headshot || null,
                    badge: d.live.gameStatus === "in" ? "Live" : null,
                    stats: [
                      { label: daily ? "Today" : `Week ${d.week}`, value: d.live.points.toFixed(1) },
                      { label: daily ? "Proj / game" : "Projected", value: d.live.liveProjected.toFixed(1) },
                      { label: daily ? `Last ${daily.games.length}` : "Season", value: d.seasonPoints.toFixed(1) },
                    ],
                  })}
                />
              </div>
            </SheetHeader>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {d.player.injury ? (
                d.player.espnId ? (
                  <Link to="/status" search={{ sport, group: "status", player: d.player.espnId }} onClick={() => onOpenChange(false)}>
                    <Badge variant="destructive">{d.player.injury} ›</Badge>
                  </Link>
                ) : <Badge variant="destructive">{d.player.injury}</Badge>
              ) : null}
              {d.player.espnId && (
                <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: d.player.espnId }} search={{ date: undefined }} onClick={() => onOpenChange(false)}>
                  <Badge variant="outline">Scores ›</Badge>
                </Link>
              )}
              {d.player.espnId && sport === "nfl" && (
                <Link to="/live/matchups" search={{ sport: "nfl", mode: "team", p: d.player.espnId, type: "all" } as never} onClick={() => onOpenChange(false)}>
                  <Badge variant="outline">Vs teams ›</Badge>
                </Link>
              )}
              {d.draft ? (
                <Link to="/draft-recap" search={{ player: d.player.id }} onClick={() => onOpenChange(false)}>
                  <Badge className="border-dynasty/50 bg-dynasty/15 text-dynasty" variant="outline">
                    Rd {d.draft.round}, Pick {d.draft.pick} · #{d.draft.overall} ›
                  </Badge>
                </Link>
              ) : null}
              {d.owner ? (
                <Badge variant="secondary">{d.owner.isMine ? "On your team" : d.owner.name}</Badge>
              ) : d.availability === "waivers" && (!d.waiverUntil || Date.parse(d.waiverUntil) > Date.now()) ? (
                <Badge variant="outline" className="border-warning/50 text-warning">On waivers{d.waiverUntil ? ` · ${clearsLabel(d.waiverUntil)}` : ""}</Badge>
              ) : d.availability === "locked" ? (
                <Badge variant="outline">Game started</Badge>
              ) : (
                <Badge variant="outline">Free agent</Badge>
              )}
            </div>

            <ReturnLine r={(d as { injuryReturn?: InjuryReturn | null }).injuryReturn ?? null} week={d.week} />

            {d.player.injury && d.player.espnId && (
              <div className="mt-3">
                <InjuryDetail sport={sport} athleteId={d.player.espnId} status={d.player.injury} />
              </div>
            )}

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border bg-card p-3 text-center">
              <div>
                <p className="text-[11px] uppercase text-muted-foreground">{daily ? "Today" : `Week ${d.week}`}</p>
                <p className="text-base font-semibold">{d.live.points.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-muted-foreground">{daily ? "Proj / game" : "Projected"}</p>
                <p className="text-base font-semibold">{d.live.liveProjected.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-muted-foreground">{daily ? `Last ${daily.games.length}` : "Season"}</p>
                <p className="text-base font-semibold">{d.seasonPoints.toFixed(1)}</p>
              </div>
            </div>

            {!daily && d.live.gameStatus !== "post" && <ProjectionWhyCard why={d.why} projected={d.live.projected} />}

            {!daily && <LeagueLens d={d} leagueId={leagueId} />}

            {daily ? (
              <div className="mt-2 space-y-1 rounded-xl border bg-card px-3 py-2.5 text-xs">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Season · {daily.gp} games</p>
                <p className="font-semibold">{daily.avgLine || "No stats yet this season."}</p>
                {(daily.posRanks || daily.owned != null) && (
                  <p className="text-muted-foreground">
                    {daily.posRanks}
                    {daily.posRanks && daily.owned != null ? " · " : ""}
                    {daily.owned != null ? `${Math.round(daily.owned)}% rostered on ESPN` : ""}
                  </p>
                )}
              </div>
            ) : null}

            {d.live.matchupDetail ? (
              <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-card px-3 py-2.5">
                <MatchupGradeChip detail={d.live.matchupDetail} compact={false} />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Matchup grade</p>
                  <p className="truncate text-sm font-semibold">{gradeLabel(d.live.matchupDetail.grade)} · {d.live.opponent}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    Tap the grade for rank, trend and confidence
                  </p>
                </div>

              </div>
            ) : null}

            {d.schedule.length > 0 ? (
              <div className="mt-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Remaining schedule</p>
                  <span className="text-[10px] text-muted-foreground">Next {Math.min(4, d.schedule.length)}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {d.schedule.slice(0, 4).map((game) => (
                    <div
                      key={game.week}
                       className={`min-w-0 rounded-lg border px-1.5 py-2 text-center ${game.grade != null ? gradeClass(game.grade) : "bg-card"}`}
                    >
                      <p className="text-[9px] font-bold uppercase opacity-70">W{game.week}</p>
                      <p className="truncate text-xs font-semibold">{game.bye ? "BYE" : game.opponent}</p>
                      <p className="text-[9px] font-bold tabular-nums opacity-80">
                        {game.bye ? "—" : game.gradeDetail ? <MatchupGradeChip detail={game.gradeDetail} /> : "–"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}


            <div className="mt-3 space-y-2">
              {d.owner?.isMine ? (
                <Button
                  variant="destructive"
                  className="w-full"
                  disabled={drop.isPending}
                  onClick={async () => {
                    if (await askConfirm({ title: `Drop ${d.player.name}?`, description: "He leaves your roster and goes through your league's waiver rules.", confirmLabel: "Drop", destructive: true })) drop.mutate();
                  }}
                >
                  Drop player
                </Button>
              ) : d.owner ? (
                <Button className="w-full" variant="secondary" disabled>
                  Rostered by {d.owner.name}
                </Button>
              ) : !d.myTeamId ? (
                <Button className="w-full" variant="secondary" disabled>
                  You do not have a team in this league
                </Button>
              ) : d.availability === "waivers" && leagueId && playerId ? (
                <div className="rounded-xl border border-warning/40 bg-warning/5 p-3">
                  <ClaimForm
                    leagueId={leagueId}
                    player={{ id: playerId, name: d.player.name, position: d.player.position, team: d.player.nflTeam, waiverUntil: d.waiverUntil }}
                    onDone={() => onOpenChange(false)}
                  />
                </div>
              ) : d.availability === "locked" ? (
                <Button className="w-full" variant="secondary" disabled>
                  Locked — game already started
                </Button>
              ) : (
                <Button
                  className="w-full"
                  disabled={add.isPending}
                  onClick={() => (d.rosterFull ? goDropFirst() : add.mutate())}
                >
                  {d.rosterFull ? "Add (pick a drop)" : "Add player"}
                </Button>
              )}
              {isCommish && leagueTeams.length > 0 ? (
                <div className="rounded-lg border border-border bg-surface-2/60 p-2">
                  <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Commissioner move</p>
                  <div className="flex gap-2">
                    <select
                      value={moveTeamId}
                      onChange={(e) => setMoveTeamId(e.target.value)}
                      aria-label="Move player to team"
                      className="min-h-10 flex-1 rounded-lg border border-border bg-surface-1 px-2 text-sm"
                    >
                      <option value="">Choose team…</option>
                      {leagueTeams.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <Button
                      variant="secondary"
                      disabled={!moveTeamId || forceMove.isPending}
                      onClick={() => forceMove.mutate()}
                    >
                      Move
                    </Button>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">Recorded in league activity.</p>
                </div>
              ) : null}
              {sport === "nfl" && playerId ? <AdminStatusCall playerId={playerId} name={d.player.name} /> : null}

            </div>

            {sport === "nfl" && <ValueTimelineCard playerId={playerId} leagueId={leagueId} position={d.player.position} />}

            <Tabs defaultValue="news" className="mt-4">
              <TabsList className={`grid w-full ${qbTab ? "grid-cols-4" : "grid-cols-3"}`}>
                <TabsTrigger value="news">News</TabsTrigger>
                <TabsTrigger value="log">Game log</TabsTrigger>
                <TabsTrigger value="sched">{qbTab ? "Schedule" : "Full schedule"}</TabsTrigger>
                {qbTab ? <TabsTrigger value="qb">QB splits</TabsTrigger> : null}
              </TabsList>

              <TabsContent value="news" className="space-y-2 pt-3">
                <PlayerNewsTab
                  playerId={playerId}
                  playerName={d.player.name}
                  fallback={d.news}
                  canFollow={sport === "nfl"}
                />
              </TabsContent>

              <TabsContent value="log" className="pt-3">
                {daily ? (
                  <FantasyGameLog
                    sport={sport as SportKey}
                    unit="Game"
                    games={[...daily.games].reverse().map((g) => ({ key: `${g.date}-${g.opp}`, label: shortDay(g.date), opponent: g.opp, statLine: g.line, points: g.points }))}
                  />
                ) : (
                  <FantasyGameLog
                    sport="nfl"
                    games={d.log.map((row) => ({ key: String(row.week), label: `Week ${row.week}`, opponent: row.opponent, result: row.result, score: row.score, statLine: row.statLine, points: row.points, gameId: row.gameId }))}
                  />
                )}
              </TabsContent>

              <TabsContent value="sched" className="pt-3">
                {daily ? (
                  daily.upcoming.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No upcoming games on the schedule.</p>
                  ) : (
                    <FantasySchedule games={daily.upcoming.map((g, i) => ({ key: `${g.date}-${g.opp}`, label: shortDay(g.date), opponent: g.opp, startsAt: g.startsAt, current: i === 0 }))} />
                  )
                ) : (
                  <FantasySchedule
                    games={d.schedule.map((g) => ({ key: String(g.week), label: `Week ${g.week}`, opponent: g.opponent, bye: g.bye, startsAt: g.kickoff ?? null, projected: g.projected, grade: g.grade, gradeDetail: g.gradeDetail, current: g.week === d.week, source: g.source }))}
                  />
                )}
              </TabsContent>

              {qbTab && playerId ? (
                <TabsContent value="qb" className="pt-3">
                  <QbSplitsPanel playerId={playerId} leagueId={leagueId} />
                </TabsContent>
              ) : null}
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function shortDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "numeric", day: "numeric", timeZone: "UTC" });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return "";
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/** Live headlines for one player, plus the alert switch for that player. */
function PlayerNewsTab({
  playerId,
  playerName,
  fallback,
  canFollow = true,
}: {
  playerId: string | null;
  playerName: string;
  fallback: { headline: string; summary: string; link: string }[];
  /** Player alerts exist for football only. */
  canFollow?: boolean;
}) {
  const qc = useQueryClient();
  const feed = useQuery({ ...playerNewsQuery(playerId), enabled: Boolean(playerId) && canFollow });
  const following = feed.data?.following ?? false;

  const toggle = useMutation({
    mutationFn: () =>
      togglePlayerNewsFollow({ data: { playerId: playerId!, follow: !following } }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["news", "player", playerId] });
      toast.success(
        res.following
          ? `You'll get alerts for ${playerName}.`
          : `Alerts off for ${playerName}.`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const items = feed.data?.items ?? [];

  return (
    <>
      {canFollow && <Button
        variant={following ? "default" : "outline"}
        className="h-11 w-full"
        disabled={!playerId || toggle.isPending}
        onClick={() => toggle.mutate()}
      >
        {following ? (
          <>
            <BellRing className="mr-2 h-4 w-4" /> Alerts on for this player
          </>
        ) : (
          <>
            <Bell className="mr-2 h-4 w-4" /> Notify me about this player
          </>
        )}
      </Button>}

      {items.length === 0 && fallback.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canFollow && feed.isLoading ? "Checking the wires…" : "No recent headlines for this player."}
        </p>
      ) : (
        (items.length > 0 ? items : fallback.map((f, i) => ({
          id: `fallback-${i}`,
          headline: f.headline,
          summary: f.summary,
          url: f.link,
          severity: "news",
          publishedAt: "",
          source: "espn",
        }))).map((item) => (
          <a
            key={item.id}
            href={item.url || undefined}
            target="_blank"
            rel="noreferrer"
            className="block rounded-lg border bg-card p-3"
          >
            <div className="mb-1 flex items-center gap-2">
              {item.severity === "injury" ? (
                <Badge variant="destructive" className="text-[10px]">Injury</Badge>
              ) : null}
              {item.publishedAt ? (
                <span className="text-[10px] uppercase text-muted-foreground">
                  {timeAgo(item.publishedAt)}
                </span>
              ) : null}
            </div>
            <p className="text-sm font-medium">{item.headline}</p>
            {item.summary ? (
              <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">{item.summary}</p>
            ) : null}
          </a>
        ))
      )}
    </>
  );
}

type NflDetail = import("@/lib/player-detail.server").PlayerDetail;

/**
 * What matters about a player depends on the league. Dynasty: age against the
 * point his position usually loses value, experience, and how he was acquired.
 * Redraft: this season only — scoring average, recent form, and what he cost
 * in the draft against where he ranks now.
 */
function LeagueLens({ d, leagueId }: { d: NflDetail; leagueId: string | null }) {
  const { leagues } = useActiveLeague();
  const dynasty = Boolean(leagues.find((l) => l.id === leagueId)?.isDynasty);
  const played = d.log.filter((g) => g.week < d.week || d.live.gameStatus === "post");
  const avg = played.length ? played.reduce((t, g) => t + g.points, 0) / played.length : null;
  const last3 = played.slice(-3);
  const recent = last3.length >= 2 ? last3.reduce((t, g) => t + g.points, 0) / last3.length : null;
  const trend = avg != null && recent != null ? recent - avg : 0;
  const pos = d.player.position;
  const limit = SELL_AGE[pos];
  const age = d.player.age;
  const ageNote = !dynasty || age == null || !limit ? ""
    : age >= limit ? `At or past ${limit}, where ${pos}s usually start losing dynasty value.`
    : age >= limit - 2 ? `Within two years of ${limit}, where ${pos}s usually start losing dynasty value.`
    : `${limit - age} years before ${limit}, where ${pos}s usually start losing dynasty value.`;
  const exp = d.player.yearsExp == null ? "" : d.player.yearsExp === 0 ? "Rookie" : `Year ${d.player.yearsExp + 1}`;
  const tiles = [
    ...(dynasty ? [{ label: "Age", value: age != null ? String(age) : "—" }, { label: "Experience", value: exp || "—" }] : []),
    { label: "Avg / game", value: avg != null ? avg.toFixed(1) : "—" },
    { label: "Last 3", value: recent != null ? recent.toFixed(1) : "—", trend },
    ...(!dynasty ? [{ label: "ADP", value: d.player.adp ? Number(d.player.adp).toFixed(1) : "—" }, { label: "Games", value: String(played.length) }] : []),
  ];
  const drafted = d.draft ? `Drafted round ${d.draft.round}, pick ${d.draft.pick} (No. ${d.draft.overall})${d.draft.team ? ` by ${d.draft.team}` : ""}.` : "";
  return (
    <div className="mt-2 rounded-xl border bg-card px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase text-muted-foreground">{dynasty ? "Dynasty file" : "This season"}</p>
      <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-center">
        {tiles.map((t) => (
          <div key={t.label} className="min-w-0">
            <p className="truncate text-[10px] uppercase text-muted-foreground">{t.label}</p>
            <p className="flex items-center justify-center gap-0.5 truncate text-sm font-semibold tabular-nums">
              {t.value}
              {"trend" in t && Math.abs(t.trend ?? 0) >= 1.5 ? (t.trend! > 0 ? <TrendingUp className="h-3 w-3 text-success" /> : <TrendingDown className="h-3 w-3 text-destructive" />) : null}
            </p>
          </div>
        ))}
      </div>
      {(ageNote || drafted) && <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{[ageNote, drafted].filter(Boolean).join(" ")}</p>}
    </div>
  );
}



type InjuryReturn = { label: string; short: string; source: string; seasonOver: boolean; week: number | null; injury: string; basis: string };

/** Expected return, right under the name: the team's date, a typical range, or the IR minimum. */
function ReturnLine({ r, week }: { r: InjuryReturn | null; week: number }) {
  if (!r || (!r.label && !r.seasonOver)) return null;
  const big = r.seasonOver ? "Out for the season" : r.week ? (r.week <= week ? "This week" : `Week ${r.week}`) : r.short || "No date yet";
  return (
    <div className="mt-3 flex items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5">
      <div className="shrink-0 text-center">
        <p className="text-[9px] font-bold uppercase tracking-wider text-destructive">Expected back</p>
        <p className="font-display text-lg leading-tight">{big}</p>
      </div>
      <div className="min-w-0 border-l border-destructive/30 pl-3">
        <p className="text-[13px] font-semibold leading-snug">{r.seasonOver ? "Done for the season" : r.label}{r.injury ? ` · ${r.injury}` : ""}</p>
        <p className="text-[10px] leading-snug text-muted-foreground">{r.source}</p>
      </div>
    </div>
  );
}
