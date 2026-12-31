import { arcadeOn } from "@/lib/rebuild/arcade";
import { agoWords } from "@/lib/back-after";
import { TapTimer } from "@/components/tap-timer";
import { KnockoutHomeCard } from "@/components/league/knockout-panels";
import { RivalryOfWeekStrip } from "@/components/league/series-record";
import { PackReadyTile } from "@/components/cards/pack-ready-tile";
import { HomeTabs, HomeTiles } from "@/components/league/home/home-tile";
import { TradeDeadlineTile } from "@/components/league/trade-deadline";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { claimFantasyRewards } from "@/lib/points.functions";
import { OffseasonCard } from "@/components/league/home/offseason-card";
import { MyInjuriesCard } from "@/components/status/my-injuries-card";
import { DynastyHomeCard } from "@/components/dynasty/dynasty-rankings";
import { PickRaceTile } from "@/components/dynasty/pick-race";
import { HistoryTile } from "@/components/history/history-tile";
import { ProjectionMovesTile, ProjectionMovesSheet } from "@/components/league/projection-moves";
import { PlayoffLeagueCard } from "@/components/league/playoff-league-card";
import { PlayoffBracket } from "@/components/league/playoff-bracket";
import { ArrowRight, ChevronRight, Megaphone, Newspaper, Plus, Star, Sun, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useAuth } from "@/lib/auth";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { rankingBoardQuery } from "@/lib/rankings-queries";
import { weeklyRankingsFor } from "@/lib/weekly-rankings.functions";
import { myMatchupQuery, playerPoolQuery } from "@/lib/engine-queries";
import { Deferred } from "@/components/league/deferred";
import { useOpenPlayer } from "@/lib/player-sheet";
import { addAnnouncement, deleteAnnouncement } from "@/lib/league.functions";
import { Movement } from "@/components/league/movement";
import { InjuryTag } from "@/components/league/injury-tag";
import { DraftHub } from "@/components/league/home/draft-hub";
import { TradeOffersStrip } from "@/components/league/home/trade-offers-strip";
import { PinsRow } from "@/components/league/home/pins-row";
import { CapTile, StandingTile, WaiversTile } from "@/components/league/league-pulse";
import { ExpansionLiveBanner } from "@/components/league/expansion-panel";
import { ChampionBanner } from "@/components/history/champion-banner";
import { SeasonFinaleCard } from "@/components/finale/finale-banner";
import { PlayoffModeHero, PlayoffRaceTile } from "@/components/league/playoff-mode";
import { WeekAwardsStrip } from "@/components/superlatives/superlative-wins";
import { useActiveLeague } from "@/lib/active-league";
import { ProjectionAccuracyCard } from "@/components/league/projection-accuracy-card";
import { SectionCard } from "@/components/league/section-card";
import { ActivityFeed } from "@/components/league/activity-feed";
import { RecapCard } from "@/components/league/recap-card";
import { TradeAlertCard } from "@/components/league/trade-alert-card";
import { BreakingNews } from "@/components/league/breaking-news";
import { TradeNewsArchive } from "@/components/league/trade-news-archive";
import {
  EngineHero,
  EngineLeaguePulse,
  EngineStandings,
  EngineComposite,
} from "@/components/league/home/engine-panels";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/league/confirm-button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { isDailySport } from "@/lib/fantasy-sports";
import { HoopsTonight } from "@/components/league/hoops-planner";
import { DailyDynastyHomeCard } from "@/components/dynasty/daily-dynasty-card";
import { DraftDeskCard } from "@/components/draft-night/draft-prompts";
import { LoadingLine } from "@/components/loading";


