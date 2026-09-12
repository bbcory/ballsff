import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock, Newspaper } from "lucide-react";

import { AWARD_META, type AwardKind } from "@/lib/awards";
import { useAwards } from "@/lib/awards-hooks";
import { espnLeagueQuery } from "@/lib/espn-queries";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import { releasedRecapWeek, standingsThroughWeek } from "@/lib/weekly-recap";
import { teamBrandingQuery, teamIdentity } from "@/lib/team-branding";
import { badgeIcon } from "./badge-row";
import { MINE_ROW, YouTag } from "./you-tag";

const AWARD_ORDER: AwardKind[] = ["crown", "hammer", "photo_finish", "toilet", "commish"];

function fmt(n: number) {
  return n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Tuesday 6am ET weekly recap: your result, the award winners and the new standings. */
export function WeeklyRecapHero() {
  const { data: espn } = useQuery(espnLeagueQuery);
  const { data: branding = [] } = useQuery(teamBrandingQuery);
  const { awards } = useAwards();
  const league = useLeague();
  const { espnTeamId, teamId: myTeamId } = useMyLeagueTeam();

  const week = releasedRecapWeek(espn);

  if (!espn || week == null) {
    return (
      <section className="panel mb-6 flex items-center gap-3 p-5">
        <Clock className="h-4 w-4 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">
          The weekly recap drops every Tuesday at 6:00 AM ET, once every game is final.
        </p>
      </section>
    );
  }

  const espnTeamById = new Map(espn.teams.map((team) => teamIdentity(team, branding)).map((t) => [t.id, t]));
  const leagueTeamByEspn = new Map(
    league.teams.filter((t) => t.espn_team_id != null).map((t) => [t.espn_team_id as number, t]),
  );

  const myMatchup =
    espnTeamId == null
      ? undefined
      : espn.matchups.find(
          (m) => m.week === week && (m.homeTeamId === espnTeamId || m.awayTeamId === espnTeamId),
        );

  const isHome = myMatchup?.homeTeamId === espnTeamId;
  const myScore = myMatchup ? (isHome ? myMatchup.homeScore : myMatchup.awayScore) : 0;
  const oppId = myMatchup ? (isHome ? myMatchup.awayTeamId : myMatchup.homeTeamId) : null;
  const oppScore = myMatchup ? (isHome ? myMatchup.awayScore : myMatchup.homeScore) : 0;
  const result = !myMatchup ? null : myScore > oppScore ? "W" : myScore < oppScore ? "L" : "T";

  const weekAwards = awards
    .filter((a) => a.week === week)
    .sort(
      (a, b) =>
        AWARD_ORDER.indexOf(a.kind as AwardKind) - AWARD_ORDER.indexOf(b.kind as AwardKind),
    );

  const standings = standingsThroughWeek(espn, week);

  const tone =
    result === "W"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : result === "L"
        ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
        : "border-slate-400/40 bg-slate-400/10 text-slate-300";

  return (
    <section className="panel relative mb-6 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,hsl(var(--primary)/0.18),transparent_60%)]" />

      <header className="relative flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <Newspaper className="h-4 w-4 text-primary" />
          <div>
            <h2 className="text-lg font-extrabold uppercase tracking-tight">Week {week} Recap</h2>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Posted Tuesday 6:00 AM ET
            </p>
          </div>
        </div>
        <Link
          to="/matchups"
          className="text-[11px] font-semibold uppercase tracking-widest text-primary hover:underline"
        >
          All matchups →
        </Link>
      </header>

      <div className="relative grid gap-px bg-border lg:grid-cols-[1.1fr_1fr]">
        {/* Your result */}
        <div className="bg-surface p-5">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Your result
          </p>
          {!myMatchup ? (
            <p className="text-sm text-muted-foreground">
              {espnTeamId == null
                ? "Pick your team from the profile icon to see your weekly result here."
                : `No Week ${week} matchup found for your team.`}
            </p>
          ) : (
            <div className="flex items-center gap-4">
              <span
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border text-2xl font-extrabold ${tone}`}
              >
                {result}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-bold">
                    {espnTeamById.get(espnTeamId as number)?.name ?? "Your team"}
                  </span>
                  <span className="num text-lg font-extrabold">{fmt(myScore)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 text-muted-foreground">
                  <span className="truncate text-sm">
                    {oppId != null ? (espnTeamById.get(oppId)?.name ?? "Opponent") : "Bye"}
                  </span>
                  <span className="num text-lg font-semibold">{fmt(oppScore)}</span>
                </div>
                <Link
                  to="/matchups/$week/$home"
                  params={{ week: String(week), home: String(myMatchup.homeTeamId) }}
                  className="mt-2 inline-block text-[11px] font-semibold uppercase tracking-widest text-primary hover:underline"
                >
                  Box score →
                </Link>
              </div>
            </div>
          )}

          <p className="mb-2 mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Award winners
          </p>
          {weekAwards.length === 0 ? (
            <p className="text-sm text-muted-foreground">No awards logged for this week.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {weekAwards.map((a) => {
                const meta = AWARD_META[a.kind as AwardKind];
                if (!meta) return null;
                const Icon = badgeIcon(meta.icon);
                const team = a.espn_team_id != null ? leagueTeamByEspn.get(a.espn_team_id) : undefined;
                return (
                  <li
                    key={a.kind}
                    className={`flex items-start gap-2 rounded-lg border border-border bg-surface-2 p-2.5 ${
                      team && team.id === myTeamId ? MINE_ROW : ""
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${meta.tone}`}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                        {meta.label}
                      </p>
                      <p className="truncate text-sm font-semibold">{team?.name ?? a.team_name}</p>
                      {a.detail && (
                        <p className="num truncate text-[11px] text-muted-foreground">{a.detail}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Standings */}
        <div className="bg-surface p-5">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Standings through Week {week}
          </p>
          <ol className="divide-y divide-border">
            {standings.map((row, i) => {
              const t = espnTeamById.get(row.teamId);
              const mine = row.teamId === espnTeamId;
              return (
                <li
                  key={row.teamId}
                  className={`flex items-center gap-2 py-1.5 ${mine ? `${MINE_ROW} -mx-2 rounded-r px-2` : ""}`}
                >
                  <span className="num w-5 shrink-0 text-right text-xs font-bold text-muted-foreground">
                    {i + 1}
                  </span>
                  {t?.logo ? (
                    <img
                      src={t.logo}
                      alt=""
                      loading="lazy"
                      className="h-5 w-5 shrink-0 rounded-full border border-border object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {t?.name ?? `Team ${row.teamId}`}
                  </span>
                  {mine && <YouTag />}
                  <span className="num shrink-0 text-xs font-bold">
                    {row.wins}-{row.losses}
                    {row.ties ? `-${row.ties}` : ""}
                  </span>
                  <span className="num w-14 shrink-0 text-right text-[11px] text-muted-foreground">
                    {fmt(row.pointsFor)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
