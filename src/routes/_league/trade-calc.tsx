import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, RotateCcw, Send, X } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, leagueRostersQuery } from "@/lib/engine-queries";
import { proposeLeagueTrade } from "@/lib/engine.functions";
import { gradeTrade } from "@/lib/trade.functions";
import type { LineupImpact, TradePlayerValue } from "@/lib/trade-value";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/trade-calc")({
  head: () => ({
    meta: [
      { title: "Trade Calculator — BB Fantasy" },
      {
        name: "description",
        content:
          "Grade any trade with your league's own value engine: rest-of-season points above replacement, your rankings board, a public market check and full lineup impact.",
      },
      { property: "og:title", content: "Trade Calculator — BB Fantasy" },
      {
        property: "og:description",
        content: "Value any two sides of a trade with your exact league settings and rankings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradeCalcPage,
});

const ROLE_LABEL: Record<string, string> = {
  starter: "Starter",
  flex: "Flex",
  insurance: "Depth",
};

function TradeCalcPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const navigate = useNavigate();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const rosters = useQuery(leagueRostersQuery(leagueId));
  const propose = useServerFn(proposeLeagueTrade);

  const teams = useMemo(() => bundle.data?.teams ?? [], [bundle.data]);
  const rows = useMemo(() => rosters.data?.rows ?? [], [rosters.data]);
  const myTeamId = bundle.data?.myTeamId ?? null;

  const [teamA, setTeamA] = useState<string | null>(null);
  const [teamB, setTeamB] = useState<string | null>(null);
  const [sideA, setSideA] = useState<string[]>([]);
  const [sideB, setSideB] = useState<string[]>([]);
  const [marketWeight, setMarketWeight] = useState(0.25);
  const [playoffWeighted, setPlayoffWeighted] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (teams.length >= 2 && teamA === null && teamB === null) {
      const mine = myTeamId ?? teams[0]!.id;
      setTeamA(mine);
      setTeamB(teams.find((t) => t.id !== mine)?.id ?? teams[1]!.id);
    }
  }, [teams, teamA, teamB, myTeamId]);

  const both = sideA.length > 0 && sideB.length > 0;

  const grade = useQuery({
    queryKey: ["trade-grade", leagueId, teamA, teamB, sideA, sideB, marketWeight, playoffWeighted],
    queryFn: () =>
      gradeTrade({
        data: {
          leagueId: leagueId!,
          teamAId: teamA!,
          teamBId: teamB!,
          sendA: sideA,
          sendB: sideB,
          marketWeight,
          playoffWeighted,
        },
      }),
    enabled: Boolean(leagueId && teamA && teamB && both),
    staleTime: 60_000,
  });

  const data = grade.data;
  const total = Math.max(1, (data?.a.blended ?? 0) + (data?.b.blended ?? 0));
  const shareA = ((data?.a.blended ?? 0) / total) * 100;
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Team";

  const verdictLine = !both
    ? "Pick players on both sides"
    : !data
      ? "Grading…"
      : data.favors === null
        ? "Even trade"
        : `${data.verdict} — ${teamName(data.favors === "a" ? teamA : teamB)}`;

  const canPropose = Boolean(myTeamId && (teamA === myTeamId || teamB === myTeamId) && both);

  const sendOffer = async () => {
    if (!leagueId || !myTeamId || !teamA || !teamB) return;
    const iAmA = teamA === myTeamId;
    setSending(true);
    try {
      await propose({
        data: {
          leagueId,
          fromTeamId: myTeamId,
          toTeamId: iAmA ? teamB : teamA,
          sendPlayerIds: iAmA ? sideA : sideB,
          receivePlayerIds: iAmA ? sideB : sideA,
          note: data ? `Calculator grade: ${verdictLine}` : "",
        },
      });
      toast.success("Offer sent to the Trade Center.");
      navigate({ to: "/trades" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send that offer.");
    } finally {
      setSending(false);
    }
  };

  const sides = [
    { key: "a" as const, label: "Team A sends", teamId: teamA, setTeam: setTeamA, ids: sideA, setIds: setSideA, side: data?.a },
    { key: "b" as const, label: "Team B sends", teamId: teamB, setTeam: setTeamB, ids: sideB, setIds: setSideB, side: data?.b },
  ];

  const loading = bundle.isLoading || rosters.isLoading;

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Trade Calculator"
        description="Graded with your league's own value engine — your rankings board, your scoring, your lineup."
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/trades">Trade Center</Link>
            </Button>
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
          </div>
        }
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
                !both || !data
                  ? "text-muted-foreground"
                  : data.verdict === "Fair"
                    ? "text-success"
                    : data.verdict === "Lopsided"
                      ? "text-destructive"
                      : "text-primary"
              }`}
            >
              {verdictLine}
            </p>
            {data && both ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {Math.round(data.gap * 100)}% value gap · {data.weeksLeft} weeks left
                {data.playoffWeighted ? " · playoff weeks weighted" : ""}
              </p>
            ) : null}

            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-2">
              <span className="bg-primary" style={{ width: `${both && data ? shareA : 50}%` }} />
              <span className="flex-1 bg-success/70" />
            </div>
            <div className="mt-2 flex justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="truncate">{teamName(teamA)}</span>
              <span className="truncate">{teamName(teamB)}</span>
            </div>

            {canPropose ? (
              <Button className="mt-4 w-full" disabled={sending} onClick={sendOffer}>
                <Send className="mr-1.5 h-3.5 w-3.5" /> {sending ? "Sending…" : "Propose this trade"}
              </Button>
            ) : null}
          </div>

          <div className="panel mb-4 space-y-3 px-4 py-4">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Market weight — {Math.round(marketWeight * 100)}% public market,{" "}
                {100 - Math.round(marketWeight * 100)}% our league model
              </span>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={Math.round(marketWeight * 100)}
                onChange={(e) => setMarketWeight(Number(e.target.value) / 100)}
                className="mt-2 h-11 w-full accent-primary"
              />
            </label>
            <button
              type="button"
              onClick={() => setPlayoffWeighted((v) => !v)}
              className={`h-11 w-full rounded-lg border px-3 text-sm font-semibold transition-colors ${
                playoffWeighted ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface-2"
              }`}
            >
              {playoffWeighted ? "Playoff weeks weighted double" : "Straight rest-of-season"}
            </button>
            {data && !data.hasMarket ? (
              <p className="text-[11px] text-muted-foreground">
                No public market values cached yet — the market column mirrors our own value until the
                commissioner runs a market check on Position Ranks.
              </p>
            ) : null}
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {sides.map((side) => {
              const roster = rows
                .filter((r) => r.teamId === side.teamId)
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
                      {side.ids.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => side.setIds(side.ids.filter((x) => x !== id))}
                          className="flex items-center gap-1 rounded-full border border-primary/60 bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary"
                        >
                          {rows.find((r) => r.playerId === id)?.name ?? "Player"}
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {roster.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                        No players on this roster.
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

          {both && data ? (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                {sides.map((side) =>
                  side.side ? (
                    <ValueTable
                      key={side.key}
                      title={`${side.side.teamName} sends`}
                      side={side.side}
                      open={open}
                      setOpen={setOpen}
                    />
                  ) : null,
                )}
              </div>

              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <ImpactCard impact={data.impact.a} weeksLeft={data.weeksLeft} />
                <ImpactCard impact={data.impact.b} weeksLeft={data.weeksLeft} />
              </div>
            </>
          ) : null}

          <div className="panel px-4 py-4 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </p>
            <p>
              Players are valued in projected points above a replacement-level player at their position for your
              exact scoring and starting slots — the same engine behind your position rankings — with your
              rankings board setting the order inside each position.
            </p>
            <p className="mt-2">
              A public redraft market is rescaled onto the same points scale as a second opinion, and the old
              calculator formula is kept as a third column. Underneath, each side shows what the deal does to its
              actual starting lineup.
            </p>
          </div>
        </>
      )}
    </>
  );
}

function ValueTable({
  title,
  side,
  open,
  setOpen,
}: {
  title: string;
  side: { league: number; market: number; legacy: number; blended: number; players: TradePlayerValue[] };
  open: string | null;
  setOpen: (id: string | null) => void;
}) {
  return (
    <div className="panel px-4 py-4">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{title}</p>

      <div className="mb-3 grid grid-cols-4 gap-1 text-center">
        {[
          { label: "League", value: side.league },
          { label: "Market", value: side.market },
          { label: "Legacy", value: side.legacy },
          { label: "Blend", value: side.blended },
        ].map((cell) => (
          <div key={cell.label} className="rounded-lg bg-surface-2 px-1 py-2">
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">{cell.label}</p>
            <p className="text-sm font-bold">{cell.value.toFixed(0)}</p>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        {side.players.map((p) => (
          <div key={p.id} className="rounded-xl border border-border bg-surface-2">
            <button
              type="button"
              onClick={() => setOpen(open === p.id ? null : p.id)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className="block truncate text-[11px] uppercase tracking-widest text-muted-foreground">
                  {p.position} · {ROLE_LABEL[p.role]}
                  {p.boardRank ? ` · board ${p.position}${p.boardRank}` : ""}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold">{p.vor.toFixed(0)}</span>
                <span className="block text-[10px] uppercase tracking-widest text-muted-foreground">value</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform ${open === p.id ? "rotate-180" : ""}`}
              />
            </button>

            {open === p.id ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border px-3 py-2 text-[11px]">
                <Row label="Projected rest of season" value={`${p.ros.toFixed(1)} pts`} />
                <Row label="Replacement level" value={`${p.replacement.toFixed(1)} pts`} />
                <Row label="League value" value={p.vor.toFixed(1)} />
                <Row label="Market value" value={p.market.toFixed(1)} />
                <Row label="Legacy formula" value={p.legacy.toFixed(1)} />
                <Row label="Market position rank" value={p.marketRank ? `#${p.marketRank}` : "—"} />
                {p.playoffShare ? (
                  <Row
                    label="Playoff-week lift"
                    value={`${p.playoffShare > 0 ? "+" : ""}${Math.round(p.playoffShare * 100)}%`}
                  />
                ) : null}
                {p.injury ? <Row label="Status" value={p.injury} /> : null}
                {p.offMarket ? (
                  <p className="col-span-2 mt-1 text-warning">
                    Our board and the public market disagree sharply on this player.
                  </p>
                ) : null}
              </dl>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </>
  );
}

