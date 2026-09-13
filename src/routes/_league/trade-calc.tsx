import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { RotateCcw, X } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery, weekInfoQuery } from "@/lib/engine-queries";
import {
  buildValuation,
  evaluateTrade,
  isTradeable,
  type PlayerValue,
  type ValuationPlayer,
} from "@/lib/trade-value";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — BB Fantasy" },
      {
        name: "description",
        content:
          "Grade any trade in your league using our own projections, value over replacement and roster-spot math.",
      },
      { property: "og:title", content: "Trade Calculator — BB Fantasy" },
      {
        property: "og:description",
        content: "Value any two sides of a trade with your exact league settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradeCalcPage,
});

function TradeCalcPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const rosters = useQuery(leagueRostersQuery(leagueId));
  const info = useQuery(weekInfoQuery(leagueId));

  const week = info.data?.week ?? 1;
  const teams = useMemo(() => bundle.data?.teams ?? [], [bundle.data]);
  const rows = useMemo(() => rosters.data?.rows ?? [], [rosters.data]);

  const [teamA, setTeamA] = useState<string | null>(null);
  const [teamB, setTeamB] = useState<string | null>(null);
  const [sideA, setSideA] = useState<string[]>([]);
  const [sideB, setSideB] = useState<string[]>([]);

  useEffect(() => {
    if (teams.length >= 2 && teamA === null && teamB === null) {
      setTeamA(teams[0]!.id);
      setTeamB(teams[1]!.id);
    }
  }, [teams, teamA, teamB]);

  const pool: ValuationPlayer[] = useMemo(
    () =>
      rows.map((r) => ({
        playerId: r.playerId,
        name: r.name,
        position: r.position,
        proTeam: r.nflTeam,
        injury: r.injury,
        seasonProjection: r.proj ?? 0,
      })),
    [rows],
  );

  const values = useMemo(() => buildValuation(pool, week), [pool, week]);

  const pick = (ids: string[]) =>
    ids.map((id) => values.get(id)).filter((v): v is PlayerValue => Boolean(v));

  const valuesA = pick(sideA);
  const valuesB = pick(sideB);
  const result = evaluateTrade(valuesA, valuesB);

  const total = Math.max(1, result.a.adjusted + result.b.adjusted);
  const shareA = (result.a.adjusted / total) * 100;

  const both = valuesA.length > 0 && valuesB.length > 0;
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Team";
  const verdictLine = !both
    ? "Pick players on both sides"
    : result.favors === null
      ? "Even trade"
      : `${result.verdict} — ${teamName(result.favors === "a" ? teamB : teamA)}`;

  const sides = [
    {
      key: "a" as const,
      label: "Team A sends",
      teamId: teamA,
      setTeam: setTeamA,
      ids: sideA,
      setIds: setSideA,
      values: valuesA,
    },
    {
      key: "b" as const,
      label: "Team B sends",
      teamId: teamB,
      setTeam: setTeamB,
      ids: sideB,
      setIds: setSideB,
      values: valuesB,
    },
  ];

  const loading = bundle.isLoading || rosters.isLoading;

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Trade Calculator"
        description="Pick two teams, tap the players going each way, and see how the deal grades in your league."
        action={<div className="flex gap-2"><Button size="sm" variant="outline" asChild><Link to="/trades">Trade Center</Link></Button><Button size="sm" variant="outline" onClick={() => { setSideA([]); setSideB([]); }}><RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset</Button></div>}
      />

      {!leagueId ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Pick a league first.</p>
      ) : loading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading the league…</p>
      ) : (
        <>
          <div className="panel mb-4 px-4 py-5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Verdict</p>
            <p
              className={`mt-1 text-2xl font-extrabold uppercase tracking-tight ${
                !both
                  ? "text-muted-foreground"
                  : result.verdict === "Fair"
                    ? "text-success"
                    : result.verdict === "Lopsided"
                      ? "text-destructive"
                      : "text-primary"
              }`}
            >
              {verdictLine}
            </p>

            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-2">
              <span className="bg-primary" style={{ width: `${both ? shareA : 50}%` }} />
              <span className="flex-1 bg-success/70" />
            </div>
            <div className="mt-2 flex justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="truncate">{teamName(teamA)}</span>
              <span className="truncate">{teamName(teamB)}</span>
            </div>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {sides.map((side) => {
              const roster = rows
                .filter((r) => r.teamId === side.teamId && isTradeable(r.position))
                .sort((a, b) => a.rank - b.rank);
              return (
                <div key={side.key} className="panel px-4 py-4">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {side.label}
                  </p>
                  <select
                    value={side.teamId ?? ""}
                    onChange={(e) => {
                      side.setTeam(e.target.value);
                      side.setIds([]);
                    }}
                    className="mb-3 h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm font-semibold"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  {side.ids.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {side.values.map((v) => (
                        <button
                          key={v.player.playerId}
                          type="button"
                          onClick={() => side.setIds(side.ids.filter((id) => id !== v.player.playerId))}
                          className="flex items-center gap-1 rounded-full border border-primary/60 bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary"
                        >
                          {v.player.name}
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {roster.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                        No tradeable players on this roster.
                      </p>
                    ) : (
                      roster.map((r) => {
                        const selected = side.ids.includes(r.playerId);
                        return (
                          <button
                            key={r.playerId}
                            type="button"
                            onClick={() =>
                              side.setIds(
                                selected
                                  ? side.ids.filter((id) => id !== r.playerId)
                                  : [...side.ids, r.playerId],
                              )
                            }
                            className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                              selected
                                ? "border-primary/60 bg-primary/15"
                                : "border-border bg-surface-2 hover:border-primary/40"
                            }`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{r.name}</span>
                              <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
                                {[r.position, r.nflTeam, r.injury].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </p>
            <p>
              Every player is graded off our own full-PPR season projection, then measured against what a replacement
              starter at that position would give you.
            </p>
            <p className="mt-2">
              We also factor in games left, injury status, and the fact that giving up more bodies means filling a
              roster spot. Kickers and defenses don't count.
            </p>
          </div>
        </>
      )}
    </>
  );
}
