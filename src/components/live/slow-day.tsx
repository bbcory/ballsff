import { EspnImg } from "@/components/espn-img";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { FeedSection } from "@/components/live/live-feed-ui";
import { headshotUrl } from "@/components/live/play-row";
import { bbLeadersQuery } from "@/lib/bb-leaders-queries";
import { leagueLeadersQuery } from "@/lib/league-leaders.functions";
import { hasBBScore } from "@/lib/bb-score";
import { standingsQuery } from "@/lib/sports-scores-queries";
import { isCollege, sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";

interface StandingTeam {
  code: string;
  name: string;
  logo: string;
  wins: number;
  losses: number;
  ties: number;
  otLosses: number;
  rank: number | null;
}

interface StandingGroup {
  group: string;
  parent: string;
  teams: StandingTeam[];
}

interface RankedTeam {
  code: string;
  name: string;
  logo: string;
  rank: number;
  record: string;
}

function fmtScore(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function recordOf(sport: SportKey, t: StandingTeam) {
  if (sport === "soccer") return `${t.wins}-${t.ties}-${t.losses}`;
  if (sport === "nhl") return `${t.wins}-${t.losses}-${t.otLosses}`;
  if (t.ties > 0) return `${t.wins}-${t.losses}-${t.ties}`;
  return `${t.wins}-${t.losses}`;
}

/**
 * Light filler for thin slates: one game leaves a lot of empty screen, so the
 * space below quietly fills with league context instead of staying blank.
 * Everything here already exists in the app — nothing new is fetched per sport.
 */
export function SlowDaySection({
  sport,
  competition,
  onViewStandings,
}: {
  sport: SportKey;
  competition: string;
  onViewStandings: () => void;
}) {
  const graded = hasBBScore(sport);
  const teams = sportHasTeamProfiles(sport);

  const league = useQuery({ ...leagueLeadersQuery(sport), enabled: teams });
  const cats = league.data?.categories ?? [];
  // BB Scores only fill in when the league has no published category leaders.
  const leaders = useQuery({ ...bbLeadersQuery(sport, "season", "average", "", "", 0), enabled: graded && Boolean(league.data) && cats.length === 0 });
  const standings = useQuery({ ...standingsQuery(sport, competition), enabled: teams });

  const topRows = cats.length ? [] : (leaders.data?.rows ?? []).slice(0, 5);
  const collegeTop = isCollege(sport) ? (standings.data?.ranked ?? []).slice(0, 8) : [];
  const proTop = !isCollege(sport) && teams ? (standings.data?.groups[0]?.teams ?? []).slice(0, 5) : [];
  const blocksReady = cats.length + topRows.length + collegeTop.length + proTop.length;
  const waiting = (teams && !league.data) || (teams && !standings.data);

  if (blocksReady === 0) {
    return waiting ? (
      <div className="mt-3 animate-pulse rounded-xl border border-border/60 bg-surface-2/40 h-24" />
    ) : null;
  }

  return (
    <div className="mt-3 grid gap-3">
      {cats.length > 0 && (
        <FeedSection
          title="League leaders"
          action={
            <Link to="/live/stats/$sport" params={{ sport }}>
              Full stats
            </Link>
          }
        >
          <div className="grid grid-cols-2 gap-2">
            {cats.map((c) => (
              <div key={c.key} className="min-w-0 rounded-md border border-border/60 bg-surface-2/40 px-2 py-1.5">
                <p className="mb-1 truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</p>
                {c.leaders.map((l, i) => (
                  <Link
                    key={l.id}
                    to="/live/player/$sport/$playerId"
                    params={{ sport, playerId: l.id }}
                    search={{ date: undefined }}
                    className="flex min-h-8 min-w-0 items-center gap-1.5 active:opacity-70"
                  >
                    <span className="w-2.5 shrink-0 text-[9px] tabular-nums text-muted-foreground">{i + 1}</span>
                    <EspnImg
                      px={24}
                      src={l.headshot || headshotUrl(sport, l.id)}
                      alt=""
                      loading="lazy"
                      width={24}
                      height={24}
                      className="h-6 w-6 shrink-0 rounded-full border border-border/60 bg-surface-2 object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[11px] leading-tight ${i === 0 ? "font-semibold" : ""}`}>{l.name}</span>
                      <span className="block truncate text-[9px] leading-tight text-muted-foreground">{l.team}</span>
                    </span>
                    <span className={`shrink-0 text-[12px] tabular-nums ${i === 0 ? "font-bold" : "text-muted-foreground"}`}>{l.value}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </FeedSection>
      )}
      {topRows.length > 0 && (
        <FeedSection
          title="Top performers"
          action={
            <Link to="/live/bb-leaders" search={{ sport, range: "season", mode: "average" } as never}>
              BB Leaders
            </Link>
          }
        >
          <div className="border-y border-border/60">
            {topRows.map((row, i) => (
              <Link
                key={row.athleteId}
                to="/live/player/$sport/$playerId"
                params={{ sport, playerId: row.athleteId }}
                search={{ date: undefined }}
                className="flex min-h-11 items-center gap-2.5 border-b border-border/50 px-1 py-1.5 last:border-b-0 active:bg-surface-2"
              >
                <span className="w-3.5 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-border/70 bg-surface-2">
                  <EspnImg
                    px={32}
                    src={headshotUrl(sport, row.athleteId)}
                    alt=""
                    loading="lazy"
                    width={32}
                    height={32}
                    className="h-full w-full object-cover"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold leading-tight">{row.name}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {row.team}
                    {row.position ? ` · ${row.position}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-bold tabular-nums">{fmtScore(row.score)}</span>
                  <span className="block text-[9px] uppercase tracking-wide text-muted-foreground">PPG</span>
                </span>
              </Link>
            ))}
          </div>
        </FeedSection>
      )}

      {(collegeTop.length > 0 || proTop.length > 0) && (
        <FeedSection title="Standings" action={
          <button type="button" onClick={onViewStandings} className="font-semibold">
            View all
          </button>
        }>
          <div className="border-y border-border/60">
            {collegeTop.map((t) => (
              <Link
                key={t.code}
                to="/live/team/$sport/$teamId"
                params={{ sport, teamId: t.code }}
                search={{ date: undefined }}
                className="flex min-h-10 items-center gap-2 border-b border-border/50 px-1 py-1.5 last:border-b-0 active:bg-surface-2"
              >
                <span className="w-5 shrink-0 text-center text-[10px] font-bold tabular-nums text-muted-foreground">
                  {t.rank}
                </span>
                {t.logo ? (
                  <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-6 w-6 shrink-0 object-contain" />
                ) : (
                  <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />
                )}
                <span className="min-w-0 flex-1 truncate text-[13px]">{t.name}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{t.record}</span>
              </Link>
            ))}
            {proTop.map((t, i) => (
              <Link
                key={t.code}
                to="/live/team/$sport/$teamId"
                params={{ sport, teamId: t.code }}
                search={{ date: undefined }}
                className="flex min-h-10 items-center gap-2 border-b border-border/50 px-1 py-1.5 last:border-b-0 active:bg-surface-2"
              >
                <span className="w-4 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                {t.logo ? (
                  <img decoding="async" src={t.logo} alt="" loading="lazy" className="h-6 w-6 shrink-0 object-contain" />
                ) : (
                  <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />
                )}
                <span className="min-w-0 flex-1 truncate text-[13px]">{t.name || t.code}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {recordOf(sport, t)}
                </span>
              </Link>
            ))}
          </div>
        </FeedSection>
      )}

    </div>
  );
}