function ImpactCard({ impact, weeksLeft }: { impact: LineupImpact; weeksLeft: number }) {
  const up = impact.deltaPerWeek >= 0;
  return (
    <div className="panel px-4 py-4">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {impact.teamName} — lineup impact
      </p>
      <p className={`text-2xl font-extrabold ${up ? "text-success" : "text-destructive"}`}>
        {up ? "+" : ""}
        {impact.deltaPerWeek.toFixed(1)} <span className="text-xs font-semibold uppercase">pts / week</span>
      </p>
      <p className="text-xs text-muted-foreground">
        {impact.beforePerWeek.toFixed(1)} → {impact.afterPerWeek.toFixed(1)} per week over {weeksLeft} weeks
      </p>

      <div className="mt-3 space-y-1">
        {impact.groups
          .filter((g) => Math.abs(g.delta) >= 0.1)
          .map((g) => (
            <div key={g.group} className="flex items-center justify-between text-[11px]">
              <span className="uppercase tracking-widest text-muted-foreground">{g.group}</span>
              <span className={g.delta >= 0 ? "font-semibold text-success" : "font-semibold text-destructive"}>
                {g.delta >= 0 ? "+" : ""}
                {g.delta.toFixed(1)}
              </span>
            </div>
          ))}
        {impact.groups.every((g) => Math.abs(g.delta) < 0.1) ? (
          <p className="text-[11px] text-muted-foreground">No change to the starting lineup.</p>
        ) : null}
      </div>

      <div className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">
        <p>
          Roster {impact.rosterBefore} → {impact.rosterAfter} of {impact.rosterLimit}
        </p>
        <p>
          Starter change {impact.starterGain >= 0 ? "+" : ""}
          {impact.starterGain.toFixed(1)} / week · depth given up {impact.depthLoss.toFixed(0)}
        </p>
        {impact.warning ? <p className="mt-1 text-warning">{impact.warning}</p> : null}
      </div>
    </div>
  );
}
