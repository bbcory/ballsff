import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { espnBoxscoreQuery, espnLeagueQuery } from "@/lib/espn-queries";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";
import { ProjTrend } from "@/components/league/proj-trend";
import { TeamBadges } from "@/components/league/team-badges";

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** The first thing you see: your live score, big, with who is ahead. */
export function HeroMatchup() {
  const { espnTeamId, team } = useMyLeagueTeam();
  const { data: espn, isLoading } = useQuery(espnLeagueQuery);
  const { data: branding = [] } = useQuery(teamBrandingQuery);
  const currentWeek = espn?.currentWeek ?? 1;

  const myMatchup = espn?.matchups.find(
    (m) => m.week === currentWeek && (m.homeTeamId === espnTeamId || m.awayTeamId === espnTeamId),
  );
  const homeTeamId = myMatchup?.homeTeamId;

  const { data: box } = useQuery({
    ...espnBoxscoreQuery(currentWeek, homeTeamId ?? 1),
    enabled: homeTeamId != null,
  });

  if (isLoading) {
    return <Shell><p className="text-sm text-muted-foreground">Loading your matchup…</p></Shell>;
  }

  if (espnTeamId == null) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">
          Pick your team from the profile icon to see your live score here.
        </p>
      </Shell>
    );
  }

  if (!myMatchup) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">
          No Week {currentWeek} matchup for {team?.name ?? "your team"}.
        </p>
      </Shell>
    );
  }

  const identity = new Map((espn?.teams ?? []).map((t) => teamIdentity(t, branding)).map((t) => [t.id, t]));
  const meIsHome = myMatchup.homeTeamId === espnTeamId;
  const oppId = meIsHome ? myMatchup.awayTeamId : myMatchup.homeTeamId;

  const mySide = meIsHome ? box?.home : box?.away;
  const oppSide = meIsHome ? box?.away : box?.home;
  const myScore = mySide?.total ?? (meIsHome ? myMatchup.homeScore : myMatchup.awayScore);
  const oppScore = oppSide?.total ?? (meIsHome ? myMatchup.awayScore : myMatchup.homeScore);

  const me = identity.get(espnTeamId);
  const opp = oppId != null ? identity.get(oppId) : undefined;
  const total = Math.max(myScore + oppScore, 1);
  const myShare = Math.min(Math.max((myScore / total) * 100, 4), 96);
  const live = box?.winner === "UNDECIDED" || !box;
  const leading = myScore === oppScore ? "tied" : myScore > oppScore ? "me" : "opp";

  return (
    <Shell
      header={
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Week {currentWeek} · {live ? "Live" : "Final"}
          </p>
          <Link
            to="/matchups/$week/$home"
            params={{ week: String(currentWeek), home: String(homeTeamId) }}
            className="flex min-h-11 items-center text-xs font-semibold uppercase tracking-widest text-primary"
          >
            Box score →
          </Link>
        </div>
      }
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <TeamCell team={me} espnId={espnTeamId} align="left" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">vs</span>
        <TeamCell team={opp} espnId={oppId ?? undefined} align="right" />
      </div>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        <div>
          <p className={`num text-4xl font-bold leading-none ${leading === "me" ? "text-primary" : "text-foreground"}`}>
            {fmt(myScore)}
          </p>
          <ProjTrend
            live={mySide?.projected ?? 0}
            original={mySide?.projectedOriginal ?? mySide?.projected ?? 0}
            className="mt-1 text-[11px] text-muted-foreground"
          />
        </div>
        <span className="pb-2 text-[11px] uppercase tracking-widest text-muted-foreground">
          {leading === "tied" ? "Tied" : leading === "me" ? "You lead" : "Behind"}
        </span>
        <div className="text-right">
          <p className={`num text-4xl font-bold leading-none ${leading === "opp" ? "text-primary" : "text-foreground"}`}>
            {fmt(oppScore)}
          </p>
          <div className="mt-1 flex justify-end">
            <ProjTrend
              live={oppSide?.projected ?? 0}
              original={oppSide?.projectedOriginal ?? oppSide?.projected ?? 0}
              className="text-[11px] text-muted-foreground"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${myShare}%` }} />
      </div>
    </Shell>
  );
}

function TeamCell({
  team,
  espnId,
  align,
}: {
  team: { name: string; logo: string | null; wins: number; losses: number; ties: number } | undefined;
  espnId?: number | undefined;
  align: "left" | "right";
}) {
  return (
    <div className={`flex min-w-0 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
        {team?.logo ? <img src={team.logo} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
      </span>
      <div className="min-w-0">
        <p className={`flex items-center gap-1 truncate text-sm font-semibold ${align === "right" ? "flex-row-reverse" : ""}`}>
          <span className="truncate">{team?.name ?? "—"}</span>
          <TeamBadges espnId={espnId} max={2} />
        </p>
        {team && (
          <p className="num text-[11px] text-muted-foreground">
            {team.wins}-{team.losses}
            {team.ties ? `-${team.ties}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}

function Shell({ children, header }: { children: React.ReactNode; header?: React.ReactNode }) {
  return (
    <section className="panel mb-4 p-4 shadow-[var(--shadow-glow)]">
      {header ?? (
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your matchup</p>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}
