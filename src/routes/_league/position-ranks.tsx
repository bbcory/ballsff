import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { useActiveLeague } from "@/lib/active-league";
import { toast } from "sonner";
import { autoTeamRanksQuery } from "@/lib/rankings-queries";
import { refreshMarketValueCache } from "@/lib/rankings.functions";

import {
  POSITION_GROUPS,
  POSITION_GROUP_LABELS,
  RANKED_GROUPS,
  type PositionGroup,
  type RankedGroup,
} from "@/lib/league-types";
import { scoreTone } from "@/lib/positional-composite";
import type { StrengthDetail } from "@/lib/team-strength";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/position-ranks")({
  head: () => ({
    meta: [
      { title: "Position Rankings — BB Sports" },
      {
        name: "description",
        content:
          "Team-by-team position group rankings: who has the best quarterbacks, running backs, receivers, tight ends and bench in the league.",
      },
      { property: "og:title", content: "Position Rankings — BB Sports" },
      {
        property: "og:description",
        content: "Ranking every roster by position group, from QB room to bench depth.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PositionRanksPage,
});

function PositionRanksPage() {
  return (
    <>
      <PageHeader
        eyebrow="Roster strength"
        title="Position Rankings"
        description="Who has the best room at every position — calculated automatically from the player rankings."
      />
      <AutoRanksPanel />
    </>
  );
}

/** Automatic team position ranks, calculated from the commissioner's player board. */
function AutoRanksPanel() {
  const { activeLeagueId } = useActiveLeague();
  const auto = useQuery(autoTeamRanksQuery(activeLeagueId));
  const entries = auto.data?.entries ?? [];
  const teams = auto.data?.teams ?? [];
  const [group, setGroup] = useState<string>("OVERALL");
  const data = auto.data as (typeof auto.data & { groups?: string[]; unrated?: Record<string, string[]> }) | undefined;
  const sportGroups: string[] = data?.groups ?? [...RANKED_GROUPS];
  const isFootball = !data?.groups;
  const dailyLabels: Record<string, string> = { G: "Guards", F: "Forwards", C: "Centers", D: "Defense", IF: "Infield", OF: "Outfield", SP: "Starters", RP: "Relievers", QB: "QB", RB: "RB", WR: "WR", TE: "TE", TEAM: "Team Offense" };
  const labelFor = (g: string) => (g === "OVERALL" ? POSITION_GROUP_LABELS["OVERALL" as PositionGroup] ?? "Overall" : isFootball ? POSITION_GROUP_LABELS[g as PositionGroup] : dailyLabels[g] ?? g);
  const [marketBusy, setMarketBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const refreshMarket = useServerFn(refreshMarketValueCache);
  const { isSiteAdmin: isCommish } = useAuth();

  if (entries.length === 0)
    return (
      <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
        {auto.isLoading ? "Calculating rankings…" : "No rosters to rank yet."}
      </p>
    );


  const composite = auto.data?.composite ?? [];
  const nameFor = (id: string) => teams.find((t) => t.id === id)?.name ?? "Team";

  type AutoRow = {
    team_id: string;
    rank: number;
    score: number | undefined;
    surplus?: number;
    detail?: Partial<StrengthDetail>;
    players: {
      name: string;
      rank: number;
      value: number;
      ros: number;
      role: string;
      offMarket: boolean;
    }[];
  };

  const rows: AutoRow[] =
    group === "OVERALL"
      ? composite.map((c) => ({ team_id: c.team_id, rank: c.rank, score: c.score, detail: c as Partial<StrengthDetail>, players: [] }))
      : entries
          .filter((e) => e.position_group === group)
          .sort((a, b) => a.rank - b.rank)
          .map((e) => ({
            team_id: e.team_id,
            rank: e.rank,
            score: e.score,
            surplus: e.surplus,
            players: e.players,
          }));

  const roleLabel: Record<string, string> = { starter: "Starter", flex: "Flex", insurance: "Depth" };

  return (
    <section className="panel mb-6 overflow-hidden">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-sm font-bold uppercase tracking-wide">
            Automatic rankings
            <span className="ml-2 text-[11px] font-medium normal-case text-muted-foreground">
              {auto.data?.hasCustomBoard ? "your board + projected points" : "from projected points"}
            </span>
          </h2>
          {isCommish && (
            <Button
              size="sm"
              variant="outline"
              disabled={marketBusy}
              onClick={async () => {
                setMarketBusy(true);
                const res = await refreshMarket({});
                setMarketBusy(false);
                toast[res.error ? "error" : "success"](
                  res.error ? `Market check failed: ${res.error}` : `Market values refreshed (${res.saved})`,
                );
                await auto.refetch();
              }}
            >
              Market check
            </Button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Grades compare each team to the league average (75). Overall is mostly the best weekly
          lineup rest of season, plus bench depth and upside. Tap a team for details.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-border px-4 py-3">
        {["OVERALL", ...sportGroups].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
              g === group
                ? "border-primary/60 bg-primary/10 text-foreground"
                : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
            }`}
          >
            {labelFor(g)}
          </button>
        ))}
      </div>
      <ol className="divide-y divide-border">
        {rows.map((row) => {
          const tone = row.score === undefined ? null : scoreTone(row.score);
          return (
            <li key={row.team_id} className="px-5 py-3">
              <div
                className={`flex items-center gap-3 ${row.detail?.lineup ? "cursor-pointer" : ""}`}
                onClick={() => row.detail?.lineup && setOpen(open === row.team_id ? null : row.team_id)}
              >
                <span className="num w-6 text-right text-sm font-bold text-primary">{row.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{nameFor(row.team_id)}</span>
                  {(data?.unrated?.[row.team_id]?.length ?? 0) > 0 && (
                    <span className="block text-[11px] text-warning">Not counted yet (no stats): {data!.unrated![row.team_id]!.join(", ")}</span>
                  )}
                  {row.detail?.why && (
                    <span className="block text-[11px] text-muted-foreground">{row.detail.why}</span>
                  )}
                  {row.detail?.starters !== undefined && (
                    <span className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="num">{row.detail.starters.toFixed(1)}/wk lineup</span>
                      <span className="num">+{(row.detail.depth ?? 0).toFixed(1)} depth</span>
                      <span className="rounded border border-border px-1 font-semibold">
                        Bench {row.detail.grades?.["bench"]} · {row.detail.benchProfile}
                      </span>
                    </span>
                  )}
                  {row.surplus !== undefined && (
                    <span className="block text-[11px] text-muted-foreground">
                      {row.surplus.toFixed(1)} pts above replacement (room value)
                    </span>
                  )}
                </span>
                {row.detail?.delta ? (
                  <span className={`num shrink-0 text-[11px] font-bold ${row.detail.delta > 0 ? "text-success" : "text-destructive"}`}>
                    {row.detail.delta > 0 ? `▲${row.detail.delta}` : `▼${-row.detail.delta}`}
                  </span>
                ) : null}
                {tone && (
                  <span
                    className={`shrink-0 rounded-md border px-2 py-1 text-xs font-bold tabular-nums ${tone.text} ${tone.bg} ${tone.border}`}
                  >
                    {row.score}
                  </span>
                )}
              </div>
              {open === row.team_id && row.detail?.lineup && (
                <div className="mt-2 space-y-2 pl-9 text-[11px]">
                  <div>
                    <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">Best lineup</div>
                    <ul className="space-y-0.5">
                      {row.detail.lineup.map((p) => (
                        <li key={p.id} className="flex items-center gap-2">
                          <span className="w-10 shrink-0 font-bold text-primary">{p.slot}</span>
                          <span className="min-w-0 flex-1 truncate">
                            {p.name}
                            {p.injury && <span className="ml-1 text-warning">{p.injury}</span>}
                          </span>
                          <span className="num shrink-0 text-muted-foreground">{p.perWeek.toFixed(1)}/wk</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {(row.detail.bench?.length ?? 0) > 0 && (
                    <div>
                      <div className="mb-1 font-bold uppercase tracking-wide text-muted-foreground">Bench</div>
                      <ul className="space-y-0.5">
                        {row.detail.bench!.map((p) => (
                          <li key={p.id} className="flex items-center gap-2">
                            <span className={`w-12 shrink-0 rounded border px-1 text-center text-[9px] font-bold uppercase ${p.label === "Boom" ? "border-primary/50 text-primary" : "border-border text-muted-foreground"}`}>
                              {p.label}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{p.name} · {p.position}</span>
                            <span className="num shrink-0 text-muted-foreground">{p.perWeek.toFixed(1)}/wk</span>
                            {p.upside > 0 && <span className="num w-12 shrink-0 text-right text-primary">↑{p.upside.toFixed(1)}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(row.detail.byeCrunch?.length ?? 0) > 0 && (
                    <p className="text-warning">Bye crunch: week {row.detail.byeCrunch!.join(", ")}</p>
                  )}
                </div>
              )}
              {row.players.length > 0 && (
                <ul className="mt-2 space-y-1 pl-9">
                  {row.players.map((p) => (
                    <li
                      key={`${row.team_id}-${p.name}`}
                      className="flex items-center gap-2 text-[11px] text-muted-foreground"
                    >
                      <span
                        className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-bold uppercase ${
                          p.role === "insurance"
                            ? "border-border text-muted-foreground"
                            : "border-primary/50 text-primary"
                        }`}
                      >
                        {roleLabel[p.role] ?? p.role}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        {p.name}
                        {p.rank ? ` · #${p.rank}` : ""}
                        {p.offMarket && <span title="Far from public market value"> ⚠</span>}
                      </span>
                      <span className="num shrink-0">{p.ros.toFixed(0)} proj</span>
                      <span className="num shrink-0 w-12 text-right text-foreground">
                        +{p.value.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