const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_league/")({
  // ?league=<id> opens that league's home (Playoff League alerts use it), when you're in it.
  // ?moves=1 opens Projection moves (the Monday 12 AM alert links here).
  validateSearch: (search: Record<string, unknown>): { league?: string; moves?: number } => ({
    ...(typeof search["league"] === "string" && UUID.test(search["league"]) ? { league: search["league"] } : {}),
    ...(search["moves"] === 1 || search["moves"] === "1" ? { moves: 1 } : {}),
  }),
  // Start your matchup fetching with the navigation, not after the first paint.
  loader: ({ context }) => {
    const leagueId = typeof window === "undefined" ? null : window.localStorage.getItem("bb-active-league");
    if (leagueId) void context.queryClient.prefetchQuery(myMatchupQuery(leagueId));
  },

  head: () => ({
    meta: [
      { title: "BB Sports — Fantasy Trade Analyzer & Player Intel" },
      {
        name: "description",
        content: "Try the free fantasy trade calculator and Start/Sit preview. Explore player rankings, matchup intel and leagues with your own custom scoring.",
      },
      { property: "og:title", content: "BB Sports — Fantasy Trade Analyzer & Player Intel" },
      { property: "og:description", content: "A better trade starts in the Lab. Compare player packages, remaining-season outlooks and playoff points—no account needed to try." },
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: "https://bbsports.app/" },
      { property: "og:image", content: "https://bbsports.app/media/bb-sports-stadium.jpg" },
      { name: "twitter:image", content: "https://bbsports.app/media/bb-sports-stadium.jpg" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://bbsports.app/" }],
  }),
  component: DashboardSwitch,
});

