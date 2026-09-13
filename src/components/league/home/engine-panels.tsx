import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Swords, Trophy } from "lucide-react";

import { SectionCard } from "@/components/league/section-card";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, scoreboardQuery, standingsQuery, weekInfoQuery } from "@/lib/engine-queries";

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Everything on the home screen reads the league you have selected — never ESPN. */
function useHomeData() {
  const { activeLeagueId } = useActiveLeague();
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const week = info.data?.week ?? null;
  const board = useQuery(scoreboardQuery(activeLeagueId, week));
  return { activeLeagueId, info, bundle, week, board };
}

/** The first thing you see: your live score for the current week. */
export function EngineHero() {
  const { bundle, week, board } = useHomeData();
  const myTeamId = bundle.data?.myTeamId ?? null;
  const games = board.data?.games ?? [];
  const game = games.find((g) => g.home.id === myTeamId || g.away.id === myTeamId) ?? null;

  if (!bundle.data?.league) {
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

  if (board.isLoading || week === null) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">Loading your matchup…</p>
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

  return (
    <Shell>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Week {week}
        </span>
        <Link
          to="/scores/$week/$home"
          params={{ week: String(game.week), home: game.home.id }}
          className="text-[11px] font-semibold uppercase tracking-widest text-primary"
        >
          Full box score
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Side name={mine.name} score={mine.actual} projected={mine.projected} you />
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">vs</span>
        <Side name={them.name} score={them.actual} projected={them.projected} align="right" />
      </div>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        {diff === 0
          ? "Dead even right now."
          : diff > 0
            ? `You're up ${fmt(Math.abs(diff))}.`
            : `You're down ${fmt(Math.abs(diff))}.`}
      </p>
    </Shell>
  );
}

function Side({
  name,
  score,
  projected,
  you = false,
  align = "left",
}: {
  name: string;
  score: number;
  projected: number;
  you?: boolean;
  align?: "left" | "right";
}) {
  return (
    <div className={align === "right" ? "text-right" : ""}>
      <p className="truncate text-sm font-semibold">
        {name}
        {you && <span className="ml-1.5 rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">You</span>}
      </p>
      <p className="font-display text-3xl tabular-nums leading-tight">{fmt(score)}</p>
      <p className="text-[11px] text-muted-foreground">{fmt(projected)} proj</p>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="panel mb-4 p-4">{children}</div>;
}

/** Every game this week in your league. */
export function EngineScoreboard() {
  const { bundle, week, board } = useHomeData();
  const myTeamId = bundle.data?.myTeamId ?? null;
  const games = board.data?.games ?? [];
  if (!bundle.data?.league) return null;

  return (
    <SectionCard
      title="Scoreboard"
      eyebrow={week ? `Week ${week}` : undefined}
      icon={Swords}
      action={
        <Link to="/scores" className="text-[11px] font-semibold uppercase tracking-widest text-primary">
          All weeks
        </Link>
      }
    >
      {games.length === 0 ? (
        <p className="text-sm text-muted-foreground">No games scheduled for this week yet.</p>
      ) : (
        <div className="space-y-2">
          {games.map((g) => (
            <Link
              key={g.id}
              to="/scores/$week/$home"
              params={{ week: String(g.week), home: g.home.id }}
              className="block rounded-xl border border-border bg-surface-2/60 px-3 py-2.5"
            >
              {[g.away, g.home].map((side, i) => (
                <div key={side.id} className={`flex items-center justify-between gap-2 ${i === 0 ? "mb-1.5" : ""}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">{side.name}</span>
                    {side.id === myTeamId && (
                      <span className="rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-primary">You</span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-[11px] text-muted-foreground">{fmt(side.projected)} proj</span>
                    <span className="font-display text-lg tabular-nums">{fmt(side.actual)}</span>
                  </span>
                </div>
              ))}
            </Link>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

/** Standings built from our own weekly results. */
export function EngineStandings() {
  const { activeLeagueId, bundle } = useHomeData();
  const standings = useQuery(standingsQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const rows = standings.data?.standings ?? [];
  if (!bundle.data?.league) return null;

  return (
    <SectionCard title="Standings" icon={Trophy} collapsible defaultOpen>
      {standings.isLoading && <p className="text-sm text-muted-foreground">Loading standings…</p>}
      {!standings.isLoading && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">Standings appear once teams are set up.</p>
      )}
      <ol className="space-y-1">
        {rows.map((t, i) => (
          <li
            key={t.id}
            className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm ${
              t.id === myTeamId ? "bg-primary/10" : ""
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="w-5 text-right text-xs text-muted-foreground">{i + 1}</span>
              <span className="truncate">{t.name}</span>
            </span>
            <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
              {t.wins}-{t.losses}
              {t.ties ? `-${t.ties}` : ""} · {fmt(t.pointsFor)} PF
            </span>
          </li>
        ))}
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
        <Link to="/lineup" className="text-[11px] font-semibold uppercase tracking-widest text-primary">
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

import { leagueRostersQuery as leagueRosterQuery } from "@/lib/engine-queries";
