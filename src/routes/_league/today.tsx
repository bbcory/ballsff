import { useMemo } from "react";
import { rememberHere } from "@/lib/growth";
import { hasSavedSignIn } from "@/lib/profile-cache";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueries, useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarRange, ChevronRight, Flag, Flame, Radio, Star, Target } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { myLeaguesQuery, myMatchupQuery } from "@/lib/engine-queries";
import { getPointsHub } from "@/lib/points.functions";
import { myDayQuery } from "@/lib/my-day.functions";
import { greeting, playersNote, type MyDayGroup } from "@/lib/my-day";
import { winChance } from "@/lib/win-probability";
import { SPORT_LONG_NAMES, type SportKey } from "@/lib/sports-config";
import { PageHeader } from "@/components/league/page-header";
import { LevelBadge } from "@/components/points/level-badge";
import { PackReadyStrip } from "@/components/cards/pack-ready-strip";
import { ScoreBox } from "@/components/live/score-box";
import { LoadingLine } from "@/components/loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_league/today")({
  loader: ({ context }) => {
    // A preload only warms data; it must never be able to break the screen (Dec 14, 2026).
    try {
      if (typeof window === "undefined" || !hasSavedSignIn()) return;
      void context.queryClient.prefetchQuery(myDayQuery);
      void context.queryClient.prefetchQuery(myLeaguesQuery);
    } catch {
      /* the screen loads its own data as usual */
    }
  },
  head: () => ({
    meta: [
      { title: `My Day | ${APP_NAME}` },
      { name: "description", content: "Your teams' games, your fantasy matchups with live win odds, your BB Level and today's challenges in one place." },
    ],
  }),
  component: MyDayPage,
});

/** Same key as the BB Points screen, so both share one read. */
const hubQuery = queryOptions({ queryKey: ["points", "hub"], queryFn: () => getPointsHub(), staleTime: 20_000 });

const GROUP_TITLE: Record<MyDayGroup, string> = { live: "Live now", today: "Later today", final: "Final today", tomorrow: "Tomorrow" };

function MyDayPage() {
  const { user, profile } = useAuth();
  if (!user) {
    return (
      <>
        <PageHeader title="My Day" />
        <p className="panel p-6 text-center text-sm text-muted-foreground">
          <Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to see your teams, matchups and challenges in one place.
        </p>
      </>
    );
  }
  const name = profile?.display_name?.trim().split(" ")[0] ?? "";
  return <MyDay name={name} />;
}