function FootballDashboard() {
  const data = useLeague();
  const isCommish = useCommish();
  const { activeLeague, activeLeagueId } = useActiveLeague();
  // The rest of the page waits until your matchup has landed.
  const hero = useQuery({ ...myMatchupQuery(activeLeagueId), notifyOnChangeProps: ["status"] });
  const ready = hero.isSuccess || hero.isError;

  // Before a league has drafted, the home tab is the draft hub instead of rosters and standings.
  const preDraft = activeLeague?.status === "setup" || activeLeague?.status === "drafting";
  const sport = activeLeague?.sport ?? "nfl";
  const isNba = isDailySport(sport);
  const earned = useFantasyRewards(activeLeagueId);
  if (preDraft) return <DraftHub />;

  // Dec 2026 layout: your matchup, what needs you, four small tiles, then ONE tabbed block
  // for the league (Standings / Activity / News / More). Nothing was removed from the app:
  // cards that used to stack down the page now live behind a tab or a tile.
  const myTeamId = activeLeague?.myTeamId ?? null;
  const football = !isDailySport(sport);
  const standingsTab = !activeLeague?.isPlayoff ? (
    <Deferred ready={ready}>
      <EngineStandings />
      {football ? <RivalryOfWeekStrip leagueId={activeLeagueId} /> : null}
    </Deferred>
  ) : null;
  const activityTab = (
    <Deferred ready={ready} minHeight={200}>
      <ActivityFeed />
      <TradeNewsArchive mode="archive" limit={5} />
    </Deferred>
  );
  const newsTab = (
    <Deferred ready={ready} minHeight={200}>
      <TradeAlertCard mode="promoted" />
      <WeekAwardsStrip leagueId={activeLeagueId} />
      <RecapCard />
      {sport !== "ncaaf" && <BreakingNews sport={sport} />}
      {data.news.length > 0 && (
        <SectionCard title="League news" icon={Newspaper} weight="quiet">
          <ul className="space-y-3">
            {data.news.slice(0, 4).map((n) => (
              <li key={n.id} className="rounded-lg border border-border bg-surface-2 p-3">
                <p className="text-sm font-semibold">
                  {n.pinned && <span className="mr-2 text-[11px] uppercase tracking-widest text-primary">Pinned</span>}
                  {n.title}
                </p>
                {n.body && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body}</p>}
                <span className="mt-2 block text-[11px] uppercase tracking-widest text-muted-foreground">
                  {arcadeOn() ? agoWords(n.created_at) : new Date(n.created_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <AnnouncementsPanel isCommish={isCommish} />
    </Deferred>
  );
  const moreTab = (
    <Deferred ready={ready} minHeight={200}>
      <MyDayEntry earned={earned} />
      <PlayoffLeagueCard leagueId={activeLeagueId} />
      {activeLeague?.isDynasty && football && <DynastyHomeCard leagueId={activeLeagueId} />}
      {activeLeague?.isDynasty && !football && <DailyDynastyHomeCard leagueId={activeLeagueId} />}
      <EngineLeaguePulse />
      <EngineComposite />
      {isNba ? <HoopsRankingsPanel leagueId={activeLeagueId} sport={sport} /> : <PositionRankingsPanel />}
      {!isNba && <ProjectionAccuracyCard />}
    </Deferred>
  );
  return (
    <div className="mx-auto w-full desk:max-w-2xl">
      <TapTimer screen="home" options={myMatchupQuery(activeLeagueId)} leagueId={activeLeagueId} />
      <PinnedNote />
      <OffseasonCard />
      <KnockoutHomeCard />
      {!activeLeague?.isKnockout && !activeLeague?.isPlayoff && <PlayoffModeHero leagueId={activeLeagueId} myTeamId={myTeamId} skipRace />}
      {!activeLeague?.isKnockout && <EngineHero />}
      {activeLeague?.isPlayoff && <PlayoffBracket leagueId={activeLeagueId} />}

      <PinsRow />

      {/* Things that need you: only on screen when there is something. */}
      <TradeOffersStrip leagueId={activeLeagueId} />
      <MyInjuriesCard sport={sport} />
      {!football && activeLeagueId ? <HoopsTonight leagueId={activeLeagueId} /> : null}
      {activeLeague?.isDynasty && activeLeagueId && <DraftDeskCard leagueId={activeLeagueId} sport={sport} />}
      <SeasonFinaleCard />
      <ChampionBanner />
      <ExpansionLiveBanner leagueId={activeLeagueId} />

      <HomeTiles>
        <StandingTile leagueId={activeLeagueId} myTeamId={myTeamId} />
        <WaiversTile leagueId={activeLeagueId} myTeamId={myTeamId} />
        <CapTile leagueId={activeLeagueId} />
        <TradeDeadlineTile leagueId={activeLeagueId} />
        {!activeLeague?.isKnockout && !activeLeague?.isPlayoff && <PlayoffRaceTile leagueId={activeLeagueId} myTeamId={myTeamId} />}
        {activeLeague?.isDynasty && football && <PickRaceTile leagueId={activeLeagueId} myTeamId={myTeamId} />}
        {football && !activeLeague?.isPlayoff && <ProjectionMovesTile leagueId={activeLeagueId} />}
        <PackReadyTile />
        {!activeLeague?.isPlayoff && <HistoryTile leagueId={activeLeagueId} />}
      </HomeTiles>

      <HomeTabs
        tabs={[
          ...(standingsTab ? [{ id: "standings", label: "Standings", content: standingsTab }] : []),
          { id: "activity", label: "Activity", content: activityTab },
          { id: "news", label: "News", content: newsTab },
          { id: "more", label: "More", content: moreTab },
        ]}
      />
    </div>
  );
}

/* ---------------- Player rankings by position ---------------- */

const POSITIONS = ["QB", "RB", "WR", "TE"] as const;

function PositionRankingsPanel() {
  const { isSiteAdmin } = useAuth();
  return (
    <SectionCard
      title="Player rankings"
      icon={Star}
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        <Link
          to={isSiteAdmin ? "/rank-board" : "/players"}
          className="flex min-h-11 items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-primary"
        >
          {isSiteAdmin ? "Edit board" : "Full board"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <PositionRankingsBody />
    </SectionCard>
  );
}

/** Mounted only when the card is opened, so its queries don't run on every Home visit. */
function PositionRankingsBody() {
  const [view, setView] = useState<"ros" | "week">("ros");
  const board = useQuery(rankingBoardQuery);
  const { activeLeague: rankLeague } = useActiveLeague();
  const weekly = useQuery({ ...weeklyRankingsFor("nfl", rankLeague?.id ?? null), enabled: view === "week" });
  const data = board.data;
  const isLoading = view === "week" ? weekly.isLoading : board.isLoading;
  const openPlayer = useOpenPlayer();
  type Row = { player_id: string; position: string; overall_rank: number; full_name: string; nfl_team: string | null;
    headshot_url: string | null; injury_status: string | null; prev_overall_rank?: number | null; opponent?: string; matchup_grade?: number | null };
  const players: Row[] = view === "week" ? (weekly.data?.players ?? []) : ((data?.players ?? []) as Row[]);

  const byPosition = POSITIONS.map((pos) => ({
    pos,
    players: players
      .filter((p) => p.position === pos)
      .sort((a, b) => a.overall_rank - b.overall_rank)
      .slice(0, 5),
  }));

  const hasAny = byPosition.some((g) => g.players.length > 0);

  return (
    <>
      <div className="mb-1 text-[11px] text-muted-foreground">
        {view === "week" ? (weekly.data?.week ? `Week ${weekly.data.week} · updated ${new Date(weekly.data.publishedAt ?? "").toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : "This week") : data?.source === "custom" ? "Rest of season" : "Rest of season · projected"}
        {view === "week" ? <Link to="/weekly-rankings" className="ml-2 font-semibold text-primary">Full week ›</Link> : null}
      </div>
      <div className="mb-3 inline-flex rounded-lg border border-border bg-surface-2 p-0.5">
        {(["ros", "week"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)}
            className={`rounded-md px-3 py-1.5 text-[12px] font-semibold ${view === v ? "bg-primary/15 text-foreground" : "text-muted-foreground"}`}>
            {v === "ros" ? "Rest of season" : "This week"}
          </button>
        ))}
      </div>
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading rankings…</LoadingLine>}

      {!isLoading && !hasAny && (
        <p className="text-sm text-muted-foreground">{view === "week" ? "This week's board is updating. Rest-of-season rankings are still available." : "No players ranked yet."}</p>
      )}

      {hasAny && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {byPosition.map((group) => (
            <div key={group.pos} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Top {group.pos}</p>
              {group.players.length === 0 ? (
                <p className="text-xs text-muted-foreground">No {group.pos}s ranked.</p>
              ) : (
                <ol className="space-y-1.5">
                  {group.players.map((p, i) => (
                    <li key={p.player_id}>
                      <button
                        onClick={() => openPlayer(p.player_id)}
                        className="flex w-full items-center gap-2 py-1 text-left text-sm"
                      >
                        <span className="num w-4 shrink-0 text-xs font-semibold text-muted-foreground">{i + 1}</span>
                        {p.headshot_url ? (
                          <img decoding="async"
                            src={p.headshot_url}
                            alt=""
                            loading="lazy"
                            className="h-7 w-7 shrink-0 rounded-full border border-border object-cover"
                          />
                        ) : (
                          <span className="h-7 w-7 shrink-0 rounded-full border border-border bg-card" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-medium">{p.full_name}</span>
                        <InjuryTag status={p.injury_status} />
                        {p.opponent && (
                          <span className={`shrink-0 text-[10px] font-semibold ${p.matchup_grade == null ? "text-muted-foreground" : p.matchup_grade <= 3 ? "text-success" : p.matchup_grade >= 8 ? "text-destructive" : "text-muted-foreground"}`}>
                            {p.opponent}
                          </span>
                        )}
                        {p.prev_overall_rank != null && p.prev_overall_rank !== p.overall_rank && (
                          <Movement delta={p.prev_overall_rank - p.overall_rank} hasPrev showNew={false} />
                        )}
                        {p.nfl_team && (
                          <span className="shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                            {p.nfl_team}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}



/** The commissioner's latest note, pinned above everything; edit/remove lives in the Announcements panel. */
function PinnedNote() {
  const data = useLeague();
  const latest = data.announcements[0];
  if (!latest) return null;
  return (
    <div className="panel flex gap-3 border-primary/40 p-3">
      <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary">From the commissioner{arcadeOn() && latest.created_at ? `, ${agoWords(latest.created_at)}` : ""}</p>
        <p className="mt-0.5 whitespace-pre-wrap text-sm">{latest.body}</p>
      </div>
    </div>
  );
}

/* ---------------- Announcements ---------------- */

function AnnouncementsPanel({ isCommish }: { isCommish: boolean }) {
  const data = useLeague();
  const { run } = useLeagueActions();
  const post = useServerFn(addAnnouncement);
  const remove = useServerFn(deleteAnnouncement);
  const [note, setNote] = useState("");

  return (
    <SectionCard title="Announcements" icon={Megaphone} collapsible defaultOpen={false} weight="quiet">
      {isCommish && (
        <div className="mb-4 space-y-2">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Post a short note to the league…"
            className="min-h-20 bg-surface-2"
          />
          <Button
            size="sm"
            disabled={!note.trim()}
            onClick={async () => {
              const ok = await run(() => post({ data: { body: note.trim() } }), "Announcement posted");
              if (ok) setNote("");
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> Post
          </Button>
        </div>
      )}
      {data.announcements.length === 0 ? (
        <p className="text-sm text-muted-foreground">No announcements yet.</p>
      ) : (
        <ul className="space-y-3">
          {data.announcements.length === 1 && !isCommish ? <li className="text-sm text-muted-foreground">The latest note is pinned at the top of Home.</li> : null}
          {/* The latest is already pinned at the top; commissioners still see it here to edit or remove. */}
          {data.announcements.slice(isCommish ? 0 : 1, 6).map((a) => (
            <li key={a.id} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="whitespace-pre-wrap text-sm">{a.body}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
                  {new Date(a.created_at).toLocaleDateString()}
                </span>
                {isCommish && (
                  <ConfirmButton
                    variant="ghost"
                    className="h-11 w-11 text-muted-foreground hover:text-destructive"
                    title="Delete this announcement?"
                    description="It will disappear from the league feed."
                    onConfirm={() => run(() => remove({ data: { id: a.id } }), "Announcement removed")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ConfirmButton>
                )}

              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

export { Movement };

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "accepted"
      ? "border-success/40 bg-success/10 text-success"
      : status === "rejected"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[11px] font-semibold uppercase tracking-widest ${cls}`}>
      {status}
    </Badge>
  );
}

/** Pays out weekly fantasy points (check-in, wins, top score) once per league visit. */
function useFantasyRewards(leagueId: string | null) {
  const claim = useServerFn(claimFantasyRewards);
  const qc = useQueryClient();
  const [earned, setEarned] = useState<{ total: number; reasons: string } | null>(null);
  useEffect(() => {
    if (!leagueId) return;
    const key = `bb-fantasy-rewards-${leagueId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* storage unavailable */ }
    void claim({ data: { leagueId } }).then((r) => {
      const total = r.earned.reduce((s, e) => s + e.amount, 0);
      if (total > 0) {
        setEarned({ total, reasons: r.earned.map((e) => e.reason).join(" · ") });
        void qc.invalidateQueries({ queryKey: ["points"] });
      }
    }).catch(() => undefined);
  }, [leagueId, claim, qc]);
  return earned;
}

function DashboardSwitch() {
  const { league, moves } = Route.useSearch();
  const navigate = useNavigate();
  const { activeLeagueId, leagues, switchLeague } = useActiveLeague();
  const member = league ? leagues.some((l) => l.id === league) : false;
  useEffect(() => {
    if (league && member && league !== activeLeagueId) switchLeague(league);
  }, [league, member, activeLeagueId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <FootballDashboard />
      <ProjectionMovesSheet leagueId={activeLeagueId} open={moves === 1} onClose={() => void navigate({ to: "/", search: league ? { league } : {}, replace: true })} />
    </>
  );
}

/** Basketball's "Player rankings": top five guards, forwards and centers by projection. */
function HoopsRankingsPanel({ leagueId, sport }: { leagueId: string | null; sport: string }) {
  return (
    <SectionCard title="Player rankings" eyebrow="Projected points" icon={Star} collapsible defaultOpen={false} weight="quiet"
      action={<Link to="/weekly-rankings" className="flex min-h-11 items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-primary">This week <ArrowRight className="h-3.5 w-3.5" /></Link>}>
      <HoopsRankingsBody leagueId={leagueId} sport={sport} />
    </SectionCard>
  );
}

/** Mounted only when opened; reuses the Players tab's cached pool when it's there. */
function HoopsRankingsBody({ leagueId, sport }: { leagueId: string | null; sport: string }) {
  const qc = useQueryClient();
  const cached = qc.getQueryData(playerPoolQuery(leagueId, "ALL", "", 800).queryKey);
  const fetched = useQuery({ ...playerPoolQuery(leagueId, "ALL", "", 120), enabled: Boolean(leagueId) && !cached });
  const data = cached ?? fetched.data;
  const isLoading = fetched.isLoading;
  const openPlayer = useOpenPlayer();
  const players = data?.players ?? [];
  const has = (p: string, list: string[]) => p.split("/").some((x) => list.includes(x));
  const groups = (sport === "nhl"
    ? [
        { pos: "F", match: (p: string) => has(p, ["C", "LW", "RW"]) },
        { pos: "D", match: (p: string) => has(p, ["D"]) },
        { pos: "G", match: (p: string) => has(p, ["G"]) },
      ]
    : sport === "mlb"
      ? [
          { pos: "Bats", match: (p: string) => has(p, ["C", "1B", "2B", "3B", "SS", "OF", "DH"]) },
          { pos: "SP", match: (p: string) => has(p, ["SP"]) },
          { pos: "RP", match: (p: string) => has(p, ["RP"]) && !has(p, ["SP"]) },
        ]
      : [
          { pos: "G", match: (p: string) => /PG|SG|\bG\b/.test(p) },
          { pos: "F", match: (p: string) => /SF|PF|\bF\b/.test(p) },
          { pos: "C", match: (p: string) => /\bC\b/.test(p) },
        ]).map((g) => ({ pos: g.pos, players: players.filter((p) => g.match(p.position)).slice(0, 5) }));
  return (
    <>
      {isLoading && !data && <LoadingLine className="text-sm text-muted-foreground">Loading rankings…</LoadingLine>}
      <div className="grid gap-3 sm:grid-cols-3">
        {groups.map((group) => (
          <div key={group.pos} className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Top {group.pos}</p>
            <ol className="space-y-1.5">
              {group.players.map((p, i) => (
                <li key={p.id}>
                  <button onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2 py-1 text-left text-sm">
                    <span className="num w-4 shrink-0 text-xs font-semibold text-muted-foreground">{i + 1}</span>
                    {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-7 w-7 shrink-0 rounded-full border border-border object-cover" /> : <span className="h-7 w-7 shrink-0 rounded-full border border-border bg-card" />}
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    <InjuryTag status={p.injury} />
                    <span className="shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">{p.nflTeam}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}

/** Home shortcut to My Day: your teams' games, matchups and challenges on one screen. */
function MyDayEntry({ earned }: { earned: { total: number; reasons: string } | null }) {
  return (
    <Link to="/today" className="panel mb-3 flex items-center gap-3 p-3 active:opacity-85">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Sun className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">My Day</span>
        <span className="block truncate text-[11px] text-muted-foreground">{earned ? earned.reasons : "Your teams, matchups and challenges in one place"}</span>
      </span>
      {earned ? <span className="num shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">+{earned.total} BB</span> : null}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
