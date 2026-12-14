import { weekName } from "@/lib/week-label";
import { Link } from "@tanstack/react-router";
import { AskBallerButton } from "@/components/baller/ask-button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useRef, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, ChevronRight, Crown, Radio, Star, Trophy } from "lucide-react";

import { Movement } from "@/components/league/movement";
import { TeamLogo } from "@/components/league/identity";
import { WinBar } from "@/components/league/win-bar";
import { winChance } from "@/lib/win-probability";
import { lastKnownWeek, rememberWeek } from "@/lib/week-cache";
import { SectionCard } from "@/components/league/section-card";
import { TitleChip } from "@/components/predict/flex-bits";
import { showcasesQuery } from "@/lib/mini-queries";
import { useLeague } from "@/lib/league-hooks";
import { computeComposite, scoreTone } from "@/lib/positional-composite";
import { RANKED_GROUPS } from "@/lib/league-types";
import { ReceivedTaunts, TauntButton } from "@/components/taunt-button";
import { useActiveLeague } from "@/lib/active-league";
import {
  leagueBundleQuery,
  leagueRostersQuery as leagueRosterQuery,
  gameOfWeekQuery,
  myMatchupQuery,
  scoreboardQuery,
  standingsQuery,
  weekInfoQuery,
  leagueSettingsQuery,
} from "@/lib/engine-queries";
import { autoTeamRanksQuery } from "@/lib/rankings-queries";
import { setGameOfWeek } from "@/lib/engine.functions";
import { RivalryBanner } from "@/components/league/rivalry-banner";
import { useDesignMode } from "@/components/design-mode";
import { ManagerLink } from "@/components/account/manager-link";
import { OddsChip, usePlayoffOdds } from "@/components/league/playoff-odds";
import { PowerStats, powerStatsOf } from "@/components/league/power-stats";
import { LoadingLine } from "@/components/loading";
import { RollingNumber } from "@/components/rolling-number";

const WinHistorySheet = lazy(() => import("@/components/league/win-history-sheet").then((m) => ({ default: m.WinHistorySheet })));

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Everything on the home screen reads the league you have selected — never ESPN. */
function useHomeData() {
  const { activeLeagueId } = useActiveLeague();
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  // Start the scoreboard on the week we saw last time so it loads in parallel
  // with the week lookup instead of waiting behind it.
  rememberWeek(activeLeagueId, info.data?.week);
  const week = info.data?.week ?? lastKnownWeek(activeLeagueId);
  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  return { activeLeagueId, info, bundle, week, board };
}

