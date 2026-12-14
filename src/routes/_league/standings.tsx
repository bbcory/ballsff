import { useMemo } from "react";
import { ShareButton } from "@/components/chat/share-button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { TeamLogo } from "@/components/league/identity";
import { ManagerTag } from "@/components/account/manager-link";
import { OddsChip } from "@/components/league/playoff-odds";
import { standingsRulesLine } from "@/lib/standings-rules";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueSettingsQuery, playoffOddsQuery, scheduleQuery, standingsQuery, weekInfoQuery } from "@/lib/engine-queries";
import { gamesBack, teamForms, type Result } from "@/lib/standings-form";
import { storedActiveLeagueId } from "@/lib/my-team-cache";

export const Route = createFileRoute("/_league/standings")({
  head: () => ({
    meta: [
      { title: "Standings — BB Sports" },
      { name: "description", content: "Your fantasy league's standings: records, points, streaks and playoff odds." },
      { property: "og:title", content: "Standings — BB Sports" },
      { property: "og:description", content: "Records, points, streaks, the playoff line and playoff odds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => {
    if (typeof window === "undefined") return;
    const leagueId = storedActiveLeagueId();
    if (!leagueId) return;
    void context.queryClient.prefetchQuery(standingsQuery(leagueId));
    void context.queryClient.prefetchQuery(scheduleQuery(leagueId));
  },
  component: StandingsPage,
});

type Row = {
  id: string;
  name: string;
  abbr?: string | null;
  logo_url: string | null;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst?: number;
  roto?: { points: number };
  /** League median results (standings-rules.ts); already inside wins/losses/ties. */
  medianWins?: number;
  medianLosses?: number;
  medianTies?: number;
  /** In the playoff field on points (points wildcard). */
  wildcard?: boolean;
};

function FormDots({ results }: { results: Result[] }) {
  if (!results.length) return <span className="text-[10px] text-muted-foreground">—</span>;
  return (
    <span className="flex gap-0.5" aria-label={`Last ${results.length}: ${results.join(" ")}`}>
      {results.map((r, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${r === "W" ? "bg-success" : r === "L" ? "bg-destructive/70" : "bg-muted-foreground"}`} />
      ))}
    </span>
  );
}

function StandingsPage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const standings = useQuery(standingsQuery(activeLeagueId));
  const schedule = useQuery(scheduleQuery(activeLeagueId));
  const settings = useQuery(leagueSettingsQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const info = useQuery(weekInfoQuery(activeLeagueId));
  const odds = useQuery({ ...playoffOddsQuery(activeLeagueId), enabled: Boolean(activeLeagueId) && !activeLeague?.isKnockout });

  const rows = (standings.data?.standings ?? []) as Row[];
  const myTeamId = bundle.data?.myTeamId ?? null;
  const roto = rows.some((r) => r.roto);
  const field = odds.data?.fieldSize ?? settings.data?.settings.schedule.playoff_teams ?? 0;
  const forms = useMemo(
    () => teamForms(schedule.data?.games ?? [], schedule.data?.scores ?? [], info.data?.week ?? 99),
    [schedule.data, info.data],
  );
  const back = useMemo(() => gamesBack(rows, roto ? 0 : field), [rows, field, roto]);
  const oddsById = new Map((odds.data?.teams ?? []).map((t) => [t.id, t.playoffPct]));
  const hasPa = rows.some((r) => typeof r.pointsAgainst === "number");
  const sd = standings.data as { median?: boolean; wildcards?: number } | undefined;
  const median = Boolean(sd?.median);
  const wildcards = Number(sd?.wildcards ?? 0);
  const rulesLine = standingsRulesLine(median, wildcards);
  const rec = (w: number, l: number, t: number) => `${w}-${l}${t ? `-${t}` : ""}`;

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={`Season${standings.data?.season ? ` ${standings.data.season}` : ""}`}
        title="Standings"
        {...(roto ? { description: "Ranked by roto points across every category." } : field ? { description: `${wildcards > 0 ? `${field} make the playoffs: top ${field - wildcards} on record, then ${wildcards === 1 ? "1 wildcard" : `${wildcards} wildcards`} on points.` : `Top ${field} make the playoffs.`} Tiebreaker: ${String(standings.data?.tiebreaker ?? "points for").replace(/_/g, " ")}.${median ? " Records include a game against the league median every week." : ""}` } : {})}
        {...(rows.length
          ? {
              action: (
                <ShareButton
                  label="Send"
                  share={() => ({
                    kind: "standings",
                    path: "/standings",
                    leagueId: activeLeagueId,
                    kicker: `Standings · ${activeLeague?.name ?? "League"}`,
                    title: `${activeLeague?.name ?? "League"} standings`,
                    subtitle: field ? `Top ${field} make the playoffs` : null,
                    rows: rows.slice(0, 10).map((r, i) => {
                      const pct = oddsById.get(r.id);
                      return {
                        label: `${i + 1}. ${r.name}`,
                        sub: roto ? `${r.pointsFor.toFixed(1)} PF` : `${r.pointsFor.toFixed(1)} PF${typeof pct === "number" ? ` · ${Math.round(pct)}% playoffs` : ""}`,
                        value: roto ? String(r.roto?.points ?? "—") : `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`,
                        highlight: r.id === myTeamId,
                      };
                    }),
                  })}
                />
              ),
            }
          : {})}
      />
      {activeLeague?.isDynasty && !roto && (activeLeague?.sport ?? "nfl") === "nfl" ? (
        <Link to={"/pick-race" as never} className="flex items-center justify-between rounded-xl border border-dynasty/30 bg-card px-3 py-2.5 text-xs font-semibold active:bg-surface-2">
          <span>Race to the 1.01: who's in line for the first rookie pick</span>
          <span className="text-dynasty">Open ›</span>
        </Link>
      ) : null}

      {standings.isLoading ? (
        <div className="panel h-80 animate-pulse" aria-hidden />
      ) : rows.length === 0 ? (
        <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No standings yet — they fill in after the first week is played.</p>
      ) : (
        <section className="panel overflow-hidden">
          <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.4rem_3.6rem_2.6rem] items-center gap-2 border-b border-border bg-surface-2/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>#</span>
            <span>Team</span>
            <span className="text-right">{roto ? "Pts" : "W-L"}</span>
            <span className="text-right">PF</span>
            <span className="text-right">{odds.data?.teams.length ? "Odds" : "GB"}</span>
          </div>
          <ol>
            {rows.map((r, i) => {
              const form = forms.get(r.id);
              const gb = back.get(r.id);
              const mine = r.id === myTeamId;
              return (
                <li key={r.id}>
                  {field > 0 && !roto && i === field && (
                    <div className="flex items-center gap-2 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-primary">
                      <span className="h-px flex-1 bg-primary/50" />Playoff line<span className="h-px flex-1 bg-primary/50" />
                    </div>
                  )}
                  <Link
                    to="/roster"
                    search={{ team: r.id }}
                    className={`grid min-h-14 grid-cols-[1.5rem_minmax(0,1fr)_3.4rem_3.6rem_2.6rem] items-center gap-2 border-b border-border/50 px-3 py-2 active:bg-surface-2 ${mine ? "bg-primary/10" : ""}`}
                  >
                    <span className={`num text-sm font-bold tabular-nums ${field && i < field ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamLogo name={r.name} path={r.logo_url} size={28} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold">{r.name}{r.wildcard ? <span className="ml-1 rounded bg-primary/15 px-1 py-px text-[9px] font-bold uppercase tracking-wide text-primary">WC</span> : null}{mine ? <span className="ml-1 text-[10px] font-bold uppercase text-primary">You</span> : null}</span>
                        <ManagerTag teamId={r.id} link={false} className="!text-[10px] !font-normal" />
                        <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          {form?.streak ? <span className={form.streak.startsWith("W") ? "font-bold text-success" : form.streak.startsWith("L") ? "font-bold text-destructive" : ""}>{form.streak}</span> : null}
                          <FormDots results={form?.last5 ?? []} />
                          {hasPa && typeof r.pointsAgainst === "number" ? <span className="tabular-nums">PA {r.pointsAgainst.toFixed(1)}</span> : null}
                          {median && typeof r.medianWins === "number" ? <span className="tabular-nums">vs median {rec(r.medianWins, r.medianLosses ?? 0, r.medianTies ?? 0)}</span> : null}
                        </span>
                      </span>
                    </span>
                    <span className="text-right text-[13px] font-bold tabular-nums">
                      {roto ? r.roto?.points ?? "—" : `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`}
                    </span>
                    <span className="text-right text-[12px] tabular-nums text-muted-foreground">{r.pointsFor.toFixed(1)}</span>
                    <span className="flex justify-end">
                      {oddsById.has(r.id) ? (
                        <OddsChip pct={oddsById.get(r.id)} label="" />
                      ) : gb !== undefined ? (
                        <span className="text-[11px] tabular-nums text-muted-foreground">{gb <= 0 ? "—" : gb % 1 ? gb.toFixed(1) : gb}</span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {rulesLine && rows.length > 0 && !roto ? (
        <p className="rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-[11px] leading-snug text-muted-foreground">
          {rulesLine}{wildcards > 0 ? " WC marks a team that's in on points." : ""}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Link to="/playoffs" className="panel flex min-h-12 items-center justify-center gap-1.5 text-xs font-semibold"><Trophy className="h-3.5 w-3.5 text-primary" />Playoff picture</Link>
        <Link to="/schedule" search={{ rivalry: undefined }} className="panel flex min-h-12 items-center justify-center text-xs font-semibold">Full schedule</Link>
      </div>
    </div>
  );
}
