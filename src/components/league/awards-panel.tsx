import { askConfirm } from "@/components/confirm-host";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Trash2 } from "lucide-react";

import { AWARD_META, AWARD_KINDS, type AwardKind } from "@/lib/awards";
import { useAwards } from "@/lib/awards-hooks";
import {
  closeSeason,
  deleteWeeklyAward,
  grantBadge,
  revokeBadge,
  saveWeeklyAward,
} from "@/lib/awards.functions";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { BadgeChip, badgeIcon } from "./badge-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AwardsPanel() {
  const league = useLeague();
  const { run } = useLeagueActions();
  const queryClient = useQueryClient();
  const { definitions, badges, awards } = useAwards();

  const save = useServerFn(saveWeeklyAward);
  const remove = useServerFn(deleteWeeklyAward);
  const grant = useServerFn(grantBadge);
  const revoke = useServerFn(revokeBadge);
  const close = useServerFn(closeSeason);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["awards"] });
  const act = async (fn: () => Promise<unknown>, message: string) => {
    const ok = await run(fn, message);
    if (ok) await refresh();
  };

  const seasons = Array.from(new Set(awards.map((a) => a.season)));
  const defaultSeason = seasons[0] ?? new Date().getFullYear();

  const [override, setOverride] = useState({
    season: defaultSeason,
    week: awards[0]?.week ?? 1,
    kind: "commish" as AwardKind,
    espnTeamId: league.teams.find((t) => t.espn_team_id != null)?.espn_team_id ?? null,
    detail: "",
  });

  const [badgeForm, setBadgeForm] = useState({
    teamId: league.teams[0]?.id ?? "",
    slug: definitions[0]?.slug ?? "champion",
    season: defaultSeason as number | null,
    note: "",
  });

  const [seasonClose, setSeasonClose] = useState({
    season: defaultSeason,
    championTeamId: "",
    runnerUpTeamId: "",
    lastTeamId: "",
  });

  const defBySlug = new Map(definitions.map((d) => [d.slug, d]));
  const teamById = new Map(league.teams.map((t) => [t.id, t]));

  return (
    <div className="space-y-6">
      <section className="panel space-y-4 p-5">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">Weekly award override</h2>
          <p className="text-xs text-muted-foreground">
            Crown, Hammer, Toilet and Photo Finish fill in automatically once a week is final. Use this
            to correct one or to hand out your own pick.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Season
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={override.season}
              onChange={(e) => setOverride({ ...override, season: Number(e.target.value) })}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Week
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={override.week}
              onChange={(e) => setOverride({ ...override, week: Number(e.target.value) })}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Award
            <select
              className="mt-1 h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm"
              value={override.kind}
              onChange={(e) => setOverride({ ...override, kind: e.target.value as AwardKind })}
            >
              {AWARD_KINDS.map((k) => (
                <option key={k} value={k}>
                  {AWARD_META[k].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Team
            <select
              className="mt-1 h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm"
              value={override.espnTeamId ?? ""}
              onChange={(e) =>
                setOverride({ ...override, espnTeamId: e.target.value ? Number(e.target.value) : null })
              }
            >
              {league.teams
                .filter((t) => t.espn_team_id != null)
                .map((t) => (
                  <option key={t.id} value={t.espn_team_id as number}>
                    {t.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Detail
            <Input
              className="mt-1 bg-surface-2"
              placeholder="e.g. 148.6 pts"
              value={override.detail}
              onChange={(e) => setOverride({ ...override, detail: e.target.value })}
            />
          </label>
        </div>

        <Button
          onClick={() => {
            const team = league.teams.find((t) => t.espn_team_id === override.espnTeamId);
            return act(
              () =>
                save({
                  data: {
                    season: override.season,
                    week: override.week,
                    kind: override.kind,
                    espn_team_id: override.espnTeamId,
                    team_name: team?.name ?? "",
                    detail: override.detail,
                  },
                }),
              "Award saved",
            );
          }}
        >
          Save award
        </Button>

        {awards.length > 0 && (
          <ul className="space-y-2">
            {awards.slice(0, 12).map((a) => {
              const meta = AWARD_META[a.kind as AwardKind];
              const Icon = badgeIcon(meta?.icon ?? "star");
              return (
                <li
                  key={a.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      W{a.week} · {meta?.label ?? a.kind} — {a.team_name}
                    </p>
                    <p className="num truncate text-xs text-muted-foreground">{a.detail}</p>
                  </div>
                  {a.id && (
                    <button
                      className="text-muted-foreground transition-colors hover:text-destructive"
                      aria-label="Delete award"
                      onClick={async () => { if (await askConfirm({ title: "Delete this award?", confirmLabel: "Delete award", cancelLabel: "Keep it", destructive: true })) act(() => remove({ data: { id: a.id as string } }), "Award deleted"); }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel space-y-4 p-5">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">Badges</h2>
          <p className="text-xs text-muted-foreground">
            Badges are permanent and rare. Streak badges are handed out automatically.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Team
            <select
              className="mt-1 h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm"
              value={badgeForm.teamId}
              onChange={(e) => setBadgeForm({ ...badgeForm, teamId: e.target.value })}
            >
              {league.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Badge
            <select
              className="mt-1 h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm"
              value={badgeForm.slug}
              onChange={(e) => setBadgeForm({ ...badgeForm, slug: e.target.value })}
            >
              {definitions.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Season
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={badgeForm.season ?? ""}
              onChange={(e) =>
                setBadgeForm({ ...badgeForm, season: e.target.value ? Number(e.target.value) : null })
              }
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Note
            <Input
              className="mt-1 bg-surface-2"
              value={badgeForm.note}
              onChange={(e) => setBadgeForm({ ...badgeForm, note: e.target.value })}
            />
          </label>
        </div>

        <Button
          onClick={() =>
            act(
              () =>
                grant({
                  data: {
                    team_id: badgeForm.teamId,
                    badge_slug: badgeForm.slug,
                    season: badgeForm.season,
                    note: badgeForm.note,
                  },
                }),
              "Badge granted",
            )
          }
        >
          Grant badge
        </Button>

        {badges.length > 0 && (
          <ul className="space-y-2">
            {badges.map((b) => (
              <li
                key={b.id}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3"
              >
                <BadgeChip badge={b} def={defBySlug.get(b.badge_slug)} showName />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {teamById.get(b.team_id)?.name ?? "Unknown team"}
                  {b.note ? ` — ${b.note}` : ""}
                </span>
                <button
                  className="text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Revoke badge"
                  onClick={async () => { if (await askConfirm({ title: "Take this badge back?", confirmLabel: "Take it back", cancelLabel: "Keep it", destructive: true })) act(() => revoke({ data: { id: b.id } }), "Badge revoked"); }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel space-y-4 p-5">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">Close out a season</h2>
          <p className="text-xs text-muted-foreground">
            Hands out the points crown and regular-season banner automatically, plus whichever finish
            badges you pick.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Season
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={seasonClose.season}
              onChange={(e) => setSeasonClose({ ...seasonClose, season: Number(e.target.value) })}
            />
          </label>
          {(
            [
              ["championTeamId", "Champion"],
              ["runnerUpTeamId", "Runner-up"],
              ["lastTeamId", "Last place"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground"
            >
              {label}
              <select
                className="mt-1 h-9 w-full rounded-md border border-border bg-surface-2 px-2 text-sm"
                value={seasonClose[key]}
                onChange={(e) => setSeasonClose({ ...seasonClose, [key]: e.target.value })}
              >
                <option value="">—</option>
                {league.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Button
          variant="outline"
          onClick={() =>
            act(
              () =>
                close({
                  data: {
                    season: seasonClose.season,
                    championTeamId: seasonClose.championTeamId || null,
                    runnerUpTeamId: seasonClose.runnerUpTeamId || null,
                    lastTeamId: seasonClose.lastTeamId || null,
                  },
                }),
              "Season closed out",
            )
          }
        >
          Close season
        </Button>
      </section>
    </div>
  );
}