/** The first thing you see: your live score for the current week. */
export function EngineHero() {
  const { activeLeagueId } = useActiveLeague();
  const mq = useQuery(myMatchupQuery(activeLeagueId));
  const settings = useQuery(leagueSettingsQuery(activeLeagueId));
  const game = mq.data?.game ?? null;
  const myTeamId = mq.data?.myTeamId ?? null;
  const week = mq.data?.week ?? null;
  // Playoff Leagues name their weeks (Wild Card … Super Bowl).
  const weekInfo = useQuery(weekInfoQuery(activeLeagueId));
  const weekTitle = weekName(week, weekInfo.data);
  // Records are a nice-to-have, so they only load once your game is on screen.
  const standings = useQuery({ ...standingsQuery(activeLeagueId), enabled: Boolean(activeLeagueId && game) });
  const [historyOpen, setHistoryOpen] = useState(false);
  // The win-history sheet draws a chart; its code loads the first time it is opened.
  const historySeen = useRef(false);
  if (historyOpen) historySeen.current = true;
  const premium = useDesignMode() === "premium";

  if (!activeLeagueId) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">
          Pick a league to follow, or create your own.{" "}
          <Link to="/leagues" className="font-semibold text-primary">
            Your leagues
          </Link>
        </p>
      </Shell>
    );
  }

  if (!mq.data) {
    return (
      <Shell>
        {mq.isError ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Couldn't load your matchup.</p>
            <button type="button" onClick={() => mq.refetch()} className="text-sm font-semibold text-primary">Retry</button>
          </div>
        ) : mq.isFetching || mq.isPending ? (
          <LoadingLine className="text-sm text-muted-foreground">Loading your matchup…</LoadingLine>
        ) : (
          <p className="text-sm text-muted-foreground">No matchup to show yet — check back once the schedule is set.</p>
        )}
      </Shell>
    );
  }

  if (!myTeamId) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">
          You don't have a team in this league yet — claim one from{" "}
          <Link to="/leagues" className="font-semibold text-primary">
            Your leagues
          </Link>
          .
        </p>
      </Shell>
    );
  }

  if (!game) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">
          No matchup scheduled for week {week}. The commissioner can build a schedule from the league tools.
        </p>
      </Shell>
    );
  }

  const mine = game.home.id === myTeamId ? game.home : game.away;
  const them = game.home.id === myTeamId ? game.away : game.home;
  const diff = mine.actual - them.actual;
  const chance = winChance(mine, them);
  const rivalry = settings.data?.settings.schedule.rivalry;
  const isRivalryWeek = Boolean(rivalry?.enabled && rivalry.week === week);

  const recordFor = (id: string) => {
    const row = (standings.data?.standings ?? []).find((t) => t.id === id);
    return row ? `${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""}` : "";
  };

  if (premium) {
    const live = mine.inPlay > 0 || them.inPlay > 0;
    return (
      <>
      <section className={`panel relative mb-4 overflow-hidden p-3.5 ${isRivalryWeek ? "border-warning/50" : ""}`}>
        {isRivalryWeek && <div className="mb-3"><RivalryBanner name={rivalry?.name} /></div>}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-primary">{weekTitle} matchup</span>
          <span className="flex items-center gap-2">
            <TauntButton leagueId={activeLeagueId} targetTeamId={them.id} context="matchup" week={game.week} />
            <AskBallerButton leagueId={activeLeagueId} question={`How do I beat ${them.name} this week?`} label="Ask" />
            {live ? <span className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-destructive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />Live</span> : null}
          </span>
        </div>
        <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2" aria-label={`Open ${mine.name} versus ${them.name} matchup`}>
          <Side team={mine} record={recordFor(mine.id)} you big />
          <span className="mt-8 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">vs</span>
          <Side team={them} record={recordFor(them.id)} align="right" big />
        </Link>
        <div className="mt-2.5">
          <WinBar compact chance={chance} mineLabel={mine.name} themLabel={them.name} onOpenHistory={() => setHistoryOpen(true)} />
        </div>
        <p className="mt-1.5 text-center text-[11.5px] text-muted-foreground">
          {diff === 0 ? "Dead even right now" : diff > 0 ? `You're up ${fmt(Math.abs(diff))}` : `You're down ${fmt(Math.abs(diff))}`}
          {" · "}
          {mine.yetToPlay > 0 ? `${mine.yetToPlay} of your starters to play` : "all your starters have played"}
          {mine.inPlay > 0 ? ` · ${mine.inPlay} on the field` : ""}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} className="flex h-11 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-primary-foreground">Matchup</Link>
          <Link to="/roster" className="flex h-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-[14px] font-bold text-primary">{settings.data?.settings.schedule.best_ball ? "My team" : "Set lineup"}</Link>
        </div>
        <ReceivedTaunts leagueId={activeLeagueId} />
      </section>
      {historyOpen || historySeen.current ? (
        <Suspense fallback={null}>
          <WinHistorySheet
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            leagueId={activeLeagueId}
            week={game.week}
            homeTeamId={game.home.id}
            mineIsHome={game.home.id === myTeamId}
            mineLabel={mine.name}
            themLabel={them.name}
          />
        </Suspense>
      ) : null}
      </>
    );
  }

  return (
    <>
    <Link to="/scores/$week/$home" params={{ week: String(game.week), home: game.home.id }} className={`panel relative mb-4 block overflow-hidden p-4 transition-colors active:bg-surface-2 ${isRivalryWeek ? "border-warning/50 shadow-[0_0_0_1px_color-mix(in_oklab,var(--warning)_25%,transparent)]" : ""}`} aria-label={`Open ${mine.name} versus ${them.name} matchup`}>
      {isRivalryWeek && <div className="mb-3"><RivalryBanner name={rivalry?.name} /></div>}
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {weekTitle}
        </span>
        <span className="flex items-center gap-2">
          <TauntButton leagueId={activeLeagueId} targetTeamId={them.id} context="matchup" week={game.week} />
            <AskBallerButton leagueId={activeLeagueId} question={`How do I beat ${them.name} this week?`} label="Ask" />
          <span className="flex items-center gap-1 text-[11px] font-semibold uppercase text-primary">Matchup <ArrowRight className="h-3.5 w-3.5" /></span>
        </span>
      </div>

      <div className="mt-2.5 rounded-xl border border-border bg-surface-2/60 p-2.5">
        <WinBar
          chance={chance}
          mineLabel={mine.name}
          themLabel={them.name}
          onOpenHistory={() => setHistoryOpen(true)}
        />
      </div>



      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <Side team={mine} record={recordFor(mine.id)} you />
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">vs</span>
        <Side team={them} record={recordFor(them.id)} align="right" />
      </div>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        {mine.yetToPlay > 0 ? `${mine.yetToPlay} of your starters still to play` : "All your starters have played"}
        {mine.inPlay > 0 ? ` · ${mine.inPlay} on the field now` : ""}
      </p>

      <p className="mt-1 text-center text-xs text-muted-foreground">
        {diff === 0
          ? "Dead even right now."
          : diff > 0
            ? `You're up ${fmt(Math.abs(diff))}.`
            : `You're down ${fmt(Math.abs(diff))}.`}
      </p>
      <ReceivedTaunts leagueId={activeLeagueId} />
    </Link>

    {historyOpen || historySeen.current ? (
      <Suspense fallback={null}>
        <WinHistorySheet
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          leagueId={activeLeagueId}
          week={game.week}
          homeTeamId={game.home.id}
          mineIsHome={game.home.id === myTeamId}
          mineLabel={mine.name}
          themLabel={them.name}
        />
      </Suspense>
    ) : null}
    </>
  );

}

