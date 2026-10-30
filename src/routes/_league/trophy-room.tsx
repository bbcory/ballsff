import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trophy } from "lucide-react";

import { AWARD_META, type AwardKind } from "@/lib/awards";
import { useAwards } from "@/lib/awards-hooks";
import { useLeague, useMyLeagueTeam } from "@/lib/league-hooks";
import { BadgeRow, badgeIcon } from "@/components/league/badge-row";
import { PageHeader } from "@/components/league/page-header";
import { useQuery } from "@tanstack/react-query";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { SuperlativesTrophySection } from "@/components/superlatives/superlative-wins";
import { MINE_ROW, YouTag } from "@/components/league/you-tag";

export const Route = createFileRoute("/_league/trophy-room")({
  head: () => ({
    meta: [
      { title: "Trophy Room — BB Sports" },
      {
        name: "description",
        content: "Every badge earned and every weekly award handed out in the BB Sports.",
      },
      { property: "og:title", content: "Trophy Room — BB Sports" },
      { property: "og:description", content: "Badge cases, weekly awards and the all-time award leaderboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrophyRoom,
});

const WEEKLY_KINDS: AwardKind[] = ["crown", "hammer", "toilet", "photo_finish", "commish"];

function TrophyRoom() {
  const league = useLeague();
  const { definitions, badges, awards } = useAwards();
  const { teamId: myTeamId } = useMyLeagueTeam();
  const [tab, setTab] = useState<"cases" | "weeks" | "leaders">("cases");
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const engineTeamId = bundle.data?.myTeamId ?? null;

  const teamByEspn = new Map(
    league.teams.filter((t) => t.espn_team_id != null).map((t) => [t.espn_team_id as number, t]),
  );

  const weeks = Array.from(new Set(awards.map((a) => `${a.season}-${a.week}`)))
    .map((key) => {
      const [season, week] = key.split("-").map(Number);
      return { season: season ?? 0, week: week ?? 0 };
    })
    .sort((a, b) => b.season - a.season || b.week - a.week);

  const counts = new Map<string, Map<string, number>>();
  for (const a of awards) {
    if (a.espn_team_id == null) continue;
    const team = teamByEspn.get(a.espn_team_id);
    const name = team?.name ?? a.team_name;
    if (!counts.has(name)) counts.set(name, new Map());
    const row = counts.get(name)!;
    row.set(a.kind, (row.get(a.kind) ?? 0) + 1);
  }
  const leaders = [...counts.entries()]
    .map(([name, row]) => ({
      name,
      row,
      total: [...row.values()].reduce((s, n) => s + n, 0),
    }))
    .sort((a, b) => b.total - a.total);

  return (
    <>
      <PageHeader
        eyebrow="Hardware"
        title="Trophy Room"
        description="Badges are rare and permanent. Weekly awards rotate every week and stay saved forever."
      />

      <div className="mb-5 flex gap-1">
        {(
          [
            ["cases", "Badge cases"],
            ["weeks", "Weekly awards"],
            ["leaders", "Leaderboard"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === value ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "cases" && <SuperlativesTrophySection leagueId={activeLeagueId} myTeamId={engineTeamId} mode="mine" />}
      {tab === "leaders" && <SuperlativesTrophySection leagueId={activeLeagueId} myTeamId={engineTeamId} mode="leaders" />}
      {tab === "cases" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {league.teams.map((team) => {
            const mine = badges.filter((b) => b.team_id === team.id);
            return (
              <section
                key={team.id}
                className={`panel p-4 ${team.id === myTeamId ? MINE_ROW : ""}`}
              >
                <div className="flex items-center gap-2">
                  <p className="truncate font-bold">{team.name}</p>
                  {team.id === myTeamId && <YouTag />}
                  <span className="num ml-auto text-xs text-muted-foreground">
                    {mine.length} {mine.length === 1 ? "badge" : "badges"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{team.owner_name}</p>
                {mine.length ? (
                  <BadgeRow
                    teamId={team.id}
                    badges={badges}
                    definitions={definitions}
                    showNames
                    className="mt-3"
                  />
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">No badges yet.</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {tab === "weeks" && (
        <div className="space-y-3">
          {weeks.length === 0 && (
            <p className="panel px-6 py-10 text-center text-sm text-muted-foreground">
              Awards appear here once a week's games are final.
            </p>
          )}
          {weeks.map(({ season, week }) => (
            <section key={`${season}-${week}`} className="panel p-4">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {season} · Week {week}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {WEEKLY_KINDS.map((kind) => {
                  const row = awards.find(
                    (a) => a.season === season && a.week === week && a.kind === kind,
                  );
                  if (!row) return null;
                  const meta = AWARD_META[kind];
                  const Icon = badgeIcon(meta.icon);
                  const team = row.espn_team_id != null ? teamByEspn.get(row.espn_team_id) : undefined;
                  return (
                    <div
                      key={kind}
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
                        <p className="truncate text-sm font-semibold">
                          {team?.name ?? (row.team_name || "—")}
                        </p>
                        {row.detail && (
                          <p className="num truncate text-xs text-muted-foreground">{row.detail}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === "leaders" && (
        <section className="panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Trophy className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-tight">All-time weekly awards</h2>
          </div>
          {leaders.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">Nothing yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-widest text-muted-foreground">
                  <th className="px-4 py-2 text-left">Team</th>
                  {WEEKLY_KINDS.map((k) => (
                    <th key={k} className="px-2 py-2 text-center">
                      {AWARD_META[k].label}
                    </th>
                  ))}
                  <th className="px-4 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((l) => (
                  <tr key={l.name} className="border-b border-border/60 last:border-0">
                    <td className="truncate px-4 py-2 font-medium">{l.name}</td>
                    {WEEKLY_KINDS.map((k) => (
                      <td key={k} className="num px-2 py-2 text-center text-muted-foreground">
                        {l.row.get(k) ?? 0}
                      </td>
                    ))}
                    <td className="num px-4 py-2 text-right font-bold">{l.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  );
}
