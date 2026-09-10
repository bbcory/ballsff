import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Lock, RotateCcw, X } from "lucide-react";

import { espnLeagueQuery, espnPlayerCatalogQuery } from "@/lib/espn-queries";
import { PageHeader } from "@/components/league/page-header";
import { PlayerAvatar } from "@/components/league/player-avatar";
import {
  buildValuation,
  evaluateTrade,
  isTradeable,
  type PlayerValue,
  type ValuationPlayer,
} from "@/lib/trade-value";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — Balls League" },
      {
        name: "description",
        content:
          "League-specific trade calculator using live ESPN projections, TE-premium scoring and value-over-replacement math.",
      },
      { property: "og:title", content: "Trade Calculator — Balls League" },
      {
        property: "og:description",
        content: "Value any two sides of a trade with our exact league settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradeCalcPage,
});

const GATE_KEY = "balls-trade-calc";
const GATE_PASSWORD = "trade1";

function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim().toLowerCase() === GATE_PASSWORD) {
          window.sessionStorage.setItem(GATE_KEY, "1");
          onUnlock();
        } else {
          setError(true);
        }
      }}
      className="panel mx-auto mt-10 max-w-sm space-y-4 px-6 py-8 text-center"
    >
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
        <Lock className="h-5 w-5 text-primary" />
      </span>
      <div>
        <h2 className="text-lg font-bold">Trade Calculator</h2>
        <p className="mt-1 text-sm text-muted-foreground">Enter the password to open the calculator.</p>
      </div>
      <Input
        type="password"
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(false);
        }}
        placeholder="Password"
        className="h-11 bg-surface-2 text-center"
      />
      {error && <p className="text-xs font-semibold text-destructive">That password is not right.</p>}
      <Button type="submit" className="w-full">
        Unlock
      </Button>
    </form>
  );
}

function TradeCalcPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setUnlocked(window.sessionStorage.getItem(GATE_KEY) === "1");
    setChecked(true);
  }, []);

  const league = useQuery(espnLeagueQuery);
  const week = league.data?.currentWeek ?? 1;
  const catalog = useQuery({ ...espnPlayerCatalogQuery(week), enabled: unlocked });

  const teams = league.data?.teams ?? [];

  const [teamA, setTeamA] = useState<number | null>(null);
  const [teamB, setTeamB] = useState<number | null>(null);
  const [sideA, setSideA] = useState<number[]>([]);
  const [sideB, setSideB] = useState<number[]>([]);

  useEffect(() => {
    if (teams.length >= 2 && teamA === null && teamB === null) {
      setTeamA(teams[0]!.id);
      setTeamB(teams[1]!.id);
    }
  }, [teams, teamA, teamB]);

  const pool: ValuationPlayer[] = useMemo(
    () =>
      (catalog.data?.players ?? []).map((p) => ({
        playerId: p.playerId,
        name: p.name,
        position: p.position,
        proTeam: p.proTeam,
        injury: p.injury,
        seasonProjection: p.seasonProjection,
        projReceptions: p.projReceptions ?? 0,
        byeWeek: p.byeWeek ?? 0,
      })),
    [catalog.data],
  );

  const values = useMemo(() => buildValuation(pool, week), [pool, week]);

  const pick = (ids: number[]) =>
    ids.map((id) => values.get(id)).filter((v): v is PlayerValue => Boolean(v));

  const valuesA = pick(sideA);
  const valuesB = pick(sideB);
  const result = evaluateTrade(valuesA, valuesB);

  const total = Math.max(1, result.a.adjusted + result.b.adjusted);
  const shareA = (result.a.adjusted / total) * 100;

  const both = valuesA.length > 0 && valuesB.length > 0;
  const teamName = (id: number | null) => teams.find((t) => t.id === id)?.name ?? "Team";
  const verdictLine = !both
    ? "Pick players on both sides"
    : result.favors === null
      ? "Even trade"
      : `${result.verdict} — ${teamName(result.favors === "a" ? teamB : teamA)}`;

  if (!checked) return null;
  if (!unlocked) return <Gate onUnlock={() => setUnlocked(true)} />;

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

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Trade Calculator"
        description="Pick two teams, tap the players going each way, and see how the deal grades under our league settings."
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSideA([]);
              setSideB([]);
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
          </Button>
        }
      />

      {catalog.isLoading || league.isLoading ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">Loading the league…</p>
      ) : catalog.data?.error ? (
        <p className="panel px-6 py-14 text-center text-sm text-destructive">{catalog.data.error}</p>
      ) : (
        <>
          {/* Verdict */}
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

          {/* Sides */}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {sides.map((side) => {
              const team = teams.find((t) => t.id === side.teamId);
              const roster = (team?.roster ?? []).filter((r) => isTradeable(r.position));
              return (
                <div key={side.key} className="panel px-4 py-4">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {side.label}
                  </p>
                  <select
                    value={side.teamId ?? ""}
                    onChange={(e) => {
                      side.setTeam(Number(e.target.value));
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
                            <PlayerAvatar
                              playerId={r.playerId}
                              name={r.name}
                              position={r.position}
                              proTeam={r.proTeam}
                              size={28}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{r.name}</span>
                              <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
                                {[r.position, r.proTeam, r.injury].filter(Boolean).join(" · ")}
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

          {/* How it works */}
          <div className="panel px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </p>
            <p>
              Every player is graded off their live ESPN season outlook, with tight ends credited extra for our 1.25
              per-catch rule, then measured against what a replacement starter would give you.
            </p>
            <p className="mt-2">
              We also factor in games left (byes included), injury status, and the fact that giving up more bodies means
              filling a roster spot. Kickers and defenses don't count. You only see the grade — not the numbers behind
              it.
            </p>
          </div>
        </>
      )}
    </>
  );
}