type BoardSide = {
  id: string;
  name: string;
  abbr: string;
  logo_url: string | null;
  actual: number;
  projected: number;
  liveProjected: number;
  yetToPlay: number;
  inPlay: number;
};

function Side({
  team,
  record,
  you = false,
  align = "left",
  big = false,
}: {
  team: BoardSide;
  record: string;
  you?: boolean;
  align?: "left" | "right";
  /** Premium hero: oversized score. */
  big?: boolean;
}) {
  const champions = useChampionTeams();
  const projected = team.liveProjected ?? team.projected;
  const delta = Math.round((projected - team.projected) * 10) / 10;
  const right = align === "right";
  return (
    <div className={`min-w-0 ${right ? "text-right" : ""}`}>
      <span className={`flex min-w-0 items-center gap-1.5 ${right ? "justify-end" : ""}`}>
        <TeamCrest team={team} />
        {/* Long team names wrap to a second line instead of pushing the score off the card. */}
        <span className="min-w-0 break-words text-sm font-semibold leading-tight line-clamp-2">{team.name}</span>
        {champions.has(team.name.toLowerCase()) && <Crown className="h-3.5 w-3.5 shrink-0 text-warning" aria-label="Past champion" />}
        {you && <span className="shrink-0 rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">You</span>}
      </span>
      {record && <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{record}</p>}
      <p className={`font-display tabular-nums ${big ? "mt-0.5 text-[40px] leading-none" : "text-3xl leading-tight"}`}><RollingNumber value={fmt(team.actual)} /></p>
      <p className={`flex items-center gap-1 text-[11px] text-muted-foreground ${right ? "justify-end" : ""}`}>
        {fmt(projected)} live proj
        {delta !== 0 && (
          <span className={delta > 0 ? "text-success" : "text-destructive"}>
            {delta > 0 ? "▲" : "▼"}
            {fmt(Math.abs(delta))}
          </span>
        )}
      </p>
    </div>
  );
}

function TeamCrest({ team }: { team: { name: string; abbr: string; logo_url: string | null } }) {
  return <TeamLogo name={team.abbr || team.name} path={team.logo_url} size={24} className="rounded-full" />;
}

