import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Dice5, RefreshCw, Sparkles, Undo2 } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { DynastyGuideButton } from "@/components/league/dynasty-guide";
import { ExpansionPanel } from "@/components/league/expansion-panel";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { dynastyOverviewQuery, rookieBoardQuery } from "@/lib/dynasty-queries";
import { leagueBundleQuery } from "@/lib/engine-queries";
import {
  advanceDynastyStage,
  buildPickAssets,
  runRookieOrder,
  savePlayerContract,
  startRookieDraftFn,
  syncDynastyValues,
  syncRookieClass,
  toggleTaxiSpot,
} from "@/lib/dynasty.functions";
import {
  STAGE_HINTS,
  STAGE_LABELS,
  WINDOW_LABELS,
  WINDOW_TONES,
  pickLabel,
  type OffseasonStage,
  type Window,
} from "@/lib/dynasty";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/dynasty")({
  head: () => ({
    meta: [
      { title: "Dynasty HQ — BB Sports" },
      {
        name: "description",
        content: "Rookie picks, team windows, taxi squads and the offseason calendar for your dynasty league.",
      },
      { property: "og:title", content: "Dynasty HQ — BB Sports" },
      { property: "og:description", content: "Run a dynasty league properly: picks, windows and the offseason." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DynastyPage,
});

const TABS = ["Teams", "Picks", "Rookies", "My squad", "Expansion"] as const;
type Tab = (typeof TABS)[number];

function DynastyPage() {
  const { activeLeagueId: leagueId, activeLeague, isCommish } = useActiveLeague();
  const overview = useQuery(dynastyOverviewQuery(leagueId));
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Teams");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "expansion") setTab("Expansion");
  }, []);

  const data = overview.data;
  const season = data?.season ?? new Date().getFullYear();
  const teams = bundle.data?.teams ?? [];
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "—";
  const teamAbbr = (id: string | null) => teams.find((t) => t.id === id)?.abbr ?? "—";

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["engine"] });
  const run = <T,>(fn: () => Promise<T>, done: string) =>
    fn()
      .then(() => {
        toast.success(done);
        invalidate();
      })
      .catch((e: Error) => toast.error(e.message));

  const stageMove = useMutation({
    mutationFn: (direction: "next" | "back") => advanceDynastyStage({ data: { leagueId: leagueId!, direction } }),
    onSuccess: (r) => {
      toast.success(`Moved to ${STAGE_LABELS[r.stage as OffseasonStage]}`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const myPicks = useMemo(
    () => (data?.enabled ? data.picks.filter((p) => p.currentTeamId === data.myTeamId && !p.used) : []),
    [data],
  );

  if (!leagueId) return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Loading your leagues…</LoadingLine>;

  if (overview.isLoading) {
    return <LoadingLine className="panel px-6 py-10 text-center text-sm text-muted-foreground">Loading dynasty HQ…</LoadingLine>;
  }

  if (!data?.enabled) {
    return (
      <div className="space-y-3">
        <PageHeader title="Dynasty HQ" description="Keep your roster year to year and draft rookies every spring." />
        <div className="panel p-5 text-center text-sm text-muted-foreground">
          <p className="mb-3">{activeLeague?.name ?? "This league"} is set up as a redraft league.</p>
          {isCommish ? (
            <Button size="sm" onClick={() => navigate({ to: "/league-settings" })}>
              Switch it to dynasty
            </Button>
          ) : (
            <p>Ask your commissioner to switch the format to dynasty.</p>
          )}
        </div>
      </div>
    );
  }

  const stage = (data.stage ?? "in_season") as OffseasonStage;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Dynasty HQ"
        description={`${season} season · ${data.picks.filter((p) => !p.used).length} live picks on the board`}
        action={<DynastyGuideButton />}
      />

      {/* Offseason calendar */}
      <div className="panel space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Right now</p>
            <p className="font-display text-lg uppercase">{STAGE_LABELS[stage]}</p>
            <p className="text-xs text-muted-foreground">{STAGE_HINTS[stage]}</p>
          </div>
          {isCommish && (
            <div className="flex shrink-0 gap-1.5">
              <Button size="sm" variant="outline" onClick={() => stageMove.mutate("back")} disabled={stageMove.isPending}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" onClick={() => stageMove.mutate("next")} disabled={stageMove.isPending}>
                Next <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {isCommish && (
          <div className="flex flex-wrap gap-1.5 border-t border-border pt-2">
            <Button size="sm" variant="outline" onClick={() => run(() => buildPickAssets({ data: { leagueId } }), "Pick board topped up")}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Top up picks
            </Button>
            <Button size="sm" variant="outline" onClick={() => run(() => runRookieOrder({ data: { leagueId } }), "Rookie order set")}>
              <Dice5 className="mr-1.5 h-3.5 w-3.5" /> Set order
            </Button>
            <Button size="sm" variant="outline" onClick={() => run(() => syncRookieClass({ data: { leagueId, season } }), "Rookie class refreshed")}>
              Refresh rookies
            </Button>
            <Button size="sm" variant="outline" onClick={() => run(() => syncDynastyValues({ data: { leagueId } }), "Values refreshed")}>
              Refresh values
            </Button>
            {(stage === "order_set" || stage === "rookie_draft") && (
              <Button
                size="sm"
                onClick={() =>
                  startRookieDraftFn({ data: { leagueId } })
                    .then(() => navigate({ to: "/draft" }))
                    .catch((e: Error) => toast.error(e.message))
                }
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Open rookie draft
              </Button>
            )}
          </div>
        )}
      </div>

      {/* My picks */}
      <div className="panel p-4">
        <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">Your picks ({myPicks.length})</p>
        {myPicks.length === 0 ? (
          <p className="text-xs text-muted-foreground">You don't own any future picks right now.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {myPicks.map((p) => (
              <span
                key={p.id}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs"
                title={`Worth about ${p.value.toLocaleString()}`}
              >
                <span className="font-semibold">{pickLabel(p)}</span>
                {p.traded && <span className="ml-1 text-muted-foreground">via {teamAbbr(p.originalTeamId)}</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`min-h-9 shrink-0 rounded-lg border px-3 text-xs font-semibold uppercase transition-colors ${
              tab === t ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Teams" && <TeamsTab profiles={data.profiles} myTeamId={data.myTeamId} />}
      {tab === "Picks" && <PicksTab picks={data.picks} teamName={teamName} teamAbbr={teamAbbr} season={season} />}
      {tab === "Rookies" && <RookiesTab season={season} />}
      {tab === "Expansion" && <ExpansionPanel leagueId={leagueId} isCommish={isCommish} />}
      {tab === "My squad" && (
        <MySquadTab
          leagueId={leagueId}
          myTeamId={data.myTeamId}
          taxi={data.taxi}
          contracts={data.contracts}
          rules={data.rules}
          onDone={invalidate}
        />
      )}
    </div>
  );
}

/* ---------------- Tabs ---------------- */

function TeamsTab({
  profiles,
  myTeamId,
}: {
  profiles: { teamId: string; name: string; abbr: string; playerValue: number; pickValue: number; totalValue: number; avgAge: number | null; window: string; windowScore: number; firsts: number; pickCount: number }[];
  myTeamId: string | null;
}) {
  const top = Math.max(1, ...profiles.map((p) => p.totalValue));
  return (
    <div className="panel divide-y divide-border overflow-hidden">
      {profiles.map((t, i) => (
        <div key={t.teamId} className={`p-3 ${t.teamId === myTeamId ? "bg-primary/5" : ""}`}>
          <div className="flex items-center gap-2">
            <span className="num w-5 text-xs text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.name}</span>
            <span className={`text-[11px] font-bold uppercase ${WINDOW_TONES[t.window as Window]}`}>
              {WINDOW_LABELS[t.window as Window]}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(t.totalValue / top) * 100}%` }} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
            <span>Roster {t.playerValue.toLocaleString()}</span>
            <span>Picks {t.pickValue.toLocaleString()}</span>
            <span>{t.pickCount} picks · {t.firsts} firsts</span>
            {t.avgAge !== null && <span>Avg age {t.avgAge}</span>}
          </div>
        </div>
      ))}
      {profiles.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">No teams yet.</p>}
    </div>
  );
}

function PicksTab({
  picks,
  teamName,
  teamAbbr,
  season,
}: {
  picks: { id: string; season: number; round: number; slot: number | null; currentTeamId: string; originalTeamId: string; used: boolean; traded: boolean; value: number }[];
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  season: number;
}) {
  const years = [...new Set(picks.map((p) => p.season))].sort();
  const [year, setYear] = useState(season);
  const rows = picks.filter((p) => p.season === year && !p.used);

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        {years.map((y) => (
          <button
            key={y}
            onClick={() => setYear(y)}
            className={`min-h-9 rounded-lg border px-3 text-xs font-semibold ${
              y === year ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"
            }`}
          >
            {y}
          </button>
        ))}
      </div>
      <div className="panel divide-y divide-border overflow-hidden">
        {rows.map((p) => (
          <div key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs">
            <span className="num w-20 font-semibold">{pickLabel(p)}</span>
            <span className="min-w-0 flex-1 truncate">{teamName(p.currentTeamId)}</span>
            {p.traded && <span className="text-muted-foreground">from {teamAbbr(p.originalTeamId)}</span>}
            <span className="num w-14 text-right text-muted-foreground">{p.value.toLocaleString()}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">No picks left for {year}.</p>}
      </div>
    </div>
  );
}

function RookiesTab({ season }: { season: number }) {
  const board = useQuery(rookieBoardQuery(season));
  const rows = board.data ?? [];
  return (
    <div className="panel divide-y divide-border overflow-hidden">
      {rows.map((r) => (
        <div key={r.player_id} className="flex items-center gap-2 px-3 py-2 text-xs">
          <span className="num w-6 text-muted-foreground">{r.class_rank}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
          <span className="w-9 font-bold text-primary">{r.position}</span>
          <span className="w-10 text-muted-foreground">{r.nfl_team}</span>
          <span className="w-16 text-right text-[10px] uppercase text-muted-foreground">{r.tier}</span>
        </div>
      ))}
      {rows.length === 0 && (
        <p className="p-5 text-center text-sm text-muted-foreground">
          The {season} rookie class hasn't been pulled in yet.
        </p>
      )}
    </div>
  );
}

function MySquadTab({
  leagueId,
  myTeamId,
  taxi,
  contracts,
  rules,
  onDone,
}: {
  leagueId: string;
  myTeamId: string | null;
  taxi: { id: string; teamId: string; playerId: string; name: string; position: string; nflTeam: string }[];
  contracts: { id: string; teamId: string; playerId: string; name: string; position: string; years: number; salary: number; status: string }[];
  rules: { taxiEnabled: boolean; taxiSize: number; contractsEnabled: boolean; capTotal: number };
  onDone: () => void;
}) {
  const mine = taxi.filter((t) => t.teamId === myTeamId);
  const myDeals = contracts.filter((c) => c.teamId === myTeamId && c.status === "active");
  const spend = myDeals.reduce((n, c) => n + c.salary, 0);

  return (
    <div className="space-y-3">
      {rules.taxiEnabled && (
        <div className="panel p-4">
          <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">
            Taxi squad ({mine.length}/{rules.taxiSize})
          </p>
          {mine.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nobody stashed. Add young players from your roster page to keep them off your bench.
            </p>
          ) : (
            <div className="space-y-1.5">
              {mine.map((t) => (
                <div key={t.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                  <span className="w-9 font-bold text-primary">{t.position}</span>
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-muted-foreground">{t.nflTeam}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toggleTaxiSpot({ data: { leagueId, teamId: myTeamId!, playerId: t.playerId, on: false } })
                        .then(() => {
                          toast.success("Back on your active roster");
                          onDone();
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                  >
                    Promote
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {rules.contractsEnabled && (
        <div className="panel p-4">
          <p className="mb-2 text-[10px] font-bold uppercase text-muted-foreground">
            Contracts — {spend} of {rules.capTotal} spent
          </p>
          <div className="space-y-1.5">
            {myDeals.map((c) => (
              <ContractRow key={c.id} leagueId={leagueId} teamId={myTeamId!} contract={c} onDone={onDone} />
            ))}
            {myDeals.length === 0 && <p className="text-xs text-muted-foreground">Nobody is signed yet.</p>}
          </div>
        </div>
      )}

      {!rules.taxiEnabled && !rules.contractsEnabled && (
        <p className="panel p-5 text-center text-sm text-muted-foreground">
          Taxi squads and contracts are switched off in this league.
        </p>
      )}
    </div>
  );
}

function ContractRow({
  leagueId,
  teamId,
  contract,
  onDone,
}: {
  leagueId: string;
  teamId: string;
  contract: { playerId: string; name: string; position: string; years: number; salary: number };
  onDone: () => void;
}) {
  const [years, setYears] = useState(contract.years);
  const [salary, setSalary] = useState(contract.salary);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
      <span className="w-9 font-bold text-primary">{contract.position}</span>
      <span className="min-w-0 flex-1 truncate">{contract.name}</span>
      <input
        type="number"
        value={years}
        onChange={(e) => setYears(Number(e.target.value) || 1)}
        className="h-8 w-12 rounded-md border border-border bg-surface-2 px-1.5 text-right"
      />
      <input
        type="number"
        value={salary}
        onChange={(e) => setSalary(Number(e.target.value) || 0)}
        className="h-8 w-16 rounded-md border border-border bg-surface-2 px-1.5 text-right"
      />
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          savePlayerContract({ data: { leagueId, teamId, playerId: contract.playerId, years, salary } })
            .then(() => {
              toast.success("Contract saved");
              onDone();
            })
            .catch((e: Error) => toast.error(e.message))
        }
      >
        Save
      </Button>
    </div>
  );
}