function MyDay({ name }: { name: string }) {
  const day = useQuery(myDayQuery);
  const hub = useQuery(hubQuery);
  const leagues = useQuery(myLeaguesQuery);
  const now = new Date();
  const dateLine = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  const groups = useMemo(() => {
    const map = new Map<MyDayGroup, NonNullable<typeof day.data>["games"]>();
    for (const g of day.data?.games ?? []) map.set(g.group, [...(map.get(g.group) ?? []), g]);
    return [...map.entries()];
  }, [day.data]);
  const liveCount = (day.data?.games ?? []).filter((g) => g.group === "live").length;
  const active = (leagues.data?.leagues ?? []).filter((l) => !l.isTest && l.myTeamId).slice(0, 6);
  const level = hub.data?.level;

  return (
    <>
      <PageHeader title="My Day" description={dateLine} />

      {/* Greeting, level and streak */}
      <section className="panel relative mb-3 overflow-hidden p-4">
        <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">{greeting(now.getHours())}{name ? `, ${name}` : ""}</p>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {liveCount > 0
            ? `${liveCount} of your game${liveCount === 1 ? " is" : "s are"} live right now.`
            : active.length > 0
              ? `${active.length} matchup${active.length === 1 ? "" : "s"} this week.`
              : "Here's what's on today."}
        </p>
        {level ? (
          <Link to="/points" className="mt-3 flex items-center gap-3">
            <LevelBadge level={level.level} size="md" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center justify-between text-[11px] font-semibold">
                <span>Level {level.level} · {level.tier}</span>
                {level.next != null ? <span className="tabular-nums text-muted-foreground">{Math.max(0, level.next - level.earned).toLocaleString()} to go</span> : <span className="text-muted-foreground">Max level</span>}
              </p>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(level.progress * 100)}%` }} />
              </span>
            </div>
            {hub.data?.streak ? (
              <span className={cn("flex shrink-0 items-center gap-0.5 text-[12px] font-bold tabular-nums", hub.data.streak.checkedIn ? "text-warning" : "text-muted-foreground")}>
                <Flame className="h-4 w-4" />{hub.data.streak.current}
              </span>
            ) : null}
          </Link>
        ) : null}
      </section>

      <PackReadyStrip className="mb-3" />

      <Link to="/my-week" className="panel mb-3 flex items-center gap-3 p-3 active:opacity-85">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"><CalendarRange className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Your week in review</span>
          <span className="block truncate text-[11px] text-muted-foreground">Fantasy, your teams, points and pulls from last week</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>

      {/* Fantasy */}
      {active.length > 0 ? (
        <section className="mb-4">
          <h2 className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground"><Target className="h-3.5 w-3.5" />Your matchups</h2>
          <div className="space-y-1.5">
            <Matchups leagues={active} />
          </div>
        </section>
      ) : null}

      {/* Your teams and followed games */}
      <section className="mb-4">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground"><Star className="h-3.5 w-3.5" />My games</h2>
          <Link to="/profile-sports" className="text-[10px] font-semibold uppercase text-primary">Edit teams</Link>
        </div>
        {day.isLoading && !day.data ? (
          <LoadingLine className="panel p-4 text-center text-sm text-muted-foreground">Loading your games…</LoadingLine>
        ) : groups.length === 0 ? (
          <div className="panel p-4 text-center text-sm text-muted-foreground">
            {day.data?.hasFavorites || day.data?.hasPlayers ? "None of your teams or fantasy players play today or tomorrow." : "Pick your favorite teams and their games show up here. Games with your fantasy players show up too."}
            <Link to="/live" search={{ sport: "nfl" } as never} className="mt-2 block text-[12px] font-semibold text-primary">Open Scores</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {groups.map(([group, games]) => (
              <div key={group}>
                <p className={cn("mb-1 flex items-center gap-1 px-1 text-[10px] font-bold uppercase tracking-wider", group === "live" ? "text-destructive" : "text-muted-foreground")}>
                  {group === "live" ? <Radio className="h-3 w-3" /> : group === "tomorrow" ? <CalendarClock className="h-3 w-3" /> : null}
                  {GROUP_TITLE[group]}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {games.map((g) => (
                    <ScoreBox key={`${g.sport}:${g.externalId}`} game={g} date={g.gameDate} competition={g.competition} favorite={Boolean(g.mine)} favoriteCodes={g.mine ? [g.mine] : []} leagueLabel={SPORT_LONG_NAMES[g.sport as SportKey] ?? ""} note={playersNote(g.players)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Races, tournaments and Grands Prix with alerts on */}
      {(day.data?.events.length ?? 0) > 0 ? (
        <section className="mb-4">
          <h2 className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground"><Flag className="h-3.5 w-3.5" />Events you follow</h2>
          <div className="space-y-1.5">
            {day.data!.events.map((e) => (
              <Link key={`${e.sport}:${e.id}`} to="/live/event/$sport/$eventId" params={{ sport: e.sport, eventId: e.id }} search={{ competition: e.competition || undefined, session: undefined }} className="panel flex items-center gap-3 p-3 active:opacity-80">
                <span className={cn("h-2 w-2 shrink-0 rounded-full", e.state === "in" ? "animate-pulse bg-destructive" : "bg-muted-foreground/40")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{e.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {e.state === "in" ? e.statusLine || "Live" : e.countdownTo ? `Starts ${new Date(e.countdownTo).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : SPORT_LONG_NAMES[e.sport as SportKey]}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Today's challenges */}
      {hub.data?.challenges?.length ? (
        <section className="mb-4">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Today's challenges</h2>
            <Link to="/points" className="text-[10px] font-semibold uppercase text-primary">BB Points</Link>
          </div>
          <div className="panel divide-y divide-border/60 p-0">
            {hub.data.challenges.map((c) => (
              <Link key={c.key} to={c.to as never} className="flex items-center gap-3 px-3 py-2.5 active:bg-surface-2">
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold", c.done ? "border-success bg-success text-success-foreground" : "border-border text-muted-foreground")}>{c.done ? "✓" : ""}</span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-[13px] font-semibold", c.done && "text-muted-foreground line-through")}>{c.label}</p>
                  {!c.done ? <p className="truncate text-[11px] text-muted-foreground">{c.how}</p> : null}
                </div>
                {!c.done ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

type LeagueRow = { id: string; name: string; myTeamId: string | null };

/** One row per league: your score vs theirs this week and the live win odds. */
function Matchups({ leagues }: { leagues: LeagueRow[] }) {
  const { switchLeague } = useActiveLeague();
  const navigate = useNavigate();
  const results = useQueries({ queries: leagues.map((l) => myMatchupQuery(l.id)) });
  return (
    <>
      {leagues.map((l, i) => {
        const q = results[i];
        const game = q?.data?.game ?? null;
        if (q?.isLoading && !q.data) return <div key={l.id} className="panel h-[84px] animate-pulse" />;
        if (!game) {
          return (
            <div key={l.id} className="panel flex items-center justify-between p-3 text-[12px] text-muted-foreground">
              <span className="truncate font-semibold text-foreground">{l.name}</span>
              <span>No matchup this week</span>
            </div>
          );
        }
        const mineHome = game.home.id === l.myTeamId;
        const me = mineHome ? game.home : game.away;
        const them = mineHome ? game.away : game.home;
        const pct = winChance(me, them).mine;
        const leftMine = (me.yetToPlay ?? 0) + (me.inPlay ?? 0);
        const live = (me.inPlay ?? 0) + (them.inPlay ?? 0) > 0;
        return (
          <button
            key={l.id}
            type="button"
            onClick={() => { switchLeague(l.id); void navigate({ to: "/matchups" }); }}
            className="panel block w-full p-3 text-left active:opacity-85"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <span className="truncate">{l.name}</span>
              {live ? <span className="flex items-center gap-1 text-destructive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />Live</span> : null}
            </div>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold">{me.name}</span>
                  <span className="font-display text-xl tabular-nums">{fmt(me.actual)}</span>
                </p>
                <p className="flex items-baseline justify-between gap-2 text-muted-foreground">
                  <span className="truncate text-[13px]">{them.name}</span>
                  <span className="font-display text-xl tabular-nums">{fmt(them.actual)}</span>
                </p>
              </div>
            </div>
            {Number.isFinite(pct) ? (
              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums">
                  <span className={pct >= 50 ? "text-success" : "text-destructive"}>{Math.round(pct)}% to win</span>
                  <span className="text-muted-foreground">Proj {fmt(me.liveProjected ?? me.projected)}–{fmt(them.liveProjected ?? them.projected)}{leftMine ? ` · ${leftMine} left` : ""}</span>
                </div>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className={cn("block h-full rounded-full", pct >= 50 ? "bg-success" : "bg-destructive")} style={{ width: `${Math.max(3, Math.min(97, pct))}%` }} />
                </span>
              </div>
            ) : null}
          </button>
        );
      })}
    </>
  );
}

const fmt = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) ? (Math.round(n * 10) / 10).toFixed(1) : "—");