/** Team names (lowercased) that have won a title, from our league history. */
function useChampionTeams() {
  const data = useLeague();
  const names = new Set<string>();
  for (const h of data.history ?? []) {
    if ((h.category ?? "").toLowerCase().includes("champ")) {
      for (const t of data.teams) if (h.title.toLowerCase().includes(t.name.toLowerCase())) names.add(t.name.toLowerCase());
    }
  }
  return names;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="panel mb-4 p-4">{children}</div>;
}

/** Every game this week in your league. */
export function EngineLeaguePulse() {
  const { activeLeagueId, bundle, week, board } = useHomeData();
  const queryClient = useQueryClient();
  const myTeamId = bundle.data?.myTeamId ?? null;
  const role = bundle.data?.role ?? null;
  const canPick = role === "commissioner" || role === "co_commissioner";
  const games = board.data?.games ?? [];
  const gotw = useQuery(gameOfWeekQuery(activeLeagueId, week));
  const settings = useQuery(leagueSettingsQuery(activeLeagueId));
  const [picking, setPicking] = useState(false);
  const save = useMutation({
    mutationFn: (homeTeamId: string | null) => setGameOfWeek({ data: { leagueId: activeLeagueId!, week: week!, homeTeamId } }),
    onSuccess: () => {
      setPicking(false);
      queryClient.invalidateQueries({ queryKey: ["engine", "game-of-week", activeLeagueId, week] });
    },
  });
  if (!bundle.data?.league) return null;
  const featured = games.find((g) => g.home.id === gotw.data?.homeTeamId) ?? null;
  const leaders = games.flatMap((g) => [g.home, g.away]).sort((a, b) => b.actual - a.actual);
  const leader = leaders[0];
  const rivalry = settings.data?.settings.schedule.rivalry;
  const isRivalryWeek = Boolean(rivalry?.enabled && rivalry.week === week);

  return (
    <SectionCard
      title="League pulse"
      eyebrow={week ? weekName(week) : ""}
      icon={Radio}
      action={
        <Link to="/scores" className="text-[11px] font-semibold uppercase tracking-widest text-primary">
          All scores
        </Link>
      }
    >
      {isRivalryWeek && <div className="mb-2"><RivalryBanner name={rivalry?.name} compact /></div>}
      {games.length === 0 ? (
        <p className="text-sm text-muted-foreground">No games scheduled for this week yet.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {featured && <PulseLink icon={Star} label="Game of the week" value={`${featured.away.name} ${fmt(featured.away.actual)} · ${featured.home.name} ${fmt(featured.home.actual)}`} week={featured.week} home={featured.home.id} />}
          {!featured && canPick && (
            <button type="button" onClick={() => setPicking(true)} className="rounded-lg border border-dashed border-border px-3 py-3 text-left">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground"><Star className="h-3.5 w-3.5 text-primary" /> Game of the week</p>
              <p className="mt-1 text-sm font-semibold text-primary">Pick this week's matchup</p>
            </button>
          )}
          {leader && <div className="rounded-lg border border-border bg-surface-2/60 px-3 py-3"><p className="text-[10px] font-bold uppercase text-muted-foreground">Weekly high score</p><p className="mt-1 truncate text-sm font-semibold">{leader.name}</p><p className="num text-lg font-bold text-primary">{fmt(leader.actual)}</p></div>}
        </div>
      )}
      {canPick && games.length > 0 && !picking && featured && (
        <button type="button" onClick={() => setPicking(true)} className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Change game of the week
        </button>
      )}
      {canPick && picking && (
        <div className="mt-2 space-y-1.5">
          {games.map((g) => (
            <button
              key={g.home.id}
              type="button"
              disabled={save.isPending}
              onClick={() => save.mutate(g.home.id)}
              className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${g.home.id === gotw.data?.homeTeamId ? "border-primary bg-primary/10" : "border-border bg-surface-2/60"}`}
            >
              {g.away.name} at {g.home.name}
            </button>
          ))}
          <div className="flex gap-3 pt-1 text-[11px] font-semibold uppercase tracking-widest">
            <button type="button" onClick={() => setPicking(false)} className="text-muted-foreground">Cancel</button>
            {featured && <button type="button" onClick={() => save.mutate(null)} className="text-destructive">Clear</button>}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function PulseLink({ icon: Icon, label, value, week, home }: { icon: typeof Activity; label: string; value: string; week: number; home: string }) {
  return <Link to="/scores/$week/$home" params={{ week: String(week), home }} className="rounded-lg border border-border bg-surface-2/60 px-3 py-3"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground"><Icon className="h-3.5 w-3.5 text-primary" />{label}</p><p className="mt-1 truncate text-sm font-semibold">{value}</p></Link>;
}

/** Standings from our weekly results, with the latest power rankings alongside. */
export function EngineStandings() {
  const { activeLeagueId, bundle } = useHomeData();
  const standings = useQuery(standingsQuery(activeLeagueId));
  const league = useLeague();
  const myTeamId = bundle.data?.myTeamId ?? null;
  const rows = standings.data?.standings ?? [];
  const ownerIds = rows.map((t) => t.owner_user_id).filter(Boolean) as string[];
  const showcases = useQuery(showcasesQuery(ownerIds));
  const [tab, setTab] = useState<"standings" | "power">("standings");
  // Roto leagues: season category table instead of a won-lost record.
  const rotoCats = (standings.data && "categories" in standings.data ? standings.data.categories : undefined) ?? [];
  const isRoto = rotoCats.length > 0;
  const rotoOf = (t: (typeof rows)[number]) => ("roto" in t ? t.roto : undefined) as { points: number; cats: Record<string, { value: string; points: number; rank: number }> } | undefined;
  const [openRoto, setOpenRoto] = useState<string | null>(null);
  // Home shows the top of the table and the teams around you; the rest is one tap away.
  const [showAll, setShowAll] = useState(false);
  const myIndex = rows.findIndex((t) => t.id === myTeamId);
  const focused = !showAll && !isRoto && rows.length > 7;
  const shownRows = new Set<number>(
    focused ? [0, 1, 2, ...(myIndex >= 0 ? [myIndex - 1, myIndex, myIndex + 1] : [3, 4])].filter((i) => i >= 0 && i < rows.length) : rows.map((_, i) => i),
  );
  // One "···" where rows are skipped.
  const gapBefore = new Set<number>([...shownRows].filter((i) => i + 1 < rows.length && !shownRows.has(i + 1)).map((i) => i + 1));
  const odds = usePlayoffOdds(activeLeagueId);
  const oddsById = new Map((odds.data?.teams ?? []).map((t) => [t.id, t.playoffPct]));
  const oddsByName = new Map((odds.data?.teams ?? []).map((t) => [t.name.trim().toLowerCase(), t.playoffPct]));

  const latest = league.weeks[0] ?? null;
  const previous = league.weeks[1] ?? null;
  const power = latest
    ? league.entries
        .filter((e) => e.week_id === latest.id)
        .sort((a, b) => a.rank - b.rank)
        .map((e) => {
          const prev = previous ? league.entries.find((p) => p.week_id === previous.id && p.team_id === e.team_id) : null;
          return {
            ...e,
            name: league.teams.find((t) => t.id === e.team_id)?.name ?? "Team",
            delta: prev ? prev.rank - e.rank : 0,
            hasPrev: Boolean(prev),
          };
        })
    : [];

  if (!bundle.data?.league) return null;

  return (
    <SectionCard
      title={tab === "standings" ? "Standings" : "Power rankings"}
      icon={Trophy}
      collapsible
      defaultOpen
      action={
        <span className="flex overflow-hidden rounded-lg border border-border">
          {(["standings", "power"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTab(key);
              }}
              className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${tab === key ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}
            >
              {key === "standings" ? (isRoto ? "Roto" : "W-L") : "Power"}
            </button>
          ))}
        </span>
      }
    >
      {tab === "standings" ? (
        <>
          {standings.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading standings…</LoadingLine>}
          {!standings.isLoading && rows.length === 0 && (
            <p className="text-sm text-muted-foreground">Standings appear once teams are set up.</p>
          )}
          {isRoto && rows.length > 0 && <p className="mb-1 text-[11px] text-muted-foreground">Teams are ranked in each category on season totals; first earns {rows.length} points, last 1. Tap a team for its categories.</p>}
          <ol className="space-y-1">
            {rows.map((t, i) => !shownRows.has(i) ? (gapBefore.has(i) ? <li key={t.id} aria-hidden className="px-2 text-center text-xs leading-3 text-muted-foreground">···</li> : null) : (
              <li
                key={t.id}
                onClick={isRoto ? () => setOpenRoto(openRoto === t.id ? null : t.id) : undefined}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm ${t.id === myTeamId ? "bg-primary/10" : ""} ${isRoto ? "cursor-pointer" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="w-5 text-right text-xs text-muted-foreground">{i + 1}</span>
                  <span className="truncate">{t.name}</span>
                  <ManagerLink teamId={t.id} />
                  <TitleChip itemId={showcases.data?.[t.owner_user_id ?? ""]?.title} />
                </span>
                <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-xs text-muted-foreground">
                  {isRoto ? (
                    <span className="font-semibold text-foreground">{rotoOf(t)?.points ?? 0} pts</span>
                  ) : (
                    <>
                      <OddsChip pct={oddsById.get(t.id)} />
                      {t.wins}-{t.losses}
                      {t.ties ? `-${t.ties}` : ""} · {fmt(t.pointsFor)} PF
                    </>
                  )}
                </span>
                {isRoto && openRoto === t.id && rotoOf(t) ? (
                  <span className="grid w-full grid-cols-3 gap-1 pt-1 text-[11px] tabular-nums sm:grid-cols-5">
                    {rotoCats.map((c) => {
                      const v = rotoOf(t)!.cats[c.key];
                      return (
                        <span key={c.key} className="rounded-md bg-surface-2 px-1.5 py-1">
                          <span className="block text-[9px] font-semibold uppercase text-muted-foreground">{c.label} · #{v?.rank ?? "—"}</span>
                          <span className="flex justify-between"><span>{v?.value ?? "—"}</span><span className="text-muted-foreground">{v?.points ?? 0}</span></span>
                        </span>
                      );
                    })}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          {rows.length > 0 && (
            <div className="mt-2 flex gap-2">
              {focused && (
                <button type="button" onClick={() => setShowAll(true)} className="flex min-h-10 flex-1 items-center justify-center rounded-lg border border-border text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  All {rows.length} teams
                </button>
              )}
              <Link to="/standings" className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg border border-border text-[11px] font-semibold uppercase tracking-widest text-primary">
                Full standings <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </>
      ) : (
        <>
          {power.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No power rankings published yet — post one from the commissioner tools.
            </p>
          ) : (
            <>
              <p className="mb-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                Week {latest?.week} · {latest?.season}
              </p>
              <ol className="space-y-1">
                {power.map((e) => (
                  <li key={e.id} className="rounded-lg px-2 py-1.5">
                    <span className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="w-5 text-right text-xs text-muted-foreground">{e.rank}</span>
                        <span className="truncate">{e.name}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <OddsChip pct={oddsByName.get(e.name.trim().toLowerCase())} />
                        <Movement delta={e.delta} hasPrev={e.hasPrev} />
                      </span>
                    </span>
                    {e.note && <p className="ml-7 text-xs text-muted-foreground">{e.note}</p>}
                    <div className="ml-7"><PowerStats stats={powerStatsOf(e)} compact /></div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </SectionCard>
  );
}

/**
 * Roster rankings. Calculated automatically from the commissioner's player
 * board, unless a hand-made set has been published on the Position Rankings page.
 */
export function EngineComposite() {
  const league = useLeague();
  const { activeLeagueId } = useActiveLeague();
  const auto = useQuery(autoTeamRanksQuery(activeLeagueId));

  const published = league.posEditions.find((e) => e.is_published) ?? null;

  const manual = published
    ? {
        label: published.label,
        composite: computeComposite(league.posEntries, published.id),
        rankFor: (teamId: string, group: string) =>
          league.posEntries.find(
            (e) => e.edition_id === published.id && e.team_id === teamId && e.position_group === group,
          )?.rank ?? null,
        nameFor: (id: string) => league.teams.find((t) => t.id === id)?.name ?? "Team",
      }
    : null;

  const autoEntries = auto.data?.entries ?? [];
  const automatic = {
    label: auto.data?.hasCustomBoard ? "Auto · your board" : "Auto · projections",
    composite: auto.data?.composite ?? [],
    rankFor: (teamId: string, group: string) =>
      autoEntries.find((e) => e.team_id === teamId && e.position_group === group)?.rank ?? null,
    nameFor: (id: string) => auto.data?.teams.find((t) => t.id === id)?.name ?? "Team",
  };

  const bothAvailable = false;
  const [source, setSource] = useState<"published" | "playerBoard">("published");

  const view = automatic;
  void manual; void source;
  if (view.composite.length === 0) return null;

  return (
    <SectionCard
      title="Roster rankings"
      eyebrow={view.label}
      icon={Activity}
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        <span className="flex items-center gap-2">
          {bothAvailable && (
            <span className="flex overflow-hidden rounded-lg border border-border">
              {(
                [
                  ["published", "Board"],
                  ["playerBoard", "Players"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSource(key);
                  }}
                  className={`px-2 py-1 text-[10px] font-bold uppercase tracking-widest ${
                    (source === "published") === (key === "published")
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </span>
          )}
          <Link to="/position-ranks" className="text-[11px] font-semibold uppercase tracking-widest text-primary">
            By position
          </Link>
        </span>
      }
    >
      <ol className="space-y-1">
        {view.composite.map((row) => {
          const tone = scoreTone(row.score);
          const ranks = (auto.data?.groups ?? [...RANKED_GROUPS]).map((g) => `${g} ${view.rankFor(row.team_id, g) ?? "—"}`).join(" · ");
          return (
            <li key={row.team_id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-right text-xs text-muted-foreground">{row.rank}</span>
                  <span className="truncate">{view.nameFor(row.team_id)}</span>
                </span>
                <span className="ml-7 block text-[11px] text-muted-foreground">{ranks}</span>
              </span>
              <span className={`shrink-0 rounded-md border px-2 py-1 text-xs font-bold tabular-nums ${tone.text} ${tone.bg} ${tone.border}`}>
                {row.score}
              </span>
            </li>
          );
        })}
      </ol>
    </SectionCard>
  );
}


/** Your roster, straight from our records. */
export function EngineMyTeam() {
  const { activeLeagueId, bundle, week } = useHomeData();
  const teamWeekId = bundle.data?.myTeamId ?? null;
  const roster = useQuery({
    ...leagueRosterQuery(activeLeagueId),
    enabled: Boolean(activeLeagueId && teamWeekId),
  });

  const mine = (roster.data?.rows ?? []).filter((r) => r.teamId === teamWeekId).sort((a, b) => a.rank - b.rank);
  if (!bundle.data?.league || !teamWeekId) return null;

  const injured = mine.filter((p) => p.injury && p.injury !== "NA");

  return (
    <SectionCard
      title="My team"
      collapsible
      defaultOpen={false}
      weight="quiet"
      action={
        <Link to="/roster" className="text-[11px] font-semibold uppercase tracking-widest text-primary">
          Set lineup
        </Link>
      }
    >
      <p className="mb-2 text-xs text-muted-foreground">
        {mine.length} players on your roster{week ? ` · week ${week}` : ""}.
      </p>
      {injured.length > 0 && (
        <ul className="divide-y divide-border">
          {injured.map((p) => (
            <li key={p.playerId} className="flex min-h-11 items-center gap-3 py-2">
              <span className="w-10 shrink-0 text-xs font-semibold uppercase text-muted-foreground">{p.position}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
              <span className="shrink-0 rounded border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                {p.injury.replace(/_/g, " ")}
              </span>
            </li>
          ))}
        </ul>
      )}
      {injured.length === 0 && mine.length > 0 && (
        <p className="text-sm text-muted-foreground">Everyone on your roster is healthy.</p>
      )}
    </SectionCard>
  );
}
