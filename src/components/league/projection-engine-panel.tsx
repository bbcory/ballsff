import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { projectionBacktest, projectionFactorReport, projectionEngineHealth, rebuildProjectionEngine } from "@/lib/projection.functions";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";

interface Backtest {
  week: number;
  sample: number;
  meanAbsoluteError: number | null;
  byPosition: Array<{ position: string; sample: number; meanAbsoluteError: number; bias: number }>;
}

/** Owner-only view of the projection engine: inputs, freshness and accuracy. */
export function ProjectionEnginePanel() {
  const health = useServerFn(projectionEngineHealth);
  const rebuild = useServerFn(rebuildProjectionEngine);
  const backtest = useServerFn(projectionBacktest);
  const factorsFn = useServerFn(projectionFactorReport);
  const [busy, setBusy] = useState(false);
  const factors = useQuery({
    queryKey: ["admin", "projection-factors"],
    queryFn: () => factorsFn({ data: {} }),
    staleTime: 60_000,
  });

  async function recheckFactors() {
    setBusy(true);
    try {
      await factorsFn({ data: { recheck: true } });
      await factors.refetch();
      toast.success("Factor check finished.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Factor check failed.");
    } finally {
      setBusy(false);
    }
  }
  const [test, setTest] = useState<Backtest | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ["admin", "projection-health"],
    queryFn: () => health({ data: undefined as never }),
    staleTime: 30_000,
  });

  async function run(refreshInputs: boolean) {
    setBusy(true);
    try {
      const result = await rebuild({ data: { refreshInputs } });
      toast.success(`Rebuilt ${result.players} player projections.`);
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rebuild failed.");
    } finally {
      setBusy(false);
    }
  }

  async function checkAccuracy() {
    if (!data) return;
    const week = Math.max(1, data.week - 1);
    setBusy(true);
    try {
      setTest((await backtest({ data: { week } })) as Backtest);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not run the check.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-extrabold">Projection engine</h2>
        {data && <span className="ml-auto text-[11px] text-muted-foreground">{data.modelVersion}</span>}
      </div>

      {data ? (
        <dl className="grid grid-cols-2 gap-2 text-[12px]">
          <Stat label="Week" value={`${data.season} · wk ${data.week}`} />
          <Stat label="Players projected" value={String(data.projectedPlayers)} />
          <Stat label="Games with betting lines" value={String(data.withOdds)} />
          <Stat label="Games with weather" value={String(data.withWeather)} />
          <Stat label="Usage rows this season" value={String(data.usageWeeks)} />
          <Stat label="Last build" value={data.lastBuiltAt ? new Date(data.lastBuiltAt).toLocaleString() : "never"} />
        </dl>
      ) : (
        <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>
      )}

      {data && (
        <div className={`rounded-lg border p-3 text-[12px] ${data.watch?.flags.length ? "border-destructive/50 bg-destructive/10" : "border-border bg-surface-2"}`}>
          <p className="font-semibold">
            {!data.watch ? "Projection check: runs on the next rebuild" : data.watch.flags.length === 0 ? "Projection check: nothing looks off" : `Projection check: ${data.watch.flags.length} to look at`}
          </p>
          {data.watch && data.watch.flags.length > 0 && (
            <ul className="mt-1 space-y-1 text-foreground">
              {data.watch.flags.map((f) => <li key={f.key} className="leading-snug">• {f.text}</li>)}
            </ul>
          )}
          <p className="mt-1 text-muted-foreground">
            Checked after every rebuild: an out back's carries going to nobody, a busy backfield with no lead back, and any player who fell hard with the same injury tag and the same outside number.
            {data.watch ? ` Last checked ${new Date(data.watch.at).toLocaleString()}.` : ""}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => run(true)}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh inputs & rebuild
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(false)}>
          Rebuild only
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={checkAccuracy}>
          Check last week's accuracy
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={recheckFactors}>
          Check each factor
        </Button>
      </div>

      {factors.data && (
        <div className="rounded-lg border border-border bg-surface-2 p-3 text-[12px]">
          <p className="font-semibold">Factor check through week {factors.data.throughWeek}</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {factors.data.factors.map((f) => (
              <li key={f.factor}>
                <span className="font-semibold text-foreground">{FACTOR_LABEL[f.factor]}</span>:{" "}
                {f.sample === 0
                  ? "no affected players yet — on"
                  : `miss ${f.maeWith} with vs ${f.maeWithout} without, ${f.sample} players — ${f.keep ? "on" : "off"}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {test && (
        <div className="rounded-lg border border-border bg-surface-2 p-3 text-[12px]">
          <p className="font-semibold">
            Week {test.week}: average miss {test.meanAbsoluteError ?? "—"} pts over {test.sample} players
          </p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {test.byPosition.map((row) => (
              <li key={row.position}>
                {row.position}: off by {row.meanAbsoluteError} on average ({row.bias > 0 ? "too high" : "too low"} by{" "}
                {Math.abs(row.bias)}), {row.sample} players
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const FACTOR_LABEL: Record<string, string> = {
  style: "Defense vs player style",
  handoff: "Injury hand-offs",
  qb: "Backup QB effect",
  qbSwitch: "New starting QB",
  slot: "Slot vs outside matchup",
  pace: "Game pace",
  volume: "Red-zone & air-yards share",
  pressure: "Pass rush vs line",
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
