import { Link } from "@tanstack/react-router";

import { AWARD_META, type AwardKind } from "@/lib/awards";
import { useAwards } from "@/lib/awards-hooks";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import { badgeIcon } from "./badge-row";
import { MINE_ROW } from "./you-tag";

const ORDER: AwardKind[] = ["crown", "hammer", "photo_finish", "toilet", "commish"];

/** The most recent finished week's awards, compact enough for the dashboard. */
export function WeeklyAwardsCard() {
  const { awards } = useAwards();
  const league = useLeague();
  const { teamId: myTeamId } = useMyLeagueTeam();

  if (awards.length === 0) return null;

  const latest = [...awards].sort((a, b) => b.season - a.season || b.week - a.week)[0];
  if (!latest) return null;
  const rows = awards
    .filter((a) => a.season === latest.season && a.week === latest.week)
    .sort((a, b) => ORDER.indexOf(a.kind as AwardKind) - ORDER.indexOf(b.kind as AwardKind));

  const teamByEspn = new Map(
    league.teams.filter((t) => t.espn_team_id != null).map((t) => [t.espn_team_id as number, t]),
  );

  return (
    <section className="panel mb-6 p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Week {latest.week} awards
        </span>
        <Link to="/trophy-room" className="text-[11px] font-semibold text-muted-foreground hover:text-primary">
          Trophy room →
        </Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((row) => {
          const meta = AWARD_META[row.kind as AwardKind];
          if (!meta) return null;
          const Icon = badgeIcon(meta.icon);
          const team = row.espn_team_id != null ? teamByEspn.get(row.espn_team_id) : undefined;
          return (
            <div
              key={row.kind}
              className={`flex items-start gap-2 rounded-lg border border-border bg-surface-2 p-3 ${
                team && team.id === myTeamId ? MINE_ROW : ""
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${meta.tone}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {meta.label}
                </p>
                <p className="truncate text-sm font-semibold">{team?.name ?? row.team_name}</p>
                {row.detail && <p className="num truncate text-xs text-muted-foreground">{row.detail}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
